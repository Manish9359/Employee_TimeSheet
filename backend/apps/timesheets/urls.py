from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import TimesheetViewSet
from .views_bulk_upload import BulkTimesheetUploadView, BulkUploadTemplateDownloadView

router = DefaultRouter()
router.register('', TimesheetViewSet, basename='timesheet')

urlpatterns = [
    path('bulk-upload/', BulkTimesheetUploadView.as_view(), name='timesheet_bulk_upload'),
    path('bulk-template/', BulkUploadTemplateDownloadView.as_view(), name='timesheet_bulk_template'),
    path('', include(router.urls)),
]

