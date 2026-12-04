import csv
from django.http import HttpResponse
from rest_framework import views, status, permissions
from rest_framework.response import Response

from .models import CustomReportTemplate
from .serializers import CustomReportTemplateSerializer
from .custom_engine import ALL_AVAILABLE_COLUMNS, execute_custom_report

class IsAdminOrDeptHead(permissions.BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and (
            request.user.role in ['ADMIN', 'DEPT_HEAD'] or request.user.is_superuser
        )

class AvailableColumnsView(views.APIView):
    """
    Returns full catalog of available columns, groupings, and filter capabilities.
    """
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        return Response({
            'columns': ALL_AVAILABLE_COLUMNS,
            'grouping_options': [
                {'key': 'none', 'label': '📄 Detailed Rows (No Grouping)'},
                {'key': 'employee', 'label': '👥 Group by Employee'},
                {'key': 'department', 'label': '🏢 Group by Department'},
                {'key': 'so_project', 'label': '📁 Group by SO / Project'},
                {'key': 'date', 'label': '📅 Group by Daily Date'},
                {'key': 'month', 'label': '🗓️ Group by Monthly Period'},
            ]
        })

class CustomReportGenerateView(views.APIView):
    """
    Dynamically executes a user-defined custom report configuration.
    Supports JSON output or direct CSV / Excel download.
    """
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        config = request.data
        export = request.query_params.get('export') or config.get('export')

        result = execute_custom_report(config, request.user)

        if export in ['csv', 'excel']:
            response = HttpResponse(content_type='text/csv')
            response['Content-Disposition'] = 'attachment; filename="custom_generated_report.csv"'
            writer = csv.writer(response)
            
            headers = [c['label'] for c in result['columns']]
            col_keys = [c['key'] for c in result['columns']]
            writer.writerow(headers)

            for row in result['rows']:
                writer.writerow([row.get(k, '') for k in col_keys])

            # Write Summary Row
            writer.writerow([])
            summary = result['summary']
            summary_row = ['GRAND TOTALS'] + ['' for _ in range(len(headers) - 1)]
            writer.writerow(summary_row)
            writer.writerow(['Total Records', summary['total_records']])
            writer.writerow(['Grand Total Hours', f"{summary['grand_total_hours']} hrs"])
            writer.writerow(['Grand Total Cost', f"INR {summary['grand_total_cost']:.2f}"])
            writer.writerow(['Grand Total Billable', f"INR {summary['grand_total_billable']:.2f}"])
            writer.writerow(['Grand Margin', f"INR {summary['grand_margin']:.2f}"])

            return response

        return Response(result, status=status.HTTP_200_OK)

class CustomReportTemplateListCreateView(views.APIView):
    """
    List saved custom report templates or save a new template.
    """
    permission_classes = [IsAdminOrDeptHead]

    def get(self, request):
        templates = CustomReportTemplate.objects.all()
        if request.user.role == 'DEPT_HEAD':
            templates = templates.filter(is_public=True) | templates.filter(created_by=request.user)
        serializer = CustomReportTemplateSerializer(templates.distinct(), many=True)
        return Response(serializer.data)

    def post(self, request):
        serializer = CustomReportTemplateSerializer(data=request.data)
        if serializer.is_valid():
            template = serializer.save(created_by=request.user)
            return Response(CustomReportTemplateSerializer(template).data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

class CustomReportTemplateDetailView(views.APIView):
    permission_classes = [IsAdminOrDeptHead]

    def get_object(self, pk):
        try:
            return CustomReportTemplate.objects.get(pk=pk)
        except CustomReportTemplate.DoesNotExist:
            return None

    def get(self, request, pk):
        tmpl = self.get_object(pk)
        if not tmpl:
            return Response({'detail': 'Template not found'}, status=status.HTTP_404_NOT_FOUND)
        return Response(CustomReportTemplateSerializer(tmpl).data)

    def put(self, request, pk):
        tmpl = self.get_object(pk)
        if not tmpl:
            return Response({'detail': 'Template not found'}, status=status.HTTP_404_NOT_FOUND)
        serializer = CustomReportTemplateSerializer(tmpl, data=request.data, partial=True)
        if serializer.is_valid():
            tmpl = serializer.save()
            return Response(CustomReportTemplateSerializer(tmpl).data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    def delete(self, request, pk):
        tmpl = self.get_object(pk)
        if not tmpl:
            return Response({'detail': 'Template not found'}, status=status.HTTP_404_NOT_FOUND)
        tmpl.delete()
        return Response({'message': 'Custom report template deleted successfully.'}, status=status.HTTP_204_NO_CONTENT)

class SeedDefaultCustomTemplatesView(views.APIView):
    """
    Initializes standard enterprise custom report presets.
    """
    permission_classes = [IsAdminOrDeptHead]

    def post(self, request):
        presets = [
            {
                'name': '💼 Executive Project Billing & Cost Margin Report',
                'description': 'Comprehensive project financial report isolating incurred labor cost vs client billing revenue and gross profit margin.',
                'primary_entity': 'PROJECT_FINANCIAL',
                'selected_columns': ['so_number', 'client_name', 'project_name', 'employee_name', 'department_name', 'date', 'total_hours', 'hourly_rate', 'total_cost', 'billing_rate', 'total_billable', 'margin'],
                'group_by': 'so_project',
                'filters': {},
                'is_public': True
            },
            {
                'name': '👥 Employee Monthly Productivity & Cost Audit',
                'description': 'Aggregates employee timesheet hours, individual cost rate, and total monthly expense.',
                'primary_entity': 'EMPLOYEE_SUMMARY',
                'selected_columns': ['employee_name', 'employee_code', 'department_name', 'staff_type', 'total_hours', 'monthly_ctc', 'hourly_rate', 'total_cost'],
                'group_by': 'employee',
                'filters': {},
                'is_public': True
            },
            {
                'name': '🏭 Factory Shift Operational Timesheet Log',
                'description': 'Filters factory personnel shift hours, daily clock-in/out stamps, and supervisor approval status.',
                'primary_entity': 'TIMESHEET_ENTRY',
                'selected_columns': ['date', 'employee_name', 'employee_code', 'department_name', 'start_time', 'end_time', 'total_hours', 'status', 'so_number', 'remark'],
                'group_by': 'none',
                'filters': {'staff_type': 'FACTORY'},
                'is_public': True
            }
        ]

        created = 0
        for p in presets:
            obj, is_new = CustomReportTemplate.objects.get_or_create(name=p['name'], defaults={**p, 'created_by': request.user})
            if is_new:
                created += 1

        return Response({
            'message': f'Default report templates initialized ({created} new created).',
            'total_templates': CustomReportTemplate.objects.count()
        })
