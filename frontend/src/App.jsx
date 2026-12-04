import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { CompanyProvider } from './context/CompanyContext';
import { ThemeProvider } from './context/ThemeContext';
import ProtectedRoute from './components/ProtectedRoute';
import DashboardLayout from './components/Layout/DashboardLayout';

// Page Imports
import Login from './pages/Login/Login';
import EmployeeDashboard from './pages/Dashboards/EmployeeDashboard';
import DepartmentDashboard from './pages/Dashboards/DepartmentDashboard';
import AdminDashboard from './pages/Dashboards/AdminDashboard';
import TimesheetGrid from './pages/MyTimesheets/TimesheetGrid';
import ReportsDashboard from './pages/Reports/ReportsDashboard';
import Holidays from './pages/Admin/Holidays';
import UsersControl from './pages/Admin/Users';
import DepartmentsControl from './pages/Admin/Departments';
import SOProjectsControl from './pages/Admin/SOProjects';
import SOAssignmentsControl from './pages/Admin/SOAssignments';
import TimesheetControl from './pages/Admin/TimesheetControl';
import DateControl from './pages/Admin/DateControl';
import AuditLogs from './pages/Admin/AuditLogs';
import SystemSettingsControl from './pages/Admin/Settings';
import BulkUpload from './pages/Admin/BulkUpload';
import CostFormulas from './pages/Admin/CostFormulas';
import PayrollDashboard from './pages/Payroll/PayrollDashboard';
import ProjectProfitability from './pages/Projects/ProjectProfitability';
import BulkTimesheetUpload from './pages/Timesheets/BulkTimesheetUpload';
import ShiftRoster from './pages/Admin/ShiftRoster';

