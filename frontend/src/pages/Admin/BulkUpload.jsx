import React, { useState } from 'react';
import api from '../../services/api';
import { 
  UploadCloud, 
  FileSpreadsheet, 
  Download, 
  Users, 
  Briefcase, 
  CheckCircle2, 
  AlertTriangle, 
  Check, 
  X,
  FileText,
  HelpCircle
} from 'lucide-react';

const BulkUpload = () => {
  const [activeTab, setActiveTab] = useState('users'); // 'users' or 'so-projects'
  
  // Users upload state
  const [userFile, setUserFile] = useState(null);
  const [userPreview, setUserPreview] = useState([]);
  const [userResults, setUserResults] = useState(null);
  const [userUploading, setUserUploading] = useState(false);
  const [userError, setUserError] = useState('');

  // SO Projects upload state
  const [soFile, setSoFile] = useState(null);
  const [soPreview, setSoPreview] = useState([]);
  const [soResults, setSoResults] = useState(null);
  const [soUploading, setSoUploading] = useState(false);
  const [soError, setSoError] = useState('');

  // Template Downloaders
  const downloadUsersTemplate = () => {
    const csvContent = [
      'employee_code,full_name,email,username,role,department_code,staff_type,hourly_rate,billing_rate,password',
      'EMP101,John Doe,john.doe@organization.com,john101,EMPLOYEE,IT,OFFICE,600.00,1200.00,Emp101Pass',
      'EMP102,Sarah Smith,sarah.smith@organization.com,sarah102,EMPLOYEE,HR,OFFICE,550.00,1100.00,Emp102Pass',
      'EMP103,Mike Factory,mike.f@organization.com,mike103,EMPLOYEE,OPS,FACTORY,450.00,900.00,Emp103Pass',
      'MGR104,David Manager,david.m@organization.com,david104,DEPT_HEAD,FIN,OFFICE,950.00,1900.00,Mgr104Pass'
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', 'users_template.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const downloadSOTemplate = () => {
    const csvContent = [
      'so_number,client_name,project_name,description,department_code,budget_amount,budget_hours,start_date,end_date,status',
      'SO-1001,Global Tech Inc,Cloud Infrastructure Setup,AWS Cloud Migration,IT,500000.00,800,2026-08-01,2027-08-01,ACTIVE',
      'SO-1002,Apex Financial,Core Banking Upgrade,Financial backend API,FIN,750000.00,1200,2026-08-01,2027-08-01,ACTIVE',
      'SO-1003,Omni Retail,Point of Sale Redesign,POS Terminal Software,SALES,300000.00,450,2026-08-01,2027-08-01,ACTIVE',
      'SO-1004,Metro Logistics,Fleet Tracking Engine,IoT Vehicle Gateway,OPS,450000.00,600,2026-08-01,2027-08-01,ACTIVE'
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', 'so_projects_template.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // User File Handler
  const handleUserFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setUserFile(file);
    setUserResults(null);
    setUserError('');

    const reader = new FileReader();
    reader.onload = (evt) => {
      const text = evt.target.result;
      const lines = text.split(/\r\n|\n/).filter(l => l.trim() !== '');
      if (lines.length > 1) {
        const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
        const previewRows = lines.slice(1, 8).map(line => {
          const vals = line.split(',').map(v => v.trim());
          const obj = {};
          headers.forEach((h, idx) => {
            obj[h] = vals[idx] || '';
          });
          return obj;
        });
        setUserPreview(previewRows);
      }
    };
    reader.readAsText(file);
  };

  // SO File Handler
  const handleSOFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setSoFile(file);
    setSoResults(null);
    setSoError('');

    const reader = new FileReader();
    reader.onload = (evt) => {
      const text = evt.target.result;
      const lines = text.split(/\r\n|\n/).filter(l => l.trim() !== '');
      if (lines.length > 1) {
        const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
        const previewRows = lines.slice(1, 8).map(line => {
          const vals = line.split(',').map(v => v.trim());
          const obj = {};
          headers.forEach((h, idx) => {
            obj[h] = vals[idx] || '';
          });
          return obj;
        });
        setSoPreview(previewRows);
      }
    };
    reader.readAsText(file);
  };

  // Submit User CSV
  const handleUserUploadSubmit = async (e) => {
    e.preventDefault();
    if (!userFile) {
      setUserError('Please select a CSV file to upload.');
      return;
    }

    setUserUploading(true);
    setUserError('');

    const formData = new FormData();
    formData.append('file', userFile);

    try {
      const res = await api.post('/users/bulk-upload/', formData);
      if (res.ok) {
        const data = await res.json();
        setUserResults(data);
      } else {
        const err = await res.json();
        setUserError(err.error || 'Failed to process CSV file.');
      }
    } catch (err) {
      setUserError('Network error occurred during upload.');
    } finally {
      setUserUploading(false);
    }
  };

  // Submit SO CSV
  const handleSOUploadSubmit = async (e) => {
    e.preventDefault();
    if (!soFile) {
      setSoError('Please select a CSV file to upload.');
      return;
    }

    setSoUploading(true);
    setSoError('');

    const formData = new FormData();
    formData.append('file', soFile);

    try {
      const res = await api.post('/so-projects/bulk-upload/', formData);
      if (res.ok) {
        const data = await res.json();
        setSoResults(data);
      } else {
        const err = await res.json();
        setSoError(err.error || 'Failed to process CSV file.');
      }
    } catch (err) {
      setSoError('Network error occurred during upload.');
    } finally {
      setSoUploading(false);
    }
  };

  return (
    <div className="dashboard-container">
      <div className="page-header">
        <div className="page-title-group">
          <h2 className="page-title">Bulk Upload Center</h2>
          <p className="page-subtitle">Import organizational data in bulk via CSV templates</p>
        </div>
      </div>

      {/* Navigation Sub-Tabs */}
      <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1.5rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.75rem' }}>
        <button 
          className={`btn ${activeTab === 'users' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('users')}
          style={{ padding: '0.5rem 1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
        >
          <Users size={16} />
          <span>Upload Users (CSV)</span>
        </button>

        <button 
          className={`btn ${activeTab === 'so-projects' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('so-projects')}
          style={{ padding: '0.5rem 1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
        >
          <Briefcase size={16} />
          <span>Upload SO Projects (CSV)</span>
        </button>
      </div>

      {/* 1. USERS CSV UPLOAD TAB */}
      {activeTab === 'users' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '1.5rem' }}>
          {/* Upload Form Card */}
          <div className="card">
            <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Users size={18} style={{ color: 'var(--primary)' }} />
                <span>Bulk Import User Accounts</span>
              </h3>
              <button className="btn btn-secondary" onClick={downloadUsersTemplate} style={{ fontSize: '0.8rem', padding: '0.35rem 0.75rem' }}>
                <Download size={14} />
                <span>Template CSV</span>
              </button>
            </div>

            {userError && <div className="alert-box alert-danger">{userError}</div>}

            <form onSubmit={handleUserUploadSubmit}>
              <div className="form-group">
                <label className="form-label">Select Users CSV File (.csv) *</label>
                <div style={{ border: '2px dashed var(--border-color)', padding: '1.75rem 1rem', borderRadius: '8px', textAlign: 'center', background: 'rgba(255,255,255,0.01)', cursor: 'pointer' }}>
                  <UploadCloud size={32} style={{ color: 'var(--primary)', marginBottom: '0.5rem' }} />
                  <div style={{ fontSize: '0.9rem', fontWeight: 600, marginBottom: '0.25rem' }}>
                    {userFile ? userFile.name : 'Click or browse to choose CSV file'}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>UTF-8 Encoded .csv files supported</div>
                  <input 
                    type="file" 
                    accept=".csv" 
                    onChange={handleUserFileChange}
                    style={{ position: 'absolute', opacity: 0, width: '100%', height: '100%', top: 0, left: 0, cursor: 'pointer' }}
                  />
                </div>
              </div>

              <div style={{ marginTop: '1.25rem' }}>
                <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={userUploading || !userFile}>
                  {userUploading ? 'Importing Users...' : 'Upload & Process Users CSV'}
                </button>
              </div>
            </form>

            {/* Results Alert */}
            {userResults && (
              <div style={{ marginTop: '1.5rem', padding: '1rem', borderRadius: '8px', background: userResults.errors?.length > 0 ? 'rgba(234, 179, 8, 0.1)' : 'rgba(34, 197, 94, 0.1)', border: userResults.errors?.length > 0 ? '1px solid var(--warning)' : '1px solid var(--success)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 700, color: userResults.errors?.length > 0 ? 'var(--warning)' : 'var(--success)' }}>
                  <CheckCircle2 size={16} />
                  <span>Import Completed</span>
                </div>
                <div style={{ marginTop: '0.5rem', fontSize: '0.85rem' }}>
                  • <strong>{userResults.created_count}</strong> new users created.<br />
                  • <strong>{userResults.updated_count}</strong> existing users updated.<br />
                  {userResults.errors?.length > 0 && (
                    <div style={{ marginTop: '0.5rem', color: 'var(--danger)' }}>
                      <strong>Errors / Warnings ({userResults.errors.length}):</strong>
                      <ul style={{ margin: '0.25rem 0 0 1rem', fontSize: '0.75rem' }}>
                        {userResults.errors.map((err, idx) => (
                          <li key={idx}>{err}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

            {/* Columns Instructions Card */}
            <div className="card">
            <div className="card-header">
              <h3 className="card-title">Supported CSV Columns</h3>
            </div>
            <div style={{ fontSize: '0.85rem' }}>
              <table className="org-table">
                <thead>
                  <tr>
                    <th>Header Key</th>
                    <th>Required?</th>
                    <th>Description & Example</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><code>employee_code</code></td>
                    <td><span className="badge badge-rejected" style={{ fontSize: '0.7rem' }}>Required</span></td>
                    <td>Unique ID (e.g. <code>EMP101</code>)</td>
                  </tr>
                  <tr>
                    <td><code>full_name</code></td>
                    <td><span className="badge badge-rejected" style={{ fontSize: '0.7rem' }}>Required</span></td>
                    <td>Full Name (e.g. <code>John Doe</code>)</td>
                  </tr>
                  <tr>
                    <td><code>email</code></td>
                    <td><span className="badge badge-rejected" style={{ fontSize: '0.7rem' }}>Required</span></td>
                    <td>Work Email (e.g. <code>john@org.com</code>)</td>
                  </tr>
                  <tr>
                    <td><code>username</code></td>
                    <td>Optional</td>
                    <td>Defaults to <code>employee_code</code></td>
                  </tr>
                  <tr>
                    <td><code>role</code></td>
                    <td>Optional</td>
                    <td><code>EMPLOYEE</code>, <code>DEPT_HEAD</code>, <code>ADMIN</code></td>
                  </tr>
                  <tr>
                    <td><code>department_code</code></td>
                    <td>Optional</td>
                    <td>Code e.g. <code>IT</code>, <code>HR</code>, <code>FIN</code>, <code>OPS</code></td>
                  </tr>
                  <tr>
                    <td><code>staff_type</code></td>
                    <td>Optional</td>
                    <td><code>OFFICE</code> (Sat & Sun Off) or <code>FACTORY</code> (Sun Off Only)</td>
                  </tr>
                  <tr>
                    <td><code>password</code></td>
                    <td>Optional</td>
                    <td>Initial login password (defaults to <code>employee_code</code>)</td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Preview Table */}
            {userPreview.length > 0 && (
              <div style={{ marginTop: '1.25rem' }}>
                <label className="form-label" style={{ fontWeight: 600 }}>File Preview (First Rows):</label>
                <div className="table-container" style={{ maxHeight: '160px', overflowY: 'auto' }}>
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
                      {userPreview.map((row, idx) => (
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
        </div>
      )}

      {/* 2. SO PROJECTS CSV UPLOAD TAB */}
      {activeTab === 'so-projects' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '1.5rem' }}>
          {/* Upload Form Card */}
          <div className="card">
            <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Briefcase size={18} style={{ color: 'var(--primary)' }} />
                <span>Bulk Import SO Projects</span>
              </h3>
              <button className="btn btn-secondary" onClick={downloadSOTemplate} style={{ fontSize: '0.8rem', padding: '0.35rem 0.75rem' }}>
                <Download size={14} />
                <span>Template CSV</span>
              </button>
            </div>

            {soError && <div className="alert-box alert-danger">{soError}</div>}

            <form onSubmit={handleSOUploadSubmit}>
              <div className="form-group">
                <label className="form-label">Select SO Projects CSV File (.csv) *</label>
                <div style={{ border: '2px dashed var(--border-color)', padding: '1.75rem 1rem', borderRadius: '8px', textAlign: 'center', background: 'rgba(255,255,255,0.01)', cursor: 'pointer' }}>
                  <UploadCloud size={32} style={{ color: 'var(--primary)', marginBottom: '0.5rem' }} />
                  <div style={{ fontSize: '0.9rem', fontWeight: 600, marginBottom: '0.25rem' }}>
                    {soFile ? soFile.name : 'Click or browse to choose CSV file'}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>UTF-8 Encoded .csv files supported</div>
                  <input 
                    type="file" 
                    accept=".csv" 
                    onChange={handleSOFileChange}
                    style={{ position: 'absolute', opacity: 0, width: '100%', height: '100%', top: 0, left: 0, cursor: 'pointer' }}
                  />
                </div>
              </div>

              <div style={{ marginTop: '1.25rem' }}>
                <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={soUploading || !soFile}>
                  {soUploading ? 'Importing SO Projects...' : 'Upload & Process SO Projects CSV'}
                </button>
              </div>
            </form>

            {/* Results Alert */}
            {soResults && (
              <div style={{ marginTop: '1.5rem', padding: '1rem', borderRadius: '8px', background: soResults.errors?.length > 0 ? 'rgba(234, 179, 8, 0.1)' : 'rgba(34, 197, 94, 0.1)', border: soResults.errors?.length > 0 ? '1px solid var(--warning)' : '1px solid var(--success)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 700, color: soResults.errors?.length > 0 ? 'var(--warning)' : 'var(--success)' }}>
                  <CheckCircle2 size={16} />
                  <span>Import Completed</span>
                </div>
                <div style={{ marginTop: '0.5rem', fontSize: '0.85rem' }}>
                  • <strong>{soResults.created_count}</strong> new SO projects created.<br />
                  • <strong>{soResults.updated_count}</strong> existing SO projects updated.<br />
                  {soResults.errors?.length > 0 && (
                    <div style={{ marginTop: '0.5rem', color: 'var(--danger)' }}>
                      <strong>Errors / Warnings ({soResults.errors.length}):</strong>
                      <ul style={{ margin: '0.25rem 0 0 1rem', fontSize: '0.75rem' }}>
                        {soResults.errors.map((err, idx) => (
                          <li key={idx}>{err}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Columns Instructions Card */}
          <div className="card">
            <div className="card-header">
              <h3 className="card-title">Supported SO Columns</h3>
            </div>
            <div style={{ fontSize: '0.85rem' }}>
              <table className="org-table">
                <thead>
                  <tr>
                    <th>Header Key</th>
                    <th>Required?</th>
                    <th>Description & Example</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><code>so_number</code></td>
                    <td><span className="badge badge-rejected" style={{ fontSize: '0.7rem' }}>Required</span></td>
                    <td>Unique Contract Code (e.g. <code>SO-1001</code>)</td>
                  </tr>
                  <tr>
                    <td><code>client_name</code></td>
                    <td><span className="badge badge-rejected" style={{ fontSize: '0.7rem' }}>Required</span></td>
                    <td>Client Name (e.g. <code>Global Tech Inc</code>)</td>
                  </tr>
                  <tr>
                    <td><code>project_name</code></td>
                    <td><span className="badge badge-rejected" style={{ fontSize: '0.7rem' }}>Required</span></td>
                    <td>Project Title (e.g. <code>Cloud Setup</code>)</td>
                  </tr>
                  <tr>
                    <td><code>description</code></td>
                    <td>Optional</td>
                    <td>Deliverables & notes</td>
                  </tr>
                  <tr>
                    <td><code>department_code</code></td>
                    <td>Optional</td>
                    <td>Department code e.g. <code>IT</code>, <code>FIN</code></td>
                  </tr>
                  <tr>
                    <td><code>start_date</code></td>
                    <td>Optional</td>
                    <td><code>YYYY-MM-DD</code> (defaults to 1st of month)</td>
                  </tr>
                  <tr>
                    <td><code>end_date</code></td>
                    <td>Optional</td>
                    <td><code>YYYY-MM-DD</code> (defaults to 1 year duration)</td>
                  </tr>
                  <tr>
                    <td><code>status</code></td>
                    <td>Optional</td>
                    <td><code>ACTIVE</code> or <code>CLOSED</code></td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Preview Table */}
            {soPreview.length > 0 && (
              <div style={{ marginTop: '1.25rem' }}>
                <label className="form-label" style={{ fontWeight: 600 }}>File Preview (First Rows):</label>
                <div className="table-container" style={{ maxHeight: '160px', overflowY: 'auto' }}>
                  <table className="org-table" style={{ fontSize: '0.75rem' }}>
                    <thead>
                      <tr>
                        <th>SO Number</th>
                        <th>Client</th>
                        <th>Project</th>
                        <th>Dept</th>
                        <th>Start</th>
                        <th>End</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {soPreview.map((row, idx) => (
                        <tr key={idx}>
                          <td><code>{row.so_number || row.so_no}</code></td>
                          <td>{row.client_name || row.client}</td>
                          <td>{row.project_name || row.project}</td>
                          <td>{row.department_code || row.department || '-'}</td>
                          <td>{row.start_date || '-'}</td>
                          <td>{row.end_date || '-'}</td>
                          <td>{row.status || 'ACTIVE'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default BulkUpload;
