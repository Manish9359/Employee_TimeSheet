import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import SlideDrawer from '../../components/Common/SlideDrawer';
import { Plus, Edit2, Search, Briefcase, UploadCloud, FileSpreadsheet, Download, CheckCircle, AlertCircle } from 'lucide-react';

const SOProjectsControl = () => {
  const [projects, setProjects] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  
  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // Modals state
  const [showEditModal, setShowEditModal] = useState(false);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [selectedProject, setSelectedProject] = useState(null);
  
  // Form fields
  const [soNumber, setSoNumber] = useState('');
  const [clientName, setClientName] = useState('');
  const [projectName, setProjectName] = useState('');
  const [description, setDescription] = useState('');
  const [department, setDepartment] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [status, setStatus] = useState('ACTIVE');
  const [budgetAmount, setBudgetAmount] = useState('0.00');
  const [budgetHours, setBudgetHours] = useState('0.00');
  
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
      const pRes = await api.get('/so-projects/');
      const dRes = await api.get('/departments/');
      if (pRes.ok) setProjects(await pRes.json());
      if (dRes.ok) setDepartments(await dRes.json());
    } catch (err) {
      setFeedback({ type: 'danger', message: 'Failed to connect to project server.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const openCreateModal = () => {
    setSelectedProject(null);
    setSoNumber('');
    setClientName('');
    setProjectName('');
    setDescription('');
    setDepartment('');
    setBudgetAmount('0.00');
    setBudgetHours('0.00');
    
    const today = new Date();
    const y = today.getFullYear();
    const m = String(today.getMonth() + 1).padStart(2, '0');
    setStartDate(`${y}-${m}-01`);
    const lastDay = new Date(y, today.getMonth() + 1, 0).getDate();
    setEndDate(`${y}-${m}-${lastDay}`);
    
    setStatus('ACTIVE');
    setModalFeedback({ type: '', message: '' });
    setShowEditModal(true);
  };

  const openEditModal = (proj) => {
    setSelectedProject(proj);
    setSoNumber(proj.so_number);
    setClientName(proj.client_name);
    setProjectName(proj.project_name);
    setDescription(proj.description || '');
    setDepartment(proj.department || '');
    setBudgetAmount(proj.budget_amount !== undefined ? proj.budget_amount : '0.00');
    setBudgetHours(proj.budget_hours !== undefined ? proj.budget_hours : '0.00');
    setStartDate(proj.start_date);
    setEndDate(proj.end_date);
    setStatus(proj.status);
    setModalFeedback({ type: '', message: '' });
    setShowEditModal(true);
  };

  const openUploadModal = () => {
    setCsvFile(null);
    setCsvPreview([]);
    setUploadResults(null);
    setModalFeedback({ type: '', message: '' });
    setShowUploadModal(true);
  };

  // CSV Template Downloader
  const downloadSOTemplate = () => {
    const csvContent = [
      'so_number,client_name,project_name,description,department_code,start_date,end_date,status',
      'SO-1001,Global Tech Inc,Cloud Infrastructure Setup,AWS Cloud Migration,IT,2026-08-01,2027-08-01,ACTIVE',
      'SO-1002,Apex Financial,Core Banking Upgrade,Financial backend API,FIN,2026-08-01,2027-08-01,ACTIVE',
      'SO-1003,Omni Retail,Point of Sale Redesign,POS Terminal Software,SALES,2026-08-01,2027-08-01,ACTIVE',
      'SO-1004,Metro Logistics,Fleet Tracking Engine,IoT Vehicle Gateway,OPS,2026-08-01,2027-08-01,ACTIVE'
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', 'so_projects_upload_template.csv');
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
      const res = await api.post('/so-projects/bulk-upload/', formData);
      if (res.ok) {
        const data = await res.json();
        setUploadResults(data);
        setFeedback({ 
          type: 'success', 
          message: `Bulk import completed: ${data.created_count} project(s) created, ${data.updated_count} project(s) updated.` 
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
    if (!soNumber || !clientName || !projectName || !startDate || !endDate) {
      setModalFeedback({ type: 'danger', message: 'All starred fields are required.' });
      return;
    }

    if (startDate > endDate) {
      setModalFeedback({ type: 'danger', message: 'Start Date cannot be after End Date.' });
      return;
    }

    setSubmitting(true);
    setModalFeedback({ type: '', message: '' });

    const payload = {
      so_number: soNumber,
      client_name: clientName,
      project_name: projectName,
      description,
      department: department || null,
      budget_amount: parseFloat(budgetAmount) || 0.00,
      budget_hours: parseFloat(budgetHours) || 0.00,
      start_date: startDate,
      end_date: endDate,
      status
    };

    try {
      let res;
      if (selectedProject) {
        res = await api.put(`/so-projects/${selectedProject.id}/`, payload);
      } else {
        res = await api.post('/so-projects/', payload);
      }

      if (res.ok) {
        setFeedback({ type: 'success', message: `SO Project ${soNumber} successfully ${selectedProject ? 'updated' : 'created'}.` });
        setShowEditModal(false);
        loadData();
      } else {
        const err = await res.json();
        const msg = err.so_number || err.detail || 'Save project operation failed.';
        setModalFeedback({ type: 'danger', message: Array.isArray(msg) ? msg[0] : msg });
      }
    } catch (err) {
      setModalFeedback({ type: 'danger', message: 'Network error occurred.' });
    } finally {
      setSubmitting(false);
    }
  };

  // Filter projects
  const filteredProjects = projects.filter(p => {
    const query = searchQuery.toLowerCase();
    const queryMatch = p.so_number.toLowerCase().includes(query) || 
                       p.client_name.toLowerCase().includes(query) || 
                       p.project_name.toLowerCase().includes(query);
    const statusMatch = !statusFilter || p.status === statusFilter;
    return queryMatch && statusMatch;
  });

  return (
    <div>
      <div className="page-header">
        <div className="page-title-group">
          <h2 className="page-title">SO Number & Projects</h2>
          <p className="page-subtitle">Configure client assignments, project names, and billing codes (SO Numbers)</p>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <button className="btn btn-secondary" onClick={openUploadModal}>
            <UploadCloud size={16} />
            <span>Import SOs (CSV)</span>
          </button>
          <button className="btn btn-primary" onClick={openCreateModal}>
            <Plus size={16} />
            <span>Create SO Project</span>
          </button>
        </div>
      </div>

      {feedback.message && (
        <div className={`alert-box alert-${feedback.type}`}>{feedback.message}</div>
      )}

      {/* Filters */}
      <div className="filter-panel">
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label">Search Projects / Clients</label>
          <input 
            type="text" 
            className="form-input" 
            placeholder="Search by SO number, client, project..." 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label">Status Filter</label>
          <select 
            className="form-select" 
            value={statusFilter} 
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="CLOSED">Closed</option>
          </select>
        </div>
      </div>

      {/* Projects Table */}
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
                  <th>SO Number</th>
                  <th>Client Name</th>
                  <th>Project Name</th>
                  <th>Department</th>
                  <th>Budget (₹ INR)</th>
                  <th>Start Date</th>
                  <th>End Date</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredProjects.length === 0 ? (
                  <tr>
                    <td colSpan="9" style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
                      No SO Projects matched the search query.
                    </td>
                  </tr>
                ) : (
                  filteredProjects.map(proj => (
                    <tr key={proj.id}>
                      <td><code>{proj.so_number}</code></td>
                      <td><strong>{proj.client_name}</strong></td>
                      <td>{proj.project_name}</td>
                      <td>{proj.department_name || 'All / General'}</td>
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                          <span style={{ fontWeight: 700, color: 'var(--text-main)' }}>
                            ₹{parseFloat(proj.budget_amount || 0).toLocaleString()}
                          </span>
                          {parseFloat(proj.budget_hours || 0) > 0 && (
                            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                              {parseFloat(proj.budget_hours).toFixed(0)} man-hrs
                            </span>
                          )}
                        </div>
                      </td>
                      <td>{new Date(proj.start_date).toLocaleDateString([], { dateStyle: 'medium' })}</td>
                      <td>{new Date(proj.end_date).toLocaleDateString([], { dateStyle: 'medium' })}</td>
                      <td>
                        {proj.status === 'ACTIVE' ? (
                          <span className="badge badge-approved">Active</span>
                        ) : (
                          <span className="badge badge-rejected">Closed</span>
                        )}
                      </td>
                      <td>
                        <button className="btn btn-secondary btn-icon" title="Edit SO Project" onClick={() => openEditModal(proj)}>
                          <Edit2 size={14} />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* BULK CSV IMPORT SO MODAL */}
      {showUploadModal && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '680px' }}>
            <div className="modal-header">
              <h3 className="modal-title">Bulk Import SO Projects via CSV</h3>
              <button className="modal-close" onClick={() => setShowUploadModal(false)}>×</button>
            </div>
            <form onSubmit={handleBulkUpload}>
              <div className="modal-body" style={{ maxHeight: '520px', overflowY: 'auto' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', background: 'rgba(255,255,255,0.02)', padding: '0.75rem 1rem', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>Need a formatted CSV template?</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Includes all required columns and sample rows.</div>
                  </div>
                  <button type="button" className="btn btn-secondary" onClick={downloadSOTemplate} style={{ fontSize: '0.8rem', padding: '0.35rem 0.75rem' }}>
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
                      • <strong>{uploadResults.created_count}</strong> new SO projects created.<br />
                      • <strong>{uploadResults.updated_count}</strong> existing SO projects updated.<br />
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
                    Supported columns: <code>so_number</code>, <code>client_name</code>, <code>project_name</code>, <code>description</code>, <code>department_code</code>, <code>start_date</code>, <code>end_date</code>, <code>status</code>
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
                          {csvPreview.map((row, idx) => (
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

              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowUploadModal(false)}>Close</button>
                <button type="submit" className="btn btn-primary" disabled={uploading || !csvFile}>
                  {uploading ? 'Processing CSV...' : 'Upload & Import Projects'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CREATE / EDIT SO PROJECT SLIDE DRAWER */}
      <SlideDrawer
        isOpen={showEditModal}
        onClose={() => setShowEditModal(false)}
        title={selectedProject ? 'Edit SO Project' : 'Create New SO Project'}
        subtitle="Manage client assignments, service order numbers, and financial budget caps."
        maxWidth="600px"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setShowEditModal(false)}>Cancel</button>
            <button type="button" className="btn btn-primary" onClick={handleSubmit} disabled={submitting}>
              {submitting ? 'Saving...' : 'Save SO Project'}
            </button>
          </>
        }
      >
        <form onSubmit={handleSubmit}>
          {modalFeedback.message && (
            <div className={`alert-box alert-${modalFeedback.type}`}>{modalFeedback.message}</div>
          )}

          <div className="form-group">
            <label className="form-label">SO Number *</label>
            <input 
              type="text" 
              className="form-input" 
              placeholder="e.g. SO-8492" 
              value={soNumber} 
              onChange={(e) => setSoNumber(e.target.value)} 
              required 
              disabled={!!selectedProject} 
            />
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Unique identifier representing the work contract</span>
          </div>

          <div className="form-group">
            <label className="form-label">Client Name *</label>
            <input 
              type="text" 
              className="form-input" 
              placeholder="e.g. Tata Motors" 
              value={clientName} 
              onChange={(e) => setClientName(e.target.value)} 
              required 
            />
          </div>

          <div className="form-group">
            <label className="form-label">Project Name *</label>
            <input 
              type="text" 
              className="form-input" 
              placeholder="e.g. Assembly Line Automation" 
              value={projectName} 
              onChange={(e) => setProjectName(e.target.value)} 
              required 
            />
          </div>

          <div className="form-group">
            <label className="form-label">Assigned Department (Optional)</label>
            <select className="form-select" value={department} onChange={(e) => setDepartment(e.target.value)}>
              <option value="">-- General / All Departments --</option>
              {departments.map(d => (
                <option key={d.id} value={d.id}>{d.name} ({d.code})</option>
              ))}
            </select>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div className="form-group">
              <label className="form-label">Start Date *</label>
              <input 
                type="date" 
                className="form-input" 
                value={startDate} 
                onChange={(e) => setStartDate(e.target.value)} 
                required 
              />
            </div>

            <div className="form-group">
              <label className="form-label">End Date *</label>
              <input 
                type="date" 
                className="form-input" 
                value={endDate} 
                onChange={(e) => setEndDate(e.target.value)} 
                required 
              />
            </div>
          </div>

          {/* Project Financial Budgeting */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div className="form-group">
              <label className="form-label">Financial Budget (₹ INR)</label>
              <input 
                type="number" 
                step="0.01" 
                min="0" 
                className="form-input" 
                placeholder="e.g. 500000.00" 
                value={budgetAmount} 
                onChange={(e) => setBudgetAmount(e.target.value)} 
              />
              <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Total monetary budget allocated for this project</span>
            </div>
            <div className="form-group">
              <label className="form-label">Allocated Budget Hours</label>
              <input 
                type="number" 
                step="0.5" 
                min="0" 
                className="form-input" 
                placeholder="e.g. 600" 
                value={budgetHours} 
                onChange={(e) => setBudgetHours(e.target.value)} 
              />
              <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Estimated project man-hours</span>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Project Status</label>
            <select className="form-select" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="ACTIVE">Active (Available for Assignment)</option>
              <option value="CLOSED">Closed (Completed/Archived)</option>
            </select>
          </div>

          <div className="form-group">
            <label className="form-label">Project Description</label>
            <textarea 
              className="form-textarea" 
              rows="2" 
              placeholder="Scope of work and deliverables..." 
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
        </form>
      </SlideDrawer>
    </div>
  );
};

export default SOProjectsControl;
