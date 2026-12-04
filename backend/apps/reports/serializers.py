from rest_framework import serializers
from .models import CustomReportTemplate

class CustomReportTemplateSerializer(serializers.ModelSerializer):
    created_by_name = serializers.CharField(source='created_by.full_name', read_only=True)

    class Meta:
        model = CustomReportTemplate
        fields = [
            'id',
            'name',
            'description',
            'primary_entity',
            'selected_columns',
            'filters',
            'group_by',
            'sort_by',
            'created_by',
            'created_by_name',
            'is_public',
            'created_at',
            'updated_at'
        ]
        read_only_fields = ['id', 'created_by', 'created_at', 'updated_at']
