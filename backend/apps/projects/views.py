import csv
import io
from rest_framework import viewsets, permissions, status
from rest_framework.decorators import action
from rest_framework.response import Response
from django.utils import timezone
from django.forms.models import model_to_dict
from audit.utils import log_action

from .models import SOProject, UserSOAssignment
from .serializers import SOProjectSerializer, UserSOAssignmentSerializer
from accounts.permissions import IsAdmin

def get_serializable_dict(instance):
    try:
        d = model_to_dict(instance)
        for k, v in list(d.items()):
            if not isinstance(v, (str, int, float, bool, type(None))):
                d[k] = str(v)
        return d
    except Exception:
        return {}

class SOProjectViewSet(viewsets.ModelViewSet):
    queryset = SOProject.objects.all().order_by('so_number')
    serializer_class = SOProjectSerializer

    def get_permissions(self):
        if self.action in ['list', 'retrieve', 'my_assigned']:
            return [permissions.IsAuthenticated()]
        return [IsAdmin()]

    def perform_create(self, serializer):
        project = serializer.save(created_by=self.request.user)
        log_action(
            action="CREATE_PROJECT",
            model_name="SOProject",
            record_id=project.id,
            new_data=get_serializable_dict(project),
            reason="Project created by administrator"
        )

    def perform_update(self, serializer):
        old_project = self.get_object()
        previous_data = get_serializable_dict(old_project)
        
        project = serializer.save(updated_by=self.request.user)
        
        log_action(
            action="UPDATE_PROJECT",
            model_name="SOProject",
            record_id=project.id,
            previous_data=previous_data,
            new_data=get_serializable_dict(project),
            reason="Project updated by administrator"
        )

    def perform_destroy(self, instance):
        record_id = instance.id
        so_number = instance.so_number
        previous_data = get_serializable_dict(instance)
        
        instance.delete()
        
        log_action(
            action="DELETE_PROJECT",
            model_name="SOProject",
            record_id=record_id,
            previous_data=previous_data,
            reason=f"Project {so_number} deleted by administrator"
        )

    @action(detail=False, methods=['get'], url_path='my-assigned')
    def my_assigned(self, request):
        """
        Action to retrieve projects assigned to the currently logged-in employee
        that are active and valid for the current date (or a specific date if passed in query params).
        """
        user = request.user
        
        # Admin gets all active projects
        if user.role == 'ADMIN' or user.is_superuser:
            active_projects = SOProject.objects.filter(status='ACTIVE')
            serializer = self.get_serializer(active_projects, many=True)
            return Response(serializer.data)

        # Employee/Dept Head gets assigned active projects
        date_str = request.query_params.get('date')
        if date_str:
            try:
                target_date = timezone.datetime.strptime(date_str, '%Y-%m-%d').date()
            except ValueError:
                target_date = timezone.localdate()
        else:
            target_date = timezone.localdate()

        assignments = UserSOAssignment.objects.filter(
            user=user,
            status='ACTIVE',
            so_project__status='ACTIVE',
            valid_from__lte=target_date,
            valid_until__gte=target_date
        )
        
        projects = [a.so_project for a in assignments]
        serializer = self.get_serializer(projects, many=True)
        return Response(serializer.data)

    @action(detail=False, methods=['post'], url_path='bulk-upload')
    def bulk_upload(self, request):
        """
        Bulk upload SO Projects via CSV file or raw CSV text.
        Columns: so_number, client_name, project_name, description, department_code, start_date, end_date, status
        """
        file_obj = request.FILES.get('file')
        csv_text = request.data.get('csv_text', '')

        if file_obj:
            try:
                decoded_file = file_obj.read().decode('utf-8-sig')
            except Exception:
                return Response({"error": "Failed to decode CSV file. Please ensure it is UTF-8 encoded."}, status=status.HTTP_400_BAD_REQUEST)
        elif csv_text:
            decoded_file = csv_text
        else:
            return Response({"error": "No CSV file or CSV content provided."}, status=status.HTTP_400_BAD_REQUEST)

        reader = csv.DictReader(io.StringIO(decoded_file))
        if not reader.fieldnames:
            return Response({"error": "CSV is empty or missing headers."}, status=status.HTTP_400_BAD_REQUEST)

        created_count = 0
        updated_count = 0
        errors = []

        from departments.models import Department
        all_depts = {d.code.upper(): d for d in Department.objects.all()}
        all_depts_by_name = {d.name.lower(): d for d in Department.objects.all()}

        today = timezone.localdate()
        default_start = today.replace(day=1)
        try:
            default_end = default_start.replace(year=default_start.year + 1)
        except ValueError:
            default_end = default_start + timezone.timedelta(days=365)

        for row_idx, raw_row in enumerate(reader, start=2):
            row = {k.strip().lower().replace(' ', '_'): (v.strip() if v else '') for k, v in raw_row.items() if k}
            
            so_number = row.get('so_number') or row.get('so_no') or row.get('so') or row.get('project_code')
            client_name = row.get('client_name') or row.get('client')
            project_name = row.get('project_name') or row.get('project') or so_number

            if not so_number or not client_name:
                errors.append(f"Row {row_idx}: Missing required fields (so_number or client_name).")
                continue

            description = row.get('description', '')
            dept_code = (row.get('department_code') or row.get('department') or row.get('dept') or '').upper()
            dept_obj = all_depts.get(dept_code) or all_depts_by_name.get(dept_code.lower())

            start_date_str = row.get('start_date') or str(default_start)
            end_date_str = row.get('end_date') or str(default_end)
            status_val = (row.get('status') or 'ACTIVE').upper()
            if status_val not in ['ACTIVE', 'CLOSED']:
                status_val = 'ACTIVE'

            try:
                proj_obj = SOProject.objects.filter(so_number=so_number).first()
                if proj_obj:
                    proj_obj.client_name = client_name
                    proj_obj.project_name = project_name
                    proj_obj.description = description
                    if dept_obj:
                        proj_obj.department = dept_obj
                    proj_obj.start_date = start_date_str
                    proj_obj.end_date = end_date_str
                    proj_obj.status = status_val
                    proj_obj.updated_by = request.user
                    proj_obj.save()
                    updated_count += 1
                else:
                    SOProject.objects.create(
                        so_number=so_number,
                        client_name=client_name,
                        project_name=project_name,
                        description=description,
                        department=dept_obj,
                        start_date=start_date_str,
                        end_date=end_date_str,
                        status=status_val,
                        created_by=request.user
                    )
                    created_count += 1
            except Exception as e:
                errors.append(f"Row {row_idx} ({so_number}): {str(e)}")

        log_action(
            action="BULK_IMPORT_PROJECTS",
            model_name="SOProject",
            record_id=0,
            reason=f"Bulk imported {created_count} new SO projects, updated {updated_count} projects."
        )

        return Response({
            "message": f"Successfully processed CSV: {created_count} created, {updated_count} updated.",
            "created_count": created_count,
            "updated_count": updated_count,
            "errors": errors
        }, status=status.HTTP_200_OK)

