from django.urls import path
from .views_formula import (
    CostFormulaListCreateView,
    CostFormulaDetailView,
    CostFormulaPreviewView,
    CostFormulaBulkApplyView,
    SeedDefaultFormulasView,
    EvaluateExpressionView,
)

urlpatterns = [
    path('', CostFormulaListCreateView.as_view(), name='cost-formula-list-create'),
    path('<int:pk>/', CostFormulaDetailView.as_view(), name='cost-formula-detail'),
    path('preview/', CostFormulaPreviewView.as_view(), name='cost-formula-preview'),
    path('apply-bulk/', CostFormulaBulkApplyView.as_view(), name='cost-formula-apply-bulk'),
    path('seed-defaults/', SeedDefaultFormulasView.as_view(), name='cost-formula-seed-defaults'),
    path('eval-expression/', EvaluateExpressionView.as_view(), name='cost-formula-eval-expression'),
]
