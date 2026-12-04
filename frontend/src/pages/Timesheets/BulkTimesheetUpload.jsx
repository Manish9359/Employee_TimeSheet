import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import { 
  UploadCloud, 
  Download, 
  FileSpreadsheet, 
  CheckCircle2, 
  AlertTriangle, 
  FileText, 
  Clock, 
  HelpCircle,
  Sparkles,
  RefreshCw,
  Users
} from 'lucide-react';

const BulkTimesheetUpload = () => {
  const { user } = useAuth();

  const [file, setFile] = useState(null);
  const [csvText, setCsvText] = useState('');
  const [activeMode, setActiveMode] = useState('FILE'); // FILE or TEXT
  const [uploading, setUploading] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });
  const [errorsList, setErrorsList] = useState([]);
  const [successResult, setSuccessResult] = useState(null);

  // Template Download
  const handleDownloadTemplate = async () => {
    try {
      const res = await api.get('/timesheets/bulk-template/');
      if (res.ok) {
        const blob = await res.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'bulk_timesheet_upload_template.csv';
        document.body.appendChild(a);
        a.click();
        a.remove();
      } else {
        window.open('/api/timesheets/bulk-template/', '_blank');
      }
    } catch (err) {
      window.open('/api/timesheets/bulk-template/', '_blank');
    }
  };

  // Handle File Change
  const handleFileChange = (e) => {
    if (e.target.files && e.target.files.length > 0) {
      setFile(e.target.files[0]);
      setFeedback({ type: '', message: '' });
      setErrorsList([]);
      setSuccessResult(null);
    }
  };

  // Submit Upload
  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    setUploading(true);
    setFeedback({ type: '', message: '' });
    setErrorsList([]);
    setSuccessResult(null);

    try {
      let res;
      if (activeMode === 'FILE') {
        if (!file) {
          alert("Please choose a CSV file to upload.");
          setUploading(false);
          return;
        }
        const formData = new FormData();
        formData.append('file', file);
        res = await api.post('/timesheets/bulk-upload/', formData, true);
      } else {
        if (!csvText.trim()) {
          alert("Please paste your timesheet CSV text.");
          setUploading(false);
          return;
        }
        res = await api.post('/timesheets/bulk-upload/', { csv_text: csvText });
      }

      if (res.ok) {
        const data = await res.json();
        setSuccessResult(data);
        setFeedback({ type: 'success', message: data.message });
        if (data.errors && data.errors.length > 0) {
          setErrorsList(data.errors);
        }
        setFile(null);
        setCsvText('');
      } else {
        const err = await res.json();
        setFeedback({ type: 'danger', message: err.error || 'Failed to upload timesheets.' });
        if (err.errors) {
          setErrorsList(err.errors);
        }
      }
    } catch (err) {
      setFeedback({ type: 'danger', message: 'Network error communicating with server.' });
    } finally {
      setUploading(false);
    }
  };

  return (
    <div>
      {/* Page Header */}
      <div className="page-header no-print">
        <div className="page-title-group">
          <h2 className="page-title">📥 Bulk Supervisor Timesheet Upload</h2>
          <p className="page-subtitle">Upload timesheets for 50–500 factory or site workers at once using Excel / CSV spreadsheets.</p>
        </div>
        <div>
          <button className="btn btn-secondary" onClick={handleDownloadTemplate}>
            <Download size={16} />
            <span>Download Pre-Filled Template CSV</span>
          </button>
        </div>
      </div>

      {feedback.message && (
        <div className={`alert-box alert-${feedback.type} no-print`}>{feedback.message}</div>
      )}

      {/* Success Result Summary */}
      {successResult && (
        <div className="card" style={{ border: '1.5px solid #10b981', background: 'rgba(16, 185, 129, 0.05)', marginBottom: '1.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <CheckCircle2 size={24} style={{ color: '#10b981' }} />
            <div>
              <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800 }}>
                Successfully Uploaded {successResult.imported_count} Timesheet Records!
              </h3>
              <p style={{ margin: '0.2rem 0 0', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                Entries have been verified and processed into organizational timesheet records.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Error List */}
      {errorsList.length > 0 && (
        <div className="card" style={{ border: '1.5px solid #ef4444', background: 'rgba(239, 68, 68, 0.05)', marginBottom: '1.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem', color: '#ef4444' }}>
            <AlertTriangle size={18} />
            <strong>Upload Validation Notices ({errorsList.length})</strong>
          </div>
          <ul style={{ margin: 0, paddingLeft: '1.25rem', fontSize: '0.8rem', color: 'var(--text-main)', lineHeight: 1.6 }}>
            {errorsList.map((err, idx) => (
              <li key={idx}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Upload Mode Selector */}
      <div className="horizontal-tabs-container no-print" style={{ marginBottom: '1.25rem' }}>
        <button 
          type="button" 
          className={`horizontal-tab-btn ${activeMode === 'FILE' ? 'active' : ''}`}
          onClick={() => setActiveMode('FILE')}
        >
          <UploadCloud size={15} />
          <span>Upload CSV / Excel File</span>
        </button>
        <button 
          type="button" 
          className={`horizontal-tab-btn ${activeMode === 'TEXT' ? 'active' : ''}`}
          onClick={() => setActiveMode('TEXT')}
        >
          <FileText size={15} />
          <span>Paste Spreadsheet Data (Fast Text Mode)</span>
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '1.5rem' }}>
        {/* Left Form Card */}
        <div className="card">
          <form onSubmit={handleUploadSubmit}>
            {activeMode === 'FILE' ? (
              <div>
                <div 
                  style={{
                    border: '2px dashed var(--border-color)',
                    borderRadius: '10px',
                    padding: '3rem 2rem',
                    textAlign: 'center',
                    background: 'rgba(255, 255, 255, 0.02)',
                    cursor: 'pointer',
                    transition: 'border-color 0.2s',
                    marginBottom: '1.25rem'
                  }}
                  onClick={() => document.getElementById('bulk-file-input').click()}
                >
                  <UploadCloud size={40} style={{ color: 'var(--primary)', opacity: 0.8, marginBottom: '0.75rem' }} />
                  <h4 style={{ margin: '0 0 0.25rem', fontSize: '1rem' }}>
                    {file ? file.name : 'Click or Drag & Drop Timesheet CSV File'}
                  </h4>
                  <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    Supports standard CSV format with comma separation
                  </p>
                  <input 
                    id="bulk-file-input" 
                    type="file" 
                    accept=".csv,text/csv" 
                    style={{ display: 'none' }} 
                    onChange={handleFileChange}
                  />
                </div>

                {file && (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.75rem', background: 'rgba(79, 70, 229, 0.08)', borderRadius: '6px', marginBottom: '1.25rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem' }}>
                      <FileSpreadsheet size={18} style={{ color: 'var(--primary)' }} />
                      <span>{file.name} ({(file.size / 1024).toFixed(1)} KB)</span>
                    </div>
                    <button type="button" className="btn btn-secondary btn-icon" onClick={() => setFile(null)}>✕</button>
                  </div>
                )}
              </div>
            ) : (
              <div className="form-group">
                <label className="form-label">Paste CSV Rows (Header + Data)</label>
                <textarea 
                  className="form-textarea" 
                  rows="10" 
                  placeholder="Employee_Code,Date_YYYY_MM_DD,SO_Number,Start_Time_HH_MM,End_Time_HH_MM,Remark&#10;EMP090,2026-08-24,SO10001,09:00,17:30,Assembly line production shift"
                  value={csvText}
                  onChange={(e) => setCsvText(e.target.value)}
                  style={{ fontFamily: 'monospace', fontSize: '0.8rem' }}
                />
              </div>
            )}

            <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={uploading}>
              <UploadCloud size={16} />
              <span>{uploading ? 'Processing & Validating Timesheets...' : 'Import Timesheets in Bulk'}</span>
            </button>
          </form>
        </div>

        {/* Right Instructions Card */}
        <div className="card" style={{ height: 'fit-content' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
            <HelpCircle size={18} style={{ color: 'var(--primary)' }} />
            <strong style={{ fontSize: '0.95rem' }}>Spreadsheet Guidelines</strong>
          </div>

          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', lineHeight: 1.6, display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <div>
              <strong style={{ color: 'var(--text-main)', display: 'block' }}>1. Required Headers:</strong>
              <code>Employee_Code, Date_YYYY_MM_DD, SO_Number, Start_Time_HH_MM, End_Time_HH_MM, Remark</code>
            </div>

            <div>
              <strong style={{ color: 'var(--text-main)', display: 'block' }}>2. Date & Time Formats:</strong>
              <div>• Date: <code>YYYY-MM-DD</code> (e.g. 2026-08-24)</div>
              <div>• Time: <code>HH:MM</code> in 24h format (e.g. 09:00, 18:30)</div>
            </div>

            <div>
              <strong style={{ color: 'var(--text-main)', display: 'block' }}>3. Auto-Approval:</strong>
              <div>Admins and Dept Heads uploading timesheets are automatically saved as <strong>APPROVED</strong>.</div>
            </div>

            <button className="btn btn-secondary" style={{ width: '100%', marginTop: '0.5rem' }} onClick={handleDownloadTemplate}>
              <Download size={14} />
              <span>Download Blank Template</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default BulkTimesheetUpload;
