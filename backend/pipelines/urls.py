from django.urls import path

from . import views

urlpatterns = [
    path("", views.PipelineListCreate.as_view()),
    path("<int:pk>/", views.PipelineDetail.as_view()),
    path("<int:pk>/approve/", views.PipelineApprove.as_view()),
    path("<int:pk>/decline/", views.PipelineDecline.as_view()),
    path("<int:pk>/stream/", views.pipeline_stream),
    path("<int:pk>/download/<str:dataset_id>/", views.dataset_download),
]
