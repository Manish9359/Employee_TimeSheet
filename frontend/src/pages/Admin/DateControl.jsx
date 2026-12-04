import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { Calendar, Plus, RefreshCw, EyeOff, Lock, Unlock, AlertCircle } from 'lucide-react';

const DateControl = () => {
  const [reopenings, setReopenings] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);

  // Form Fields
  const [targetDate, setTargetDate] = useState('');
  const [scope, setScope] = useState('global'); // global, department, employee
  const [selectedDept, setSelectedDept] = useState('');
  const [selectedEmp, setSelectedEmp] = useState('');
  const [reopenReason, setReopenReason] = useState('');
  
  // Feedback
  const [feedback, setFeedback] = useState({ type: '', message: '' });
  const [submitting, setSubmitting] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      let reopenData = [];
      let reopenRes = await api.get('/date-control/control/');
      if (!reopenRes.ok) {
        reopenRes = await api.get('/date-control/');
      }
      if (reopenRes.ok) {
        const d = await reopenRes.json();
        reopenData = Array.isArray(d) ? d : (d.results || []);
      }
      setReopenings(reopenData);

      const deptRes = await api.get('/departments/');
      if (deptRes.ok) {
        const d = await deptRes.json();
        setDepartments(Array.isArray(d) ? d : (d.results || []));
      }

      const empRes = await api.get('/users/');
      if (empRes.ok) {
        const users = await empRes.json();
        const userList = Array.isArray(users) ? users : (users.results || []);
        setEmployees(userList.filter(u => u.role === 'EMPLOYEE' || u.role === 'DEPT_HEAD'));
      }
    } catch (err) {
      console.error(err);
      setFeedback({ type: 'danger', message: 'Failed to connect to backend server.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleReopenSubmit = async (e) => {
    e.preventDefault();
    if (!targetDate || !reopenReason.trim()) {
      setFeedback({ type: 'danger', message: 'Date and Reason are required.' });
      return;
    }

    if (scope === 'department' && !selectedDept) {
      setFeedback({ type: 'danger', message: 'Please select a department.' });
      return;
    }
    if (scope === 'employee' && !selectedEmp) {
      setFeedback({ type: 'danger', message: 'Please select an employee.' });
      return;
    }

    setSubmitting(true);
    setFeedback({ type: '', message: '' });

    const payload = {
      date: targetDate,
      reason: reopenReason,
      employee: scope === 'employee' ? selectedEmp : null,
      department: scope === 'department' ? selectedDept : null
    };

    try {
      let res = await api.post('/date-control/control/reopen/', payload);
      if (!res.ok) {
        res = await api.post('/date-control/reopen/', payload);
      }
      if (res.ok) {
        setFeedback({ type: 'success', message: `Successfully reopened date ${targetDate}.` });
        setTargetDate('');
        setReopenReason('');
        setSelectedDept('');
        setSelectedEmp('');
        loadData();
      } else {
        const err = await res.json();
        setFeedback({ type: 'danger', message: err.error || err.detail || 'Failed to reopen date.' });
      }
    } catch (err) {
      setFeedback({ type: 'danger', message: 'Network error occurred.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCloseReopening = async (id) => {
    if (!window.confirm("Are you sure you want to close this reopened date? Employees will no longer be able to log time past the deadline.")) {
      return;
    }
    try {
      let res = await api.post(`/date-control/control/${id}/close/`);
      if (!res.ok) {
        res = await api.post(`/date-control/${id}/close/`);
      }
      if (res.ok) {
        setFeedback({ type: 'success', message: 'Reopened date locked successfully.' });
        loadData();
      } else {
        setFeedback({ type: 'danger', message: 'Failed to close reopened date.' });
      }
    } catch (err) {
      console.error(err);
      setFeedback({ type: 'danger', message: 'Network error occurred.' });
    }
  };

  return (
    <div>
      <div className="page-header">
        <div className="page-title-group">
          <h2 className="page-title">Submission Date Control</h2>
          <p className="page-subtitle">Reopen specific calendar dates for submission past the deadline</p>
        </div>
      </div>

      {feedback.message && (
        <div className={`alert-box alert-${feedback.type}`}>{feedback.message}</div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '2rem' }}>
        {/* Reopen Date Form */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Create Date Override (Reopen)</h3>
          </div>
          <form onSubmit={handleReopenSubmit}>
            <div className="form-group">
              <label className="form-label">Date to Reopen *</label>
              <input 
                type="date" 
                className="form-input" 
                value={targetDate} 
                onChange={(e) => setTargetDate(e.target.value)} 
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Override Scope</label>
              <div style={{ display: 'flex', gap: '1rem', marginTop: '0.25rem' }}>
                <label style={{ fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                  <input type="radio" name="scope" value="global" checked={scope === 'global'} onChange={() => setScope('global')} />
                  Organization-wide
                </label>
                <label style={{ fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                  <input type="radio" name="scope" value="department" checked={scope === 'department'} onChange={() => setScope('department')} />
                  Department
                </label>
                <label style={{ fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                  <input type="radio" name="scope" value="employee" checked={scope === 'employee'} onChange={() => setScope('employee')} />
                  Single User
                </label>
              </div>
            </div>

            {scope === 'department' && (
              <div className="form-group">
                <label className="form-label">Select Department *</label>
                <select className="form-select" value={selectedDept} onChange={(e) => setSelectedDept(e.target.value)} required>
                  <option value="">-- Choose Department --</option>
                  {departments.map(d => (
                    <option key={d.id} value={d.id}>{d.name} ({d.code})</option>
                  ))}
                </select>
              </div>
            )}

            {scope === 'employee' && (
              <div className="form-group">
                <label className="form-label">Select Employee User *</label>
                <select className="form-select" value={selectedEmp} onChange={(e) => setSelectedEmp(e.target.value)} required>
                  <option value="">-- Choose Employee --</option>
                  {employees.map(emp => (
                    <option key={emp.id} value={emp.id}>{emp.full_name} ({emp.employee_code})</option>
                  ))}
                </select>
              </div>
            )}

            <div className="form-group">
              <label className="form-label">Reason for Override *</label>
              <textarea 
                className="form-textarea" 
                rows="3" 
                placeholder="Detail why this date is being reopened..." 
                value={reopenReason}
                onChange={(e) => setReopenReason(e.target.value)}
                required
              />
            </div>

            <button type="submit" className="btn btn-primary" style={{ width: '100%', justifyContent: 'center' }} disabled={submitting}>
              <Plus size={16} />
              <span>{submitting ? 'Creating Override...' : 'Reopen Selection'}
              </span>
            </button>
          </form>
        </div>

        {/* Reopened Dates List */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Active Date Overrides</h3>
          </div>

          {loading ? (
            <div style={{ textAlign: 'center', padding: '2rem' }}>
              <div className="loader-spinner" style={{ margin: '0 auto', width: '30px', height: '30px' }}></div>
            </div>
          ) : (
            <div style={{ maxHeight: '420px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {reopenings.filter(r => r.is_reopened).length === 0 ? (
                <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                  No active date overrides. All submission deadlines are fully locked.
                </div>
              ) : (
                reopenings.filter(r => r.is_reopened).map((r) => {
                  let scopeText = "Global (All users)";
                  if (r.employee) {
                    scopeText = `User: ${r.employee_name} (${r.employee_code})`;
                  } else if (r.department) {
                    scopeText = `Department: ${r.department_name}`;
                  }
                  
                  return (
                    <div key={r.id} style={{ padding: '1rem', border: '1px solid var(--border-color)', borderRadius: '10px', backgroundColor: 'rgba(255,255,255,0.015)' }}>
                      <div style={{ display: 'flex', justifyItems: 'center', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                        <span style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <Unlock size={14} style={{ color: 'var(--warning)' }} />
                          {new Date(r.date).toLocaleDateString([], { dateStyle: 'medium' })}
                        </span>
                        <button className="btn btn-secondary" style={{ padding: '0.2rem 0.5rem', fontSize: '0.75rem', borderColor: 'var(--danger)', color: 'var(--danger)' }} onClick={() => handleCloseReopening(r.id)}>
                          Close
                        </button>
                      </div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                        <div>Scope: <strong style={{ color: 'var(--text-main)' }}>{scopeText}</strong></div>
                        <div>Reopened By: <span>{r.reopened_by_name}</span></div>
                        <div>At: <span>{new Date(r.reopened_at).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}</span></div>
                        <div style={{ marginTop: '0.5rem', padding: '0.4rem', borderRadius: '4px', backgroundColor: 'rgba(0,0,0,0.15)' }}>
                          <strong>Reason:</strong> "{r.reason}"
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default DateControl;
