from rest_framework import serializers
from .models import SOProject, UserSOAssignment

class SOProjectSerializer(serializers.ModelSerializer):
    department_name = serializers.CharField(source='department.name', read_only=True)
    department_code = serializers.CharField(source='department.code', read_only=True)
    created_by_name = serializers.CharField(source='created_by.full_name', read_only=True)
    updated_by_name = serializers.CharField(source='updated_by.full_name', read_only=True)

    class Meta:
        model = SOProject
        fields = [
            'id', 'so_number', 'client_name', 'project_name', 'description',
            'department', 'department_name', 'department_code', 'start_date', 'end_date',
            'status', 'budget_amount', 'budget_hours',
            'created_by', 'created_by_name', 'created_at',
            'updated_by', 'updated_by_name', 'updated_at'
        ]
        read_only_fields = ['created_by', 'updated_by']

class UserSOAssignmentSerializer(serializers.ModelSerializer):
    user_name = serializers.CharField(source='user.full_name', read_only=True)
    user_email = serializers.CharField(source='user.email', read_only=True)
    employee_code = serializers.CharField(source='user.employee_code', read_only=True)
    so_number = serializers.CharField(source='so_project.so_number', read_only=True)
    client_name = serializers.CharField(source='so_project.client_name', read_only=True)
    project_name = serializers.CharField(source='so_project.project_name', read_only=True)
    assigned_by_name = serializers.CharField(source='assigned_by.full_name', read_only=True)

    class Meta:
        model = UserSOAssignment
        fields = [
            'id', 'user', 'user_name', 'user_email', 'employee_code',
            'so_project', 'so_number', 'client_name', 'project_name',
            'valid_from', 'valid_until', 'status', 'assigned_by',
            'assigned_by_name', 'created_at'
        ]
        read_only_fields = ['assigned_by']

    def validate(self, attrs):
        valid_from = attrs.get('valid_from')
        valid_until = attrs.get('valid_until')
        so_project = attrs.get('so_project')

        if valid_from > valid_until:
            raise serializers.ValidationError("Valid From date cannot be after Valid Until date.")

        if so_project:
            # Check range matches SO project range
            if valid_from < so_project.start_date or valid_until > so_project.end_date:
                raise serializers.ValidationError(
                    f"Assignment range must fall within the project validity period: "
                    f"{so_project.start_date.strftime('%d-%b-%Y')} to {so_project.end_date.strftime('%d-%b-%Y')}."
                )

        return attrs
