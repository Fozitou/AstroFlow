import asyncio
import json
import logging

from django.http import StreamingHttpResponse
from rest_framework import generics, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from .models import Pipeline, PipelineFile
from .serializers import PipelineCreateSerializer, PipelineSerializer

log = logging.getLogger(__name__)


class PipelineListCreate(generics.ListCreateAPIView):
    serializer_class = PipelineSerializer

    def get_queryset(self):
        return Pipeline.objects.filter(user=self.request.user)

    def create(self, request, *args, **kwargs):
        serializer = PipelineCreateSerializer(
            data=request.data, context={"request": request}
        )
        serializer.is_valid(raise_exception=True)
        pipeline = serializer.save()

        for f in request.FILES.getlist("files"):
            ext = f.name.rsplit(".", 1)[-1].lower() if "." in f.name else ""
            if ext == "pdf":
                file_type = PipelineFile.FileType.PDF
            elif ext in ("png", "jpg", "jpeg", "gif", "webp"):
                file_type = PipelineFile.FileType.IMAGE
            else:
                file_type = PipelineFile.FileType.NOTE
            PipelineFile.objects.create(
                pipeline=pipeline,
                file=f,
                file_type=file_type,
                original_name=f.name,
            )

        from .services.planning import generate_plan

        try:
            plan = generate_plan(pipeline)
            pipeline.plan = plan
            pipeline.status = Pipeline.Status.PLANNED
            pipeline.save()
        except Exception as exc:
            log.exception("Planning failed for pipeline %s", pipeline.pk)
            pipeline.status = Pipeline.Status.FAILED
            pipeline.plan = {"error": str(exc)}
            pipeline.save()

        return Response(
            PipelineSerializer(pipeline).data, status=status.HTTP_201_CREATED
        )


class PipelineDetail(generics.RetrieveAPIView):
    serializer_class = PipelineSerializer

    def get_queryset(self):
        return Pipeline.objects.filter(user=self.request.user)


class PipelineApprove(generics.GenericAPIView):
    serializer_class = PipelineSerializer

    def get_queryset(self):
        return Pipeline.objects.filter(user=self.request.user)

    def post(self, request, pk):
        pipeline = self.get_object()
        if pipeline.status != Pipeline.Status.PLANNED:
            return Response(
                {"error": f"Cannot approve pipeline in state '{pipeline.status}'."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        pipeline.status = Pipeline.Status.EXECUTING
        pipeline.save()

        from .services.agent import execute_pipeline_async

        execute_pipeline_async(pipeline.pk)

        return Response(PipelineSerializer(pipeline).data)


class PipelineDecline(generics.GenericAPIView):
    serializer_class = PipelineSerializer

    def get_queryset(self):
        return Pipeline.objects.filter(user=self.request.user)

    def post(self, request, pk):
        pipeline = self.get_object()
        if pipeline.status != Pipeline.Status.PLANNED:
            return Response(
                {"error": f"Cannot decline pipeline in state '{pipeline.status}'."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        pipeline.status = Pipeline.Status.PLANNING
        pipeline.plan = {}
        pipeline.save()
        return Response(PipelineSerializer(pipeline).data)


def pipeline_stream(request, pk):
    from rest_framework.authtoken.models import Token

    token_key = request.GET.get("token", "")
    try:
        token = Token.objects.get(key=token_key)
        user = token.user
    except Token.DoesNotExist:
        return StreamingHttpResponse("Unauthorized", status=401)

    try:
        pipeline = Pipeline.objects.get(pk=pk, user=user)
    except Pipeline.DoesNotExist:
        return StreamingHttpResponse("Not found", status=404)

    async def event_stream():
        last_len = 0
        while True:
            p = await asyncio.to_thread(
                lambda: Pipeline.objects.get(pk=pk)
            )
            log_entries = p.execution_log or []
            if len(log_entries) > last_len:
                for entry in log_entries[last_len:]:
                    yield f"data: {json.dumps(entry)}\n\n"
                last_len = len(log_entries)

            if p.status in (
                Pipeline.Status.COMPLETED,
                Pipeline.Status.FAILED,
            ):
                yield f"data: {json.dumps({'type': 'done', 'status': p.status})}\n\n"
                break

            await asyncio.sleep(1)

    response = StreamingHttpResponse(
        event_stream(), content_type="text/event-stream"
    )
    response["Cache-Control"] = "no-cache"
    response["X-Accel-Buffering"] = "no"
    return response


EXTENSION_CONTENT_TYPES: dict[str, str] = {
    "html": "text/html",
    "txt": "text/plain",
    "tabular": "text/tab-separated-values",
    "csv": "text/csv",
    "json": "application/json",
    "png": "image/png",
    "jpg": "image/jpeg",
    "jpeg": "image/jpeg",
    "svg": "image/svg+xml",
    "pdf": "application/pdf",
}


def dataset_download(request, pk, dataset_id):
    from rest_framework.authtoken.models import Token
    from django.http import HttpResponse as DjangoHttpResponse

    token_key = request.GET.get("token", "")
    if not token_key:
        auth_header = request.META.get("HTTP_AUTHORIZATION", "")
        if auth_header.startswith("Token "):
            token_key = auth_header[6:]

    try:
        token = Token.objects.get(key=token_key)
        user = token.user
    except Token.DoesNotExist:
        return DjangoHttpResponse("Unauthorized", status=401)

    try:
        pipeline = Pipeline.objects.get(pk=pk, user=user)
    except Pipeline.DoesNotExist:
        return DjangoHttpResponse("Not found", status=404)

    from .services.monitor import download_galaxy_dataset

    try:
        file_bytes, filename, extension = download_galaxy_dataset(
            dataset_id, pipeline.galaxy_history_id
        )
    except Exception as exc:
        return DjangoHttpResponse(str(exc), status=502)

    inline = request.GET.get("inline", "") == "1"
    content_type = EXTENSION_CONTENT_TYPES.get(extension, "application/octet-stream")

    resp = DjangoHttpResponse(file_bytes, content_type=content_type)
    if inline:
        resp["Content-Disposition"] = f'inline; filename="{filename}"'
    else:
        resp["Content-Disposition"] = f'attachment; filename="{filename}"'
    return resp
