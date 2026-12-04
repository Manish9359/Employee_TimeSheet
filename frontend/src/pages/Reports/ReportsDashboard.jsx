import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useCompany } from '../../context/CompanyContext';
import api from '../../services/api';
import SlideDrawer from '../../components/Common/SlideDrawer';
import { 
  FileText, 
  Download, 
  Printer, 
  Search, 
  Calendar, 
  FileSpreadsheet, 
  BellRing, 
  Building2,
  Users,
  ChevronDown,
  ChevronUp,
  DollarSign,
  TrendingUp,
  Clock,
  CheckCircle2,
  AlertCircle,
  Briefcase,
  Layers,
  XCircle,
  HelpCircle,
  ShieldCheck,
  Sliders,
  Sparkles,
  Plus,
  Save,
  Trash2,
  Bookmark,
  Check,
  Filter,
  Columns
} from 'lucide-react';

const CATEGORY_ICONS = {
  'Employee': Users,
  'Timesheet': Clock,
  'Project & Client': Briefcase,
  'Financials': DollarSign,
};

const ReportsDashboard = () => {
  const { user } = useAuth();
  const { company } = useCompany();

  // Report Selection
  // employee, employee-summary, department-summary, so-client, missing, reopened, rejections, admin-modifications, project-costing, custom-builder
  const [reportType, setReportType] = useState('custom-builder');
  
  // Filters state
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [selectedDept, setSelectedDept] = useState('');
  const [selectedEmp, setSelectedEmp] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [selectedSO, setSelectedSO] = useState('');
  const [selectedStaffType, setSelectedStaffType] = useState('');
  const [minHours, setMinHours] = useState('');

  // Dropdown lists
  const [departments, setDepartments] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [projects, setProjects] = useState([]);

  // Data results
  const [reportData, setReportData] = useState([]);
  const [expandedProjects, setExpandedProjects] = useState({});
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });
  const [nudging, setNudging] = useState(false);

  // Custom Report Builder States
  const [availableColumns, setAvailableColumns] = useState([]);
  const [groupingOptions, setGroupingOptions] = useState([]);
  const [selectedColumns, setSelectedColumns] = useState([
    'employee_name', 'employee_code', 'department_name', 'date', 
    'so_number', 'client_name', 'project_name', 'total_hours', 
    'hourly_rate', 'total_cost', 'total_billable', 'status'
  ]);
  const [groupBy, setGroupBy] = useState('none');
  const [customTemplates, setCustomTemplates] = useState([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  
  // Save Template Drawer / Modal
  const [showSaveTemplateDrawer, setShowSaveTemplateDrawer] = useState(false);
  const [templateName, setTemplateName] = useState('');
  const [templateDescription, setTemplateDescription] = useState('');
  const [templateIsPublic, setTemplateIsPublic] = useState(true);
  const [savingTemplate, setSavingTemplate] = useState(false);

  // Initialize dates to current month range
  useEffect(() => {
    const today = new Date();
    const y = today.getFullYear();
    const m = String(today.getMonth() + 1).padStart(2, '0');
    setDateFrom(`${y}-${m}-01`);
    
    const lastDay = new Date(y, today.getMonth() + 1, 0).getDate();
    setDateTo(`${y}-${m}-${lastDay}`);
  }, []);

  // Load dropdown selectors and custom report metadata
  useEffect(() => {
    const loadSelectorsAndMetadata = async () => {
      try {
        const [deptRes, empRes, projRes, colRes, tmplRes] = await Promise.all([
          api.get('/departments/'),
          api.get('/users/'),
          api.get('/so-projects/'),
          api.get('/reports/custom-builder/columns/'),
          api.get('/reports/custom-templates/')
        ]);

        if (deptRes.ok) {
          const depts = await deptRes.json();
          if (user?.role === 'DEPT_HEAD') {
            setDepartments(depts.filter(d => d.id === user.department_id || d.id === user.department));
          } else {
            setDepartments(depts);
          }
        }
        
        if (empRes.ok) {
          const users = await empRes.json();
          if (user?.role === 'EMPLOYEE') {
            setEmployees(users.filter(u => u.id === user.id));
          } else if (user?.role === 'DEPT_HEAD') {
            setEmployees(users.filter(u => u.department === user.department_id || u.department === user.department));
          } else {
            setEmployees(users);
          }
        }

        if (projRes.ok) {
          const projs = await projRes.json();
          if (user?.role === 'DEPT_HEAD') {
            setProjects(projs.filter(p => p.department === user.department_id || p.department === user.department));
          } else {
            setProjects(projs);
          }
        }

        if (colRes.ok) {
          const colData = await colRes.json();
          setAvailableColumns(colData.columns || []);
          setGroupingOptions(colData.grouping_options || []);
        }

        if (tmplRes.ok) {
          const tmplData = await tmplRes.json();
          setCustomTemplates(tmplData);
        }
      } catch (err) {
        console.error("Failed to load reporting filter options", err);
      }
    };

    if (user) {
      loadSelectorsAndMetadata();
    }
  }, [user]);

  // Construct query string for standard reports
  const getQueryString = (exportType = '') => {
    const params = new URLSearchParams();
    if (dateFrom) params.append('date_from', dateFrom);
    if (dateTo) params.append('date_to', dateTo);
    if (selectedDept) params.append('department', selectedDept);
    if (selectedEmp) params.append('employee', selectedEmp);
    if (selectedStatus) params.append('status', selectedStatus);
    if (selectedSO) params.append('so_project', selectedSO);
    if (exportType) params.append('export', exportType);
    return params.toString();
  };

  const handleApplyFilters = async (targetType = reportType) => {
    setLoading(true);
    setFeedback({ type: '', message: '' });
    
    // Custom Builder execution
    if (targetType === 'custom-builder') {
      try {
        const payload = {
          selected_columns: selectedColumns,
          group_by: groupBy,
          filters: {
            date_from: dateFrom,
            date_to: dateTo,
            department: selectedDept ? parseInt(selectedDept) : null,
            employee: selectedEmp ? parseInt(selectedEmp) : null,
            so_project: selectedSO ? parseInt(selectedSO) : null,
            status: selectedStatus || null,
            staff_type: selectedStaffType || null,
            min_hours: minHours ? parseFloat(minHours) : null
          }
        };
        const res = await api.post('/reports/custom-builder/generate/', payload);
        if (res.ok) {
          const data = await res.json();
          setReportData(data);
        } else {
          const err = await res.json();
          setFeedback({ type: 'danger', message: err.error || 'Failed to generate custom report.' });
        }
      } catch (err) {
        setFeedback({ type: 'danger', message: 'Error generating custom report.' });
      } finally {
        setLoading(false);
      }
      return;
    }

    // Validate missing report parameters
    if (targetType === 'missing' && (!dateFrom || !dateTo)) {
      setFeedback({ type: 'danger', message: 'Date From and Date To are required for the Missing Timesheet report.' });
      setLoading(false);
      return;
    }

    try {
      const endpointMap = {
        'employee': '/reports/employee/',
        'employee-summary': '/reports/employee-summary/',
        'department-summary': '/reports/department-summary/',
        'so-client': '/reports/so-client/',
        'missing': '/reports/missing/',
        'reopened': '/reports/reopened/',
        'rejections': '/reports/rejections/',
        'admin-modifications': '/reports/admin-modifications/',
        'project-costing': '/reports/project-costing/'
      };

      const endpoint = endpointMap[targetType] || '/reports/employee/';
      const res = await api.get(`${endpoint}?${getQueryString()}`);
      if (res.ok) {
        const data = await res.json();
        setReportData(data);
      } else {
        const err = await res.json();
        setFeedback({ type: 'danger', message: err.error || err.detail || 'Failed to fetch report data.' });
        setReportData(targetType === 'project-costing' ? { summary: {}, projects: [] } : []);
      }
    } catch (err) {
      setFeedback({ type: 'danger', message: 'Error communicating with report server.' });
      setReportData(targetType === 'project-costing' ? { summary: {}, projects: [] } : []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user && dateFrom && dateTo) {
      handleApplyFilters(reportType);
    }
  }, [reportType]);

  // Column Toggle Handler
  const toggleColumn = (key) => {
    setSelectedColumns(prev => {
      if (prev.includes(key)) {
        if (prev.length <= 1) {
          alert("A custom report must have at least 1 column selected.");
          return prev;
        }
        return prev.filter(k => k !== key);
      } else {
        return [...prev, key];
      }
    });
  };

  const selectAllColumns = () => {
    setSelectedColumns(availableColumns.map(c => c.key));
  };

  const resetDefaultColumns = () => {
    setSelectedColumns([
      'employee_name', 'employee_code', 'department_name', 'date', 
      'so_number', 'client_name', 'project_name', 'total_hours', 
      'hourly_rate', 'total_cost', 'total_billable', 'status'
    ]);
  };

  // Load Saved Custom Template
  const handleSelectTemplate = (tmpl) => {
    setSelectedTemplateId(tmpl.id);
    if (tmpl.selected_columns && tmpl.selected_columns.length > 0) {
      setSelectedColumns(tmpl.selected_columns);
    }
    if (tmpl.group_by) {
      setGroupBy(tmpl.group_by);
    }
    if (tmpl.filters) {
      if (tmpl.filters.department) setSelectedDept(tmpl.filters.department);
      if (tmpl.filters.employee) setSelectedEmp(tmpl.filters.employee);
      if (tmpl.filters.so_project) setSelectedSO(tmpl.filters.so_project);
      if (tmpl.filters.status) setSelectedStatus(tmpl.filters.status);
      if (tmpl.filters.staff_type) setSelectedStaffType(tmpl.filters.staff_type);
    }
    setFeedback({ type: 'success', message: `Loaded report preset: "${tmpl.name}"` });
  };

  // Save Current Config as Template
  const handleSaveTemplate = async (e) => {
    if (e) e.preventDefault();
    if (!templateName.trim()) {
      alert("Please enter a name for the report template.");
      return;
    }

    setSavingTemplate(true);
    try {
      const payload = {
        name: templateName,
        description: templateDescription,
        primary_entity: 'TIMESHEET_ENTRY',
        selected_columns: selectedColumns,
        group_by: groupBy,
        filters: {
          department: selectedDept ? parseInt(selectedDept) : null,
          employee: selectedEmp ? parseInt(selectedEmp) : null,
          so_project: selectedSO ? parseInt(selectedSO) : null,
          status: selectedStatus || null,
          staff_type: selectedStaffType || null,
        },
        is_public: templateIsPublic
      };

      const res = await api.post('/reports/custom-templates/', payload);
      if (res.ok) {
        const saved = await res.json();
        setCustomTemplates(prev => [saved, ...prev]);
        setSelectedTemplateId(saved.id);
        setShowSaveTemplateDrawer(false);
        setFeedback({ type: 'success', message: `Template "${templateName}" saved successfully!` });
        setTemplateName('');
        setTemplateDescription('');
      } else {
        const err = await res.json();
        setFeedback({ type: 'danger', message: JSON.stringify(err) });
      }
    } catch (err) {
      setFeedback({ type: 'danger', message: 'Failed to save report template.' });
    } finally {
      setSavingTemplate(false);
    }
  };

  // Delete Template
  const handleDeleteTemplate = async (id, name, e) => {
    if (e) e.stopPropagation();
    if (!window.confirm(`Are you sure you want to delete template "${name}"?`)) return;

    try {
      const res = await api.delete(`/reports/custom-templates/${id}/`);
      if (res.ok) {
        setCustomTemplates(prev => prev.filter(t => t.id !== id));
        if (selectedTemplateId === id) setSelectedTemplateId('');
        setFeedback({ type: 'success', message: `Template "${name}" deleted.` });
      }
    } catch (err) {
      setFeedback({ type: 'danger', message: 'Failed to delete template.' });
    }
  };

  // Export CSV Handler
  const handleExportCSV = async () => {
    if (reportType === 'custom-builder') {
      try {
        const payload = {
          selected_columns: selectedColumns,
          group_by: groupBy,
          export: 'csv',
          filters: {
            date_from: dateFrom,
            date_to: dateTo,
            department: selectedDept ? parseInt(selectedDept) : null,
            employee: selectedEmp ? parseInt(selectedEmp) : null,
            so_project: selectedSO ? parseInt(selectedSO) : null,
            status: selectedStatus || null,
            staff_type: selectedStaffType || null,
            min_hours: minHours ? parseFloat(minHours) : null
          }
        };
        const res = await api.post('/reports/custom-builder/generate/?export=csv', payload);
        if (res.ok) {
          const blob = await res.blob();
          const url = window.URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `custom_report_${new Date().toISOString().slice(0,10)}.csv`;
          document.body.appendChild(a);
          a.click();
          a.remove();
        }
      } catch (err) {
        alert("Failed to export custom report CSV.");
      }
      return;
    }

    const endpointMap = {
      'employee': '/reports/employee/',
      'employee-summary': '/reports/employee-summary/',
      'department-summary': '/reports/department-summary/',
      'so-client': '/reports/so-client/',
      'missing': '/reports/missing/',
      'reopened': '/reports/reopened/',
      'rejections': '/reports/rejections/',
      'admin-modifications': '/reports/admin-modifications/',
      'project-costing': '/reports/project-costing/'
    };
    
    const endpoint = endpointMap[reportType] || '/reports/employee/';
    const downloadUrl = `/api${endpoint}?${getQueryString('csv')}`;
    window.open(downloadUrl, '_blank');
  };

  const handlePrint = () => {
    window.print();
  };

  const handleNudgeMissing = async () => {
    const list = Array.isArray(reportData) ? reportData : [];
    if (list.length === 0) return;
    const missingRows = list.filter(r => r.missing_days > 0);
    if (missingRows.length === 0) {
      setFeedback({ type: 'warning', message: 'No employees have missing days in this selected period.' });
      return;
    }

    const empIds = missingRows.map(r => r.employee_id).filter(Boolean);
    if (empIds.length === 0) {
      const codes = missingRows.map(r => r.employee_code);
      const matched = employees.filter(e => codes.includes(e.employee_code)).map(e => e.id);
      empIds.push(...matched);
    }

    if (empIds.length === 0) {
      setFeedback({ type: 'warning', message: 'Could not resolve employee IDs for notification.' });
      return;
    }

    setNudging(true);
    setFeedback({ type: '', message: '' });
    try {
      const res = await api.post('/notifications/nudge-missing/', {
        employee_ids: empIds,
        date_from: dateFrom,
        date_to: dateTo
      });
      if (res.ok) {
        const data = await res.json();
        setFeedback({ type: 'success', message: data.message });
      } else {
        const err = await res.json();
        setFeedback({ type: 'danger', message: err.error || 'Failed to send reminders.' });
      }
    } catch (err) {
      setFeedback({ type: 'danger', message: 'Network error occurred.' });
    } finally {
      setNudging(false);
    }
  };

  const toggleProjectExpand = (id) => {
    setExpandedProjects(prev => ({
      ...prev,
      [id]: !prev[id]
    }));
  };

  // Safe records count
  const recordsCount = reportType === 'custom-builder'
    ? (reportData?.rows?.length || 0)
    : reportType === 'project-costing' 
      ? (reportData?.projects?.length || 0)
      : (Array.isArray(reportData) ? reportData.length : 0);

  // Render dynamic summary KPI cards for all report types
  const renderSummaryKpis = () => {
    if (loading) return null;

    if (reportType === 'custom-builder' && reportData?.summary) {
      const s = reportData.summary;
      return (
        <div className="no-print" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
          <div className="stat-card" style={{ padding: '1rem' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Custom Dataset Rows</span>
            <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--primary)' }}>{s.total_records}</div>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{groupBy !== 'none' ? `Grouped by ${groupBy}` : 'Detailed rows'}</span>
          </div>

          <div className="stat-card" style={{ padding: '1rem' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Total Aggregate Hours</span>
            <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--warning)' }}>{s.grand_total_hours?.toFixed(2)} hrs</div>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Avg ₹{s.avg_hourly_cost?.toFixed(2)}/hr</span>
          </div>

          <div className="stat-card" style={{ padding: '1rem' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Total Incurred Cost</span>
            <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--primary)' }}>
              ₹{s.grand_total_cost?.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </div>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Internal payroll expense</span>
          </div>

          <div className="stat-card" style={{ padding: '1rem' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Total Billable Revenue</span>
            <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--success)' }}>
              ₹{s.grand_total_billable?.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </div>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Gross client invoice value</span>
          </div>

          <div className="stat-card" style={{ padding: '1rem' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Gross Profit Margin</span>
            <div style={{ fontSize: '1.35rem', fontWeight: 800, color: s.grand_margin >= 0 ? 'var(--success)' : 'var(--danger)' }}>
              ₹{s.grand_margin?.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </div>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Revenue - Cost</span>
          </div>
        </div>
      );
    }

    if (reportType === 'project-costing' && reportData?.summary) {
      const s = reportData.summary;
      return (
        <div className="no-print" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
          <div className="stat-card" style={{ padding: '1rem' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Total Incurred Cost</span>
            <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--primary)' }}>
              ₹{s.grand_total_cost?.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </div>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Across {s.total_projects} projects</span>
          </div>

          <div className="stat-card" style={{ padding: '1rem' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Total Billable Revenue</span>
            <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--success)' }}>
              ₹{s.grand_total_billable?.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </div>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Gross client billing</span>
          </div>

          <div className="stat-card" style={{ padding: '1rem' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Projected Margin</span>
            <div style={{ fontSize: '1.35rem', fontWeight: 800, color: s.grand_total_margin >= 0 ? 'var(--success)' : 'var(--danger)' }}>
              ₹{s.grand_total_margin?.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </div>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Revenue - Cost</span>
          </div>

          <div className="stat-card" style={{ padding: '1rem' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Approved Hours</span>
            <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--warning)' }}>
              {s.grand_total_hours?.toFixed(2)} hrs
            </div>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Avg ₹{s.average_hourly_rate?.toFixed(2)}/hr</span>
          </div>

          <div className="stat-card" style={{ padding: '1rem' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Budget Consumed</span>
            <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#a855f7' }}>
              {s.overall_budget_consumed_pct}%
            </div>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Of ₹{s.grand_total_budget?.toLocaleString('en-IN')} cap</span>
          </div>
        </div>
      );
    }

    if (reportType === 'employee-summary' && Array.isArray(reportData) && reportData.length > 0) {
      const totalHours = reportData.reduce((acc, r) => acc + (parseFloat(r.total_hours) || 0), 0);
      const totalDays = reportData.reduce((acc, r) => acc + (parseInt(r.working_days) || 0), 0);
      const avgHours = reportData.length > 0 ? (totalHours / reportData.length).toFixed(2) : '0.00';
      return (
        <div className="no-print" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
          <div className="stat-card" style={{ padding: '1rem' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Total Employees</span>
            <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--primary)' }}>{reportData.length}</div>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Active workforce</span>
          </div>
          <div className="stat-card" style={{ padding: '1rem' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Total Approved Hours</span>
            <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--success)' }}>{totalHours.toFixed(2)} hrs</div>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Across period</span>
          </div>
          <div className="stat-card" style={{ padding: '1rem' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Total Logged Days</span>
            <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--warning)' }}>{totalDays} days</div>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Submitted & approved</span>
          </div>
          <div className="stat-card" style={{ padding: '1rem' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Avg Hours per Employee</span>
            <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#38bdf8' }}>{avgHours} hrs</div>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Monthly average</span>
          </div>
        </div>
      );
    }

    if (reportType === 'department-summary' && Array.isArray(reportData) && reportData.length > 0) {
      const totalHours = reportData.reduce((acc, r) => acc + (parseFloat(r.total_hours) || 0), 0);
      const totalApproved = reportData.reduce((acc, r) => acc + (parseFloat(r.approved) || 0), 0);
      const totalPending = reportData.reduce((acc, r) => acc + (parseFloat(r.pending) || 0), 0);
      const totalRejected = reportData.reduce((acc, r) => acc + (parseFloat(r.rejected) || 0), 0);
      return (
        <div className="no-print" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
          <div className="stat-card" style={{ padding: '1rem' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Total Departments</span>
            <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--primary)' }}>{reportData.length}</div>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Organizational units</span>
          </div>
          <div className="stat-card" style={{ padding: '1rem' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Total Logged Hours</span>
            <div style={{ fontSize: '1.35rem', fontWeight: 800 }}>{totalHours.toFixed(2)} hrs</div>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>All departments</span>
          </div>
          <div className="stat-card" style={{ padding: '1rem' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Approved Hours</span>
            <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--success)' }}>{totalApproved.toFixed(2)} hrs</div>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Verified & processed</span>
          </div>
          <div className="stat-card" style={{ padding: '1rem' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Pending Approval</span>
            <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--warning)' }}>{totalPending.toFixed(2)} hrs</div>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Awaiting review</span>
          </div>
        </div>
      );
    }

    if (reportType === 'missing' && Array.isArray(reportData) && reportData.length > 0) {
      const totalExpected = reportData.reduce((acc, r) => acc + (parseInt(r.expected_days) || 0), 0);
      const totalSubmitted = reportData.reduce((acc, r) => acc + (parseInt(r.submitted_days) || 0), 0);
      const totalMissing = reportData.reduce((acc, r) => acc + (parseInt(r.missing_days) || 0), 0);
      const empsWithMissing = reportData.filter(r => r.missing_days > 0).length;
      return (
        <div className="no-print" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
          <div className="stat-card" style={{ padding: '1rem' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Employees with Missing Days</span>
            <div style={{ fontSize: '1.35rem', fontWeight: 800, color: empsWithMissing > 0 ? 'var(--danger)' : 'var(--success)' }}>
              {empsWithMissing} <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>/ {reportData.length}</span>
            </div>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Need submission reminder</span>
          </div>
          <div className="stat-card" style={{ padding: '1rem' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Total Missing Shift Days</span>
            <div style={{ fontSize: '1.35rem', fontWeight: 800, color: totalMissing > 0 ? 'var(--danger)' : 'var(--success)' }}>
              {totalMissing} days
            </div>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Unsubmitted timesheets</span>
          </div>
          <div className="stat-card" style={{ padding: '1rem' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Submitted Shift Days</span>
            <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--success)' }}>{totalSubmitted} days</div>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Of {totalExpected} expected</span>
          </div>
        </div>
      );
    }

    return null;
  };

  // Render dynamic headers
  const renderTableHeader = () => {
    if (reportType === 'custom-builder') {
      const cols = reportData?.columns || availableColumns.filter(c => selectedColumns.includes(c.key));
      return (
        <tr>
          {cols.map(c => (
            <th key={c.key}>{c.label}</th>
          ))}
        </tr>
      );
    }

    switch (reportType) {
      case 'employee':
        return (
          <tr>
            <th>Employee</th>
            <th>Employee Code</th>
            <th>Department</th>
            <th>Date</th>
            <th>SO Number</th>
            <th>Client Name</th>
            <th>Project Name</th>
            <th>Start Time</th>
            <th>End Time</th>
            <th>Hours</th>
            <th>Remark</th>
            <th>Status</th>
          </tr>
        );
      case 'employee-summary':
        return (
          <tr>
            <th>Employee Name</th>
            <th>Employee Code</th>
            <th>Department</th>
            <th>Working Days</th>
            <th>Total Hours</th>
            <th>Average Daily Hours</th>
          </tr>
        );
      case 'department-summary':
        return (
          <tr>
            <th>Department Name</th>
            <th>Department Code</th>
            <th>Employees Count</th>
            <th>Total Logged Hours</th>
            <th>Approved Hours</th>
            <th>Pending Hours</th>
            <th>Rejected Hours</th>
            <th>Total Cost (₹)</th>
            <th>Total Billable (₹)</th>
            <th>Margin (₹)</th>
          </tr>
        );
      case 'so-client':
        return (
          <tr>
            <th>SO Number</th>
            <th>Client Name</th>
            <th>Project Name</th>
            <th>Resource Count</th>
            <th>Total Hours</th>
          </tr>
        );
      case 'missing':
        return (
          <tr>
            <th>Employee Name</th>
            <th>Employee Code</th>
            <th>Department</th>
            <th>Staff Schedule</th>
            <th>Expected Working Days</th>
            <th>Submitted Days</th>
            <th>Missing Days</th>
          </tr>
        );
      case 'reopened':
        return (
          <tr>
            <th>Employee</th>
            <th>Date</th>
            <th>Previous Status</th>
            <th>Reopened By</th>
            <th>Reopened At</th>
            <th>Reopen Reason</th>
            <th>Current Status</th>
          </tr>
        );
      case 'rejections':
        return (
          <tr>
            <th>Employee</th>
            <th>Date</th>
            <th>SO Number(s)</th>
            <th>Rejection Reason</th>
            <th>Rejected By</th>
            <th>Rejected At</th>
            <th>Current Status</th>
          </tr>
        );
      case 'admin-modifications':
        return (
          <tr>
            <th>Admin Name</th>
            <th>Timesheet ID</th>
            <th>Reason for Correction</th>
            <th>Timestamp</th>
          </tr>
        );
      case 'project-costing':
        return (
          <tr>
            <th style={{ width: '40px' }} className="no-print"></th>
            <th>SO Number</th>
            <th>Client Name</th>
            <th>Project Name</th>
            <th>Department</th>
            <th>Budget (₹)</th>
            <th>Approved Hours</th>
            <th>Total Cost (₹)</th>
            <th>Total Billable (₹)</th>
            <th>Margin (₹)</th>
            <th>Budget Consumed</th>
          </tr>
        );
      default:
        return null;
    }
  };

  // Render dynamic body
  const renderTableBody = () => {
    if (reportType === 'custom-builder') {
      const rows = reportData?.rows || [];
      const cols = reportData?.columns || availableColumns.filter(c => selectedColumns.includes(c.key));

      if (rows.length === 0) {
        return (
          <tr>
            <td colSpan={cols.length || 10} style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>
              <Sliders size={36} style={{ opacity: 0.3, marginBottom: '0.75rem' }} />
              <p>No records match the configured custom report criteria.</p>
            </td>
          </tr>
        );
      }

      return rows.map((row, idx) => (
        <tr key={idx}>
          {cols.map(c => {
            const val = row[c.key];
            if (c.key === 'employee_name') return <td key={c.key}><strong>{val}</strong></td>;
            if (c.key === 'employee_code' || c.key === 'so_number') return <td key={c.key}><code>{val}</code></td>;
            if (c.key === 'total_hours') return <td key={c.key}><strong>{parseFloat(val || 0).toFixed(2)} hrs</strong></td>;
            if (c.key === 'total_cost') return <td key={c.key}><strong style={{ color: 'var(--primary)' }}>₹{parseFloat(val || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong></td>;
            if (c.key === 'total_billable') return <td key={c.key}><strong style={{ color: 'var(--success)' }}>₹{parseFloat(val || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong></td>;
            if (c.key === 'margin') return <td key={c.key}><strong style={{ color: val >= 0 ? 'var(--success)' : 'var(--danger)' }}>₹{parseFloat(val || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong></td>;
            if (c.key === 'hourly_rate' || c.key === 'billing_rate' || c.key === 'monthly_ctc') return <td key={c.key}>₹{parseFloat(val || 0).toFixed(2)}</td>;
            if (c.key === 'status') {
              return (
                <td key={c.key}>
                  <span className={`badge ${val === 'APPROVED' ? 'badge-approved' : val === 'SUBMITTED' ? 'badge-submitted' : val === 'REJECTED' ? 'badge-rejected' : 'badge-draft'}`}>
                    {val}
                  </span>
                </td>
              );
            }
            return <td key={c.key}>{val !== undefined && val !== null ? String(val) : '-'}</td>;
          })}
        </tr>
      ));
    }

    if (reportType === 'project-costing') {
      const projectsList = reportData?.projects || [];
      if (projectsList.length === 0) {
        return (
          <tr>
            <td colSpan="11" style={{ textAlign: 'center', padding: '2.5rem', color: 'var(--text-muted)' }}>
              No project costing records match the selected filter parameters.
            </td>
          </tr>
        );
      }

      return projectsList.map((p) => {
        const isExpanded = expandedProjects[p.id];
        const pct = p.budget_cost_consumed_pct;
        const progressColor = pct > 90 ? 'var(--danger)' : pct > 70 ? 'var(--warning)' : 'var(--success)';

        return (
          <React.Fragment key={p.id}>
            <tr style={{ background: isExpanded ? 'rgba(99, 102, 241, 0.05)' : 'inherit' }}>
              <td className="no-print">
                <button 
                  type="button"
                  className="btn btn-secondary btn-icon"
                  onClick={() => toggleProjectExpand(p.id)}
                  style={{ padding: '0.2rem', width: '26px', height: '26px', borderRadius: '4px' }}
                  title={isExpanded ? 'Hide breakdown' : 'View resource cost breakdown'}
                >
                  {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                </button>
              </td>
              <td><code>{p.so_number}</code></td>
              <td><strong>{p.client_name}</strong></td>
              <td>{p.project_name}</td>
              <td>{p.department_name || 'All'}</td>
              <td>
                <div style={{ fontWeight: 600 }}>
                  ₹{parseFloat(p.budget_amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </div>
                {p.budget_hours > 0 && (
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    {p.budget_hours} hrs cap
                  </span>
                )}
              </td>
              <td><strong>{p.total_hours.toFixed(2)} hrs</strong></td>
              <td>
                <strong style={{ color: 'var(--primary)', fontSize: '0.95rem' }}>
                  ₹{parseFloat(p.total_cost || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </strong>
                {p.avg_hourly_cost > 0 && (
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', display: 'block' }}>
                    Avg ₹{p.avg_hourly_cost}/hr
                  </span>
                )}
              </td>
              <td>
                <span style={{ fontWeight: 600, color: 'var(--success)' }}>
                  ₹{parseFloat(p.total_billable || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </span>
              </td>
              <td>
                <span style={{ fontWeight: 700, color: p.margin >= 0 ? 'var(--success)' : 'var(--danger)' }}>
                  ₹{parseFloat(p.margin || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </span>
              </td>
              <td>
                {p.budget_amount > 0 ? (
                  <div style={{ minWidth: '110px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', marginBottom: '0.2rem' }}>
                      <span style={{ fontWeight: 700, color: progressColor }}>{pct}%</span>
                      <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>of budget</span>
                    </div>
                    <div style={{ width: '100%', height: '6px', background: 'rgba(255,255,255,0.1)', borderRadius: '3px', overflow: 'hidden' }}>
                      <div style={{ width: `${Math.min(pct, 100)}%`, height: '100%', background: progressColor, borderRadius: '3px' }}></div>
                    </div>
                  </div>
                ) : (
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>No Budget Cap</span>
                )}
              </td>
            </tr>

            {/* Nested Employee Breakdown */}
            {isExpanded && (
              <tr>
                <td colSpan="11" style={{ padding: '0.85rem 1.5rem', background: 'rgba(0,0,0,0.1)', borderBottom: '2px solid var(--border-color)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.6rem' }}>
                    <Users size={15} style={{ color: 'var(--primary)' }} />
                    <strong style={{ fontSize: '0.85rem' }}>Resource Contribution & Cost Breakdown for {p.so_number}</strong>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>({p.employee_breakdown.length} contributors)</span>
                  </div>

                  {p.employee_breakdown.length === 0 ? (
                    <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-muted)' }}>No employee hours logged yet for this project.</p>
                  ) : (
                    <table className="org-table" style={{ fontSize: '0.8rem', background: 'var(--bg-card)', borderRadius: '6px' }}>
                      <thead>
                        <tr>
                          <th>Employee</th>
                          <th>Code</th>
                          <th>Department</th>
                          <th>Hourly Cost Rate (₹)</th>
                          <th>Hours Logged</th>
                          <th>Subtotal Cost (₹)</th>
                          <th>Client Billing Rate (₹)</th>
                          <th>Total Billable (₹)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {p.employee_breakdown.map((emp, eIdx) => (
                          <tr key={eIdx}>
                            <td><strong>{emp.employee_name}</strong></td>
                            <td><code>{emp.employee_code}</code></td>
                            <td>{emp.department_name}</td>
                            <td>₹{emp.hourly_rate.toFixed(2)}/hr</td>
                            <td><strong>{emp.total_hours.toFixed(2)} hrs</strong></td>
                            <td><strong style={{ color: 'var(--primary)' }}>₹{emp.total_cost.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong></td>
                            <td>₹{emp.billing_rate.toFixed(2)}/hr</td>
                            <td><strong style={{ color: 'var(--success)' }}>₹{emp.total_billable.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </td>
              </tr>
            )}
          </React.Fragment>
        );
      });
    }

    if (!Array.isArray(reportData) || reportData.length === 0) {
      return (
        <tr>
          <td colSpan="12" style={{ textAlign: 'center', padding: '2.5rem', color: 'var(--text-muted)' }}>
            No records match the selected filter parameters.
          </td>
        </tr>
      );
    }

    return reportData.map((row, idx) => {
      switch (reportType) {
        case 'employee':
          return (
            <tr key={idx}>
              <td><strong>{row.employee_name}</strong></td>
              <td><code>{row.employee_code}</code></td>
              <td>{row.department_name}</td>
              <td>{row.date}</td>
              <td><code>{row.so_number}</code></td>
              <td>{row.client_name}</td>
              <td>{row.project_name}</td>
              <td>{row.start_time}</td>
              <td>{row.end_time}</td>
              <td><strong>{row.total_hours.toFixed(2)}</strong></td>
              <td style={{ fontSize: '0.8rem' }} title={row.remark}>{row.remark || '-'}</td>
              <td>
                <span className={`badge ${row.status === 'APPROVED' ? 'badge-approved' : row.status === 'SUBMITTED' ? 'badge-submitted' : row.status === 'REJECTED' ? 'badge-rejected' : 'badge-draft'}`}>
                  {row.status}
                </span>
              </td>
            </tr>
          );
        case 'employee-summary':
          return (
            <tr key={idx}>
              <td><strong>{row.employee_name}</strong></td>
              <td><code>{row.employee_code}</code></td>
              <td>{row.department_name || '-'}</td>
              <td><strong>{row.working_days || 0}</strong> days</td>
              <td><strong style={{ color: 'var(--primary)' }}>{parseFloat(row.total_hours || 0).toFixed(2)} hrs</strong></td>
              <td>{parseFloat(row.avg_hours || 0).toFixed(2)} hrs/day</td>
            </tr>
          );
        case 'department-summary':
          return (
            <tr key={idx}>
              <td><strong>{row.department_name}</strong></td>
              <td><code>{row.department_code || '-'}</code></td>
              <td>{row.employees || 0} resources</td>
              <td><strong style={{ color: 'var(--primary)' }}>{parseFloat(row.total_hours || 0).toFixed(2)} hrs</strong></td>
              <td style={{ color: 'var(--success)', fontWeight: 600 }}>{parseFloat(row.approved || 0).toFixed(2)}</td>
              <td style={{ color: 'var(--warning)', fontWeight: 600 }}>{parseFloat(row.pending || 0).toFixed(2)}</td>
              <td style={{ color: 'var(--danger)', fontWeight: 600 }}>{parseFloat(row.rejected || 0).toFixed(2)}</td>
              <td><strong style={{ color: 'var(--primary)' }}>₹{parseFloat(row.total_cost || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong></td>
              <td><strong style={{ color: 'var(--success)' }}>₹{parseFloat(row.total_billable || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong></td>
              <td><strong style={{ color: (row.margin || 0) >= 0 ? 'var(--success)' : 'var(--danger)' }}>₹{parseFloat(row.margin || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong></td>
            </tr>
          );
        case 'so-client':
          return (
            <tr key={idx}>
              <td><code>{row.so_number}</code></td>
              <td><strong>{row.client_name}</strong></td>
              <td>{row.project_name}</td>
              <td>{row.employees || 0} resources</td>
              <td><strong style={{ color: 'var(--primary)' }}>{parseFloat(row.total_hours || 0).toFixed(2)} hrs</strong></td>
            </tr>
          );
        case 'missing':
          return (
            <tr key={idx}>
              <td><strong>{row.employee_name}</strong></td>
              <td><code>{row.employee_code}</code></td>
              <td>{row.department_name || '-'}</td>
              <td>
                {row.staff_type === 'FACTORY' ? (
                  <span className="badge" style={{ background: 'rgba(245, 158, 11, 0.15)', color: '#f59e0b', fontSize: '0.72rem' }}>
                    🏭 Factory (Sun Off)
                  </span>
                ) : (
                  <span className="badge" style={{ background: 'rgba(59, 130, 246, 0.15)', color: '#3b82f6', fontSize: '0.72rem' }}>
                    🏢 Office (Sat & Sun Off)
                  </span>
                )}
              </td>
              <td>{row.expected_days} days</td>
              <td>{row.submitted_days} days</td>
              <td style={{ color: row.missing_days > 0 ? 'var(--danger)' : 'inherit', fontWeight: row.missing_days > 0 ? 700 : 'normal' }}>
                {row.missing_days > 0 ? `⚠️ ${row.missing_days} days missing` : '0 days (Up to date)'}
              </td>
            </tr>
          );
        case 'reopened':
          return (
            <tr key={idx}>
              <td><strong>{row.employee_name}</strong></td>
              <td>{row.date}</td>
              <td><span className="badge badge-submitted">{row.previous_status}</span></td>
              <td>{row.reopened_by}</td>
              <td>{row.reopened_at}</td>
              <td style={{ fontSize: '0.8rem', fontStyle: 'italic' }}>"{row.reason}"</td>
              <td><span className="badge badge-approved">{row.current_status}</span></td>
            </tr>
          );
        case 'rejections':
          return (
            <tr key={idx}>
              <td><strong>{row.employee_name}</strong></td>
              <td>{row.date}</td>
              <td><code>{row.so_number || '-'}</code></td>
              <td style={{ fontSize: '0.8rem', fontStyle: 'italic', color: 'var(--danger)' }}>"{row.rejection_reason}"</td>
              <td>{row.rejected_by}</td>
              <td>{row.rejected_date}</td>
              <td><span className="badge badge-rejected">{row.final_status}</span></td>
            </tr>
          );
        case 'admin-modifications':
          return (
            <tr key={idx}>
              <td><strong>{row.admin_name}</strong></td>
              <td><code>Timesheet #{row.record_id}</code></td>
              <td style={{ fontSize: '0.85rem' }}>"{row.reason}"</td>
              <td>{row.timestamp}</td>
            </tr>
          );
        default:
          return null;
      }
    });
  };

  // Group columns by category for the Column Picker
  const columnsByCategory = availableColumns.reduce((acc, col) => {
    const cat = col.category || 'General';
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(col);
    return acc;
  }, {});

  return (
    <div>
      {/* Page Header */}
      <div className="page-header no-print">
        <div className="page-title-group">
          <h2 className="page-title">📊 Enterprise Reports & Custom Builder</h2>
          <p className="page-subtitle">Build custom reports by selecting fields and groupings, or choose pre-built standard HRM reports.</p>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
          {reportType === 'custom-builder' && (
            <button 
              className="btn btn-secondary" 
              onClick={() => setShowSaveTemplateDrawer(true)}
              title="Save current columns, groupings, and filters as a reusable template"
            >
              <Bookmark size={16} />
              <span>Save as Preset Template</span>
            </button>
          )}
          {reportType === 'missing' && user?.role !== 'EMPLOYEE' && (
            <button 
              className="btn btn-warning" 
              onClick={handleNudgeMissing}
              disabled={nudging || recordsCount === 0}
              title="Send an in-app reminder alert to all employees with missing timesheets"
            >
              <BellRing size={16} />
              <span>{nudging ? 'Sending Nudges...' : 'Nudge Missing Employees'}</span>
            </button>
          )}
          <button className="btn btn-secondary" onClick={handlePrint}>
            <Printer size={16} />
            <span>Print Report</span>
          </button>
          <button className="btn btn-primary" onClick={handleExportCSV}>
            <FileSpreadsheet size={16} />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {feedback.message && (
        <div className={`alert-box alert-${feedback.type} no-print`}>{feedback.message}</div>
      )}

      {/* Horizontal Sliding Tab Categories */}
      <div className="horizontal-tabs-container no-print" style={{ marginBottom: '1rem' }}>
        <button 
          type="button" 
          className={`horizontal-tab-btn ${reportType === 'custom-builder' ? 'active' : ''}`}
          onClick={() => setReportType('custom-builder')}
        >
          <Sliders size={15} style={{ color: reportType === 'custom-builder' ? '#fff' : 'var(--primary)' }} />
          <strong>🎛️ Custom Report Creator</strong>
        </button>
        <button 
          type="button" 
          className={`horizontal-tab-btn ${reportType === 'employee' ? 'active' : ''}`}
          onClick={() => setReportType('employee')}
        >
          <FileText size={15} />
          <span>Employee Detail</span>
        </button>
        <button 
          type="button" 
          className={`horizontal-tab-btn ${reportType === 'employee-summary' ? 'active' : ''}`}
          onClick={() => setReportType('employee-summary')}
        >
          <Users size={15} />
          <span>Employee Summary</span>
        </button>
        {user?.role !== 'EMPLOYEE' && (
          <button 
            type="button" 
            className={`horizontal-tab-btn ${reportType === 'department-summary' ? 'active' : ''}`}
            onClick={() => setReportType('department-summary')}
          >
            <Building2 size={15} />
            <span>Department Summary</span>
          </button>
        )}
        <button 
          type="button" 
          className={`horizontal-tab-btn ${reportType === 'so-client' ? 'active' : ''}`}
          onClick={() => setReportType('so-client')}
        >
          <Search size={15} />
          <span>SO / Client</span>
        </button>
        {user?.role !== 'EMPLOYEE' && (
          <button 
            type="button" 
            className={`horizontal-tab-btn ${reportType === 'project-costing' ? 'active' : ''}`}
            onClick={() => setReportType('project-costing')}
          >
            <DollarSign size={15} />
            <span>💰 Project Costing</span>
          </button>
        )}
        {user?.role !== 'EMPLOYEE' && (
          <button 
            type="button" 
            className={`horizontal-tab-btn ${reportType === 'missing' ? 'active' : ''}`}
            onClick={() => setReportType('missing')}
          >
            <BellRing size={15} />
            <span>Missing Timesheets</span>
          </button>
        )}
        {user?.role !== 'EMPLOYEE' && (
          <button 
            type="button" 
            className={`horizontal-tab-btn ${reportType === 'reopened' ? 'active' : ''}`}
            onClick={() => setReportType('reopened')}
          >
            <Calendar size={15} />
            <span>Reopened</span>
          </button>
        )}
        <button 
          type="button" 
          className={`horizontal-tab-btn ${reportType === 'rejections' ? 'active' : ''}`}
          onClick={() => setReportType('rejections')}
        >
          <XCircle size={15} />
          <span>Rejections</span>
        </button>
        {user?.role === 'ADMIN' && (
          <button 
            type="button" 
            className={`horizontal-tab-btn ${reportType === 'admin-modifications' ? 'active' : ''}`}
            onClick={() => setReportType('admin-modifications')}
          >
            <ShieldCheck size={15} />
            <span>Admin Corrections</span>
          </button>
        )}
      </div>

      {/* CUSTOM REPORT CREATOR STUDIO PANEL */}
      {reportType === 'custom-builder' && (
        <div className="card no-print" style={{ marginBottom: '1.5rem', border: '1px solid rgba(79, 70, 229, 0.35)' }}>
          {/* Preset Template Quick-Selector Bar */}
          {customTemplates.length > 0 && (
            <div style={{ paddingBottom: '1rem', marginBottom: '1rem', borderBottom: '1px solid var(--border-color)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <Bookmark size={15} style={{ color: 'var(--primary)' }} />
                  <span>Saved Report Templates ({customTemplates.length}):</span>
                </span>
                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>1-Click Load Configuration</span>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                {customTemplates.map(tmpl => {
                  const isSelected = selectedTemplateId === tmpl.id;
                  return (
                    <div 
                      key={tmpl.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.4rem',
                        padding: '0.35rem 0.75rem',
                        borderRadius: '20px',
                        background: isSelected ? 'rgba(79, 70, 229, 0.25)' : 'rgba(255, 255, 255, 0.04)',
                        border: `1px solid ${isSelected ? 'var(--primary)' : 'var(--border-color)'}`,
                        cursor: 'pointer',
                        fontSize: '0.8rem',
                        color: isSelected ? '#fff' : 'var(--text-main)'
                      }}
                      onClick={() => handleSelectTemplate(tmpl)}
                    >
                      <span>{tmpl.name}</span>
                      {user?.role === 'ADMIN' && (
                        <button
                          type="button"
                          onClick={(e) => handleDeleteTemplate(tmpl.id, tmpl.name, e)}
                          style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: 0, display: 'flex' }}
                          title="Delete template"
                        >
                          <Trash2 size={12} />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Column Picker Header */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Columns size={18} style={{ color: 'var(--primary)' }} />
              <strong style={{ fontSize: '0.95rem' }}>
                Choose Columns to Include ({selectedColumns.length} / {availableColumns.length} Selected)
              </strong>
            </div>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button 
                type="button" 
                className="btn btn-secondary" 
                style={{ padding: '0.25rem 0.6rem', fontSize: '0.75rem' }} 
                onClick={selectAllColumns}
              >
                Select All
              </button>
              <button 
                type="button" 
                className="btn btn-secondary" 
                style={{ padding: '0.25rem 0.6rem', fontSize: '0.75rem' }} 
                onClick={resetDefaultColumns}
              >
                Reset Default
              </button>
            </div>
          </div>

          {/* Categorized Column Selector Chips */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1rem' }}>
            {Object.entries(columnsByCategory).map(([catName, cols]) => {
              const CatIcon = CATEGORY_ICONS[catName] || Layers;
              const selectedInCat = cols.filter(c => selectedColumns.includes(c.key)).length;

              return (
                <div key={catName} style={{ padding: '0.75rem', background: 'rgba(255, 255, 255, 0.02)', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                    <span style={{ fontSize: '0.78rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.35rem', color: 'var(--text-main)' }}>
                      <CatIcon size={14} style={{ color: 'var(--primary)' }} />
                      <span>{catName}</span>
                    </span>
                    <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>{selectedInCat}/{cols.length}</span>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                    {cols.map(c => {
                      const isChecked = selectedColumns.includes(c.key);
                      return (
                        <label 
                          key={c.key} 
                          style={{ 
                            display: 'flex', 
                            alignItems: 'center', 
                            gap: '0.45rem', 
                            fontSize: '0.78rem', 
                            cursor: 'pointer',
                            color: isChecked ? 'var(--text-main)' : 'var(--text-muted)' 
                          }}
                        >
                          <input 
                            type="checkbox" 
                            checked={isChecked} 
                            onChange={() => toggleColumn(c.key)} 
                          />
                          <span>{c.label}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Grouping & Aggregation Settings */}
          <div style={{ marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid var(--border-color)', display: 'flex', gap: '1.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
              <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-main)' }}>Summary Grouping:</span>
              <select 
                className="form-select" 
                style={{ padding: '0.35rem 0.65rem', fontSize: '0.85rem', width: 'auto', minWidth: '220px' }}
                value={groupBy}
                onChange={(e) => setGroupBy(e.target.value)}
              >
                {groupingOptions.map(g => (
                  <option key={g.key} value={g.key}>{g.label}</option>
                ))}
              </select>
            </div>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              {groupBy === 'none' ? 'Displays detailed line items without combining rows.' : 'Aggregates hours, costs, billable values, and profit margins.'}
            </span>
          </div>
        </div>
      )}

      {/* FILTERS PANEL */}
      <div className="filter-panel no-print">
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label">Date From</label>
          <input type="date" className="form-input" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
        </div>

        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label">Date To</label>
          <input type="date" className="form-input" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
        </div>

        {user?.role !== 'EMPLOYEE' && (
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Employee</label>
            <select className="form-select" value={selectedEmp} onChange={(e) => setSelectedEmp(e.target.value)}>
              <option value="">All Employees</option>
              {employees.map(e => (
                <option key={e.id} value={e.id}>{e.full_name} ({e.employee_code})</option>
              ))}
            </select>
          </div>
        )}

        {user?.role === 'ADMIN' && (
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Department</label>
            <select className="form-select" value={selectedDept} onChange={(e) => setSelectedDept(e.target.value)}>
              <option value="">All Departments</option>
              {departments.map(d => (
                <option key={d.id} value={d.id}>{d.name} ({d.code})</option>
              ))}
            </select>
          </div>
        )}

        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label">Project / SO</label>
          <select className="form-select" value={selectedSO} onChange={(e) => setSelectedSO(e.target.value)}>
            <option value="">All Projects</option>
            {projects.map(p => (
              <option key={p.id} value={p.id}>{p.so_number} - {p.client_name}</option>
            ))}
          </select>
        </div>

        {(reportType === 'employee' || reportType === 'custom-builder') && (
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Status</label>
            <select className="form-select" value={selectedStatus} onChange={(e) => setSelectedStatus(e.target.value)}>
              <option value="">All Statuses</option>
              <option value="DRAFT">Draft</option>
              <option value="SUBMITTED">Submitted</option>
              <option value="APPROVED">Approved</option>
              <option value="REJECTED">Rejected</option>
              <option value="REOPENED">Reopened</option>
            </select>
          </div>
        )}

        {reportType === 'custom-builder' && (
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Staff Schedule</label>
            <select className="form-select" value={selectedStaffType} onChange={(e) => setSelectedStaffType(e.target.value)}>
              <option value="">All Schedules</option>
              <option value="OFFICE">🏢 Office (Sat/Sun Off)</option>
              <option value="FACTORY">🏭 Factory (Sun Off Only)</option>
            </select>
          </div>
        )}

        <button className="btn btn-primary" onClick={() => handleApplyFilters(reportType)}>
          <Search size={16} />
          <span>Generate Report</span>
        </button>
      </div>

      {/* DYNAMIC SUMMARY KPI CARDS */}
      {renderSummaryKpis()}

      {/* Report Output Card */}
      <div className="card print-report-card">
        <div style={{ display: 'none' }} className="only-print">
          {/* Company Letterhead on Report */}
          <div style={{ borderBottom: '2.5px solid #0f172a', paddingBottom: '0.85rem', marginBottom: '0.85rem', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1.5rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flex: 1 }}>
              {company?.company_logo_url ? (
                <img 
                  src={company.company_logo_url} 
                  alt="Logo" 
                  style={{ maxHeight: '56px', maxWidth: '160px', objectFit: 'contain' }} 
                />
              ) : (
                <div style={{ width: '48px', height: '48px', borderRadius: '8px', background: '#eef2ff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Building2 size={28} style={{ color: '#4f46e5' }} />
                </div>
              )}
              <div>
                <h2 style={{ fontSize: '1.35rem', fontWeight: 800, margin: 0, color: '#0f172a', letterSpacing: '-0.02em' }}>
                  {company?.company_name || 'TIMESHEET ENTERPRISE'}
                </h2>
                {company?.company_tagline && (
                  <p style={{ margin: '0.15rem 0 0 0', fontSize: '0.85rem', fontWeight: 600, color: '#475569' }}>
                    {company.company_tagline}
                  </p>
                )}
                <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.25rem', lineHeight: 1.4 }}>
                  {[company?.company_address_line1, company?.company_address_line2, company?.company_city, company?.company_state, company?.company_pincode, company?.company_country].filter(Boolean).join(', ')}
                  {(company?.company_phone || company?.company_email) && (
                    <div style={{ marginTop: '0.1rem' }}>
                      {company?.company_phone && `Tel: ${company.company_phone}`}
                      {company?.company_phone && company?.company_email && ' | '}
                      {company?.company_email && `Email: ${company.company_email}`}
                      {company?.company_website && ` | Web: ${company.company_website}`}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Right Side Statutory Identifiers & Standard Fields */}
            <div style={{ minWidth: '240px', maxWidth: '320px', textAlign: 'right', fontSize: '0.78rem', background: '#f8fafc', padding: '0.5rem 0.75rem', borderRadius: '6px', border: '1px solid #e2e8f0', lineHeight: 1.5, color: '#1e293b' }}>
              {company?.company_tax_id && (
                <div><span style={{ color: '#64748b', fontWeight: 600 }}>GSTIN / Tax ID:</span> <strong>{company.company_tax_id}</strong></div>
              )}
              {company?.company_reg_number && (
                <div><span style={{ color: '#64748b', fontWeight: 600 }}>CIN / Reg No:</span> <strong>{company.company_reg_number}</strong></div>
              )}
              {company?.custom_field_1_value && (
                <div><span style={{ color: '#64748b', fontWeight: 600 }}>{company.custom_field_1_label}:</span> <strong>{company.custom_field_1_value}</strong></div>
              )}
              {company?.custom_field_2_value && (
                <div><span style={{ color: '#64748b', fontWeight: 600 }}>{company.custom_field_2_label}:</span> <strong>{company.custom_field_2_value}</strong></div>
              )}
            </div>
          </div>

          {/* Sub Header Title Bar */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem', background: '#f1f5f9', borderLeft: '4px solid #3b82f6', padding: '0.45rem 0.75rem', borderRadius: '4px' }}>
            <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 700, color: '#0f172a' }}>
              {company?.report_header_text || 'Official Organizational Timesheet Report'} ({reportType.toUpperCase()})
            </h3>
            <span style={{ fontSize: '0.75rem', color: '#334155', fontWeight: 500 }}>
              Period: <strong>{dateFrom || 'All'}</strong> to <strong>{dateTo || 'All'}</strong> | Generated: <strong>{new Date().toLocaleDateString()} {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</strong> | Total Records: <strong>{recordsCount}</strong>
            </span>
          </div>
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: '3rem' }}>
            <div className="loader-spinner" style={{ margin: '0 auto' }}></div>
            <p style={{ marginTop: '1rem', color: 'var(--text-muted)' }}>Aggregating custom dataset...</p>
          </div>
        ) : (
          <div className="table-container print-table-container">
            <table className="org-table print-table">
              <thead>
                {renderTableHeader()}
              </thead>
              <tbody>
                {renderTableBody()}
              </tbody>
            </table>
          </div>
        )}

        {/* Report Footer & Signatures on Print */}
        <div style={{ display: 'none' }} className="only-print report-print-footer">
          {company?.report_footer_text && (
            <div style={{ fontSize: '0.72rem', color: '#64748b', fontStyle: 'italic', marginTop: '1rem', marginBottom: '1.5rem', borderLeft: '3px solid #cbd5e1', paddingLeft: '0.5rem', lineHeight: 1.4 }}>
              {company.report_footer_text}
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '2rem', marginTop: '1.5rem', paddingTop: '0.75rem', borderTop: '1px solid #cbd5e1' }}>
            <div style={{ textAlign: 'center' }}>
              <div style={{ height: '36px' }}></div>
              <div style={{ borderTop: '1px solid #475569', paddingTop: '4px', fontSize: '0.75rem', color: '#334155', fontWeight: 600 }}>
                Prepared By (System / HR)
              </div>
            </div>
            <div style={{ textAlign: 'center' }}>
              <div style={{ height: '36px' }}></div>
              <div style={{ borderTop: '1px solid #475569', paddingTop: '4px', fontSize: '0.75rem', color: '#334155', fontWeight: 600 }}>
                Department Head / Reviewer
              </div>
            </div>
            <div style={{ textAlign: 'center' }}>
              <div style={{ height: '36px' }}></div>
              <div style={{ borderTop: '1px solid #475569', paddingTop: '4px', fontSize: '0.75rem', color: '#334155', fontWeight: 600 }}>
                {company?.report_signoff_designation || 'Authorized Signatory'}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* SAVE TEMPLATE SLIDE DRAWER */}
      <SlideDrawer
        isOpen={showSaveTemplateDrawer}
        onClose={() => setShowSaveTemplateDrawer(false)}
        title="Save Custom Report Preset"
        subtitle="Save this column layout, filter setup, and grouping rule for 1-click re-generation."
        maxWidth="540px"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setShowSaveTemplateDrawer(false)}>Cancel</button>
            <button type="button" className="btn btn-primary" onClick={handleSaveTemplate} disabled={savingTemplate}>
              {savingTemplate ? 'Saving Template...' : 'Save Template'}
            </button>
          </>
        }
      >
        <form onSubmit={handleSaveTemplate}>
          <div className="form-group">
            <label className="form-label">Template Name *</label>
            <input 
              type="text" 
              className="form-input" 
              placeholder="e.g. Monthly Executive Project Billing Summary" 
              value={templateName} 
              onChange={(e) => setTemplateName(e.target.value)} 
              required 
            />
          </div>

          <div className="form-group">
            <label className="form-label">Description</label>
            <textarea 
              className="form-textarea" 
              rows="3" 
              placeholder="Explain the purpose of this report..." 
              value={templateDescription} 
              onChange={(e) => setTemplateDescription(e.target.value)} 
            />
          </div>

          <div className="form-group">
            <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
              <input 
                type="checkbox" 
                checked={templateIsPublic} 
                onChange={(e) => setTemplateIsPublic(e.target.checked)} 
              />
              <span>Make visible to all Admins and Department Heads</span>
            </label>
          </div>

          <div style={{ padding: '0.85rem', background: 'rgba(255,255,255,0.03)', borderRadius: '6px', border: '1px solid var(--border-color)', fontSize: '0.8rem' }}>
            <div>Selected Columns: <strong>{selectedColumns.length} fields</strong></div>
            <div>Grouping: <strong>{groupBy}</strong></div>
          </div>
        </form>
      </SlideDrawer>

      <style>{`
        @media print {
          @page {
            size: A4 landscape;
            margin: 8mm 10mm;
          }
          html, body {
            width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
            color: #0f172a !important;
            font-size: 10px !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .app-container, .main-wrapper, .page-container {
            margin: 0 !important;
            padding: 0 !important;
            width: 100% !important;
            display: block !important;
          }
          .sidebar, .header, .page-header, .filter-panel, .btn, .no-print {
            display: none !important;
          }
          .print-report-card {
            border: none !important;
            box-shadow: none !important;
            background: transparent !important;
            padding: 0 !important;
            margin: 0 !important;
            width: 100% !important;
          }
          .only-print {
            display: block !important;
          }
          .print-table-container {
            overflow: visible !important;
            width: 100% !important;
            margin-top: 0.5rem !important;
          }
          .print-table {
            width: 100% !important;
            border-collapse: collapse !important;
            font-size: 9px !important;
            table-layout: auto !important;
          }
          .print-table th {
            color: #0f172a !important;
            background-color: #f1f5f9 !important;
            border: 1px solid #cbd5e1 !important;
            padding: 4px 6px !important;
            font-weight: 700 !important;
            text-transform: uppercase !important;
            font-size: 8.5px !important;
            white-space: nowrap !important;
          }
          .print-table td {
            color: #1e293b !important;
            background-color: #ffffff !important;
            border: 1px solid #e2e8f0 !important;
            padding: 4px 5px !important;
            font-size: 8.5px !important;
            word-break: break-word !important;
          }
          .print-table tr {
            page-break-inside: avoid !important;
          }
          .badge {
            border: 1px solid #94a3b8 !important;
            padding: 1px 4px !important;
            font-size: 8px !important;
            color: #0f172a !important;
            background: #f8fafc !important;
            font-weight: 600 !important;
          }
          .report-print-footer {
            page-break-inside: avoid !important;
          }
        }
      `}</style>
    </div>
  );
};

export default ReportsDashboard;
