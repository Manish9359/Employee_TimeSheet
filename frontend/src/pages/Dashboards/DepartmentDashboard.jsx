import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import { 
  Clock, 
  CheckSquare, 
  XSquare, 
  AlertCircle, 
  Eye, 
  Check, 
  X, 
  Building, 
  Users, 
  CheckCheck, 
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Send,
  Plus,
  FileEdit,
  CheckCircle2,
  ExternalLink,
  FileText
} from 'lucide-react';

const DepartmentDashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  
  const [timesheets, setTimesheets] = useState([]);
  const [pendingSheets, setPendingSheets] = useState([]);
  const [myPersonalSheets, setMyPersonalSheets] = useState([]);
  const [loading, setLoading] = useState(true);
  
  // Modals state
  const [selectedSheet, setSelectedSheet] = useState(null);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [showViewModal, setShowViewModal] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [actionError, setActionError] = useState('');
  const [submittingAction, setSubmittingAction] = useState(false);
  const [sheetEditable, setSheetEditable] = useState(true);

  // Bulk approvals state
  const [selectedPendingIds, setSelectedPendingIds] = useState([]);
  const [showBulkRejectModal, setShowBulkRejectModal] = useState(false);
  const [bulkRejectReason, setBulkRejectReason] = useState('');
  const [bulkFeedback, setBulkFeedback] = useState({ type: '', message: '' });

  // Department Stats
  const [stats, setStats] = useState({
    activeEmployees: 0,
    pendingReviews: 0,
    totalHoursMonth: 0,
  });

  // Personal Dept Head Stats
  const [myStats, setMyStats] = useState({
    todayHours: 0,
    weekHours: 0,
    monthHours: 0,
    draftCount: 0,
    submittedCount: 0,
    approvedCount: 0,
    rejectedCount: 0
  });

  const [employeeHours, setEmployeeHours] = useState({});
  const [projectHours, setProjectHours] = useState({});

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await api.get('/timesheets/');
      if (res.ok) {
        const data = await res.json();
        setTimesheets(data);
        
        // Separate pending reviews for team members (exclude self)
        const pending = data.filter(t => t.status === 'SUBMITTED' && t.employee !== user?.id);
        setPendingSheets(pending);

        // Filter personal timesheets for Dept Head
        const mySheets = data.filter(t => t.employee === user?.id);
        setMyPersonalSheets(mySheets);

        // Calculate personal stats
        const todayStr = new Date().toISOString().split('T')[0];
        const todayObj = new Date();
        const sunday = new Date(todayObj.setDate(todayObj.getDate() - todayObj.getDay()));
        const sundayStr = sunday.toISOString().split('T')[0];
        const monthPrefix = new Date().toISOString().substring(0, 7);

        let myToday = 0;
        let myWeek = 0;
        let myMonth = 0;
        let myDraft = 0;
        let mySubmitted = 0;
        let myApproved = 0;
        let myRejected = 0;

        mySheets.forEach(ts => {
          const hrs = parseFloat(ts.total_hours_sum) || 0;
          if (ts.status === 'DRAFT') myDraft++;
          else if (ts.status === 'SUBMITTED') mySubmitted++;
          else if (ts.status === 'APPROVED') myApproved++;
          else if (ts.status === 'REJECTED') myRejected++;

          if (ts.date === todayStr) myToday += hrs;
          if (ts.date >= sundayStr) myWeek += hrs;
          if (ts.date.startsWith(monthPrefix)) myMonth += hrs;
        });

        setMyStats({
          todayHours: myToday,
          weekHours: myWeek,
          monthHours: myMonth,
          draftCount: myDraft,
          submittedCount: mySubmitted,
          approvedCount: myApproved,
          rejectedCount: myRejected
        });

        let empCount = 0;
        const empRes = await api.get('/users/');
        if (empRes.ok) {
          const empData = await empRes.json();
          const deptEmps = empData.filter(e => e.department === user?.department_id);
          empCount = deptEmps.length;
        }

        let totalHrs = 0;
        const empHrsMap = {};
        const projHrsMap = {};

        data.forEach(ts => {
          if (ts.status === 'APPROVED' && ts.date.startsWith(monthPrefix)) {
            const hrs = parseFloat(ts.total_hours_sum) || 0;
            totalHrs += hrs;
            
            const empName = ts.employee_name;
            empHrsMap[empName] = (empHrsMap[empName] || 0) + hrs;

            ts.entries.forEach(e => {
              const so = e.so_number;
              projHrsMap[so] = (projHrsMap[so] || 0) + parseFloat(e.total_hours);
            });
          }
        });

        setStats({
          activeEmployees: empCount,
          pendingReviews: pending.length,
          totalHoursMonth: totalHrs
        });
        setEmployeeHours(empHrsMap);
        setProjectHours(projHrsMap);
      }
    } catch (err) {
      console.error("Error loading department dashboard data", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) {
      loadData();
    }
  }, [user]);

  const handleApprove = async (sheet) => {
    setSubmittingAction(true);
    setActionError('');
    try {
      const res = await api.post(`/timesheets/${sheet.id}/approve/`, {
        comments: 'Approved by Department Head'
      });
      if (res.ok) {
        setShowViewModal(false);
        loadData();
      } else {
        const errData = await res.json();
        setActionError(errData.error || 'Failed to approve.');
      }
    } catch (err) {
      setActionError('Network error occurred.');
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleRejectSubmit = async (e) => {
    e.preventDefault();
    if (!rejectionReason.trim()) {
      setActionError('Rejection reason is required.');
      return;
    }

    setSubmittingAction(true);
    setActionError('');
    try {
      const res = await api.post(`/timesheets/${selectedSheet.id}/reject/`, {
        reason: rejectionReason
      });
      if (res.ok) {
        setShowRejectModal(false);
        setShowViewModal(false);
        setRejectionReason('');
        loadData();
      } else {
        const errData = await res.json();
        setActionError(errData.error || 'Failed to reject.');
      }
    } catch (err) {
      setActionError('Network error occurred.');
    } finally {
      setSubmittingAction(false);
    }
  };

  const openRejectModal = (sheet) => {
    setSelectedSheet(sheet);
    setRejectionReason('');
    setActionError('');
    setShowRejectModal(true);
  };

  const openViewModal = async (sheet) => {
    setSelectedSheet(sheet);
    setActionError('');
    setShowViewModal(true);
    const res = await api.get(`/timesheets/validate-date/?date=${sheet.date}`);
    if (res.ok) {
      const data = await res.json();
      setSheetEditable(data.editable);
      if (!data.editable) setActionError(data.message);
    } else {
      setSheetEditable(false);
      setActionError('Failed to validate date.');
    }
  };

  // Bulk handlers
  const toggleSelectPending = (id) => {
    setSelectedPendingIds(prev => 
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const selectAllPending = () => {
    if (selectedPendingIds.length === pendingSheets.length) {
      setSelectedPendingIds([]);
    } else {
      setSelectedPendingIds(pendingSheets.map(s => s.id));
    }
  };

  const handleBulkApprove = async () => {
    if (selectedPendingIds.length === 0) return;
    if (!window.confirm(`Approve all ${selectedPendingIds.length} selected timesheet(s)?`)) return;

    setSubmittingAction(true);
    setBulkFeedback({ type: '', message: '' });
    try {
      const res = await api.post('/timesheets/bulk-approve/', {
        timesheet_ids: selectedPendingIds,
        comments: 'Bulk Approved by Department Head'
      });
      if (res.ok) {
        const data = await res.json();
        setBulkFeedback({ type: 'success', message: data.message });
        setSelectedPendingIds([]);
        loadData();
      } else {
        const err = await res.json();
        setBulkFeedback({ type: 'danger', message: err.error || 'Bulk approve failed.' });
      }
    } catch (err) {
      setBulkFeedback({ type: 'danger', message: 'Network error occurred.' });
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleBulkRejectSubmit = async (e) => {
    e.preventDefault();
    if (!bulkRejectReason.trim()) {
      setActionError('Rejection reason is required.');
      return;
    }

    setSubmittingAction(true);
    setActionError('');
    try {
      const res = await api.post('/timesheets/bulk-reject/', {
        timesheet_ids: selectedPendingIds,
        reason: bulkRejectReason
      });
      if (res.ok) {
        const data = await res.json();
        setBulkFeedback({ type: 'warning', message: data.message });
        setShowBulkRejectModal(false);
        setBulkRejectReason('');
        setSelectedPendingIds([]);
        loadData();
      } else {
        const err = await res.json();
        setActionError(err.error || 'Bulk reject failed.');
      }
    } catch (err) {
      setActionError('Network error occurred.');
    } finally {
      setSubmittingAction(false);
    }
  };

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '3rem' }}>
        <div className="loader-spinner" style={{ margin: '0 auto' }}></div>
        <p style={{ marginTop: '1rem', color: 'var(--text-muted)' }}>Loading department dashboard...</p>
      </div>
    );
  }

  const maxEmployeeHour = Math.max(...Object.values(employeeHours), 1);
  const maxProjectHour = Math.max(...Object.values(projectHours), 1);

  return (
    <div className="dashboard-container">
      <div className="page-header">
        <div className="page-title-group">
          <h2 className="page-title">Department Dashboard</h2>
          <p className="page-subtitle">Managing Department: <strong>{user?.department_name} ({user?.department_code})</strong></p>
        </div>
      </div>

      {bulkFeedback.message && (
        <div className={`alert-box alert-${bulkFeedback.type}`}>{bulkFeedback.message}</div>
      )}

      {/* PERSONAL TIMESHEET WORK HUB FOR DEPARTMENT HEAD */}
      <div className="card" style={{ marginBottom: '2rem', border: '1px solid var(--primary-glow)', background: 'linear-gradient(135deg, rgba(79, 70, 229, 0.05) 0%, rgba(6, 182, 212, 0.03) 100%)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '1.25rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '1rem' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <CalendarDays size={20} style={{ color: 'var(--primary)' }} />
              <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700 }}>My Personal Timesheet Work Hub</h3>
            </div>
            <p style={{ margin: '0.25rem 0 0', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
              Logged in as Department Head • Fill and submit your daily work allocations just like standard team members
            </p>
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            <Link to="/my-timesheets" className="btn btn-primary" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', padding: '0.5rem 1rem' }}>
              <Plus size={16} />
              <span>Log / Fill Today's Timesheet</span>
            </Link>
            <Link to="/my-timesheets" className="btn btn-secondary" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', padding: '0.5rem 0.9rem' }}>
              <CalendarDays size={16} />
              <span>My Timesheet Calendar</span>
            </Link>
          </div>
        </div>

        {/* 4 Personal Stat Cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '1rem' }}>
          <div style={{ padding: '0.85rem', background: 'var(--bg-card)', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'block' }}>Today's Logged Hours</span>
            <strong style={{ fontSize: '1.3rem', color: 'var(--primary)', display: 'block', marginTop: '0.2rem' }}>
              {myStats.todayHours.toFixed(1)} hrs
            </strong>
            <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Logged today</span>
          </div>

          <div style={{ padding: '0.85rem', background: 'var(--bg-card)', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'block' }}>This Month</span>
            <strong style={{ fontSize: '1.3rem', color: 'var(--text-main)', display: 'block', marginTop: '0.2rem' }}>
              {myStats.monthHours.toFixed(1)} hrs
            </strong>
            <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Personal approved</span>
          </div>

          <div style={{ padding: '0.85rem', background: 'var(--bg-card)', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'block' }}>Drafts</span>
            <strong style={{ fontSize: '1.3rem', color: myStats.draftCount > 0 ? 'var(--warning)' : 'var(--text-muted)', display: 'block', marginTop: '0.2rem' }}>
              {myStats.draftCount}
            </strong>
            <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Unsubmitted sheets</span>
          </div>

          <div style={{ padding: '0.85rem', background: 'var(--bg-card)', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'block' }}>Pending Admin Review</span>
            <strong style={{ fontSize: '1.3rem', color: myStats.submittedCount > 0 ? 'var(--primary)' : 'var(--text-muted)', display: 'block', marginTop: '0.2rem' }}>
              {myStats.submittedCount}
            </strong>
            <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Reviewed by Admin</span>
          </div>
        </div>
      </div>

      <div style={{ marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
        <Building size={20} style={{ color: 'var(--primary)' }} />
        <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 700 }}>Department Team Operations & Approvals</h3>
      </div>

      {/* Summary Section with Progress Ring */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.5rem', marginBottom: '2rem' }}>
        {/* Stats Columns */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '1rem', gridColumn: 'span 2' }}>
          <div className="stat-card">
            <div className="stat-header">
              <span className="stat-title">Employees</span>
              <Users className="stat-icon" size={18} style={{ color: 'var(--primary)' }} />
            </div>
            <span className="stat-value">{stats.activeEmployees}</span>
            <span className="stat-meta">Active team members</span>
          </div>

          <div className="stat-card">
            <div className="stat-header">
              <span className="stat-title">Pending Approvals</span>
              <Clock className="stat-icon" size={18} style={{ color: 'var(--warning)' }} />
            </div>
            <span className="stat-value" style={{ color: stats.pendingReviews > 0 ? 'var(--warning)' : 'inherit' }}>{stats.pendingReviews}</span>
            <span className="stat-meta">Awaiting review</span>
          </div>

          <div className="stat-card" style={{ gridColumn: 'span 2' }}>
            <div className="stat-header">
              <span className="stat-title">Approved This Month</span>
              <CheckSquare className="stat-icon" size={18} style={{ color: 'var(--success)' }} />
            </div>
            <span className="stat-value">{stats.totalHoursMonth.toFixed(2)} hrs</span>
            <span className="stat-meta">Total approved hours in current month</span>
          </div>
        </div>

        {/* Progress Gauge Ring */}
        <div className="stat-card" style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', padding: '1.25rem' }}>
          <div className="progress-ring-container">
            <svg width="100" height="100" viewBox="0 0 100 100">
              <circle 
                cx="50" 
                cy="50" 
                r="40" 
                fill="none" 
                stroke="rgba(255,255,255,0.03)" 
                strokeWidth="7"
              />
              <circle 
                className="progress-ring-circle"
                cx="50" 
                cy="50" 
                r="40" 
                fill="none" 
                stroke="var(--success)" 
                strokeWidth="7"
                strokeDasharray={2 * Math.PI * 40}
                strokeDashoffset={2 * Math.PI * 40 - (2 * Math.PI * 40 * (timesheets.length > 0 ? Math.round((timesheets.filter(t => t.status === 'APPROVED').length / timesheets.length) * 100) : 100)) / 100}
                strokeLinecap="round"
                transform="rotate(-90 50 50)"
              />
              <text 
                x="50" 
                y="55" 
                textAnchor="middle" 
                fill="var(--text-main)" 
                fontSize="1rem" 
                fontWeight="700"
              >
                {timesheets.length > 0 ? Math.round((timesheets.filter(t => t.status === 'APPROVED').length / timesheets.length) * 100) : 100}%
              </text>
            </svg>
          </div>
          <div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', marginBottom: '0.15rem' }}>Approval Rate</div>
            <div style={{ fontSize: '1.1rem', fontWeight: 700 }}>{timesheets.filter(t => t.status === 'APPROVED').length} / {timesheets.length} sheets</div>
            <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '0.15rem' }}>Completed status transitions</div>
          </div>
        </div>
      </div>

      {/* Pending Approvals Table with Bulk Actions */}
      <div className="card" style={{ marginBottom: '2rem' }}>
        <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
          <h3 className="card-title">Timesheets Awaiting Review & Approval</h3>
          {selectedPendingIds.length > 0 && (
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
              <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginRight: '0.25rem' }}>
                {selectedPendingIds.length} selected
              </span>
              <button 
                className="btn btn-success" 
                style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }}
                onClick={handleBulkApprove}
                disabled={submittingAction}
              >
                <CheckCheck size={14} />
                <span>Approve Selected</span>
              </button>
              <button 
                className="btn btn-danger" 
                style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }}
                onClick={() => { setActionError(''); setShowBulkRejectModal(true); }}
                disabled={submittingAction}
              >
                <X size={14} />
                <span>Reject Selected</span>
              </button>
            </div>
          )}
        </div>
        
        {pendingSheets.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '2.5rem', color: 'var(--text-muted)' }}>
            No timesheets currently pending review. Great job!
          </div>
        ) : (
          <div className="table-container">
            <table className="org-table">
              <thead>
                <tr>
                  <th style={{ width: '40px', textAlign: 'center' }}>
                    <input 
                      type="checkbox" 
                      checked={selectedPendingIds.length > 0 && selectedPendingIds.length === pendingSheets.length}
                      onChange={selectAllPending}
                      title="Select / Deselect all"
                    />
                  </th>
                  <th>Employee</th>
                  <th>Employee Code</th>
                  <th>Date</th>
                  <th>Total Hours</th>
                  <th>Number of Entries</th>
                  <th>Submitted Date</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {pendingSheets.map(sheet => {
                  const isChecked = selectedPendingIds.includes(sheet.id);
                  return (
                    <tr key={sheet.id} style={{ background: isChecked ? 'rgba(99, 102, 241, 0.08)' : 'transparent' }}>
                      <td style={{ textAlign: 'center' }}>
                        <input 
                          type="checkbox" 
                          checked={isChecked}
                          onChange={() => toggleSelectPending(sheet.id)}
                        />
                      </td>
                      <td><strong>{sheet.employee_name}</strong></td>
                      <td><code>{sheet.employee_code}</code></td>
                      <td>{new Date(sheet.date).toLocaleDateString([], { dateStyle: 'medium' })}</td>
                      <td><strong>{parseFloat(sheet.total_hours_sum).toFixed(2)} hrs</strong></td>
                      <td>{sheet.entries.length} rows</td>
                      <td>{new Date(sheet.submitted_at).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}</td>
                      <td>
                        <div style={{ display: 'flex', gap: '0.4rem' }}>
                          <button className="btn btn-secondary btn-icon" title="View Details" onClick={() => openViewModal(sheet)}>
                            <Eye size={14} />
                          </button>
                          <button className="btn btn-success btn-icon" title="Approve" onClick={() => handleApprove(sheet)} disabled={!sheetEditable || submittingAction}>
                            <Check size={14} />
                          </button>
                          <button className="btn btn-danger btn-icon" title="Reject" onClick={() => openRejectModal(sheet)} disabled={!sheetEditable || submittingAction}>
                            <X size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* MY RECENT PERSONAL TIMESHEETS & SUBMISSION HISTORY */}
      <div className="card" style={{ marginBottom: '2rem' }}>
        <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <FileText size={18} style={{ color: 'var(--primary)' }} />
            <h3 className="card-title" style={{ margin: 0 }}>My Personal Timesheets & Submissions ({myPersonalSheets.length})</h3>
          </div>
          <Link to="/my-timesheets" className="btn btn-secondary" style={{ fontSize: '0.8rem', padding: '0.3rem 0.75rem' }}>
            Open Timesheet Grid
          </Link>
        </div>

        {myPersonalSheets.length === 0 ? (
          <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>
            <CalendarDays size={32} style={{ margin: '0 auto 0.5rem', opacity: 0.4 }} />
            <p>You have not logged any personal timesheets yet.</p>
            <Link to="/my-timesheets" className="btn btn-primary" style={{ marginTop: '0.5rem', fontSize: '0.85rem' }}>
              Log Today's Timesheet
            </Link>
          </div>
        ) : (
          <div className="table-container">
            <table className="org-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Total Hours</th>
                  <th>Project Tasks</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {myPersonalSheets.slice(0, 7).map((ts) => (
                  <tr key={ts.id}>
                    <td>
                      <strong>{new Date(ts.date).toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</strong>
                    </td>
                    <td>
                      <span style={{ fontWeight: 700 }}>{parseFloat(ts.total_hours_sum).toFixed(2)} hrs</span>
                    </td>
                    <td>
                      <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                        {ts.entries?.length || 0} task allocation(s)
                      </span>
                    </td>
                    <td>
                      {ts.status === 'APPROVED' && <span className="badge badge-approved">Approved by Admin</span>}
                      {ts.status === 'SUBMITTED' && <span className="badge badge-submitted">Pending Admin Review</span>}
                      {ts.status === 'DRAFT' && <span className="badge badge-draft">Draft</span>}
                      {ts.status === 'REJECTED' && <span className="badge badge-rejected">Rejected</span>}
                      {ts.status === 'REOPENED' && <span className="badge badge-reopened">Reopened</span>}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <Link 
                        to="/my-timesheets" 
                        state={{ editDate: ts.date }}
                        className="btn btn-secondary" 
                        style={{ fontSize: '0.78rem', padding: '0.25rem 0.6rem', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                      >
                        <FileEdit size={13} />
                        <span>{ts.status === 'DRAFT' || ts.status === 'REOPENED' ? 'Edit / Fill' : 'View'}</span>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Department Analytics Charts */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '2rem' }}>
        {/* Hours by Employee Chart */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Approved Hours by Employee (Current Month)</h3>
          </div>
          {Object.keys(employeeHours).length === 0 ? (
            <p style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '2rem' }}>No approved hours recorded</p>
          ) : (
            <div className="bar-chart-container">
              {Object.keys(employeeHours).map((emp, index) => {
                const hrs = employeeHours[emp];
                const heightPct = (hrs / maxEmployeeHour) * 85;
                return (
                  <div className="bar-column" key={index}>
                    <div className="bar-filled" style={{ height: `${heightPct}%` }}>
                      <span className="bar-tooltip">{hrs.toFixed(1)} hrs</span>
                    </div>
                    <span className="bar-label" title={emp}>{emp.split(' ')[0]}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Hours by Project SO Chart */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Approved Hours by Project (Current Month)</h3>
          </div>
          {Object.keys(projectHours).length === 0 ? (
            <p style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '2rem' }}>No project hours recorded</p>
          ) : (
            <div className="bar-chart-container">
              {Object.keys(projectHours).map((so, index) => {
                const hrs = projectHours[so];
                const heightPct = (hrs / maxProjectHour) * 85;
                return (
                  <div className="bar-column" key={index}>
                    <div className="bar-filled" style={{ height: `${heightPct}%` }}>
                      <span className="bar-tooltip">{hrs.toFixed(1)} hrs</span>
                    </div>
                    <span className="bar-label" title={so}>{so}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* VIEW TIMESHEET DETAILS MODAL */}
      {showViewModal && selectedSheet && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '650px' }}>
            <div className="modal-header">
              <h3 className="modal-title">Timesheet Review: {selectedSheet.employee_name}</h3>
              <button className="modal-close" onClick={() => setShowViewModal(false)}>×</button>
            </div>
            <div className="modal-body">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1.5rem', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                <div>Date: <strong style={{ color: 'var(--text-main)' }}>{new Date(selectedSheet.date).toLocaleDateString([], { dateStyle: 'medium' })}</strong></div>
                <div>Total Working Hours: <strong style={{ color: 'var(--text-main)' }}>{parseFloat(selectedSheet.total_hours_sum).toFixed(2)} hours</strong></div>
                <div>Employee Code: <strong style={{ color: 'var(--text-main)' }}>{selectedSheet.employee_code}</strong></div>
                <div>Submitted At: <strong style={{ color: 'var(--text-main)' }}>{new Date(selectedSheet.submitted_at).toLocaleString()}</strong></div>
              </div>

              {actionError && <div className="alert-box alert-danger" style={{ marginBottom: '1rem' }}>{actionError}</div>}

              <div className="table-container">
                <table className="org-table">
                  <thead>
                    <tr>
                      <th>SO Number</th>
                      <th>Client</th>
                      <th>Start</th>
                      <th>End</th>
                      <th>Hours</th>
                      <th>Remark</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedSheet.entries.map((entry, index) => (
                      <tr key={index}>
                        <td><code>{entry.so_number}</code></td>
                        <td>{entry.client_name}</td>
                        <td>{entry.start_time.substring(0, 5)}</td>
                        <td>{entry.end_time.substring(0, 5)}</td>
                        <td><strong>{parseFloat(entry.total_hours).toFixed(2)}</strong></td>
                        <td style={{ fontSize: '0.8rem', maxWidth: '150px', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }} title={entry.remark}>{entry.remark}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setShowViewModal(false)}>Close</button>
              <button className="btn btn-danger" onClick={() => openRejectModal(selectedSheet)}>Reject</button>
              <button className="btn btn-success" onClick={() => handleApprove(selectedSheet)}>Approve Timesheet</button>
            </div>
          </div>
        </div>
      )}

      {/* SINGLE REJECT REASON MODAL */}
      {showRejectModal && selectedSheet && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h3 className="modal-title">Reject Timesheet: {selectedSheet.employee_name}</h3>
              <button className="modal-close" onClick={() => setShowRejectModal(false)}>×</button>
            </div>
            <form onSubmit={handleRejectSubmit}>
              <div className="modal-body">
                <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '1rem' }}>
                  Please provide a rejection reason. The employee will be notified and can edit and resubmit their draft.
                </p>
                {actionError && <div className="alert-box alert-danger">{actionError}</div>}
                <div className="form-group">
                  <label className="form-label">Rejection Comment *</label>
                  <textarea 
                    className="form-textarea" 
                    rows="3" 
                    placeholder="e.g. Please verify the allocated SO Number..." 
                    value={rejectionReason}
                    onChange={(e) => setRejectionReason(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowRejectModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-danger" disabled={submittingAction}>
                  {submittingAction ? 'Rejecting...' : 'Reject Timesheet'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* BULK REJECT REASON MODAL */}
      {showBulkRejectModal && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h3 className="modal-title">Bulk Reject ({selectedPendingIds.length}) Timesheets</h3>
              <button className="modal-close" onClick={() => setShowBulkRejectModal(false)}>×</button>
            </div>
            <form onSubmit={handleBulkRejectSubmit}>
              <div className="modal-body">
                <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '1rem' }}>
                  Provide a rejection reason for all <strong>{selectedPendingIds.length}</strong> selected timesheets. All employees will be notified with this message.
                </p>
                {actionError && <div className="alert-box alert-danger">{actionError}</div>}
                <div className="form-group">
                  <label className="form-label">Batch Rejection Reason *</label>
                  <textarea 
                    className="form-textarea" 
                    rows="3" 
                    placeholder="e.g. Timesheets returned for SO code verification..." 
                    value={bulkRejectReason}
                    onChange={(e) => setBulkRejectReason(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowBulkRejectModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-danger" disabled={submittingAction}>
                  {submittingAction ? 'Rejecting...' : `Reject ${selectedPendingIds.length} Timesheets`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default DepartmentDashboard;
