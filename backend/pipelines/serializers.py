from rest_framework import serializers

from .models import Pipeline, PipelineFile


class PipelineFileSerializer(serializers.ModelSerializer):
    class Meta:
        model = PipelineFile
        fields = ["id", "file", "file_type", "original_name"]
        read_only_fields = ["id"]


class PipelineSerializer(serializers.ModelSerializer):
    files = PipelineFileSerializer(many=True, read_only=True)

    class Meta:
        model = Pipeline
        fields = [
            "id",
            "status",
            "prompt",
            "plan",
            "execution_log",
            "galaxy_history_id",
            "results",
            "documentation",
            "files",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "status",
            "plan",
            "execution_log",
            "galaxy_history_id",
            "results",
            "documentation",
            "created_at",
            "updated_at",
        ]


class PipelineCreateSerializer(serializers.Serializer):
    prompt = serializers.CharField()

    def create(self, validated_data):
        user = self.context["request"].user
        return Pipeline.objects.create(user=user, **validated_data)
