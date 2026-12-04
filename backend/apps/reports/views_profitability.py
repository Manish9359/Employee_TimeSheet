from datetime import datetime, date
from django.db.models import Sum, Count, Q
from rest_framework import views, status, permissions
from rest_framework.response import Response

from timesheets.models import Timesheet, TimesheetEntry
from projects.models import SOProject
from departments.models import Department
from accounts.models import User

class IsAdminOrDeptHead(permissions.BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and (
            request.user.role in ['ADMIN', 'DEPT_HEAD'] or request.user.is_superuser
        )

def parse_date(date_str, default=None):
    if not date_str:
        return default
    try:
        return datetime.strptime(str(date_str), '%Y-%m-%d').date()
    except Exception:
        return default

class ProjectProfitabilityDashboardView(views.APIView):
    """
    Executive Project Profitability Heatmap & Burn-Down Analytics.
    """
    permission_classes = [IsAdminOrDeptHead]

    def get(self, request):
        user = request.user
        date_from = parse_date(request.query_params.get('date_from'))
        date_to = parse_date(request.query_params.get('date_to'))
        department_id = request.query_params.get('department')
        status_filter = request.query_params.get('status')

        projects_qs = SOProject.objects.all().select_related('department')
        if user.role == 'DEPT_HEAD' and user.department:
            projects_qs = projects_qs.filter(department=user.department)
        if department_id:
            projects_qs = projects_qs.filter(department_id=department_id)
        if status_filter:
            projects_qs = projects_qs.filter(status=status_filter)

        projects_analytics = []
        grand_revenue = 0.0
        grand_cost = 0.0
        grand_budget = 0.0
        grand_hours = 0.0
        high_margin_count = 0
        at_risk_count = 0

        # Department cost aggregation map
        dept_cost_map = {}

        for p in projects_qs:
            entries = TimesheetEntry.objects.filter(so_project=p, timesheet__status='APPROVED').select_related(
                'timesheet__employee', 'timesheet__department'
            )
            if date_from:
                entries = entries.filter(date__gte=date_from)
            if date_to:
                entries = entries.filter(date__lte=date_to)

            p_hours = 0.0
            p_cost = 0.0
            p_billable = 0.0

            for e in entries:
                h = float(e.total_hours)
                emp = e.timesheet.employee
                cost_rate = float(emp.hourly_rate or 0.0)
                bill_rate = float(emp.billing_rate or 0.0)

                cost_val = h * cost_rate
                bill_val = h * bill_rate

                p_hours += h
                p_cost += cost_val
                p_billable += bill_val

                dept_name = e.timesheet.department.name if e.timesheet.department else (emp.department.name if emp.department else 'General')
                if dept_name not in dept_cost_map:
                    dept_cost_map[dept_name] = {'department_name': dept_name, 'total_hours': 0.0, 'total_cost': 0.0}
                dept_cost_map[dept_name]['total_hours'] += h
                dept_cost_map[dept_name]['total_cost'] += cost_val

            budget_amt = float(p.budget_amount or 0.0)
            budget_hrs = float(p.budget_hours or 0.0)
            margin = p_billable - p_cost
            margin_pct = round((margin / p_billable * 100), 1) if p_billable > 0 else 0.0
            budget_cost_pct = round((p_cost / budget_amt * 100), 1) if budget_amt > 0 else 0.0
            budget_hours_pct = round((p_hours / budget_hrs * 100), 1) if budget_hrs > 0 else 0.0

            # Determine Health Status
            if budget_amt > 0 and budget_cost_pct > 100:
                health = 'OVER_BUDGET'
                health_label = '🔴 Over Budget'
                health_color = '#ef4444'
                at_risk_count += 1
            elif margin < 0:
                health = 'LOSS'
                health_label = '🔴 Operating at Loss'
                health_color = '#ef4444'
                at_risk_count += 1
            elif margin_pct >= 40.0:
                health = 'EXCELLENT'
                health_label = '🟢 High Margin'
                health_color = '#10b981'
                high_margin_count += 1
            elif margin_pct >= 20.0:
                health = 'HEALTHY'
                health_label = '🟢 Healthy'
                health_color = '#3b82f6'
                high_margin_count += 1
            else:
                health = 'LOW_MARGIN'
                health_label = '🟡 Slim Margin'
                health_color = '#f59e0b'
                at_risk_count += 1

            projects_analytics.append({
                'id': p.id,
                'so_number': p.so_number,
                'client_name': p.client_name,
                'project_name': p.project_name,
                'department_name': p.department.name if p.department else 'General',
                'status': p.status,
                'start_date': p.start_date.strftime('%Y-%m-%d'),
                'end_date': p.end_date.strftime('%Y-%m-%d'),
                'budget_amount': budget_amt,
                'budget_hours': budget_hrs,
                'total_hours': round(p_hours, 2),
                'total_cost': round(p_cost, 2),
                'total_billable': round(p_billable, 2),
                'margin': round(margin, 2),
                'margin_pct': margin_pct,
                'budget_cost_consumed_pct': budget_cost_pct,
                'budget_hours_consumed_pct': budget_hours_pct,
                'health': health,
                'health_label': health_label,
                'health_color': health_color,
                'avg_hourly_cost': round(p_cost / p_hours, 2) if p_hours > 0 else 0.0
            })

            grand_revenue += p_billable
            grand_cost += p_cost
            grand_budget += budget_amt
            grand_hours += p_hours

        # Sort projects by highest margin or highest cost
        projects_analytics.sort(key=lambda x: x['total_billable'], reverse=True)
        top_depts = list(dept_cost_map.values())
        top_depts.sort(key=lambda x: x['total_cost'], reverse=True)

        grand_margin = grand_revenue - grand_cost
        overall_margin_pct = round((grand_margin / grand_revenue * 100), 1) if grand_revenue > 0 else 0.0
        overall_budget_pct = round((grand_cost / grand_budget * 100), 1) if grand_budget > 0 else 0.0

        return Response({
            'summary': {
                'total_projects': len(projects_analytics),
                'grand_revenue': round(grand_revenue, 2),
                'grand_cost': round(grand_cost, 2),
                'grand_margin': round(grand_margin, 2),
                'overall_margin_pct': overall_margin_pct,
                'grand_budget': round(grand_budget, 2),
                'overall_budget_consumed_pct': overall_budget_pct,
                'grand_hours': round(grand_hours, 2),
                'high_margin_projects_count': high_margin_count,
                'at_risk_projects_count': at_risk_count,
            },
            'projects': projects_analytics,
            'top_departments': top_depts[:5]
        })
