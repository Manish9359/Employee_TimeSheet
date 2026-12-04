from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import UserSOAssignmentViewSet

router = DefaultRouter()
router.register('', UserSOAssignmentViewSet, basename='soassignment')

urlpatterns = [
    path('', include(router.urls)),
]
