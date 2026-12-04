import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { Plus, Trash2, UserCheck, Calendar, Search, Layers, CheckSquare, Square, Filter, Users } from 'lucide-react';

const SOAssignmentsControl = () => {
  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [projects, setProjects] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);

  // Selection state
  const [selectedEmp, setSelectedEmp] = useState('');
  const [empSearch, setEmpSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  
  // Single Assign Modal state
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [selectedSO, setSelectedSO] = useState('');
  const [validFrom, setValidFrom] = useState('');
  const [validUntil, setValidUntil] = useState('');
  
  // Bulk Assign Modal state
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [bulkSelectedSOs, setBulkSelectedSOs] = useState([]);
  const [bulkSelectedUsers, setBulkSelectedUsers] = useState([]);
  const [bulkDeptFilter, setBulkDeptFilter] = useState('');
  const [bulkUserSearch, setBulkUserSearch] = useState('');
  const [bulkValidFrom, setBulkValidFrom] = useState('');
  const [bulkValidUntil, setBulkValidUntil] = useState('');

  const [feedback, setFeedback] = useState({ type: '', message: '' });
  const [modalFeedback, setModalFeedback] = useState({ type: '', message: '' });
  const [submitting, setSubmitting] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [empRes, deptRes, projRes, assignRes] = await Promise.all([
        api.get('/users/'),
        api.get('/departments/'),
        api.get('/so-projects/'),
        api.get('/so-assignments/')
      ]);

      if (empRes.ok) {
        const users = await empRes.json();
        setEmployees(users.filter(u => u.role === 'EMPLOYEE' || u.role === 'DEPT_HEAD'));
      }
      if (deptRes.ok) {
        setDepartments(await deptRes.json());
      }
      if (projRes.ok) {
        const projs = await projRes.json();
        setProjects(projs.filter(p => p.status === 'ACTIVE'));
      }
      if (assignRes.ok) {
        setAssignments(await assignRes.json());
      }
    } catch (err) {
      setFeedback({ type: 'danger', message: 'Failed to connect to backend assignment server.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleOpenAssignModal = () => {
    if (!selectedEmp) {
      setFeedback({ type: 'danger', message: 'Please select an employee first.' });
      return;
    }
    
    const today = new Date();
    const y = today.getFullYear();
    const m = String(today.getMonth() + 1).padStart(2, '0');
    setValidFrom(`${y}-${m}-01`);
    const lastDay = new Date(y, today.getMonth() + 1, 0).getDate();
    setValidUntil(`${y}-${m}-${lastDay}`);

    setSelectedSO('');
    setModalFeedback({ type: '', message: '' });
    setShowAssignModal(true);
  };

  const handleOpenBulkModal = () => {
    const today = new Date();
    const y = today.getFullYear();
    const m = String(today.getMonth() + 1).padStart(2, '0');
    setBulkValidFrom(`${y}-${m}-01`);
    const lastDay = new Date(y, today.getMonth() + 1, 0).getDate();
    setBulkValidUntil(`${y}-${m}-${lastDay}`);

    setBulkSelectedSOs([]);
    setBulkSelectedUsers([]);
    setBulkDeptFilter('');
    setBulkUserSearch('');
    setModalFeedback({ type: '', message: '' });
    setShowBulkModal(true);
  };

  const handleAssignSubmit = async (e) => {
    e.preventDefault();
    if (!selectedSO || !validFrom || !validUntil) {
      setModalFeedback({ type: 'danger', message: 'All fields are required.' });
      return;
    }

    if (validFrom > validUntil) {
      setModalFeedback({ type: 'danger', message: 'Valid From date cannot be after Valid Until.' });
      return;
    }

    setSubmitting(true);
    setModalFeedback({ type: '', message: '' });

    const payload = {
      user: selectedEmp,
      so_project: selectedSO,
      valid_from: validFrom,
      valid_until: validUntil,
      status: 'ACTIVE'
    };

    try {
      const res = await api.post('/so-assignments/', payload);
      if (res.ok) {
        setFeedback({ type: 'success', message: 'Project successfully assigned to employee.' });
        setShowAssignModal(false);
        loadData();
      } else {
        const err = await res.json();
        const msg = err.non_field_errors || err.detail || 'Assignment failed. Check for duplicate mappings.';
        setModalFeedback({ type: 'danger', message: Array.isArray(msg) ? msg[0] : msg });
      }
    } catch (err) {
      setModalFeedback({ type: 'danger', message: 'Network error occurred.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleBulkAssignSubmit = async (e) => {
    e.preventDefault();
    if (bulkSelectedSOs.length === 0) {
      setModalFeedback({ type: 'danger', message: 'Please select at least one SO Project.' });
      return;
    }
    if (bulkSelectedUsers.length === 0) {
      setModalFeedback({ type: 'danger', message: 'Please select at least one Employee.' });
      return;
    }
    if (!bulkValidFrom || !bulkValidUntil) {
      setModalFeedback({ type: 'danger', message: 'Valid dates are required.' });
      return;
    }
    if (bulkValidFrom > bulkValidUntil) {
      setModalFeedback({ type: 'danger', message: 'Valid From cannot be after Valid Until.' });
      return;
    }

    setSubmitting(true);
    setModalFeedback({ type: '', message: '' });

    try {
      const res = await api.post('/so-assignments/bulk-assign/', {
        so_project_ids: bulkSelectedSOs,
        user_ids: bulkSelectedUsers,
        valid_from: bulkValidFrom,
        valid_until: bulkValidUntil
      });

      if (res.ok) {
        const data = await res.json();
        setFeedback({ type: 'success', message: data.message });
        setShowBulkModal(false);
        loadData();
      } else {
        const err = await res.json();
        setModalFeedback({ type: 'danger', message: err.error || 'Bulk assignment failed.' });
      }
    } catch (err) {
      setModalFeedback({ type: 'danger', message: 'Network error occurred.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleRemoveAssignment = async (id, soNo, empName) => {
    if (!window.confirm(`Are you sure you want to remove assignment for ${empName} -> ${soNo}?`)) {
      return;
    }

    try {
      const res = await api.delete(`/so-assignments/${id}/`);
      if (res.ok) {
        setFeedback({ type: 'success', message: 'Assignment removed successfully.' });
        loadData();
      } else {
        setFeedback({ type: 'danger', message: 'Failed to remove assignment.' });
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Filtered employees for left pane
  const filteredEmployees = employees.filter(e => {
    const matchesDept = !deptFilter || String(e.department) === String(deptFilter);
    const matchesSearch = !empSearch || 
      e.full_name.toLowerCase().includes(empSearch.toLowerCase()) || 
      e.employee_code.toLowerCase().includes(empSearch.toLowerCase());
    return matchesDept && matchesSearch;
  });

  // Filtered employees for bulk modal
  const bulkFilteredUsers = employees.filter(e => {
    const matchesDept = !bulkDeptFilter || String(e.department) === String(bulkDeptFilter);
    const matchesSearch = !bulkUserSearch || 
      e.full_name.toLowerCase().includes(bulkUserSearch.toLowerCase()) || 
      e.employee_code.toLowerCase().includes(bulkUserSearch.toLowerCase());
    return matchesDept && matchesSearch;
  });

  const toggleBulkUser = (userId) => {
    setBulkSelectedUsers(prev => 
      prev.includes(userId) ? prev.filter(id => id !== userId) : [...prev, userId]
    );
  };

  const selectAllBulkUsers = () => {
    const visibleIds = bulkFilteredUsers.map(u => u.id);
    const allSelected = visibleIds.every(id => bulkSelectedUsers.includes(id));
    if (allSelected) {
      setBulkSelectedUsers(prev => prev.filter(id => !visibleIds.includes(id)));
    } else {
      setBulkSelectedUsers(prev => Array.from(new Set([...prev, ...visibleIds])));
    }
  };

  const toggleBulkSO = (soId) => {
    setBulkSelectedSOs(prev => 
      prev.includes(soId) ? prev.filter(id => id !== soId) : [...prev, soId]
    );
  };

  // Find assignments for the currently selected employee
  const currentEmpAssignments = assignments.filter(a => String(a.user) === String(selectedEmp));
  const selectedEmpDetails = employees.find(e => String(e.id) === String(selectedEmp));

  return (
    <div>
      <div className="page-header">
        <div className="page-title-group">
          <h2 className="page-title">User Project SO Assignments</h2>
          <p className="page-subtitle">Map employees to active projects individually or in bulk across departments</p>
        </div>
        <button className="btn btn-primary" onClick={handleOpenBulkModal}>
          <Layers size={16} />
          <span>Bulk Assign SOs (Multiple Users)</span>
        </button>
      </div>

      {feedback.message && (
        <div className={`alert-box alert-${feedback.type}`}>{feedback.message}</div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '340px 1fr', gap: '1.5rem', alignItems: 'flex-start' }}>
        {/* Left Side: Select Employee */}
        <div className="card" style={{ padding: '1.25rem' }}>
          <div className="form-group" style={{ marginBottom: '0.75rem' }}>
            <label className="form-label" style={{ fontWeight: 600 }}>Filter by Department</label>
            <select 
              className="form-select" 
              value={deptFilter} 
              onChange={(e) => setDeptFilter(e.target.value)}
              style={{ fontSize: '0.85rem' }}
            >
              <option value="">All Departments</option>
              {departments.map(d => (
                <option key={d.id} value={d.id}>{d.name} ({d.code})</option>
              ))}
            </select>
          </div>

          <div className="form-group" style={{ marginBottom: '1rem' }}>
            <label className="form-label" style={{ fontWeight: 600 }}>Search Employee</label>
            <input 
              type="text" 
              className="form-input" 
              placeholder="Search code or name..." 
              value={empSearch}
              onChange={(e) => setEmpSearch(e.target.value)}
              style={{ fontSize: '0.85rem' }}
            />
          </div>

          <div className="form-group">
            <label className="form-label" style={{ fontWeight: 600 }}>Select Employee ({filteredEmployees.length})</label>
            <div style={{ maxHeight: '320px', overflowY: 'auto', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '0.4rem' }}>
              {filteredEmployees.map(emp => (
                <div 
                  key={emp.id}
                  onClick={() => { setSelectedEmp(emp.id); setFeedback({ type: '', message: '' }); }}
                  style={{
                    padding: '0.6rem 0.75rem',
                    borderRadius: '6px',
                    cursor: 'pointer',
                    marginBottom: '0.25rem',
                    background: String(selectedEmp) === String(emp.id) ? 'var(--primary)' : 'transparent',
                    color: String(selectedEmp) === String(emp.id) ? '#fff' : 'inherit',
                    fontSize: '0.85rem',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.15rem'
                  }}
                >
                  <div style={{ fontWeight: 600 }}>{emp.full_name}</div>
                  <div style={{ fontSize: '0.75rem', opacity: 0.85 }}>{emp.employee_code} • {emp.department_name || 'No Dept'}</div>
                </div>
              ))}
            </div>
          </div>

          {selectedEmpDetails && (
            <div style={{ marginTop: '1.25rem', padding: '0.75rem', borderRadius: '8px', background: 'rgba(255,255,255,0.02)', border: '1px solid var(--border-color)', fontSize: '0.85rem', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
              <div>Code: <strong style={{ color: 'var(--text-main)' }}>{selectedEmpDetails.employee_code}</strong></div>
              <div>Email: <span style={{ color: 'var(--text-main)' }}>{selectedEmpDetails.email}</span></div>
              <div>Department: <span style={{ color: 'var(--text-main)' }}>{selectedEmpDetails.department_name}</span></div>
              <div>Active SOs: <strong style={{ color: 'var(--primary)' }}>{currentEmpAssignments.length}</strong></div>
            </div>
          )}
        </div>

        {/* Right Side: Assignments List */}
        <div className="card" style={{ minHeight: '380px' }}>
          <div className="card-header" style={{ marginBottom: '1rem' }}>
            <h3 className="card-title">
              {selectedEmpDetails ? `SO Assignments for ${selectedEmpDetails.full_name}` : 'SO Assignments'}
            </h3>
            {selectedEmp && (
              <button className="btn btn-primary" style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem' }} onClick={handleOpenAssignModal}>
                <Plus size={14} />
                <span>Assign Single SO</span>
              </button>
            )}
          </div>

          {!selectedEmp ? (
            <div style={{ padding: '4rem 2rem', textAlign: 'center', color: 'var(--text-muted)' }}>
              Please select an employee from the left panel to manage their project authorizations.
            </div>
          ) : currentEmpAssignments.length === 0 ? (
            <div style={{ padding: '4rem 2rem', textAlign: 'center', color: 'var(--text-muted)' }}>
              No project assignments found for this employee. They will not be able to log any timesheets.
            </div>
          ) : (
            <div className="table-container">
              <table className="org-table">
                <thead>
                  <tr>
                    <th>SO Number</th>
                    <th>Client Name</th>
                    <th>Project Name</th>
                    <th>Valid From</th>
                    <th>Valid Until</th>
                    <th>Assigned By</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {currentEmpAssignments.map(a => (
                    <tr key={a.id}>
                      <td><code>{a.so_number}</code></td>
                      <td><strong>{a.client_name}</strong></td>
                      <td>{a.project_name}</td>
                      <td>{new Date(a.valid_from).toLocaleDateString([], { dateStyle: 'medium' })}</td>
                      <td>{new Date(a.valid_until).toLocaleDateString([], { dateStyle: 'medium' })}</td>
                      <td>{a.assigned_by_name}</td>
                      <td>
                        <button 
                          className="btn btn-secondary btn-icon" 
                          style={{ color: 'var(--danger)', padding: '0.35rem' }} 
                          title="Remove Assignment"
                          onClick={() => handleRemoveAssignment(a.id, a.so_number, selectedEmpDetails.full_name)}
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* SINGLE ASSIGN SO MODAL */}
      {showAssignModal && selectedEmpDetails && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '480px' }}>
            <div className="modal-header">
              <h3 className="modal-title">Assign SO Project: {selectedEmpDetails.full_name}</h3>
              <button className="modal-close" onClick={() => setShowAssignModal(false)}>×</button>
            </div>
            <form onSubmit={handleAssignSubmit}>
              <div className="modal-body">
                {modalFeedback.message && (
                  <div className={`alert-box alert-${modalFeedback.type}`}>{modalFeedback.message}</div>
                )}

                <div className="form-group">
                  <label className="form-label">Select Project *</label>
                  <select 
                    className="form-select" 
                    value={selectedSO} 
                    onChange={(e) => setSelectedSO(e.target.value)}
                    required
                  >
                    <option value="">-- Choose Project --</option>
                    {projects.map(p => (
                      <option key={p.id} value={p.id}>
                        {p.so_number} - {p.client_name} ({p.project_name})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Authorized From *</label>
                  <input 
                    type="date" 
                    className="form-input" 
                    value={validFrom} 
                    onChange={(e) => setValidFrom(e.target.value)} 
                    required 
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Authorized Until *</label>
                  <input 
                    type="date" 
                    className="form-input" 
                    value={validUntil} 
                    onChange={(e) => setValidUntil(e.target.value)} 
                    required 
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowAssignModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? 'Assigning...' : 'Assign Project'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* BULK ASSIGN MODAL */}
      {showBulkModal && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '850px' }}>
            <div className="modal-header">
              <h3 className="modal-title">Bulk Assign SO Projects to Multiple Users</h3>
              <button className="modal-close" onClick={() => setShowBulkModal(false)}>×</button>
            </div>
            <form onSubmit={handleBulkAssignSubmit}>
              <div className="modal-body" style={{ maxHeight: '560px', overflowY: 'auto' }}>
                {modalFeedback.message && (
                  <div className={`alert-box alert-${modalFeedback.type}`}>{modalFeedback.message}</div>
                )}

                {/* Date Validity Panel */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1.25rem', background: 'rgba(255,255,255,0.02)', padding: '0.75rem', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">Authorized From *</label>
                    <input 
                      type="date" 
                      className="form-input" 
                      value={bulkValidFrom} 
                      onChange={(e) => setBulkValidFrom(e.target.value)} 
                      required 
                    />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">Authorized Until *</label>
                    <input 
                      type="date" 
                      className="form-input" 
                      value={bulkValidUntil} 
                      onChange={(e) => setBulkValidUntil(e.target.value)} 
                      required 
                    />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.3fr', gap: '1.25rem' }}>
                  {/* SO Projects Selection */}
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                      <label className="form-label" style={{ fontWeight: 600, marginBottom: 0 }}>
                        1. Select SO Projects ({bulkSelectedSOs.length}/{projects.length})
                      </label>
                      <button 
                        type="button" 
                        className="btn btn-secondary" 
                        style={{ fontSize: '0.75rem', padding: '0.2rem 0.5rem' }}
                        onClick={() => {
                          if (bulkSelectedSOs.length === projects.length) setBulkSelectedSOs([]);
                          else setBulkSelectedSOs(projects.map(p => p.id));
                        }}
                      >
                        {bulkSelectedSOs.length === projects.length ? 'Deselect All' : 'Select All'}
                      </button>
                    </div>

                    <div style={{ maxHeight: '360px', overflowY: 'auto', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '0.4rem' }}>
                      {projects.map(p => {
                        const checked = bulkSelectedSOs.includes(p.id);
                        return (
                          <div 
                            key={p.id}
                            onClick={() => toggleBulkSO(p.id)}
                            style={{
                              padding: '0.5rem 0.6rem',
                              borderRadius: '6px',
                              cursor: 'pointer',
                              marginBottom: '0.25rem',
                              background: checked ? 'rgba(99, 102, 241, 0.15)' : 'transparent',
                              border: checked ? '1px solid var(--primary)' : '1px solid transparent',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '0.5rem',
                              fontSize: '0.85rem'
                            }}
                          >
                            <input type="checkbox" checked={checked} onChange={() => {}} />
                            <div>
                              <div style={{ fontWeight: 600 }}><code>{p.so_number}</code> - {p.client_name}</div>
                              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{p.project_name}</div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Multi-Department & Users Selection Tree */}
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                      <label className="form-label" style={{ fontWeight: 600, marginBottom: 0 }}>
                        2. Select Users by Department ({bulkSelectedUsers.length}/{employees.length})
                      </label>
                      <button 
                        type="button" 
                        className="btn btn-secondary" 
                        style={{ fontSize: '0.75rem', padding: '0.2rem 0.5rem' }}
                        onClick={() => {
                          if (bulkSelectedUsers.length === employees.length) setBulkSelectedUsers([]);
                          else setBulkSelectedUsers(employees.map(u => u.id));
                        }}
                      >
                        {bulkSelectedUsers.length === employees.length ? 'Deselect All Users' : 'Select All Org Users'}
                      </button>
                    </div>

                    {/* Quick Department Toggle Chips */}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', marginBottom: '0.75rem' }}>
                      {departments.map(d => {
                        const deptUsers = employees.filter(e => e.department === d.id);
                        const selectedInDept = deptUsers.filter(u => bulkSelectedUsers.includes(u.id)).length;
                        const isAllSelected = deptUsers.length > 0 && selectedInDept === deptUsers.length;
                        const isPartial = selectedInDept > 0 && selectedInDept < deptUsers.length;

                        return (
                          <button
                            key={d.id}
                            type="button"
                            onClick={() => {
                              const deptUserIds = deptUsers.map(u => u.id);
                              if (isAllSelected) {
                                setBulkSelectedUsers(prev => prev.filter(id => !deptUserIds.includes(id)));
                              } else {
                                setBulkSelectedUsers(prev => Array.from(new Set([...prev, ...deptUserIds])));
                              }
                            }}
                            style={{
                              fontSize: '0.75rem',
                              padding: '0.25rem 0.6rem',
                              borderRadius: '20px',
                              border: isAllSelected ? '1px solid var(--primary)' : isPartial ? '1px solid var(--warning)' : '1px solid var(--border-color)',
                              background: isAllSelected ? 'var(--primary)' : isPartial ? 'rgba(234, 179, 8, 0.15)' : 'rgba(255,255,255,0.03)',
                              color: isAllSelected ? '#fff' : 'inherit',
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.3rem'
                            }}
                            title={`Click to toggle all ${d.name} employees`}
                          >
                            <span>{isAllSelected ? '✓' : isPartial ? '◑' : '+'}</span>
                            <span>{d.code} ({selectedInDept}/{deptUsers.length})</span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Department Grouped List */}
                    <div style={{ maxHeight: '305px', overflowY: 'auto', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '0.5rem' }}>
                      {departments.map(d => {
                        const deptUsers = employees.filter(e => e.department === d.id);
                        const selectedInDept = deptUsers.filter(u => bulkSelectedUsers.includes(u.id)).length;
                        const isAllSelected = deptUsers.length > 0 && selectedInDept === deptUsers.length;

                        return (
                          <div key={d.id} style={{ marginBottom: '0.75rem', border: '1px solid rgba(255,255,255,0.05)', borderRadius: '6px', background: 'rgba(255,255,255,0.01)' }}>
                            {/* Department Master Header Row */}
                            <div 
                              style={{ 
                                display: 'flex', 
                                alignItems: 'center', 
                                justifyContent: 'space-between', 
                                padding: '0.4rem 0.6rem', 
                                background: 'rgba(255,255,255,0.03)',
                                borderBottom: '1px solid rgba(255,255,255,0.05)',
                                cursor: 'pointer'
                              }}
                              onClick={() => {
                                const deptUserIds = deptUsers.map(u => u.id);
                                if (isAllSelected) {
                                  setBulkSelectedUsers(prev => prev.filter(id => !deptUserIds.includes(id)));
                                } else {
                                  setBulkSelectedUsers(prev => Array.from(new Set([...prev, ...deptUserIds])));
                                }
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 600, fontSize: '0.85rem' }}>
                                <input 
                                  type="checkbox" 
                                  checked={isAllSelected}
                                  onChange={() => {}}
                                />
                                <span>{d.name} ({d.code})</span>
                              </div>
                              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                                {selectedInDept} of {deptUsers.length} selected
                              </span>
                            </div>

                            {/* Individual Users within Department */}
                            <div style={{ padding: '0.3rem 0.6rem', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.3rem' }}>
                              {deptUsers.map(u => {
                                const isUserChecked = bulkSelectedUsers.includes(u.id);
                                return (
                                  <div
                                    key={u.id}
                                    onClick={() => toggleBulkUser(u.id)}
                                    style={{
                                      padding: '0.3rem 0.4rem',
                                      borderRadius: '4px',
                                      cursor: 'pointer',
                                      background: isUserChecked ? 'rgba(99, 102, 241, 0.12)' : 'transparent',
                                      border: isUserChecked ? '1px solid var(--primary)' : '1px solid transparent',
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: '0.4rem',
                                      fontSize: '0.75rem'
                                    }}
                                  >
                                    <input type="checkbox" checked={isUserChecked} onChange={() => {}} />
                                    <div style={{ textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }} title={`${u.full_name} (${u.employee_code})`}>
                                      <strong>{u.employee_code}</strong> - {u.full_name.split(' ')[0]}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowBulkModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? 'Assigning...' : `Assign ${bulkSelectedSOs.length} Project(s) to ${bulkSelectedUsers.length} Selected User(s)`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default SOAssignmentsControl;
