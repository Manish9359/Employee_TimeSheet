import csv
import io
from rest_framework import viewsets, status, generics, permissions
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.decorators import action
from rest_framework_simplejwt.views import TokenObtainPairView
from django.contrib.auth import get_user_model
from django.forms.models import model_to_dict
from audit.utils import log_action

from .serializers import CustomTokenObtainPairSerializer, UserSerializer
from .permissions import IsAdmin

User = get_user_model()

def get_serializable_dict(instance):
    try:
        d = model_to_dict(instance)
        # Convert non-serializable fields to string
        for k, v in list(d.items()):
            if not isinstance(v, (str, int, float, bool, type(None))):
                d[k] = str(v)
        return d
    except Exception:
        return {}

class CustomTokenObtainPairView(TokenObtainPairView):
    serializer_class = CustomTokenObtainPairSerializer

class ProfileView(generics.RetrieveAPIView):
    serializer_class = UserSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_object(self):
        return self.request.user

class UserViewSet(viewsets.ModelViewSet):
    """
    CRUD viewset for User management. Restricted to Admins.
    """
    queryset = User.objects.all().order_by('-date_joined')
    serializer_class = UserSerializer
    permission_classes = [IsAdmin]

    def perform_create(self, serializer):
        user = serializer.save()
        # Log audit entry
        log_action(
            action="CREATE_USER",
            model_name="User",
            record_id=user.id,
            new_data=get_serializable_dict(user),
            reason="User created by administrator"
        )

    def perform_update(self, serializer):
        old_user = self.get_object()
        previous_data = get_serializable_dict(old_user)
        
        user = serializer.save()
        
        # Log audit entry
        log_action(
            action="UPDATE_USER",
            model_name="User",
            record_id=user.id,
            previous_data=previous_data,
            new_data=get_serializable_dict(user),
            reason="User updated by administrator"
        )

    def perform_destroy(self, instance):
        record_id = instance.id
        username = instance.username
        previous_data = get_serializable_dict(instance)
        
        instance.delete()
        
        # Log audit entry
        log_action(
            action="DELETE_USER",
            model_name="User",
            record_id=record_id,
            previous_data=previous_data,
            reason=f"User {username} deleted by administrator"
        )

    @action(detail=True, methods=['post'], url_path='reset-password')
    def reset_password(self, request, pk=None):
        """
        Custom action to reset user password.
        """
        user = self.get_object()
        new_password = request.data.get("password")
        if not new_password:
            return Response({"error": "Password is required"}, status=status.HTTP_400_BAD_REQUEST)
        
        user.set_password(new_password)
        user.plain_password = new_password
        # If admin resets password, user should be prompted to set password on login
        user.is_first_login = True
        user.save()
        
        log_action(
            action="RESET_PASSWORD",
            model_name="User",
            record_id=user.id,
            reason=f"Password reset for user {user.username} by administrator"
        )
        return Response({"message": "Password reset successfully"}, status=status.HTTP_200_OK)

    @action(detail=False, methods=['post'], url_path='bulk-upload')
    def bulk_upload(self, request):
        """
        Bulk upload users via CSV file or raw CSV text.
        Columns: employee_code, full_name, email, username, role, department_code, staff_type, password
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

        for row_idx, raw_row in enumerate(reader, start=2):
            row = {k.strip().lower().replace(' ', '_'): (v.strip() if v else '') for k, v in raw_row.items() if k}
            
            emp_code = row.get('employee_code') or row.get('code') or row.get('emp_id') or row.get('employee_id')
            full_name = row.get('full_name') or row.get('name')
            email = row.get('email')

            if not emp_code or not full_name or not email:
                errors.append(f"Row {row_idx}: Missing required fields (employee_code, full_name, or email).")
                continue

            username = row.get('username') or emp_code
            role_val = (row.get('role') or 'EMPLOYEE').upper()
            if role_val not in ['EMPLOYEE', 'DEPT_HEAD', 'ADMIN']:
                role_val = 'EMPLOYEE'

            staff_type_val = (row.get('staff_type') or 'OFFICE').upper()
            if 'FACTORY' in staff_type_val:
                staff_type_val = 'FACTORY'
            else:
                staff_type_val = 'OFFICE'

            dept_code = (row.get('department_code') or row.get('department') or row.get('dept') or '').upper()
            dept_obj = all_depts.get(dept_code) or all_depts_by_name.get(dept_code.lower())

            pwd = row.get('password') or emp_code

            monthly_ctc_str = row.get('monthly_ctc') or row.get('ctc') or row.get('salary') or row.get('gross_salary') or '0.00'
            hourly_rate_str = row.get('hourly_rate') or row.get('rate') or row.get('cost_rate') or '0.00'
            billing_rate_str = row.get('billing_rate') or row.get('client_rate') or '0.00'
            
            try:
                monthly_ctc_val = float(monthly_ctc_str)
            except ValueError:
                monthly_ctc_val = 0.00

            try:
                hourly_rate_val = float(hourly_rate_str)
            except ValueError:
                hourly_rate_val = 0.00

            try:
                billing_rate_val = float(billing_rate_str)
            except ValueError:
                billing_rate_val = 0.00

            # If CTC is provided and hourly_rate is not explicitly given, auto-derive
            from .models import CostFormula
            from .formula_engine import calculate_user_rates
            default_formula = CostFormula.objects.filter(is_default=True).first()

            try:
                user_obj = User.objects.filter(employee_code=emp_code).first()
                if not user_obj:
                    user_obj = User.objects.filter(username=username).first()

                if user_obj:
                    user_obj.full_name = full_name
                    user_obj.email = email
                    user_obj.role = role_val
                    user_obj.staff_type = staff_type_val
                    if monthly_ctc_val > 0:
                        user_obj.monthly_ctc = monthly_ctc_val
                    
                    if hourly_rate_val > 0:
                        user_obj.hourly_rate = hourly_rate_val
                    elif monthly_ctc_val > 0 and default_formula:
                        calc_h, calc_b = calculate_user_rates(user_obj, default_formula)
                        user_obj.hourly_rate = calc_h
                        user_obj.billing_rate = calc_b
                        user_obj.applied_formula = default_formula

                    if billing_rate_val > 0:
                        user_obj.billing_rate = billing_rate_val
                    if dept_obj:
                        user_obj.department = dept_obj
                    if row.get('password'):
                        user_obj.set_password(pwd)
                        user_obj.plain_password = pwd
                    user_obj.save()
                    updated_count += 1
                else:
                    new_user = User(
                        employee_code=emp_code,
                        username=username,
                        full_name=full_name,
                        email=email,
                        role=role_val,
                        staff_type=staff_type_val,
                        department=dept_obj,
                        monthly_ctc=monthly_ctc_val,
                        hourly_rate=hourly_rate_val,
                        billing_rate=billing_rate_val,
                        is_first_login=True,
                        plain_password=pwd
                    )
                    if hourly_rate_val == 0 and monthly_ctc_val > 0 and default_formula:
                        calc_h, calc_b = calculate_user_rates(new_user, default_formula)
                        new_user.hourly_rate = calc_h
                        new_user.billing_rate = calc_b
                        new_user.applied_formula = default_formula

                    new_user.set_password(pwd)
                    new_user.save()
                    created_count += 1
            except Exception as e:
                errors.append(f"Row {row_idx} ({emp_code}): {str(e)}")

        log_action(
            action="BULK_IMPORT_USERS",
            model_name="User",
            record_id=0,
            reason=f"Bulk imported {created_count} new users, updated {updated_count} users."
        )

        return Response({
            "message": f"Successfully processed CSV: {created_count} created, {updated_count} updated.",
            "created_count": created_count,
            "updated_count": updated_count,
            "errors": errors
        }, status=status.HTTP_200_OK)

class ChangePasswordView(APIView):
    """
    Allows authenticated users to change their password (required on first login).
    """
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        user = request.user
        current_password = request.data.get('current_password', '')
        new_password = request.data.get('new_password', '')
        confirm_password = request.data.get('confirm_password', '')

        if not current_password or not new_password or not confirm_password:
            return Response(
                {"error": "Current password, new password, and confirmation are all required."},
                status=status.HTTP_400_BAD_REQUEST
            )

        if not user.check_password(current_password):
            return Response(
                {"error": "Current password is incorrect."},
                status=status.HTTP_400_BAD_REQUEST
            )

        if new_password != confirm_password:
            return Response(
                {"error": "New password and confirm password do not match."},
                status=status.HTTP_400_BAD_REQUEST
            )

        if len(new_password) < 4:
            return Response(
                {"error": "New password must be at least 4 characters long."},
                status=status.HTTP_400_BAD_REQUEST
            )

        if current_password == new_password:
            return Response(
                {"error": "New password cannot be the same as your current password."},
                status=status.HTTP_400_BAD_REQUEST
            )

        user.set_password(new_password)
        user.plain_password = new_password
        user.is_first_login = False
        user.save()

        log_action(
            action="CHANGE_PASSWORD",
            model_name="User",
            record_id=user.id,
            reason=f"User {user.username} successfully updated their password."
        )

        return Response({
            "message": "Password changed successfully.",
            "is_first_login": False,
            "user": {
                'id': user.id,
                'username': user.username,
                'email': user.email,
                'full_name': user.full_name,
                'employee_code': user.employee_code,
                'role': user.role,
                'department_id': user.department.id if user.department else None,
                'department_code': user.department.code if user.department else None,
                'department_name': user.department.name if user.department else None,
                'is_first_login': False,
            }
        }, status=status.HTTP_200_OK)
