from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import HolidayViewSet, SystemSettingsViewSet, DateControlViewSet

router = DefaultRouter()
router.register('holidays', HolidayViewSet, basename='holiday')
router.register('settings', SystemSettingsViewSet, basename='settings')
router.register('control', DateControlViewSet, basename='datecontrol')
router.register('', DateControlViewSet, basename='datecontrol_root')

urlpatterns = [
    path('', include(router.urls)),
]
