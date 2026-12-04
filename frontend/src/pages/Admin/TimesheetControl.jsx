import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { Search, Eye, FileEdit, Clock, RefreshCw, Trash2, History, AlertTriangle, X, Check } from 'lucide-react';

const TimesheetControl = () => {
  const [timesheets, setTimesheets] = useState([]);
  const [loading, setLoading] = useState(true);
  
  // Filters
  const [searchEmployee, setSearchEmployee] = useState('');
  const [selectedDept, setSelectedDept] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [selectedDate, setSelectedDate] = useState('');
  
  // Data options
  const [departments, setDepartments] = useState([]);
  const [projects, setProjects] = useState([]);
  
  // Modals
  const [selectedSheet, setSelectedSheet] = useState(null);
  const [showViewModal, setShowViewModal] = useState(false);
  const [showReopenModal, setShowReopenModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showAuditModal, setShowAuditModal] = useState(false);
  
  // Action payloads
  const [reopenReason, setReopenReason] = useState('');
  const [editReason, setEditReason] = useState('');
  const [editEntries, setEditEntries] = useState([]);
  const [auditHistory, setAuditHistory] = useState([]);
  
  // Feedback
  const [feedback, setFeedback] = useState({ type: '', message: '' });
  const [modalFeedback, setModalFeedback] = useState({ type: '', message: '' });
  const [actionLoading, setActionLoading] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const tsRes = await api.get('/timesheets/');
      const deptRes = await api.get('/departments/');
      const projRes = await api.get('/so-projects/');

      if (tsRes.ok) setTimesheets(await tsRes.json());
      if (deptRes.ok) setDepartments(await deptRes.json());
      if (projRes.ok) setProjects(await projRes.json());
    } catch (err) {
      setFeedback({ type: 'danger', message: 'Failed to connect to server.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Filter timesheets
  const filteredSheets = timesheets.filter(ts => {
    const nameMatch = ts.employee_name.toLowerCase().includes(searchEmployee.toLowerCase()) || 
                      ts.employee_code.toLowerCase().includes(searchEmployee.toLowerCase());
    const deptMatch = !selectedDept || ts.department_code === selectedDept;
    const statusMatch = !selectedStatus || ts.status === selectedStatus;
    const dateMatch = !selectedDate || ts.date === selectedDate;
    return nameMatch && deptMatch && statusMatch && dateMatch;
  });

  // Reopen Timesheet submit
  const handleReopen = async (e) => {
    e.preventDefault();
    if (!reopenReason.trim()) {
      setModalFeedback({ type: 'danger', message: 'Reason is required.' });
      return;
    }

    setActionLoading(true);
    setModalFeedback({ type: '', message: '' });
    try {
      const res = await api.post(`/timesheets/${selectedSheet.id}/reopen/`, { reason: reopenReason });
      if (res.ok) {
        setFeedback({ type: 'success', message: `Timesheet reopened successfully for date ${selectedSheet.date}.` });
        setShowReopenModal(false);
        setReopenReason('');
        loadData();
      } else {
        const err = await res.json();
        setModalFeedback({ type: 'danger', message: err.error || 'Failed to reopen timesheet.' });
      }
    } catch (err) {
      setModalFeedback({ type: 'danger', message: 'Network error occurred.' });
    } finally {
      setActionLoading(false);
    }
  };

  // Load audit history
  const loadAuditHistory = async (sheet) => {
    setSelectedSheet(sheet);
    try {
      const res = await api.get(`/timesheets/${sheet.id}/audit-history/`);
      if (res.ok) {
        setAuditHistory(await res.json());
        setShowAuditModal(true);
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Open Edit Modal (loads dynamic entries list)
  const openEditModal = (sheet) => {
    setSelectedSheet(sheet);
    setEditReason('');
    setModalFeedback({ type: '', message: '' });
    setEditEntries(sheet.entries.map(e => ({
      id: e.id,
      start_time: e.start_time.substring(0, 5),
      end_time: e.end_time.substring(0, 5),
      so_project: typeof e.so_project === 'object' ? e.so_project.id : e.so_project,
      remark: e.remark
    })));
    setShowEditModal(true);
  };

  const handleEditRowChange = (index, field, value) => {
    const updated = [...editEntries];
    updated[index][field] = value;
    setEditEntries(updated);
  };

  const addEditRow = () => {
    setEditEntries([...editEntries, {
      start_time: '09:00',
      end_time: '17:00',
      so_project: '',
      remark: ''
    }]);
  };

  const removeEditRow = (index) => {
    setEditEntries(editEntries.filter((_, idx) => idx !== index));
  };

  // Save admin correction
  const handleAdminEditSubmit = async (e) => {
    e.preventDefault();
    if (!editReason.trim()) {
      setModalFeedback({ type: 'danger', message: 'Modification reason is required for auditing.' });
      return;
    }

    // Basic rows checks
    for (let i = 0; i < editEntries.length; i++) {
      const row = editEntries[i];
      if (!row.so_project || !row.start_time || !row.end_time || !row.remark.trim()) {
        setModalFeedback({ type: 'danger', message: `Row ${i + 1} has incomplete fields.` });
        return;
      }
    }

    setActionLoading(true);
    setModalFeedback({ type: '', message: '' });

    const payload = {
      date: selectedSheet.date,
      reason: editReason,
      entries: editEntries.map(e => ({
        start_time: e.start_time + ':00',
        end_time: e.end_time + ':00',
        so_project: e.so_project,
        remark: e.remark
      }))
    };

    try {
      const res = await api.put(`/timesheets/${selectedSheet.id}/`, payload);
      if (res.ok) {
        setFeedback({ type: 'success', message: 'Timesheet corrected and changes logged in audit trail.' });
        setShowEditModal(false);
        loadData();
      } else {
        const err = await res.json();
        setModalFeedback({ type: 'danger', message: err.error || 'Failed to save modifications.' });
      }
    } catch (err) {
      setModalFeedback({ type: 'danger', message: 'Network error occurred.' });
    } finally {
      setActionLoading(false);
    }
  };

  // Delete timesheet
  const handleDeleteTimesheet = async (sheet) => {
    if (!window.confirm(`WARNING: Are you sure you want to permanently delete the timesheet for ${sheet.employee_name} on ${sheet.date}? This will delete all entries.`)) {
      return;
    }
    try {
      const res = await api.delete(`/timesheets/${sheet.id}/`);
      if (res.ok) {
        setFeedback({ type: 'success', message: 'Timesheet deleted and logged.' });
        loadData();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const getStatusBadge = (status) => {
    if (status === 'DRAFT') return <span className="badge badge-draft">Draft</span>;
    if (status === 'SUBMITTED') return <span className="badge badge-submitted">Submitted</span>;
    if (status === 'APPROVED') return <span className="badge badge-approved">Approved</span>;
    if (status === 'REJECTED') return <span className="badge badge-rejected">Rejected</span>;
    if (status === 'REOPENED') return <span className="badge badge-reopened">Reopened</span>;
  };

  return (
    <div>
      <div className="page-header">
        <div className="page-title-group">
          <h2 className="page-title">Timesheet Control Center</h2>
          <p className="page-subtitle">Review, reopen, delete, or correct timesheets organization-wide</p>
        </div>
      </div>

      {feedback.message && (
        <div className={`alert-box alert-${feedback.type}`}>{feedback.message}</div>
      )}

      {/* Filters */}
      <div className="filter-panel">
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label">Search Employee</label>
          <div style={{ position: 'relative' }}>
            <input 
              type="text" 
              className="form-input" 
              placeholder="Name or employee code..."
              value={searchEmployee}
              onChange={(e) => setSearchEmployee(e.target.value)}
            />
          </div>
        </div>

        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label">Department</label>
          <select className="form-select" value={selectedDept} onChange={(e) => setSelectedDept(e.target.value)}>
            <option value="">All Departments</option>
            {departments.map(d => (
              <option key={d.id} value={d.code}>{d.name}</option>
            ))}
          </select>
        </div>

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

        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label">Date</label>
          <input type="date" className="form-input" value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} />
        </div>
      </div>

      {/* Grid Table */}
      {loading ? (
        <div style={{ textAlign: 'center', padding: '3rem' }}>
          <div className="loader-spinner" style={{ margin: '0 auto' }}></div>
          <p style={{ marginTop: '1rem', color: 'var(--text-muted)' }}>Loading records...</p>
        </div>
      ) : (
        <div className="card">
          <div className="table-container">
            <table className="org-table">
              <thead>
                <tr>
                  <th>Employee Code</th>
                  <th>Employee Name</th>
                  <th>Department</th>
                  <th>Date</th>
                  <th>Total Hours</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredSheets.map(sheet => (
                  <tr key={sheet.id}>
                    <td><code>{sheet.employee_code}</code></td>
                    <td>{sheet.employee_name}</td>
                    <td>{sheet.department_code}</td>
                    <td>{new Date(sheet.date).toLocaleDateString([], { dateStyle: 'medium' })}</td>
                    <td><strong>{parseFloat(sheet.total_hours_sum).toFixed(2)} hrs</strong></td>
                    <td>{getStatusBadge(sheet.status)}</td>
                    <td>
                      <div style={{ display: 'flex', gap: '0.4rem' }}>
                        <button className="btn btn-secondary btn-icon" title="View Details" onClick={() => { setSelectedSheet(sheet); setShowViewModal(true); }}>
                          <Eye size={15} />
                        </button>
                        <button className="btn btn-secondary btn-icon" title="Reopen Record" onClick={() => { setSelectedSheet(sheet); setShowReopenModal(true); }}>
                          <RefreshCw size={15} style={{ color: 'var(--warning)' }} />
                        </button>
                        <button className="btn btn-secondary btn-icon" title="Edit/Correct Entries" onClick={() => openEditModal(sheet)}>
                          <FileEdit size={15} style={{ color: 'var(--info)' }} />
                        </button>
                        <button className="btn btn-secondary btn-icon" title="Audit History" onClick={() => loadAuditHistory(sheet)}>
                          <History size={15} />
                        </button>
                        <button className="btn btn-secondary btn-icon" title="Delete timesheet" onClick={() => handleDeleteTimesheet(sheet)}>
                          <Trash2 size={15} style={{ color: 'var(--danger)' }} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* VIEW DETAILS MODAL */}
      {showViewModal && selectedSheet && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '650px' }}>
            <div className="modal-header">
              <h3 className="modal-title">Timesheet Details</h3>
              <button className="modal-close" onClick={() => setShowViewModal(false)}>×</button>
            </div>
            <div className="modal-body">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1.5rem', fontSize: '0.85rem' }}>
                <div>Employee Name: <strong>{selectedSheet.employee_name} ({selectedSheet.employee_code})</strong></div>
                <div>Date: <strong>{selectedSheet.date}</strong></div>
                <div>Status: {getStatusBadge(selectedSheet.status)}</div>
                <div>Total Hours: <strong>{parseFloat(selectedSheet.total_hours_sum).toFixed(2)}</strong></div>
              </div>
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
                    {selectedSheet.entries.map((e, idx) => (
                      <tr key={idx}>
                        <td><code>{e.so_number}</code></td>
                        <td>{e.client_name}</td>
                        <td>{e.start_time.substring(0, 5)}</td>
                        <td>{e.end_time.substring(0, 5)}</td>
                        <td><strong>{parseFloat(e.total_hours).toFixed(2)}</strong></td>
                        <td>{e.remark}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setShowViewModal(false)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {/* REOPEN MODAL */}
      {showReopenModal && selectedSheet && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h3 className="modal-title">Reopen Timesheet</h3>
              <button className="modal-close" onClick={() => setShowReopenModal(false)}>×</button>
            </div>
            <form onSubmit={handleReopen}>
              <div className="modal-body">
                <div className="alert-box alert-warning">
                  Reopening this timesheet allows the employee to modify their records. This action will be logged in the audit trail.
                </div>
                {modalFeedback.message && (
                  <div className={`alert-box alert-${modalFeedback.type}`}>{modalFeedback.message}</div>
                )}
                <div className="form-group">
                  <label className="form-label">Reason for Reopening</label>
                  <textarea 
                    className="form-textarea" 
                    rows="3" 
                    placeholder="Provide a reason..." 
                    value={reopenReason}
                    onChange={(e) => setReopenReason(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowReopenModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-warning" disabled={actionLoading}>
                  {actionLoading ? 'Reopening...' : 'Reopen Timesheet'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* AUDIT LOG MODAL */}
      {showAuditModal && selectedSheet && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '680px' }}>
            <div className="modal-header">
              <h3 className="modal-title">Status Transition Audit Trail</h3>
              <button className="modal-close" onClick={() => setShowAuditModal(false)}>×</button>
            </div>
            <div className="modal-body" style={{ maxHeight: '420px', overflowY: 'auto' }}>
              {auditHistory.length === 0 ? (
                <p style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No status history recorded</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  {auditHistory.map((log, index) => (
                    <div key={index} style={{ padding: '1rem', border: '1px solid var(--border-color)', borderRadius: '8px', backgroundColor: 'rgba(255,255,255,0.01)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.25rem', fontSize: '0.85rem' }}>
                        <strong>{log.action}</strong>
                        <span style={{ color: 'var(--text-muted)' }}>{log.created_at}</span>
                      </div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '0.5rem' }}>
                        Performed By: <strong>{log.performed_by_name} ({log.performed_by_role})</strong>
                      </div>
                      <div style={{ fontSize: '0.8rem' }}>
                        Transition: <span className="badge badge-draft">{log.previous_status}</span> &rarr; <span className="badge badge-draft">{log.new_status}</span>
                      </div>
                      {log.comments && (
                        <div style={{ marginTop: '0.5rem', fontSize: '0.8rem', padding: '0.5rem', backgroundColor: 'rgba(0,0,0,0.2)', borderRadius: '4px' }}>
                          <strong>Reason/Comment:</strong> "{log.comments}"
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setShowAuditModal(false)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {/* EDIT MODAL FOR ADMIN CORRECTIONS */}
      {showEditModal && selectedSheet && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '850px' }}>
            <div className="modal-header">
              <h3 className="modal-title">Admin Correction Mode: {selectedSheet.employee_name}</h3>
              <button className="modal-close" onClick={() => setShowEditModal(false)}>×</button>
            </div>
            <form onSubmit={handleAdminEditSubmit}>
              <div className="modal-body" style={{ maxHeight: '450px', overflowY: 'auto' }}>
                <div className="alert-box alert-danger" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <AlertTriangle size={18} />
                  <span>This timesheet has already been approved. Any modification will be recorded in the audit trail.</span>
                </div>

                {modalFeedback.message && (
                  <div className={`alert-box alert-${modalFeedback.type}`}>{modalFeedback.message}</div>
                )}

                <div className="table-container" style={{ overflow: 'visible', marginBottom: '1.5rem' }}>
                  <table className="org-table">
                    <thead>
                      <tr>
                        <th>Start</th>
                        <th>End</th>
                        <th>SO Project</th>
                        <th>Remark</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {editEntries.map((row, idx) => (
                        <tr key={idx}>
                          <td>
                            <input 
                              type="time" 
                              className="form-input" 
                              value={row.start_time} 
                              onChange={(e) => handleEditRowChange(idx, 'start_time', e.target.value)}
                              required
                            />
                          </td>
                          <td>
                            <input 
                              type="time" 
                              className="form-input" 
                              value={row.end_time} 
                              onChange={(e) => handleEditRowChange(idx, 'end_time', e.target.value)}
                              required
                            />
                          </td>
                          <td>
                            <select 
                              className="form-select"
                              value={row.so_project}
                              onChange={(e) => handleEditRowChange(idx, 'so_project', e.target.value)}
                              required
                            >
                              <option value="">-- Project --</option>
                              {projects.map(p => (
                                <option key={p.id} value={p.id}>{p.so_number} - {p.client_name}</option>
                              ))}
                            </select>
                          </td>
                          <td>
                            <input 
                              type="text" 
                              className="form-input" 
                              value={row.remark} 
                              onChange={(e) => handleEditRowChange(idx, 'remark', e.target.value)}
                              required
                            />
                          </td>
                          <td>
                            <button type="button" className="btn btn-secondary btn-icon" onClick={() => removeEditRow(idx)} style={{ padding: '0.25rem' }}>
                              <Trash2 size={14} style={{ color: 'var(--danger)' }} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <button type="button" className="btn btn-secondary" onClick={addEditRow} style={{ marginBottom: '1.5rem' }}>
                  Add Row
                </button>

                <div className="form-group">
                  <label className="form-label" style={{ color: 'var(--text-main)', fontWeight: 600 }}>Reason for Modification *</label>
                  <textarea 
                    className="form-textarea" 
                    rows="2" 
                    placeholder="Enter reason for correction..." 
                    value={editReason}
                    onChange={(e) => setEditReason(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowEditModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-danger" disabled={actionLoading}>
                  {actionLoading ? 'Saving...' : 'Save Correction'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default TimesheetControl;
