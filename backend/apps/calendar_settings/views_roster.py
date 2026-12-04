from datetime import datetime, date, time, timedelta
from django.db import transaction
from rest_framework import views, status, permissions
from rest_framework.response import Response

from .models import ShiftRoster, ShiftType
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

def ensure_default_shift_types():
    if ShiftType.objects.count() == 0:
        defaults = [
            {'code': 'MORNING', 'name': 'Morning Shift', 'start_time': '06:00:00', 'end_time': '14:00:00', 'color': '#f59e0b', 'bg_color': 'rgba(245, 158, 11, 0.15)', 'is_night_shift': False, 'is_off_day': False, 'break_duration_hours': 0.5},
            {'code': 'GENERAL', 'name': 'General Shift', 'start_time': '09:00:00', 'end_time': '17:30:00', 'color': '#3b82f6', 'bg_color': 'rgba(59, 130, 246, 0.15)', 'is_night_shift': False, 'is_off_day': False, 'break_duration_hours': 0.5},
            {'code': 'EVENING', 'name': 'Evening Shift', 'start_time': '14:00:00', 'end_time': '22:00:00', 'color': '#a855f7', 'bg_color': 'rgba(168, 85, 247, 0.15)', 'is_night_shift': False, 'is_off_day': False, 'break_duration_hours': 0.5},
            {'code': 'NIGHT', 'name': 'Night Shift', 'start_time': '22:00:00', 'end_time': '06:00:00', 'color': '#6366f1', 'bg_color': 'rgba(99, 102, 241, 0.15)', 'is_night_shift': True, 'is_off_day': False, 'break_duration_hours': 0.5},
            {'code': 'OFF', 'name': 'Weekly Off / Holiday', 'start_time': '00:00:00', 'end_time': '00:00:00', 'color': '#64748b', 'bg_color': 'rgba(100, 116, 139, 0.15)', 'is_night_shift': False, 'is_off_day': True, 'break_duration_hours': 0.0},
        ]
        for d in defaults:
            ShiftType.objects.get_or_create(code=d['code'], defaults=d)