function App() {
  return (
    <Router>
      <ThemeProvider>
        <CompanyProvider>
          <AuthProvider>
            <Routes>
            {/* Public Login Route */}
            <Route path="/login" element={<Login />} />

          {/* Secure Route Scopes */}
          
          {/* Employee Routes */}
          <Route path="/employee/dashboard" element={
            <ProtectedRoute allowedRoles={['EMPLOYEE']}>
              <DashboardLayout>
                <EmployeeDashboard />
              </DashboardLayout>
            </ProtectedRoute>
          } />

          {/* Department Head Routes */}
          <Route path="/dept-head/dashboard" element={
            <ProtectedRoute allowedRoles={['DEPT_HEAD']}>
              <DashboardLayout>
                <DepartmentDashboard />
              </DashboardLayout>
            </ProtectedRoute>
          } />
          
          <Route path="/dept-head/approvals" element={
            <ProtectedRoute allowedRoles={['DEPT_HEAD']}>
              <DashboardLayout>
                <DepartmentDashboard />
              </DashboardLayout>
            </ProtectedRoute>
          } />

          <Route path="/dept-head/timesheets" element={
            <ProtectedRoute allowedRoles={['DEPT_HEAD']}>
              <DashboardLayout>
                <DepartmentDashboard />
              </DashboardLayout>
            </ProtectedRoute>
          } />

          <Route path="/dept-head/reports" element={
            <ProtectedRoute allowedRoles={['DEPT_HEAD']}>
              <DashboardLayout>
                <ReportsDashboard />
              </DashboardLayout>
            </ProtectedRoute>
          } />

          <Route path="/dept-head/profitability" element={
            <ProtectedRoute allowedRoles={['DEPT_HEAD']}>
              <DashboardLayout>
                <ProjectProfitability />
              </DashboardLayout>
            </ProtectedRoute>
          } />

          <Route path="/dept-head/payroll" element={
            <ProtectedRoute allowedRoles={['DEPT_HEAD']}>
              <DashboardLayout>
                <PayrollDashboard />
              </DashboardLayout>
            </ProtectedRoute>
          } />

          <Route path="/dept-head/shift-roster" element={
            <ProtectedRoute allowedRoles={['DEPT_HEAD']}>
              <DashboardLayout>
                <ShiftRoster />
              </DashboardLayout>
            </ProtectedRoute>
          } />

          <Route path="/dept-head/bulk-timesheets" element={
            <ProtectedRoute allowedRoles={['DEPT_HEAD']}>
              <DashboardLayout>
                <BulkTimesheetUpload />
              </DashboardLayout>
            </ProtectedRoute>
          } />

          {/* Shared Timesheet Submission & Holiday Calendar */}
          <Route path="/my-timesheets" element={
            <ProtectedRoute allowedRoles={['EMPLOYEE', 'DEPT_HEAD']}>
              <DashboardLayout>
                <TimesheetGrid />
              </DashboardLayout>
            </ProtectedRoute>
          } />

          <Route path="/holidays" element={
            <ProtectedRoute>
              <DashboardLayout>
                <Holidays />
              </DashboardLayout>
            </ProtectedRoute>
          } />

          {/* Administrator Settings & Overrides Control console */}
          <Route path="/admin/dashboard" element={
            <ProtectedRoute allowedRoles={['ADMIN']}>
              <DashboardLayout>
                <AdminDashboard />
              </DashboardLayout>
            </ProtectedRoute>
          } />

          <Route path="/admin/payroll" element={
            <ProtectedRoute allowedRoles={['ADMIN']}>
              <DashboardLayout>
                <PayrollDashboard />
              </DashboardLayout>
            </ProtectedRoute>
          } />

          <Route path="/admin/profitability" element={
            <ProtectedRoute allowedRoles={['ADMIN']}>
              <DashboardLayout>
                <ProjectProfitability />
              </DashboardLayout>
            </ProtectedRoute>
          } />

          <Route path="/admin/shift-roster" element={
            <ProtectedRoute allowedRoles={['ADMIN']}>
              <DashboardLayout>
                <ShiftRoster />
              </DashboardLayout>
            </ProtectedRoute>
          } />

          <Route path="/admin/bulk-timesheets" element={
            <ProtectedRoute allowedRoles={['ADMIN']}>
              <DashboardLayout>
                <BulkTimesheetUpload />
              </DashboardLayout>
            </ProtectedRoute>
          } />

          <Route path="/admin/users" element={
            <ProtectedRoute allowedRoles={['ADMIN']}>
              <DashboardLayout>
                <UsersControl />
              </DashboardLayout>
            </ProtectedRoute>
          } />

          <Route path="/admin/departments" element={
            <ProtectedRoute allowedRoles={['ADMIN']}>
              <DashboardLayout>
                <DepartmentsControl />
              </DashboardLayout>
            </ProtectedRoute>
          } />

          <Route path="/admin/so-projects" element={
            <ProtectedRoute allowedRoles={['ADMIN']}>
              <DashboardLayout>
                <SOProjectsControl />
              </DashboardLayout>
            </ProtectedRoute>
          } />

          <Route path="/admin/so-assignments" element={
            <ProtectedRoute allowedRoles={['ADMIN']}>
              <DashboardLayout>
                <SOAssignmentsControl />
              </DashboardLayout>
            </ProtectedRoute>
          } />

          <Route path="/admin/upload" element={
            <ProtectedRoute allowedRoles={['ADMIN']}>
              <DashboardLayout>
                <BulkUpload />
              </DashboardLayout>
            </ProtectedRoute>
          } />

          <Route path="/admin/timesheet-control" element={
            <ProtectedRoute allowedRoles={['ADMIN']}>
              <DashboardLayout>
                <TimesheetControl />
              </DashboardLayout>
            </ProtectedRoute>
          } />

          <Route path="/admin/date-control" element={
            <ProtectedRoute allowedRoles={['ADMIN']}>
              <DashboardLayout>
                <DateControl />
              </DashboardLayout>
            </ProtectedRoute>
          } />

          <Route path="/admin/holidays" element={
            <ProtectedRoute allowedRoles={['ADMIN']}>
              <DashboardLayout>
                <Holidays />
              </DashboardLayout>
            </ProtectedRoute>
          } />

          <Route path="/admin/reports" element={
            <ProtectedRoute allowedRoles={['ADMIN']}>
              <DashboardLayout>
                <ReportsDashboard />
              </DashboardLayout>
            </ProtectedRoute>
          } />

          <Route path="/admin/audit-logs" element={
            <ProtectedRoute allowedRoles={['ADMIN']}>
              <DashboardLayout>
                <AuditLogs />
              </DashboardLayout>
            </ProtectedRoute>
          } />

          <Route path="/admin/settings" element={
            <ProtectedRoute allowedRoles={['ADMIN']}>
              <DashboardLayout>
                <SystemSettingsControl />
              </DashboardLayout>
            </ProtectedRoute>
          } />

          <Route path="/admin/cost-formulas" element={
            <ProtectedRoute allowedRoles={['ADMIN']}>
              <DashboardLayout>
                <CostFormulas />
              </DashboardLayout>
            </ProtectedRoute>
          } />

          {/* Root Fallback Redirection */}
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
        </AuthProvider>
      </CompanyProvider>
    </ThemeProvider>
  </Router>
  );
}

export default App;
