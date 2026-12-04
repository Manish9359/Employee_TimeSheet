from django.urls import path
from .views_payroll import (
    PayrollPeriodListCreateView,
    PayrollPeriodDetailView,
    PayrollExportDisbursalView,
    PayrollPayslipView
)

urlpatterns = [
    path('', PayrollPeriodListCreateView.as_view(), name='payroll_list_create'),
    path('<int:pk>/', PayrollPeriodDetailView.as_view(), name='payroll_detail'),
    path('<int:pk>/export/', PayrollExportDisbursalView.as_view(), name='payroll_export'),
    path('<int:period_id>/payslip/<int:user_id>/', PayrollPayslipView.as_view(), name='payroll_payslip'),
]
