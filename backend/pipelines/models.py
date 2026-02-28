from django.conf import settings
from django.db import models


class Pipeline(models.Model):
    class Status(models.TextChoices):
        PLANNING = "planning"
        PLANNED = "planned"
        EXECUTING = "executing"
        MONITORING = "monitoring"
        COMPLETED = "completed"
        FAILED = "failed"

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="pipelines",
    )
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.PLANNING
    )
    prompt = models.TextField()
    plan = models.JSONField(default=dict, blank=True)
    execution_log = models.JSONField(default=list, blank=True)
    galaxy_history_id = models.CharField(max_length=64, blank=True, default="")
    results = models.JSONField(default=dict, blank=True)
    documentation = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"Pipeline {self.pk} ({self.status})"


class PipelineFile(models.Model):
    class FileType(models.TextChoices):
        PDF = "pdf"
        IMAGE = "image"
        NOTE = "note"

    pipeline = models.ForeignKey(
        Pipeline, on_delete=models.CASCADE, related_name="files"
    )
    file = models.FileField(upload_to="pipeline_files/%Y/%m/")
    file_type = models.CharField(max_length=10, choices=FileType.choices)
    original_name = models.CharField(max_length=255)

    def __str__(self):
        return self.original_name
