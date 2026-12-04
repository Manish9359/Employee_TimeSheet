import os
import sys
import getpass
import django
from datetime import date

# Set up Django environment
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
django.setup()

from django.contrib.auth import get_user_model
from departments.models import Department
from projects.models import SOProject, UserSOAssignment
from calendar_settings.models import SystemSettings, Holiday

User = get_user_model()


def seed():
    print("Seeding database...")

    # ============================================================
    # 1. SYSTEM SETTINGS
    # ============================================================
    settings, created = SystemSettings.objects.get_or_create(id=1)

    if created:
        print("Created default system settings.")
    else:
        print("System settings already exist.")

    # ============================================================
    # 2. DEPARTMENTS - 10
    # ============================================================
    department_data = [
        ("IT", "IT Department"),
        ("HR", "Human Resources"),
        ("FIN", "Finance"),
        ("SALES", "Sales Department"),
        ("MKT", "Marketing Department"),
        ("OPS", "Operations Department"),
        ("QA", "Quality Assurance"),
        ("ADMIN", "Administration Department"),
        ("SUPPORT", "Customer Support"),
        ("RND", "Research and Development"),
    ]

    departments = {}

    for code, name in department_data:
        dept, created = Department.objects.get_or_create(
            code=code,
            defaults={
                "name": name
            }
        )

        departments[code] = dept

        if created:
            print(f"Created department: {code} - {name}")
        else:
            print(f"Department already exists: {code}")

    print(f"\nTotal departments: {len(departments)}")

    # ============================================================
    # 3. ADMIN USER
    # ============================================================
    admin_user, created = User.objects.get_or_create(
        username="admin",
        defaults={
            "email": "admin@organization.com",
            "employee_code": "ADM001",
            "full_name": "System Admin",
            "role": "ADMIN",
            "is_staff": True,
            "is_superuser": True,
        }
    )

    admin_password = os.environ.get("SEED_ADMIN_PASSWORD")
    if not admin_password:
        admin_password = getpass.getpass("Enter password for seeded admin user: ")
    if not admin_password:
        raise ValueError("Admin password cannot be empty.")

    admin_user.is_first_login = False
    admin_user.plain_password = ""
    admin_user.set_password(admin_password)
    admin_user.save()
    if created:
        print("Created admin user.")
    else:
        print("Admin user already exists.")

    # ============================================================
    # 4. CREATE 10 DEPARTMENT HEADS
    # ============================================================
    department_heads = []

    for index, (code, name) in enumerate(department_data, start=1):
        dept = departments[code]

        employee_code = f"MGR{index:03d}"
        username = employee_code
        email = f"{employee_code.lower()}@organization.com"
        full_name = f"{code} Department Head"

        # Office vs Factory Staff Assignment:
        # Operations, Quality Assurance, and Support default to Factory Staff (Sun Off Only)
        # IT, HR, Finance, Sales, Marketing, Admin, R&D default to Office Staff (Sat & Sun Off)
        staff_type = 'FACTORY' if code in ['OPS', 'QA', 'SUPPORT'] else 'OFFICE'

        mgr_user, created = User.objects.update_or_create(
            employee_code=employee_code,
            defaults={
                "username": username,
                "email": email,
                "full_name": full_name,
                "role": "DEPT_HEAD",
                "staff_type": staff_type,
                "department": dept,
                "is_first_login": True,
                "plain_password": employee_code,
            },
        )

        mgr_user.username = username
        mgr_user.staff_type = staff_type
        mgr_user.set_password(employee_code)
        mgr_user.plain_password = employee_code
        mgr_user.is_first_login = True
        mgr_user.save()

        if created:
            print(f"Created department head: {username} ({employee_code}) -> {code} [{staff_type}]")
        else:
            print(f"Updated department head: {username} ({employee_code}) [{staff_type}]")

        # Assign department head
        if dept.department_head != mgr_user:
            dept.department_head = mgr_user
            dept.save()

        department_heads.append(mgr_user)

    print(f"\nTotal department heads: {len(department_heads)}")

    # ============================================================
    # 5. CREATE 90 EMPLOYEES
    #    10 heads + 90 employees = 100 users
    # ============================================================
    employees = []

    for index in range(1, 91):
        employee_code = f"EMP{index:03d}"
        username = employee_code
        email = f"{employee_code.lower()}@organization.com"
        full_name = f"Employee {index:03d}"

        # Distribute employees evenly across departments
        dept_index = (index - 1) % len(department_data)
        department_code = department_data[dept_index][0]
        dept = departments[department_code]
        staff_type = 'FACTORY' if department_code in ['OPS', 'QA', 'SUPPORT'] else 'OFFICE'

        emp_user, created = User.objects.update_or_create(
            employee_code=employee_code,
            defaults={
                "username": username,
                "email": email,
                "full_name": full_name,
                "role": "EMPLOYEE",
                "staff_type": staff_type,
                "department": dept,
                "is_first_login": True,
                "plain_password": employee_code,
            },
        )

        emp_user.username = username
        emp_user.staff_type = staff_type
        emp_user.set_password(employee_code)
        emp_user.plain_password = employee_code
        emp_user.is_first_login = True
        emp_user.save()

        if created:
            print(f"Created employee: {username} ({employee_code}) -> {department_code} [{staff_type}]")
        else:
            print(f"Updated employee: {username} ({employee_code}) -> {department_code} [{staff_type}]")

        employees.append(emp_user)

    print(f"\nTotal employees created/available: {len(employees)}")

    # ============================================================
    # 6. SO PROJECTS - 50
    # ============================================================
    projects = []

    for index in range(1, 51):
        so_number = f"SO{10000 + index:05d}"

        # Distribute projects across departments
        dept_index = (index - 1) % len(department_data)
        department_code = department_data[dept_index][0]
        dept = departments[department_code]

        project_names = [
            "Software Development",
            "Client Support",
            "Maintenance",
            "System Upgrade",
            "Infrastructure",
            "Consulting",
            "Implementation",
            "Application Support",
            "Data Migration",
            "Testing",
        ]

        project_name = (
            f"{project_names[(index - 1) % len(project_names)]} "
            f"Project {index}"
        )

        client_name = f"Client Corporation {index:03d}"

        so_project, created = SOProject.objects.get_or_create(
            so_number=so_number,
            defaults={
                "client_name": client_name,
                "project_name": project_name,
                "description": (
                    f"Sample project {index} for "
                    f"{department_code} department."
                ),
                "department": dept,
                "start_date": date(2026, 8, 1),
                "end_date": date(2026, 8, 31),
                "status": "ACTIVE",
                "created_by": admin_user,
            }
        )

        if created:
            print(
                f"Created project: "
                f"{so_number} -> {department_code}"
            )

        projects.append(so_project)

    print(f"\nTotal SO projects: {len(projects)}")

    # ============================================================
    # 7. USER-SO ASSIGNMENTS
    # ============================================================
    #
    # Assign each employee to multiple projects.
    # We make sure employees are primarily assigned to
    # projects belonging to their department.
    #
    # Each employee gets 2 projects where possible.
    # ============================================================

    assignment_count = 0

    for employee in employees:
        # Get projects belonging to the employee's department
        employee_projects = [project for project in projects if project.department_id == employee.department_id]
        # Fallback to all projects if none found for the department
        if not employee_projects:
            employee_projects = projects
        # Assign employee to each project in the determined list
        for project in employee_projects:
            _, created = UserSOAssignment.objects.get_or_create(
                user=employee,
                so_project=project,
                defaults={
                    "valid_from": date(2026, 8, 1),
                    "valid_until": date(2026, 8, 31),
                    "status": "ACTIVE",
                    "assigned_by": admin_user,
                },
            )
            if created:
                assignment_count += 1

    print(
        f"\nCreated {assignment_count} user-project assignments."
    )

    # Detailed assignment list per employee (formatted)
    print("\nAssignment Details:")
    for emp in employees:
        assigned_projects = UserSOAssignment.objects.filter(user=emp).select_related('so_project')
        proj_list = ", ".join([ap.so_project.so_number for ap in assigned_projects])
        print(f"  {emp.username} ({emp.employee_code}) -> [{proj_list}]")

    # ============================================================
    # 8. HOLIDAYS
    # ============================================================
    holiday, created = Holiday.objects.get_or_create(
        date=date(2026, 8, 15),
        defaults={
            "name": "Independence Day",
            "description": "National Holiday",
        }
    )

    if created:
        print("Created Independence Day Holiday.")
    else:
        print("Independence Day Holiday already exists.")

    # ============================================================
    # 9. SUMMARY
    # ============================================================
    print("\n" + "=" * 60)
    print("DATABASE SEEDING COMPLETED")
    print("=" * 60)

    print(f"Departments       : {len(departments)}")
    print(f"Department Heads  : {len(department_heads)}")
    print(f"Employees         : {len(employees)}")
    print(
        f"Total Users       : "
        f"{1 + len(department_heads) + len(employees)}"
    )
    print(f"SO Projects       : {len(projects)}")
    print(f"Assignments       : {assignment_count}")
    print("=" * 60)

    print("\nSeeded admin user password was set from SEED_ADMIN_PASSWORD or prompt.")
    print("Department heads and employees use their employee code as their initial first-login password.")
    print("\nDepartment Heads:")

    for head in department_heads:
        print(
            f"  {head.username} | "
            f"{head.employee_code} | "
            f"{head.department.code}"
        )

    print("\nExample Employees:")
    for employee in employees[:10]:
        print(
            f"  {employee.username} | "
            f"{employee.employee_code} | "
            f"{employee.department.code}"
        )


if __name__ == "__main__":
    seed()
