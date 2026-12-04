from rest_framework import permissions

class IsAdmin(permissions.BasePermission):
    """
    Allows access only to Admin users.
    """
    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and (request.user.role == 'ADMIN' or request.user.is_superuser))

class IsDepartmentHead(permissions.BasePermission):
    """
    Allows access only to Department Head users.
    """
    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and request.user.role == 'DEPT_HEAD')

class IsEmployee(permissions.BasePermission):
    """
    Allows access only to Employee users.
    """
    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and request.user.role == 'EMPLOYEE')

class IsDepartmentHeadOrAdmin(permissions.BasePermission):
    """
    Allows access to either Admin or Department Head.
    """
    def has_permission(self, request, view):
        if not (request.user and request.user.is_authenticated):
            return False
        return request.user.role in ['ADMIN', 'DEPT_HEAD'] or request.user.is_superuser

class IsEmployeeOrAdmin(permissions.BasePermission):
    """
    Allows access to either Admin or Employee.
    """
    def has_permission(self, request, view):
        if not (request.user and request.user.is_authenticated):
            return False
        return request.user.role in ['ADMIN', 'EMPLOYEE'] or request.user.is_superuser