# Shift Types CRUD View
class ShiftTypeListCreateView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        ensure_default_shift_types()
        types = ShiftType.objects.filter(is_active=True).order_by('id')
        data = [{
            'id': t.id,
            'code': t.code,
            'name': t.name,
            'start_time': t.start_time.strftime('%H:%M') if t.start_time else '09:00',
            'end_time': t.end_time.strftime('%H:%M') if t.end_time else '17:30',
            'color': t.color,
            'bg_color': t.bg_color,
            'is_night_shift': t.is_night_shift,
            'is_off_day': t.is_off_day,
            'break_duration_hours': float(t.break_duration_hours),
            'is_active': t.is_active
        } for t in types]
        return Response(data)

    def post(self, request):
        if request.user.role not in ['ADMIN'] and not request.user.is_superuser:
            return Response({'error': 'Only Admins can create shift types.'}, status=status.HTTP_403_FORBIDDEN)

        data = request.data
        name = data.get('name', '').strip()
        code = (data.get('code') or name.upper().replace(' ', '_')).strip().upper()
        start_time_str = data.get('start_time', '09:00')
        end_time_str = data.get('end_time', '17:30')
        color = data.get('color', '#3b82f6')
        bg_color = data.get('bg_color') or f"{color}22"
        is_night = bool(data.get('is_night_shift', False))
        is_off = bool(data.get('is_off_day', False))
        break_hours = float(data.get('break_duration_hours', 0.5))

        if not name or not code:
            return Response({'error': 'Shift name and code are required.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            st = datetime.strptime(start_time_str, '%H:%M').time()
            et = datetime.strptime(end_time_str, '%H:%M').time()
        except ValueError:
            return Response({'error': 'Invalid time format. Expected HH:MM.'}, status=status.HTTP_400_BAD_REQUEST)

        shift_type, created = ShiftType.objects.update_or_create(
            code=code,
            defaults={
                'name': name,
                'start_time': st,
                'end_time': et,
                'color': color,
                'bg_color': bg_color,
                'is_night_shift': is_night,
                'is_off_day': is_off,
                'break_duration_hours': break_hours,
                'is_active': True
            }
        )

        return Response({
            'message': f"Shift type '{shift_type.name}' {'created' if created else 'updated'} successfully.",
            'id': shift_type.id,
            'code': shift_type.code,
            'name': shift_type.name
        }, status=status.HTTP_201_CREATED if created else status.HTTP_200_OK)


class ShiftTypeDetailView(views.APIView):
    permission_classes = [IsAdminOrDeptHead]

    def put(self, request, pk):
        if request.user.role not in ['ADMIN'] and not request.user.is_superuser:
            return Response({'error': 'Only Admins can edit shift types.'}, status=status.HTTP_403_FORBIDDEN)

        try:
            shift_type = ShiftType.objects.get(pk=pk)
        except ShiftType.DoesNotExist:
            return Response({'error': 'Shift type not found.'}, status=status.HTTP_404_NOT_FOUND)

        data = request.data
        if 'name' in data:
            shift_type.name = data['name'].strip()
        if 'start_time' in data:
            shift_type.start_time = datetime.strptime(data['start_time'], '%H:%M').time()
        if 'end_time' in data:
            shift_type.end_time = datetime.strptime(data['end_time'], '%H:%M').time()
        if 'color' in data:
            shift_type.color = data['color']
            shift_type.bg_color = f"{data['color']}22"
        if 'is_night_shift' in data:
            shift_type.is_night_shift = bool(data['is_night_shift'])
        if 'is_off_day' in data:
            shift_type.is_off_day = bool(data['is_off_day'])
        if 'break_duration_hours' in data:
            shift_type.break_duration_hours = float(data['break_duration_hours'])
        if 'is_active' in data:
            shift_type.is_active = bool(data['is_active'])

        shift_type.save()
        return Response({'message': f"Shift type '{shift_type.name}' updated.", 'id': shift_type.id})

    def delete(self, request, pk):
        if request.user.role not in ['ADMIN'] and not request.user.is_superuser:
            return Response({'error': 'Only Admins can delete shift types.'}, status=status.HTTP_403_FORBIDDEN)

        try:
            shift_type = ShiftType.objects.get(pk=pk)
        except ShiftType.DoesNotExist:
            return Response({'error': 'Shift type not found.'}, status=status.HTTP_404_NOT_FOUND)

        shift_type.delete()
        return Response({'message': 'Shift type deleted.'}, status=status.HTTP_204_NO_CONTENT)


# Shift Roster Matrix & Assignments View
class ShiftRosterListView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        ensure_default_shift_types()
        date_from = parse_date(request.query_params.get('date_from'))
        date_to = parse_date(request.query_params.get('date_to'))
        department_id = request.query_params.get('department')
        employee_id = request.query_params.get('employee')

        rosters = ShiftRoster.objects.all().select_related('employee__department', 'assigned_by', 'shift_type_ref')

        if request.user.role == 'EMPLOYEE':
            rosters = rosters.filter(employee=request.user)
        elif request.user.role == 'DEPT_HEAD' and request.user.department:
            rosters = rosters.filter(employee__department=request.user.department)

        if date_from:
            rosters = rosters.filter(date__gte=date_from)
        if date_to:
            rosters = rosters.filter(date__lte=date_to)
        if department_id:
            rosters = rosters.filter(employee__department_id=department_id)
        if employee_id:
            rosters = rosters.filter(employee_id=employee_id)

        # Preload shift types map
        st_map = {t.code: t for t in ShiftType.objects.all()}

        data = []
        for r in rosters:
            st = r.shift_type_ref or st_map.get(r.shift_type)
            data.append({
                'id': r.id,
                'employee_id': r.employee.id,
                'employee_name': r.employee.full_name,
                'employee_code': r.employee.employee_code,
                'department_name': r.employee.department.name if r.employee.department else 'General',
                'date': r.date.strftime('%Y-%m-%d'),
                'shift_type': r.shift_type,
                'shift_name': st.name if st else r.shift_type,
                'start_time': st.start_time.strftime('%H:%M') if st and st.start_time else '',
                'end_time': st.end_time.strftime('%H:%M') if st and st.end_time else '',
                'color': st.color if st else '#3b82f6',
                'bg_color': st.bg_color if st else 'rgba(59, 130, 246, 0.15)',
                'notes': r.notes or '',
                'assigned_by_name': r.assigned_by.full_name if r.assigned_by else 'System'
            })

        return Response(data)

    @transaction.atomic
    def post(self, request):
        user = request.user
        if user.role not in ['ADMIN', 'DEPT_HEAD'] and not user.is_superuser:
            return Response({'error': 'Unauthorized'}, status=status.HTTP_403_FORBIDDEN)

        data = request.data
        employee_ids = data.get('employee_ids', [])
        if data.get('employee_id'):
            employee_ids.append(data.get('employee_id'))

        dates = data.get('dates', [])
        if data.get('date'):
            dates.append(data.get('date'))

        shift_code = data.get('shift_type', 'GENERAL')
        notes = data.get('notes', '')

        if not employee_ids or not dates:
            return Response({'error': 'Please provide employee_ids and dates.'}, status=status.HTTP_400_BAD_REQUEST)

        # Lookup ShiftType
        st_obj = ShiftType.objects.filter(code=shift_code).first()

        assigned_count = 0
        for emp_id in set(employee_ids):
            for d_str in set(dates):
                d_val = parse_date(d_str)
                if not d_val:
                    continue

                obj, created = ShiftRoster.objects.update_or_create(
                    employee_id=emp_id,
                    date=d_val,
                    defaults={
                        'shift_type': shift_code,
                        'shift_type_ref': st_obj,
                        'assigned_by': user,
                        'notes': notes
                    }
                )
                assigned_count += 1

        return Response({
            'message': f'Successfully updated shift assignments ({assigned_count} slots updated).',
            'assigned_count': assigned_count
        }, status=status.HTTP_201_CREATED)


class AutoGenerateRosterView(views.APIView):
    """
    1-Click Auto-Generates monthly/weekly roster based on staff type, rotation patterns & standards.
    """
    permission_classes = [IsAdminOrDeptHead]

    @transaction.atomic
    def post(self, request):
        start_date = parse_date(request.data.get('start_date'))
        end_date = parse_date(request.data.get('end_date'))
        department_id = request.data.get('department')
        default_shift = request.data.get('default_shift', 'GENERAL')
        pattern = request.data.get('pattern', 'STANDARD') # STANDARD, ROTATING_3_SHIFTS

        if not start_date or not end_date:
            return Response({'error': 'start_date and end_date are required.'}, status=status.HTTP_400_BAD_REQUEST)

        employees = User.objects.filter(is_active=True, role__in=['EMPLOYEE', 'DEPT_HEAD'])
        if request.user.role == 'DEPT_HEAD' and request.user.department:
            employees = employees.filter(department=request.user.department)
        if department_id:
            employees = employees.filter(department_id=department_id)

        st_map = {t.code: t for t in ShiftType.objects.all()}

        rotating_shifts = ['MORNING', 'EVENING', 'NIGHT']
        created_count = 0
        curr = start_date
        day_index = 0

        while curr <= end_date:
            weekday = curr.isoweekday() # 1=Mon, 7=Sun
            for emp_idx, emp in enumerate(employees):
                if pattern == 'ROTATING_3_SHIFTS':
                    # Rotate shift every week per employee index
                    shift_idx = ((day_index // 7) + emp_idx) % len(rotating_shifts)
                    base_shift = rotating_shifts[shift_idx]
                else:
                    base_shift = default_shift

                # Factory workers work Mon-Sat (Sun is off)
                # Office workers work Mon-Fri (Sat-Sun off)
                if emp.staff_type == 'FACTORY':
                    s_type = 'OFF' if weekday == 7 else base_shift
                else:
                    s_type = 'OFF' if weekday in [6, 7] else base_shift

                st_obj = st_map.get(s_type)

                ShiftRoster.objects.update_or_create(
                    employee=emp,
                    date=curr,
                    defaults={
                        'shift_type': s_type,
                        'shift_type_ref': st_obj,
                        'assigned_by': request.user,
                        'notes': f'Auto-assigned ({pattern})'
                    }
                )
                created_count += 1

            curr += timedelta(days=1)
            day_index += 1

        return Response({
            'message': f'Successfully generated shift roster for {employees.count()} employees ({created_count} shift slots assigned).',
            'total_shifts': created_count
        }, status=status.HTTP_201_CREATED)


class ShiftRosterDetailView(views.APIView):
    permission_classes = [IsAdminOrDeptHead]

    def delete(self, request, pk):
        try:
            roster = ShiftRoster.objects.get(pk=pk)
        except ShiftRoster.DoesNotExist:
            return Response({'error': 'Shift not found'}, status=status.HTTP_404_NOT_FOUND)
        roster.delete()
        return Response({'message': 'Shift assignment removed.'}, status=status.HTTP_204_NO_CONTENT)