class UserSOAssignmentViewSet(viewsets.ModelViewSet):
    queryset = UserSOAssignment.objects.all().order_by('-created_at')
    serializer_class = UserSOAssignmentSerializer
    permission_classes = [IsAdmin]

    def perform_create(self, serializer):
        assignment = serializer.save(assigned_by=self.request.user)
        log_action(
            action="CREATE_ASSIGNMENT",
            model_name="UserSOAssignment",
            record_id=assignment.id,
            new_data=get_serializable_dict(assignment),
            reason=f"Project assignment created: {assignment.user.username} -> {assignment.so_project.so_number}"
        )

    def perform_update(self, serializer):
        old_assignment = self.get_object()
        previous_data = get_serializable_dict(old_assignment)
        
        assignment = serializer.save()
        
        log_action(
            action="UPDATE_ASSIGNMENT",
            model_name="UserSOAssignment",
            record_id=assignment.id,
            previous_data=previous_data,
            new_data=get_serializable_dict(assignment),
            reason=f"Project assignment updated: {assignment.user.username} -> {assignment.so_project.so_number}"
        )

    def perform_destroy(self, instance):
        record_id = instance.id
        user_name = instance.user.full_name
        so_number = instance.so_project.so_number
        previous_data = get_serializable_dict(instance)
        
        instance.delete()
        
        log_action(
            action="DELETE_ASSIGNMENT",
            model_name="UserSOAssignment",
            record_id=record_id,
            previous_data=previous_data,
            reason=f"Project assignment deleted: {user_name} -> {so_number}"
        )

    @action(detail=False, methods=['post'], url_path='bulk-assign')
    def bulk_assign(self, request):
        """
        Assigns multiple SO Projects to multiple users at once.
        Payload: {
            "so_project_ids": [1, 2, ...],
            "user_ids": [10, 11, ...],
            "valid_from": "2026-08-01",
            "valid_until": "2026-12-31"
        }
        """
        so_ids = request.data.get('so_project_ids', [])
        user_ids = request.data.get('user_ids', [])
        valid_from = request.data.get('valid_from')
        valid_until = request.data.get('valid_until')

        if not so_ids or not user_ids or not valid_from or not valid_until:
            return Response(
                {"error": "so_project_ids, user_ids, valid_from, and valid_until are required."},
                status=status.HTTP_400_BAD_REQUEST
            )

        created_count = 0
        updated_count = 0

        for u_id in user_ids:
            for s_id in so_ids:
                assignment, created = UserSOAssignment.objects.update_or_create(
                    user_id=u_id,
                    so_project_id=s_id,
                    defaults={
                        'valid_from': valid_from,
                        'valid_until': valid_until,
                        'status': 'ACTIVE',
                        'assigned_by': request.user
                    }
                )
                if created:
                    created_count += 1
                else:
                    updated_count += 1

        log_action(
            action="BULK_ASSIGN_SO",
            model_name="UserSOAssignment",
            record_id=0,
            reason=f"Bulk assigned {len(so_ids)} SO projects to {len(user_ids)} users ({created_count} created, {updated_count} updated)."
        )

        return Response({
            "message": f"Successfully assigned to {len(user_ids)} users ({created_count} new, {updated_count} updated).",
            "created_count": created_count,
            "updated_count": updated_count
        }, status=status.HTTP_200_OK)
