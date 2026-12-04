import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { Plus, Edit2, Check, X, ShieldAlert } from 'lucide-react';

const DepartmentsControl = () => {
  const [departments, setDepartments] = useState([]);
  const [deptHeads, setDeptHeads] = useState([]);
  const [loading, setLoading] = useState(true);
  
  // Modals state
  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedDept, setSelectedDept] = useState(null);
  
  // Form fields
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [deptHead, setDeptHead] = useState('');
  const [isActive, setIsActive] = useState(true);
  
  const [feedback, setFeedback] = useState({ type: '', message: '' });
  const [modalFeedback, setModalFeedback] = useState({ type: '', message: '' });
  const [submitting, setSubmitting] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const dRes = await api.get('/departments/');
      const uRes = await api.get('/users/');
      if (dRes.ok) setDepartments(await dRes.ok ? await dRes.json() : []);
      if (uRes.ok) {
        const users = await uRes.json();
        // Load eligible department heads
        setDeptHeads(users.filter(u => u.role === 'DEPT_HEAD' || u.role === 'ADMIN'));
      }
    } catch (err) {
      setFeedback({ type: 'danger', message: 'Failed to load department data.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const openCreateModal = () => {
    setSelectedDept(null);
    setName('');
    setCode('');
    setDeptHead('');
    setIsActive(true);
    setModalFeedback({ type: '', message: '' });
    setShowEditModal(true);
  };

  const openEditModal = (dept) => {
    setSelectedDept(dept);
    setName(dept.name);
    setCode(dept.code);
    setDeptHead(dept.department_head || '');
    setIsActive(dept.is_active);
    setModalFeedback({ type: '', message: '' });
    setShowEditModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name || !code) {
      setModalFeedback({ type: 'danger', message: 'Department Name and Code are required.' });
      return;
    }

    setSubmitting(true);
    setModalFeedback({ type: '', message: '' });

    const payload = {
      name,
      code: code.toUpperCase(),
      department_head: deptHead || null,
      is_active: isActive
    };

    try {
      let res;
      if (selectedDept) {
        res = await api.put(`/departments/${selectedDept.id}/`, payload);
      } else {
        res = await api.post('/departments/', payload);
      }

      if (res.ok) {
        setFeedback({ type: 'success', message: `Department successfully ${selectedDept ? 'updated' : 'created'}.` });
        setShowEditModal(false);
        loadData();
      } else {
        const err = await res.json();
        const msg = err.code || err.detail || 'Save operation failed.';
        setModalFeedback({ type: 'danger', message: Array.isArray(msg) ? msg[0] : msg });
      }
    } catch (err) {
      setModalFeedback({ type: 'danger', message: 'Network error occurred.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div className="page-title-group">
          <h2 className="page-title">Departments Management</h2>
          <p className="page-subtitle">Configure organization business units and assign active Department Heads</p>
        </div>
        <button className="btn btn-primary" onClick={openCreateModal}>
          <Plus size={16} />
          <span>Add Department</span>
        </button>
      </div>

      {feedback.message && (
        <div className={`alert-box alert-${feedback.type}`}>{feedback.message}</div>
      )}

      {loading ? (
        <div style={{ textAlign: 'center', padding: '3rem' }}>
          <div className="loader-spinner" style={{ margin: '0 auto' }}></div>
        </div>
      ) : (
        <div className="card">
          <div className="table-container">
            <table className="org-table">
              <thead>
                <tr>
                  <th>Department Name</th>
                  <th>Department Code</th>
                  <th>Department Head</th>
                  <th>Head Employee Code</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {departments.map(d => (
                  <tr key={d.id}>
                    <td><strong>{d.name}</strong></td>
                    <td><code>{d.code}</code></td>
                    <td>{d.department_head_name || '-'}</td>
                    <td>{d.department_head_code ? <code>{d.department_head_code}</code> : '-'}</td>
                    <td>
                      {d.is_active ? (
                        <span className="badge badge-approved">Active</span>
                      ) : (
                        <span className="badge badge-rejected">Inactive</span>
                      )}
                    </td>
                    <td>
                      <button className="btn btn-secondary btn-icon" title="Edit Department" onClick={() => openEditModal(d)}>
                        <Edit2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* CREATE / EDIT MODAL */}
      {showEditModal && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h3 className="modal-title">{selectedDept ? 'Edit Department Details' : 'Create Department'}</h3>
              <button className="modal-close" onClick={() => setShowEditModal(false)}>×</button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="modal-body">
                {modalFeedback.message && (
                  <div className={`alert-box alert-${modalFeedback.type}`}>{modalFeedback.message}</div>
                )}
                
                <div className="form-group">
                  <label className="form-label">Department Name *</label>
                  <input type="text" className="form-input" placeholder="e.g. Information Technology" value={name} onChange={(e) => setName(e.target.value)} required />
                </div>

                <div className="form-group">
                  <label className="form-label">Department Code (Short ID) *</label>
                  <input type="text" className="form-input" placeholder="e.g. IT" value={code} onChange={(e) => setCode(e.target.value)} required disabled={!!selectedDept} />
                </div>

                <div className="form-group">
                  <label className="form-label">Assign Department Head</label>
                  <select className="form-select" value={deptHead} onChange={(e) => setDeptHead(e.target.value)}>
                    <option value="">-- No Head Assigned --</option>
                    {deptHeads.map(h => (
                      <option key={h.id} value={h.id}>{h.full_name} ({h.employee_code})</option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                    <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
                    Department is Active
                  </label>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowEditModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? 'Saving...' : 'Save Department'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default DepartmentsControl;
