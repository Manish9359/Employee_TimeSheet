from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import SOProjectViewSet

router = DefaultRouter()
router.register('', SOProjectViewSet, basename='soproject')

urlpatterns = [
    path('', include(router.urls)),
]
