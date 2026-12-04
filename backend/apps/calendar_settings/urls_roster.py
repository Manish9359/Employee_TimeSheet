from django.urls import path
from .views_roster import (
    ShiftRosterListView,
    AutoGenerateRosterView,
    ShiftRosterDetailView,
    ShiftTypeListCreateView,
    ShiftTypeDetailView
)

urlpatterns = [
    path('', ShiftRosterListView.as_view(), name='roster_list_create'),
    path('auto-generate/', AutoGenerateRosterView.as_view(), name='roster_auto_generate'),
    path('shift-types/', ShiftTypeListCreateView.as_view(), name='shift_types_list_create'),
    path('shift-types/<int:pk>/', ShiftTypeDetailView.as_view(), name='shift_type_detail'),
    path('<int:pk>/', ShiftRosterDetailView.as_view(), name='roster_detail'),
]

