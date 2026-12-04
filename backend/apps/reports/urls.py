from django.urls import path
from .views import (
    EmployeeReportView,
    EmployeeSummaryReportView,
    DepartmentSummaryReportView,
    SOClientReportView,
    ReopenedReportView,
    RejectionsReportView,
    AdminModificationsReportView,
    MissingTimesheetReportView,
    ProjectCostingReportView
)
from .views_custom import (
    AvailableColumnsView,
    CustomReportGenerateView,
    CustomReportTemplateListCreateView,
    CustomReportTemplateDetailView,
    SeedDefaultCustomTemplatesView
)

from .views_profitability import ProjectProfitabilityDashboardView

urlpatterns = [
    path('employee/', EmployeeReportView.as_view(), name='report_employee'),
    path('employee-summary/', EmployeeSummaryReportView.as_view(), name='report_employee_summary'),
    path('department-summary/', DepartmentSummaryReportView.as_view(), name='report_department_summary'),
    path('so-client/', SOClientReportView.as_view(), name='report_so_client'),
    path('reopened/', ReopenedReportView.as_view(), name='report_reopened'),
    path('rejections/', RejectionsReportView.as_view(), name='report_rejections'),
    path('admin-modifications/', AdminModificationsReportView.as_view(), name='report_admin_modifications'),
    path('missing/', MissingTimesheetReportView.as_view(), name='report_missing'),
    path('project-costing/', ProjectCostingReportView.as_view(), name='report_project_costing'),
    path('profitability-analytics/', ProjectProfitabilityDashboardView.as_view(), name='report_profitability_analytics'),

    # Custom Report Builder & Templates
    path('custom-builder/columns/', AvailableColumnsView.as_view(), name='custom_report_columns'),
    path('custom-builder/generate/', CustomReportGenerateView.as_view(), name='custom_report_generate'),
    path('custom-templates/', CustomReportTemplateListCreateView.as_view(), name='custom_report_templates'),
    path('custom-templates/<int:pk>/', CustomReportTemplateDetailView.as_view(), name='custom_report_template_detail'),
    path('custom-templates/seed-defaults/', SeedDefaultCustomTemplatesView.as_view(), name='custom_report_seed_defaults'),
]
