from django.contrib import admin
from django.urls import path, include

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/auth/', include('accounts.urls_auth')),
    path('api/users/', include('accounts.urls_users')),
    path('api/departments/', include('departments.urls')),
    path('api/so-projects/', include('projects.urls_projects')),
    path('api/so-assignments/', include('projects.urls_assignments')),
    path('api/timesheets/', include('timesheets.urls')),
    path('api/payroll/', include('timesheets.urls_payroll')),
    path('api/roster/', include('calendar_settings.urls_roster')),
    path('api/date-control/', include('calendar_settings.urls')),
    path('api/settings/', include('calendar_settings.urls_settings')),
    path('api/notifications/', include('notifications.urls')),
    path('api/audit-logs/', include('audit.urls')),
    path('api/reports/', include('reports.urls')),
    path('api/cost-formulas/', include('accounts.urls_formula')),
]

