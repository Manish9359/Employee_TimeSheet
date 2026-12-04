import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import SlideDrawer from '../../components/Common/SlideDrawer';
import { 
  Plus, 
  Edit2, 
  ShieldAlert, 
  KeyRound, 
  Check, 
  X, 
  Search, 
  Eye, 
  EyeOff, 
  Building, 
  Factory, 
  Filter,
  UploadCloud,
  FileSpreadsheet,
  Download,
  CheckCircle,
  AlertCircle,
  Calculator,
  Sparkles
} from 'lucide-react';

const UsersControl = () => {
  const [users, setUsers] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [formulas, setFormulas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterStaffType, setFilterStaffType] = useState('');
  const [visiblePasswords, setVisiblePasswords] = useState({});
  
  // Modals state
  const [showEditModal, setShowEditModal] = useState(false);
  const [showPwModal, setShowPwModal] = useState(false);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  
  // Form fields
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [employeeCode, setEmployeeCode] = useState('');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState('EMPLOYEE');
  const [staffType, setStaffType] = useState('OFFICE');
  const [department, setDepartment] = useState('');
  const [monthlyCtc, setMonthlyCtc] = useState('0.00');
  const [hourlyRate, setHourlyRate] = useState('0.00');
  const [billingRate, setBillingRate] = useState('0.00');
  const [appliedFormula, setAppliedFormula] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [password, setPassword] = useState(''); // Only used for creation / update
  const [newPassword, setNewPassword] = useState(''); // Used for reset
  
  // CSV Upload state
  const [csvFile, setCsvFile] = useState(null);
  const [csvPreview, setCsvPreview] = useState([]);
  const [uploadResults, setUploadResults] = useState(null);
  const [uploading, setUploading] = useState(false);

  const [feedback, setFeedback] = useState({ type: '', message: '' });
  const [modalFeedback, setModalFeedback] = useState({ type: '', message: '' });
  const [submitting, setSubmitting] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [uRes, dRes, fRes] = await Promise.all([
        api.get('/users/'),
        api.get('/departments/'),
        api.get('/cost-formulas/')
      ]);
      if (uRes.ok) setUsers(await uRes.json());
      if (dRes.ok) setDepartments(await dRes.json());
      if (fRes.ok) setFormulas(await fRes.json());
    } catch (err) {
      setFeedback({ type: 'danger', message: 'Failed to load user data.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Quick live formula calculation in browser
  const autoCalculateRate = (ctcVal = monthlyCtc, shift = staffType, formId = appliedFormula) => {
    const ctc = parseFloat(ctcVal) || 0;
    if (ctc <= 0) return;

    let selectedF = formulas.find(f => f.id === parseInt(formId)) || formulas.find(f => f.is_default) || formulas[0];
    if (!selectedF) {
      // Default formula: 22d x 8.5h for office, 26d x 8.0h for factory
      const days = shift === 'FACTORY' ? 26 : 22;
      const hours = shift === 'FACTORY' ? 8.0 : 8.5;
      const calculated = ctc / (days * hours);
      setHourlyRate(calculated.toFixed(2));
      setBillingRate((calculated * 1.5).toFixed(2));
      return;
    }

    const days = shift === 'FACTORY' ? selectedF.working_days_factory : selectedF.working_days_office;
    const hours = parseFloat(selectedF.daily_work_hours || 8.5);
    const overhead = parseFloat(selectedF.overhead_pct || 0);
    const allowance = parseFloat(selectedF.fixed_allowance_hourly || 0);
    const markup = parseFloat(selectedF.billing_markup_pct || 50);

    const baseRate = (days * hours) > 0 ? (ctc / (days * hours)) : 0;
    const calculatedHourly = baseRate * (1 + overhead / 100) + allowance;
    const calculatedBilling = calculatedHourly * (1 + markup / 100);

    setHourlyRate(calculatedHourly.toFixed(2));
    setBillingRate(calculatedBilling.toFixed(2));
    if (selectedF.id && !appliedFormula) {
      setAppliedFormula(selectedF.id);
    }
  };

  const openCreateModal = () => {
    setSelectedUser(null);
    setUsername('');
    setEmail('');
    setEmployeeCode('');
    setFullName('');
    setRole('EMPLOYEE');
    setStaffType('OFFICE');
    setDepartment('');
    setMonthlyCtc('0.00');
    setHourlyRate('0.00');
    setBillingRate('0.00');
    setAppliedFormula(formulas.find(f => f.is_default)?.id || '');
    setIsActive(true);
    setPassword('');
    setModalFeedback({ type: '', message: '' });
    setShowEditModal(true);
  };

  const openEditModal = (user) => {
    setSelectedUser(user);
    setUsername(user.username);
    setEmail(user.email);
    setEmployeeCode(user.employee_code);
    setFullName(user.full_name);
    setRole(user.role);
    setStaffType(user.staff_type || 'OFFICE');
    setDepartment(user.department || '');
    setMonthlyCtc(user.monthly_ctc !== undefined ? user.monthly_ctc : '0.00');
    setHourlyRate(user.hourly_rate !== undefined ? user.hourly_rate : '0.00');
    setBillingRate(user.billing_rate !== undefined ? user.billing_rate : '0.00');
    setAppliedFormula(user.applied_formula || '');
    setIsActive(user.is_active);
    setPassword(user.plain_password || '');
    setModalFeedback({ type: '', message: '' });
    setShowEditModal(true);
  };

  const openPwModal = (user) => {
    setSelectedUser(user);
    setNewPassword(user.plain_password || '');
    setModalFeedback({ type: '', message: '' });
    setShowPwModal(true);
  };

  const openUploadModal = () => {
    setCsvFile(null);
    setCsvPreview([]);
    setUploadResults(null);
    setModalFeedback({ type: '', message: '' });
    setShowUploadModal(true);
  };

  // CSV Template Downloader
  const downloadUsersTemplate = () => {
    const csvContent = [
      'employee_code,full_name,email,username,role,department_code,staff_type,monthly_ctc,hourly_rate,billing_rate,password',
      'EMP101,John Doe,john.doe@organization.com,john101,EMPLOYEE,IT,OFFICE,65000.00,347.59,521.39,Emp101Pass',
      'EMP102,Sarah Smith,sarah.smith@organization.com,sarah102,EMPLOYEE,HR,OFFICE,50000.00,267.38,401.07,Emp102Pass',
      'EMP103,Mike Factory,mike.f@organization.com,mike103,EMPLOYEE,OPS,FACTORY,40000.00,192.31,288.46,Emp103Pass',
      'MGR104,David Manager,david.m@organization.com,david104,DEPT_HEAD,FIN,OFFICE,95000.00,508.02,762.03,Mgr104Pass'
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', 'users_upload_template.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setCsvFile(file);
    setUploadResults(null);
    setModalFeedback({ type: '', message: '' });

    // Parse preview
    const reader = new FileReader();
    reader.onload = (evt) => {
      const text = evt.target.result;
      const lines = text.split(/\r\n|\n/).filter(line => line.trim() !== '');
      if (lines.length > 1) {
        const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
        const previewRows = lines.slice(1, 6).map(line => {
          const vals = line.split(',').map(v => v.trim());
          const obj = {};
          headers.forEach((h, idx) => {
            obj[h] = vals[idx] || '';
          });
          return obj;
        });
        setCsvPreview(previewRows);
      }
    };
    reader.readAsText(file);
  };

  const handleBulkUpload = async (e) => {
    e.preventDefault();
    if (!csvFile) {
      setModalFeedback({ type: 'danger', message: 'Please select a valid CSV file to upload.' });
      return;
    }

    setUploading(true);
    setModalFeedback({ type: '', message: '' });

    const formData = new FormData();
    formData.append('file', csvFile);

    try {
      const res = await api.post('/users/bulk-upload/', formData);
      if (res.ok) {
        const data = await res.json();
        setUploadResults(data);
        setFeedback({ 
          type: 'success', 
          message: `Bulk import completed: ${data.created_count} user(s) created, ${data.updated_count} user(s) updated.` 
        });
        loadData();
      } else {
        const err = await res.json();
        setModalFeedback({ type: 'danger', message: err.error || 'Failed to process CSV file.' });
      }
    } catch (err) {
      setModalFeedback({ type: 'danger', message: 'Network error occurred during bulk upload.' });
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!username || !email || !employeeCode || !fullName) {
      setModalFeedback({ type: 'danger', message: 'All starred fields are required.' });
      return;
    }

    setSubmitting(true);
    setModalFeedback({ type: '', message: '' });

    const payload = {
      username,
      email,
      employee_code: employeeCode,
      full_name: fullName,
      role,
      staff_type: staffType,
      department: department || null,
      monthly_ctc: parseFloat(monthlyCtc) || 0.00,
      hourly_rate: parseFloat(hourlyRate) || 0.00,
      billing_rate: parseFloat(billingRate) || 0.00,
      applied_formula: appliedFormula ? parseInt(appliedFormula) : null,
      is_active: isActive
    };

    if (password) {
      payload.password = password;
    } else if (!selectedUser) {
      payload.password = employeeCode;
    }

    try {
      let res;
      if (selectedUser) {
        res = await api.put(`/users/${selectedUser.id}/`, payload);
      } else {
        res = await api.post('/users/', payload);
      }

      if (res.ok) {
        setFeedback({ type: 'success', message: `User account successfully ${selectedUser ? 'updated' : 'created'}.` });
        setShowEditModal(false);
        loadData();
      } else {
        const err = await res.json();
        const msg = err.username || err.email || err.employee_code || err.detail || 'Save operation failed.';
        setModalFeedback({ type: 'danger', message: Array.isArray(msg) ? msg[0] : msg });
      }
    } catch (err) {
      setModalFeedback({ type: 'danger', message: 'Network error occurred.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handlePwSubmit = async (e) => {
    e.preventDefault();
    if (!newPassword.trim()) {
      setModalFeedback({ type: 'danger', message: 'Password cannot be blank.' });
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post(`/users/${selectedUser.id}/reset-password/`, { password: newPassword });
      if (res.ok) {
        setFeedback({ type: 'success', message: `Password reset successfully for user ${selectedUser.username}.` });
        setShowPwModal(false);
        loadData();
      } else {
        const err = await res.json();
        setModalFeedback({ type: 'danger', message: err.error || 'Reset failed.' });
      }
    } catch (err) {
      setModalFeedback({ type: 'danger', message: 'Network error occurred.' });
    } finally {
      setSubmitting(false);
    }
  };

  const togglePasswordVisibility = (userId) => {
    setVisiblePasswords(prev => ({
      ...prev,
      [userId]: !prev[userId]
    }));
  };

  // Filter users
  const filteredUsers = users.filter(u => {
    const matchesSearch = 
      u.full_name.toLowerCase().includes(search.toLowerCase()) || 
      u.username.toLowerCase().includes(search.toLowerCase()) || 
      u.employee_code.toLowerCase().includes(search.toLowerCase());
    const matchesStaffType = !filterStaffType || u.staff_type === filterStaffType;
    return matchesSearch && matchesStaffType;
  });

  return (
    <div>
      <div className="page-header">
        <div className="page-title-group">
          <h2 className="page-title">User Accounts Control</h2>
          <p className="page-subtitle">Configure organization user logins, staff shifts, roles, passwords, and department groups</p>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
          <Link to="/admin/cost-formulas" className="btn btn-secondary" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
            <Calculator size={16} style={{ color: 'var(--primary)' }} />
            <span>Cost Formulation Matrix</span>
          </Link>
          <button className="btn btn-secondary" onClick={openUploadModal}>
            <UploadCloud size={16} />
            <span>Import Users (CSV)</span>
          </button>
          <button className="btn btn-primary" onClick={openCreateModal}>
            <Plus size={16} />
            <span>Add New User</span>
          </button>
        </div>
      </div>

      {feedback.message && (
        <div className={`alert-box alert-${feedback.type}`}>{feedback.message}</div>
      )}

      {/* Search & Shift Filter Panel */}
      <div className="filter-panel" style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', marginBottom: '1.5rem' }}>
        <div className="form-group" style={{ marginBottom: 0, minWidth: '260px', flex: 1 }}>
          <label className="form-label">Search Users</label>
          <input 
            type="text" 
            className="form-input" 
            placeholder="Name, username, or code..." 
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="form-group" style={{ marginBottom: 0, width: '260px' }}>
          <label className="form-label">Staff / Shift Schedule</label>
          <select 
            className="form-select" 
            value={filterStaffType} 
            onChange={(e) => setFilterStaffType(e.target.value)}
          >
            <option value="">All Shifts & Staff Types</option>
            <option value="OFFICE">🏢 Office Staff (Sat & Sun Off)</option>
            <option value="FACTORY">🏭 Factory Staff (Sun Off Only)</option>
          </select>
        </div>
      </div>

      {/* Users table */}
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
                  <th>Employee Code</th>
                  <th>Full Name</th>
                  <th>Username</th>
                  <th>Shift / Staff Type</th>
                  <th>Role</th>
                  <th>Department</th>
                  <th>Monthly CTC / Cost (₹)</th>
                  <th>User Password</th>
                  <th>Password Status</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map(u => (
                  <tr key={u.id}>
                    <td><code>{u.employee_code}</code></td>
                    <td><strong>{u.full_name}</strong></td>
                    <td>{u.username}</td>
                    <td>
                      {u.staff_type === 'FACTORY' ? (
                        <span 
                          className="badge" 
                          style={{ background: 'rgba(245, 158, 11, 0.15)', color: '#f59e0b', border: '1px solid rgba(245, 158, 11, 0.3)', display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.75rem' }}
                          title="Factory Staff Schedule: Sunday Off Only (Works Saturday)"
                        >
                          <Factory size={12} />
                          <span>Factory (Sun Off)</span>
                        </span>
                      ) : (
                        <span 
                          className="badge" 
                          style={{ background: 'rgba(59, 130, 246, 0.15)', color: '#3b82f6', border: '1px solid rgba(59, 130, 246, 0.3)', display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.75rem' }}
                          title="Office Staff Schedule: Saturday & Sunday Off"
                        >
                          <Building size={12} />
                          <span>Office (Sat & Sun Off)</span>
                        </span>
                      )}
                    </td>
                    <td>
                      <span className="badge badge-draft" style={{ textTransform: 'capitalize' }}>
                        {u.role === 'DEPT_HEAD' ? 'Dept Head' : u.role.toLowerCase()}
                      </span>
                    </td>
                    <td>{u.department_name || '-'}</td>
                    <td>
                      <div style={{ display: 'flex', flexDirection: 'column' }}>
                        {parseFloat(u.monthly_ctc || 0) > 0 ? (
                          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                            CTC: <strong style={{ color: 'var(--text-main)' }}>₹{parseFloat(u.monthly_ctc).toLocaleString('en-IN')}</strong>/mo
                          </span>
                        ) : null}
                        <span style={{ fontWeight: 700, color: 'var(--primary)' }}>
                          ₹{parseFloat(u.hourly_rate || 0).toFixed(2)}/hr
                        </span>
                        {parseFloat(u.billing_rate || 0) > 0 && (
                          <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                            Bill: ₹{parseFloat(u.billing_rate).toFixed(2)}
                          </span>
                        )}
                        {u.applied_formula_name && (
                          <span style={{ fontSize: '0.68rem', color: '#f59e0b', marginTop: '0.15rem' }} title={u.applied_formula_name}>
                            ⚡ {u.applied_formula_name.slice(0, 20)}...
                          </span>
                        )}
                      </div>
                    </td>
                    <td>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', background: 'rgba(0,0,0,0.15)', padding: '0.2rem 0.5rem', borderRadius: '6px' }}>
                        <code style={{ fontSize: '0.85rem', minWidth: '70px', userSelect: 'all' }}>
                          {visiblePasswords[u.id] ? (u.plain_password || '••••••••') : '••••••••'}
                        </code>
                        <button 
                          type="button" 
                          className="btn btn-secondary btn-icon" 
                          style={{ padding: '0.15rem', height: '22px', width: '22px', border: 'none', background: 'transparent' }} 
                          title={visiblePasswords[u.id] ? 'Hide password' : 'Show password'}
                          onClick={() => togglePasswordVisibility(u.id)}
                        >
                          {visiblePasswords[u.id] ? <EyeOff size={13} /> : <Eye size={13} />}
                        </button>
                      </div>
                    </td>
                    <td>
                      {u.is_first_login ? (
                        <span className="badge badge-warning" style={{ fontSize: '0.75rem' }} title="User has not changed their initial password yet">
                          Initial (Must Change)
                        </span>
                      ) : (
                        <span className="badge badge-approved" style={{ fontSize: '0.75rem' }} title="User has set their personalized password">
                          Password Set
                        </span>
                      )}
                    </td>
                    <td>
                      {u.is_active ? (
                        <span className="badge badge-approved">Active</span>
                      ) : (
                        <span className="badge badge-rejected">Suspended</span>
                      )}
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '0.4rem' }}>
                        <button className="btn btn-secondary btn-icon" title="Edit Profile" onClick={() => openEditModal(u)}>
                          <Edit2 size={14} />
                        </button>
                        <button className="btn btn-secondary btn-icon" title="Reset Password" onClick={() => openPwModal(u)}>
                          <KeyRound size={14} style={{ color: 'var(--warning)' }} />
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

      {/* BULK CSV IMPORT MODAL */}
      {showUploadModal && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '650px' }}>
            <div className="modal-header">
              <h3 className="modal-title">Bulk Import User Accounts via CSV</h3>
              <button className="modal-close" onClick={() => setShowUploadModal(false)}>×</button>
            </div>
            <form onSubmit={handleBulkUpload}>
              <div className="modal-body" style={{ maxHeight: '520px', overflowY: 'auto' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', background: 'rgba(255,255,255,0.02)', padding: '0.75rem 1rem', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>Need a formatted CSV template?</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Includes all required columns and sample rows.</div>
                  </div>
                  <button type="button" className="btn btn-secondary" onClick={downloadUsersTemplate} style={{ fontSize: '0.8rem', padding: '0.35rem 0.75rem' }}>
                    <Download size={14} />
                    <span>Download CSV Template</span>
                  </button>
                </div>

                {modalFeedback.message && (
                  <div className={`alert-box alert-${modalFeedback.type}`}>{modalFeedback.message}</div>
                )}

                {/* Upload Results Box */}
                {uploadResults && (
                  <div style={{ marginBottom: '1rem', padding: '0.75rem 1rem', borderRadius: '8px', background: uploadResults.errors?.length > 0 ? 'rgba(234, 179, 8, 0.1)' : 'rgba(34, 197, 94, 0.1)', border: uploadResults.errors?.length > 0 ? '1px solid var(--warning)' : '1px solid var(--success)' }}>
                    <div style={{ fontWeight: 700, fontSize: '0.9rem', marginBottom: '0.3rem', color: uploadResults.errors?.length > 0 ? 'var(--warning)' : 'var(--success)' }}>
                      Import Summary:
                    </div>
                    <div style={{ fontSize: '0.85rem' }}>
                      • <strong>{uploadResults.created_count}</strong> new user accounts created.<br />
                      • <strong>{uploadResults.updated_count}</strong> existing accounts updated.<br />
                      {uploadResults.errors?.length > 0 && (
                        <div style={{ marginTop: '0.5rem', color: 'var(--danger)' }}>
                          <strong>Warnings / Errors ({uploadResults.errors.length}):</strong>
                          <ul style={{ margin: '0.25rem 0 0 1rem', fontSize: '0.75rem' }}>
                            {uploadResults.errors.map((err, idx) => (
                              <li key={idx}>{err}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                <div className="form-group">
                  <label className="form-label">Select CSV File (.csv) *</label>
                  <input 
                    type="file" 
                    accept=".csv" 
                    className="form-input" 
                    onChange={handleFileChange}
                    required
                  />
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    Supported columns: <code>employee_code</code>, <code>full_name</code>, <code>email</code>, <code>username</code>, <code>role</code>, <code>department_code</code>, <code>staff_type</code>, <code>password</code>
                  </span>
                </div>

                {/* Live Preview Table */}
                {csvPreview.length > 0 && (
                  <div style={{ marginTop: '1rem' }}>
                    <label className="form-label" style={{ fontWeight: 600 }}>File Preview (First 5 Rows):</label>
                    <div className="table-container" style={{ maxHeight: '180px', overflowY: 'auto' }}>
                      <table className="org-table" style={{ fontSize: '0.75rem' }}>
                        <thead>
                          <tr>
                            <th>Code</th>
                            <th>Full Name</th>
                            <th>Email</th>
                            <th>Dept</th>
                            <th>Shift</th>
                            <th>Role</th>
                          </tr>
                        </thead>
                        <tbody>
                          {csvPreview.map((row, idx) => (
                            <tr key={idx}>
                              <td><code>{row.employee_code || row.code}</code></td>
                              <td>{row.full_name || row.name}</td>
                              <td>{row.email}</td>
                              <td>{row.department_code || row.department || '-'}</td>
                              <td>{row.staff_type || 'OFFICE'}</td>
                              <td>{row.role || 'EMPLOYEE'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>

              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowUploadModal(false)}>Close</button>
                <button type="submit" className="btn btn-primary" disabled={uploading || !csvFile}>
                  {uploading ? 'Processing CSV...' : 'Upload & Import Users'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CREATE / EDIT USER SLIDE DRAWER */}
      <SlideDrawer
        isOpen={showEditModal}
        onClose={() => setShowEditModal(false)}
        title={selectedUser ? 'Edit User Profile' : 'Add New User'}
        subtitle="Manage employee profile credentials, shift work schedules, and financial hourly cost rates."
        maxWidth="580px"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setShowEditModal(false)}>Cancel</button>
            <button type="button" className="btn btn-primary" onClick={handleSubmit} disabled={submitting}>
              {submitting ? 'Saving...' : 'Save Profile'}
            </button>
          </>
        }
      >
        <form onSubmit={handleSubmit}>
          {modalFeedback.message && (
            <div className={`alert-box alert-${modalFeedback.type}`}>{modalFeedback.message}</div>
          )}
          
          <div className="form-group">
            <label className="form-label">Full Name *</label>
            <input type="text" className="form-input" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
          </div>

          <div className="form-group">
            <label className="form-label">Employee Code (Unique ID) *</label>
            <input type="text" className="form-input" value={employeeCode} onChange={(e) => setEmployeeCode(e.target.value)} required disabled={!!selectedUser} />
          </div>

          <div className="form-group">
            <label className="form-label">Username *</label>
            <input type="text" className="form-input" value={username} onChange={(e) => setUsername(e.target.value)} required />
          </div>

          <div className="form-group">
            <label className="form-label">Email Address *</label>
            <input type="email" className="form-input" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>

          {/* Staff / Shift Schedule Selection */}
          <div className="form-group">
            <label className="form-label">Staff / Shift Work Schedule *</label>
            <select className="form-select" value={staffType} onChange={(e) => setStaffType(e.target.value)} required>
              <option value="OFFICE">🏢 Office Staff (Saturday & Sunday Off)</option>
              <option value="FACTORY">🏭 Factory Staff (Sunday Off Only - Works Saturday)</option>
            </select>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              Controls workday calendar, expected submission days, and missing timesheet tracking.
            </span>
          </div>

          <div className="form-group">
            <label className="form-label">
              {selectedUser ? 'User Password (Visible & Editable by Admin)' : 'Initial Password'}
            </label>
            <input 
              type="text" 
              className="form-input" 
              placeholder={selectedUser ? "Enter new password to change..." : "Leave blank for default: Employee Code"} 
              value={password} 
              onChange={(e) => setPassword(e.target.value)} 
            />
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              {selectedUser ? 'You can view or update the user password directly here.' : 'Default is the Employee Code.'}
            </span>
          </div>

          <div className="form-group">
            <label className="form-label">User Role</label>
            <select className="form-select" value={role} onChange={(e) => setRole(e.target.value)}>
              <option value="EMPLOYEE">Employee</option>
              <option value="DEPT_HEAD">Department Head</option>
              <option value="ADMIN">System Admin</option>
            </select>
          </div>

          <div className="form-group">
            <label className="form-label">Assigned Department</label>
            <select className="form-select" value={department} onChange={(e) => setDepartment(e.target.value)}>
              <option value="">-- No Department Assigned --</option>
              {departments.map(d => (
                <option key={d.id} value={d.id}>{d.name} ({d.code})</option>
              ))}
            </select>
          </div>

          {/* User Financial Rates & Formula Formulation */}
          <div style={{ marginTop: '0.5rem', padding: '1rem', background: 'rgba(255, 255, 255, 0.02)', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
              <label className="form-label" style={{ margin: 0, fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Calculator size={16} style={{ color: 'var(--primary)' }} />
                <span>Financial Costing & HRM Rates</span>
              </label>
              <button 
                type="button" 
                className="btn btn-secondary" 
                style={{ fontSize: '0.75rem', padding: '0.25rem 0.5rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}
                onClick={() => autoCalculateRate(monthlyCtc, staffType, appliedFormula)}
                title="Calculate Hourly & Billing rates based on Monthly CTC & Formula"
              >
                <Sparkles size={13} style={{ color: '#f59e0b' }} />
                <span>Auto-Calculate Rate</span>
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
              <div className="form-group">
                <label className="form-label">Monthly CTC / Gross Salary (₹)</label>
                <input 
                  type="number" 
                  step="100" 
                  min="0" 
                  className="form-input" 
                  placeholder="e.g. 50000.00" 
                  value={monthlyCtc} 
                  onChange={(e) => {
                    setMonthlyCtc(e.target.value);
                    autoCalculateRate(e.target.value, staffType, appliedFormula);
                  }} 
                />
                <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Monthly cost to company (₹/month)</span>
              </div>

              <div className="form-group">
                <label className="form-label">Calculation Formula</label>
                <select 
                  className="form-select" 
                  value={appliedFormula} 
                  onChange={(e) => {
                    setAppliedFormula(e.target.value);
                    autoCalculateRate(monthlyCtc, staffType, e.target.value);
                  }}
                >
                  <option value="">-- Default Auto Formulation --</option>
                  {formulas.map(f => (
                    <option key={f.id} value={f.id}>{f.name}</option>
                  ))}
                </select>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Applied rate formulation rule</span>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginTop: '0.25rem' }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Derived Hourly Cost (₹/hr)</label>
                <input 
                  type="number" 
                  step="0.01" 
                  min="0" 
                  className="form-input" 
                  placeholder="e.g. 267.38" 
                  value={hourlyRate} 
                  onChange={(e) => setHourlyRate(e.target.value)} 
                />
                <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Internal employee cost rate</span>
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Client Billing Rate (₹/hr)</label>
                <input 
                  type="number" 
                  step="0.01" 
                  min="0" 
                  className="form-input" 
                  placeholder="e.g. 401.07" 
                  value={billingRate} 
                  onChange={(e) => setBillingRate(e.target.value)} 
                />
                <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Optional client billable rate</span>
              </div>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
              <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
              Account is Active (Allow system login)
            </label>
          </div>
        </form>
      </SlideDrawer>

      {/* PASSWORD RESET MODAL */}
      {showPwModal && selectedUser && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h3 className="modal-title">Reset User Password</h3>
              <button className="modal-close" onClick={() => setShowPwModal(false)}>×</button>
            </div>
            <form onSubmit={handlePwSubmit}>
              <div className="modal-body">
                <div style={{ marginBottom: '1rem', padding: '0.75rem', borderRadius: '8px', background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-color)', fontSize: '0.85rem' }}>
                  <div>User: <strong>{selectedUser.full_name}</strong> (<code>{selectedUser.employee_code}</code>)</div>
                  <div style={{ marginTop: '0.35rem' }}>Current Set Password: <strong style={{ color: 'var(--primary)', letterSpacing: '0.5px' }}>{selectedUser.plain_password || 'Not set / unavailable'}</strong></div>
                </div>
                {modalFeedback.message && (
                  <div className={`alert-box alert-${modalFeedback.type}`}>{modalFeedback.message}</div>
                )}
                
                <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }}>
                  <button 
                    type="button" 
                    className="btn btn-secondary" 
                    style={{ fontSize: '0.8rem', padding: '0.35rem 0.7rem' }}
                    onClick={() => setNewPassword(selectedUser.employee_code)}
                  >
                    Reset to Emp ID ({selectedUser.employee_code})
                  </button>
                </div>

                <div className="form-group">
                  <label className="form-label">New Password *</label>
                  <input 
                    type="password" 
                    className="form-input" 
                    placeholder="Enter new password..." 
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowPwModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-warning" disabled={submitting}>
                  {submitting ? 'Resetting...' : 'Update Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default UsersControl;
