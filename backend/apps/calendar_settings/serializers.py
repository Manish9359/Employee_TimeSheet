from rest_framework import serializers
from .models import Holiday, SystemSettings, DateControl

class HolidaySerializer(serializers.ModelSerializer):
    class Meta:
        model = Holiday
        fields = '__all__'

class SystemSettingsSerializer(serializers.ModelSerializer):
    class Meta:
        model = SystemSettings
        fields = '__all__'

class DateControlSerializer(serializers.ModelSerializer):
    employee_name = serializers.CharField(source='employee.full_name', read_only=True)
    employee_code = serializers.CharField(source='employee.employee_code', read_only=True)
    department_name = serializers.CharField(source='department.name', read_only=True)
    reopened_by_name = serializers.CharField(source='reopened_by.full_name', read_only=True)

    class Meta:
        model = DateControl
        fields = [
            'id', 'date', 'employee', 'employee_name', 'employee_code',
            'department', 'department_name', 'is_reopened', 'reopened_by',
            'reopened_by_name', 'reopened_at', 'reason'
        ]
        read_only_fields = ['is_reopened', 'reopened_by', 'reopened_at']
