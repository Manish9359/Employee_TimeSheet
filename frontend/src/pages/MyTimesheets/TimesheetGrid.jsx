import React, { useState, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useCompany } from '../../context/CompanyContext';
import api from '../../services/api';
import { 
  Plus, 
  Trash2, 
  Save, 
  Send, 
  AlertTriangle, 
  AlertCircle, 
  CheckCircle, 
  Copy, 
  Play, 
  Pause, 
  Square, 
  Printer, 
  Clock, 
  FileText,
  Building2,
  Search,
  FolderOpen,
  Briefcase,
  Check,
  Lock,
  Unlock,
  X
} from 'lucide-react';

const TimesheetGrid = () => {
  const { user } = useAuth();
  const { company } = useCompany();
  const location = useLocation();

  const initialDate = location.state?.editDate || new Date().toISOString().split('T')[0];

  const [selectedDate, setSelectedDate] = useState(initialDate);
  const [timesheet, setTimesheet] = useState(null);
  const [entries, setEntries] = useState([]);
  const [assignedProjects, setAssignedProjects] = useState([]);
  const [loading, setLoading] = useState(false);
  const [dateEditable, setDateEditable] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  // SO Projects Search & Browse Modal state
  const [showSOModal, setShowSOModal] = useState(false);
  const [soSearchQuery, setSoSearchQuery] = useState('');
  const [targetRowIndex, setTargetRowIndex] = useState(null);
  const [isTimerPicker, setIsTimerPicker] = useState(false);

  // Live Timer Stopwatch state
  const [showTimer, setShowTimer] = useState(false);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [timerSO, setTimerSO] = useState('');
  const [timerRemark, setTimerRemark] = useState('');
  const [timerStartTime, setTimerStartTime] = useState(null);
  const timerRef = useRef(null);

  // Printable Work Slip state
  const [showSlipModal, setShowSlipModal] = useState(false);

  // Load active assigned projects for selected date
  const loadAssignedProjects = async (date) => {
    try {
      const res = await api.get(`/so-projects/my-assigned/?date=${date}`);
      if (res.ok) {
        const data = await res.json();
        setAssignedProjects(data);
      }
    } catch (err) {
      console.error("Error loading assigned projects", err);
    }
  };

  // Load timesheet for selected date
  const loadTimesheet = async (date) => {
    setLoading(true);
    setFeedback({ type: '', message: '' });
    try {
      await loadAssignedProjects(date);

      const valRes = await api.get(`/timesheets/validate-date/?date=${date}`);
      if (valRes.ok) {
        const valData = await valRes.json();
        setDateEditable(valData.editable);
        if (!valData.editable) {
          setFeedback({ type: 'danger', message: valData.message });
        }
      } else {
        setDateEditable(true);
        setFeedback({ type: 'danger', message: 'Failed to validate date.' });
      }

      const res = await api.get(`/timesheets/?date=${date}`);
      if (res.ok) {
        const data = await res.json();
        const matchingSheet = data.find(ts => ts.date === date);
        
        if (matchingSheet) {
          setTimesheet(matchingSheet);
          setEntries(matchingSheet.entries.map(e => ({
            id: e.id,
            start_time: e.start_time.substring(0, 5),
            end_time: e.end_time.substring(0, 5),
            so_project: e.so_project,
            total_hours: parseFloat(e.total_hours),
            remark: e.remark
          })));
        } else {
          setTimesheet(null);
          setEntries([{
            start_time: '09:00',
            end_time: '17:00',
            so_project: '',
            total_hours: 8.0,
            remark: ''
          }]);
        }
      }
    } catch (err) {
      setFeedback({ type: 'danger', message: 'Failed to load timesheet details.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user && selectedDate) {
      loadTimesheet(selectedDate);
    }
  }, [user, selectedDate]);

  // Live stopwatch counter
  useEffect(() => {
    if (timerRunning) {
      timerRef.current = setInterval(() => {
        setTimerSeconds(s => s + 1);
      }, 1000);
    } else {
      clearInterval(timerRef.current);
    }
    return () => clearInterval(timerRef.current);
  }, [timerRunning]);

  const handleStartTimer = () => {
    if (!timerSO) {
      setFeedback({ type: 'danger', message: 'Please select an SO Project for the timer.' });
      return;
    }
    const now = new Date();
    const formatted = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    setTimerStartTime(formatted);
    setTimerRunning(true);
  };

  const handlePauseTimer = () => {
    setTimerRunning(false);
  };

  const handleStopTimerAndAddRow = () => {
    if (!timerStartTime) return;
    const now = new Date();
    const endTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const hours = calculateHours(timerStartTime, endTime) || (timerSeconds / 3600);

    const newRow = {
      start_time: timerStartTime,
      end_time: endTime,
      so_project: timerSO,
      total_hours: Math.max(0.25, parseFloat(hours.toFixed(2))),
      remark: timerRemark || 'Recorded via Live Timer'
    };

    setEntries(prev => [...prev, newRow]);
    setTimerRunning(false);
    setTimerSeconds(0);
    setTimerStartTime(null);
    setTimerRemark('');
    setFeedback({ type: 'success', message: `Added ${hours.toFixed(2)} hrs entry from live timer.` });
  };

  const formatTimerDisplay = (sec) => {
    const hrs = Math.floor(sec / 3600);
    const mins = Math.floor((sec % 3600) / 60);
    const secs = sec % 60;
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  // 1-Click Copy Previous Day
  const handleCopyPreviousDay = async () => {
    setFeedback({ type: '', message: '' });
    try {
      const res = await api.get(`/timesheets/previous-day-entries/?date=${selectedDate}`);
      if (res.ok) {
        const data = await res.json();
        if (data.entries && data.entries.length > 0) {
          setEntries(data.entries.map(e => ({
            start_time: e.start_time,
            end_time: e.end_time,
            so_project: e.so_project,
            total_hours: parseFloat(e.total_hours),
            remark: e.remark
          })));
          setFeedback({ type: 'success', message: `Successfully copied ${data.entries.length} entries from previous workday (${data.source_date}).` });
        } else {
          setFeedback({ type: 'warning', message: 'No previous workday timesheet entries found to copy.' });
        }
      }
    } catch (err) {
      setFeedback({ type: 'danger', message: 'Failed to copy previous day entries.' });
    }
  };

  const calculateHours = (start, end) => {
    if (!start || !end) return 0;
    const [sHour, sMin] = start.split(':').map(Number);
    const [eHour, eMin] = end.split(':').map(Number);
    const diffMin = (eHour * 60 + eMin) - (sHour * 60 + sMin);
    return diffMin > 0 ? diffMin / 60 : 0;
  };

  const handleRowChange = (index, field, value) => {
    const updated = [...entries];
    updated[index][field] = value;
    
    if (field === 'start_time' || field === 'end_time') {
      updated[index].total_hours = calculateHours(updated[index].start_time, updated[index].end_time);
    }
    
    setEntries(updated);
  };

  const addRow = () => {
    let nextStart = '09:00';
    if (entries.length > 0) {
      const lastRowEnd = entries[entries.length - 1].end_time;
      if (lastRowEnd) nextStart = lastRowEnd;
    }
    
    setEntries([...entries, {
      start_time: nextStart,
      end_time: '',
      so_project: '',
      total_hours: 0,
      remark: ''
    }]);
  };

  const removeRow = (index) => {
    const updated = entries.filter((_, idx) => idx !== index);
    if (updated.length === 0) {
      updated.push({
        start_time: '09:00',
        end_time: '',
        so_project: '',
        total_hours: 0,
        remark: ''
      });
    }
    setEntries(updated);
  };

  const validateEntries = () => {
    for (let i = 0; i < entries.length; i++) {
      const row = entries[i];
      if (!row.so_project) {
        setFeedback({ type: 'danger', message: `Row ${i + 1}: Please select a Project/SO Number.` });
        return false;
      }
      if (!row.start_time || !row.end_time) {
        setFeedback({ type: 'danger', message: `Row ${i + 1}: Start Time and End Time are required.` });
        return false;
      }
      if (row.start_time >= row.end_time) {
        setFeedback({ type: 'danger', message: `Row ${i + 1}: End Time must be after Start Time.` });
        return false;
      }
      if (!row.remark.trim()) {
        setFeedback({ type: 'danger', message: `Row ${i + 1}: Remark cannot be blank.` });
        return false;
      }

      for (let j = 0; j < i; j++) {
        const prev = entries[j];
        if (row.start_time < prev.end_time && row.end_time > prev.start_time) {
          setFeedback({ type: 'danger', message: `Time overlap detected between Row ${j + 1} and Row ${i + 1}.` });
          return false;
        }
      }
    }
    return true;
  };

  const handleSave = async (submitAfterSave = false) => {
    if (!validateEntries()) return null;

    if (!dateEditable) {
      setSaving(false);
      setFeedback({ type: 'danger', message: 'Cannot save: selected date is locked.' });
      return null;
    }

    setSaving(true);
    setFeedback({ type: '', message: '' });

    const payload = {
      date: selectedDate,
      entries: entries.map(e => ({
        start_time: e.start_time + ':00',
        end_time: e.end_time + ':00',
        so_project: typeof e.so_project === 'object' ? e.so_project.id : e.so_project,
        remark: e.remark
      }))
    };

    try {
      let res;
      if (timesheet) {
        res = await api.put(`/timesheets/${timesheet.id}/`, payload);
      } else {
        res = await api.post('/timesheets/', payload);
      }

      if (res.ok) {
        const savedSheet = await res.json();
        setTimesheet(savedSheet);
        if (submitAfterSave) {
          return savedSheet;
        }
        setFeedback({ type: 'success', message: 'Timesheet draft saved successfully!' });
        loadTimesheet(selectedDate);
      } else {
        const errData = await res.json();
        const errMsg = errData.date || errData.entries || errData.non_field_errors || Object.values(errData)[0] || 'Save failed.';
        setFeedback({ type: 'danger', message: Array.isArray(errMsg) ? errMsg[0] : errMsg });
      }
    } catch (err) {
      setFeedback({ type: 'danger', message: 'Network error occurred while saving.' });
    } finally {
      setSaving(false);
    }
    return null;
  };

  const handleSubmit = async () => {
    if (!window.confirm("Are you sure you want to submit this timesheet? Once submitted, you will not be able to edit it.")) {
      return;
    }

    setSaving(true);
    const savedSheet = await handleSave(true);
    if (!savedSheet) {
      setSaving(false);
      return;
    }

    try {
      const res = await api.post(`/timesheets/${savedSheet.id}/submit/`);
      if (res.ok) {
        setFeedback({ type: 'success', message: 'Timesheet submitted for approval successfully!' });
        loadTimesheet(selectedDate);
      } else {
        const errData = await res.json();
        setFeedback({ type: 'danger', message: errData.error || 'Failed to submit timesheet.' });
      }
    } catch (err) {
      setFeedback({ type: 'danger', message: 'Network error occurred during submission.' });
    } finally {
      setSaving(false);
    }
  };

  const openSOBrowser = (rowIndex = null, forTimer = false) => {
    setTargetRowIndex(rowIndex);
    setIsTimerPicker(forTimer);
    setSoSearchQuery('');
    setShowSOModal(true);
  };

  const handleSelectSO = (projectId) => {
    if (isTimerPicker) {
      setTimerSO(projectId);
    } else if (targetRowIndex !== null && targetRowIndex >= 0) {
      handleRowChange(targetRowIndex, 'so_project', projectId);
    } else {
      // Add as new row with selected SO Project
      const newRow = {
        start_time: '09:00',
        end_time: '18:00',
        total_hours: 8.0,
        so_project: projectId,
        remark: ''
      };
      setEntries(prev => [...prev, newRow]);
    }
    setShowSOModal(false);
  };

  const filteredProjects = assignedProjects.filter(p => {
    if (!soSearchQuery) return true;
    const q = soSearchQuery.toLowerCase();
    return (
      (p.so_number && p.so_number.toLowerCase().includes(q)) ||
      (p.client_name && p.client_name.toLowerCase().includes(q)) ||
      (p.project_name && p.project_name.toLowerCase().includes(q)) ||
      (p.description && p.description.toLowerCase().includes(q))
    );
  });

  const totalHours = entries.reduce((acc, curr) => acc + (parseFloat(curr.total_hours) || 0), 0);
  const isEditable = !timesheet || ['DRAFT', 'REJECTED', 'REOPENED'].includes(timesheet.status);

  const getStatusLabel = () => {
    if (!timesheet) return <span className="badge badge-draft">New Entry</span>;
    if (timesheet.status === 'DRAFT') return <span className="badge badge-draft">Draft</span>;
    if (timesheet.status === 'SUBMITTED') return <span className="badge badge-submitted">Pending Review</span>;
    if (timesheet.status === 'APPROVED') return <span className="badge badge-approved">Approved</span>;
    if (timesheet.status === 'REJECTED') return <span className="badge badge-rejected">Rejected</span>;
    if (timesheet.status === 'REOPENED') return <span className="badge badge-reopened">Reopened</span>;
  };

  return (
    <div className="timesheet-grid-container">
      <div className="page-header">
        <div className="page-title-group">
          <h2 className="page-title">Timesheet Entry Grid</h2>
          <p className="page-subtitle">Select date and log your daily project allocation</p>
        </div>
        
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          {getStatusLabel()}

          <button 
            type="button" 
            className={`btn ${showTimer ? 'btn-primary' : 'btn-secondary'}`}
            style={{ padding: '0.4rem 0.75rem', fontSize: '0.85rem' }}
            onClick={() => setShowTimer(!showTimer)}
          >
            <Clock size={15} />
            <span>{timerRunning ? `Timer Active (${formatTimerDisplay(timerSeconds)})` : 'Live Stopwatch'}</span>
          </button>

          <button 
            type="button" 
            className="btn btn-secondary"
            style={{ padding: '0.4rem 0.75rem', fontSize: '0.85rem' }}
            onClick={() => setShowSlipModal(true)}
            title="Generate official printable timesheet slip"
          >
            <Printer size={15} />
            <span>Print Work Slip</span>
          </button>

          <input 
            type="date" 
            className="form-input" 
            style={{ width: '160px' }} 
            value={selectedDate} 
            max={new Date().toISOString().split('T')[0]}
            onChange={(e) => setSelectedDate(e.target.value)}
          />
        </div>
      </div>

      {feedback.message && (
        <div className={`alert-box alert-${feedback.type}`}>
          {feedback.type === 'success' && <CheckCircle size={16} style={{ marginRight: '0.5rem', float: 'left' }} />}
          {feedback.type === 'danger' && <AlertCircle size={16} style={{ marginRight: '0.5rem', float: 'left' }} />}
          {feedback.message}
        </div>
      )}

      {/* LIVE STOPWATCH TIMER CARD */}
      {showTimer && (
        <div className="card" style={{ marginBottom: '1.5rem', background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.08) 0%, rgba(168, 85, 247, 0.05) 100%)', border: '1px solid rgba(99, 102, 241, 0.3)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Clock size={18} style={{ color: 'var(--primary)' }} />
              <strong style={{ fontSize: '1rem' }}>Live Work Timer / Punch Clock</strong>
            </div>
            <button className="modal-close" style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }} onClick={() => setShowTimer(false)}>×</button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', alignItems: 'center' }}>
            <div>
              <label className="form-label" style={{ fontSize: '0.8rem' }}>Assigned SO Project *</label>
              <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
                <select 
                  className="form-select" 
                  value={timerSO} 
                  onChange={(e) => setTimerSO(e.target.value)}
                  disabled={timerRunning}
                  style={{ flex: 1 }}
                >
                  <option value="">-- Choose Project --</option>
                  {assignedProjects.map(p => (
                    <option key={p.id} value={p.id}>{p.so_number} - {p.client_name}</option>
                  ))}
                </select>
                <button 
                  type="button" 
                  className="btn btn-secondary btn-icon" 
                  onClick={() => openSOBrowser(null, true)}
                  disabled={timerRunning}
                  title="Search & Browse All SO Projects"
                  style={{ padding: '0.55rem', borderRadius: '6px' }}
                >
                  <Search size={14} />
                </button>
              </div>
            </div>

            <div>
              <label className="form-label" style={{ fontSize: '0.8rem' }}>Task Remark</label>
              <input 
                type="text" 
                className="form-input" 
                placeholder="What are you working on?" 
                value={timerRemark} 
                onChange={(e) => setTimerRemark(e.target.value)} 
              />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
              <div style={{ fontSize: '1.8rem', fontWeight: 800, fontFamily: 'monospace', color: timerRunning ? 'var(--primary)' : 'inherit', letterSpacing: '2px' }}>
                {formatTimerDisplay(timerSeconds)}
              </div>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                {timerStartTime ? `Started at ${timerStartTime}` : 'Idle'}
              </span>
            </div>

            <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
              {!timerRunning ? (
                <button className="btn btn-primary" onClick={handleStartTimer}>
                  <Play size={15} />
                  <span>Start Clock</span>
                </button>
              ) : (
                <button className="btn btn-secondary" onClick={handlePauseTimer}>
                  <Pause size={15} />
                  <span>Pause</span>
                </button>
              )}

              {timerStartTime && (
                <button className="btn btn-success" onClick={handleStopTimerAndAddRow}>
                  <Square size={15} />
                  <span>Stop & Add Row</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {timesheet?.status === 'SUBMITTED' && (
        <div className="alert-box alert-info" style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <Lock size={18} style={{ color: 'var(--primary)', flexShrink: 0 }} />
          <div>
            <strong>Date Locked & Blocked:</strong> Timesheet for this date was submitted {timesheet.submitted_at ? `on ${new Date(timesheet.submitted_at).toLocaleString()}` : ''}. Once submitted, this date is locked from editing. Only an Administrator can reopen this date from Date Control.
          </div>
        </div>
      )}

      {timesheet?.status === 'REJECTED' && (
        <div className="alert-box alert-danger" style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <AlertTriangle size={18} style={{ color: 'var(--danger)', flexShrink: 0 }} />
          <div>
            <strong>Rejection Reason:</strong> "{timesheet.rejection_reason}" — Please correct your entries and resubmit.
          </div>
        </div>
      )}

      {timesheet?.status === 'REOPENED' && (
        <div className="alert-box alert-warning" style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <Unlock size={18} style={{ color: 'var(--warning)', flexShrink: 0 }} />
          <div>
            <strong>Date Unlocked by Admin:</strong> "{timesheet.reopen_reason}" — You can now edit and resubmit your timesheet for this date.
          </div>
        </div>
      )}

      {loading ? (
        <div style={{ textAlign: 'center', padding: '3rem' }}>
          <div className="loader-spinner" style={{ margin: '0 auto' }}></div>
          <p style={{ marginTop: '1rem', color: 'var(--text-muted)' }}>Loading date details...</p>
        </div>
      ) : (
        <div className="card">
          <div className="table-container" style={{ overflow: 'visible', marginBottom: '1.5rem' }}>
            <table className="org-table" style={{ overflow: 'visible' }}>
              <thead>
                <tr>
                  <th>Employee Code</th>
                  <th>Department Name</th>
                  <th style={{ width: '14%' }}>Start Time</th>
                  <th style={{ width: '14%' }}>End Time</th>
                  <th style={{ width: '28%' }}>Project / SO Number</th>
                  <th style={{ width: '10%' }}>Total Hrs</th>
                  <th style={{ width: '24%' }}>Remark</th>
                  <th style={{ width: '5%' }}></th>
                </tr>
              </thead>
              <tbody>
                {entries.map((row, index) => (
                  <tr key={index}>
                    <td>
                      <code style={{ fontSize: '0.9rem' }}>{user?.employee_code}</code>
                    </td>
                    <td>
                      <span style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>{user?.department_name}</span>
                    </td>
                    <td>
                      <input 
                        type="time" 
                        className="form-input" 
                        value={row.start_time}
                        onChange={(e) => handleRowChange(index, 'start_time', e.target.value)}
                        disabled={!isEditable || saving}
                      />
                    </td>
                    <td>
                      <input 
                        type="time" 
                        className="form-input" 
                        value={row.end_time}
                        onChange={(e) => handleRowChange(index, 'end_time', e.target.value)}
                        disabled={!isEditable || saving}
                      />
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
                        <select 
                          className="form-select"
                          value={typeof row.so_project === 'object' ? row.so_project.id : row.so_project}
                          onChange={(e) => handleRowChange(index, 'so_project', e.target.value)}
                          disabled={!isEditable || saving}
                          style={{ flex: 1 }}
                        >
                          <option value="">-- Select Project --</option>
                          {assignedProjects.map(proj => (
                            <option key={proj.id} value={proj.id}>
                              {proj.so_number} - {proj.client_name}
                            </option>
                          ))}
                        </select>
                        {isEditable && (
                          <button 
                            type="button"
                            className="btn btn-secondary btn-icon"
                            onClick={() => openSOBrowser(index, false)}
                            title="Search & View All SO Projects"
                            style={{ padding: '0.45rem', borderRadius: '6px', flexShrink: 0 }}
                          >
                            <Search size={14} />
                          </button>
                        )}
                      </div>
                    </td>
                    <td>
                      <strong style={{ fontSize: '1rem' }}>{parseFloat(row.total_hours).toFixed(2)}</strong>
                    </td>
                    <td>
                      <input 
                        type="text" 
                        className="form-input" 
                        placeholder="Detail of task performed"
                        value={row.remark}
                        onChange={(e) => handleRowChange(index, 'remark', e.target.value)}
                        disabled={!isEditable || saving}
                      />
                    </td>
                    <td>
                      {isEditable && (
                        <button 
                          className="btn btn-secondary btn-icon" 
                          style={{ color: 'var(--danger)', padding: '0.4rem' }}
                          title="Remove Row"
                          onClick={() => removeRow(index)}
                          disabled={saving}
                        >
                          <Trash2 size={16} />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
            <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
              {isEditable && (
                <>
                  <button className="btn btn-secondary" onClick={addRow} disabled={saving || !dateEditable}>
                    <Plus size={16} />
                    <span>Add Row</span>
                  </button>
                  <button 
                    type="button"
                    className="btn btn-secondary" 
                    onClick={() => openSOBrowser(null, false)} 
                    disabled={saving || !dateEditable}
                    title="Search and select from all assigned SO projects"
                  >
                    <Search size={15} />
                    <span>Browse & Search SOs</span>
                  </button>
                  <button className="btn btn-secondary" onClick={handleCopyPreviousDay} disabled={saving || !dateEditable} title="Copy SO allocations and tasks from previous workday">
                    <Copy size={16} />
                    <span>Copy Previous Day</span>
                  </button>
                </>
              )}
            </div>
            
            <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem', flexWrap: 'wrap' }}>
              <div style={{ textAlign: 'right' }}>
                <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Daily Total: </span>
                <span style={{ fontSize: '1.4rem', fontWeight: 700, marginLeft: '0.5rem' }}>{totalHours.toFixed(2)} Hours</span>
              </div>

              {isEditable && (
                <div style={{ display: 'flex', gap: '0.75rem' }}>
                  <button className="btn btn-secondary" onClick={() => handleSave(false)} disabled={saving || !dateEditable}>
                    <Save size={16} />
                    <span>Save Draft</span>
                  </button>
                  <button className="btn btn-primary" onClick={handleSubmit} disabled={saving || !dateEditable}>
                    <Send size={16} />
                    <span>Submit for Approval</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Warning for high working hours */}
      {totalHours > 12.00 && (
        <div className="alert-box alert-warning" style={{ marginTop: '1rem' }}>
          <AlertTriangle size={16} style={{ marginRight: '0.5rem', float: 'left' }} />
          <strong>Warning:</strong> Registered working hours for today exceed the standard 12-hour configured warning threshold. Please ensure this is correct.
        </div>
      )}

      {/* PRINTABLE ENTERPRISE WORK SLIP MODAL */}
      {showSlipModal && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '750px' }}>
            <div className="modal-header no-print">
              <h3 className="modal-title">Official Timesheet Work Slip</h3>
              <button className="modal-close" onClick={() => setShowSlipModal(false)}>×</button>
            </div>
            
            <div className="modal-body print-area" style={{ padding: '1.5rem', background: '#fff', color: '#111', borderRadius: '8px' }}>
              {/* Official Company Letterhead Header */}
              <div style={{ borderBottom: '2px solid #111', paddingBottom: '0.75rem', marginBottom: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  {company?.company_logo_url ? (
                    <img src={company.company_logo_url} alt="Logo" style={{ maxHeight: '48px', maxWidth: '120px', objectFit: 'contain' }} />
                  ) : (
                    <div style={{ width: '40px', height: '40px', borderRadius: '8px', background: '#eef2ff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <Building2 size={24} style={{ color: '#4f46e5' }} />
                    </div>
                  )}
                  <div>
                    <h2 style={{ fontSize: '1.25rem', fontWeight: 800, margin: 0, color: '#111' }}>
                      {company?.company_name || 'TIMESHEET ENTERPRISE'}
                    </h2>
                    {company?.company_tagline && (
                      <p style={{ margin: '0.1rem 0 0 0', fontSize: '0.75rem', color: '#666' }}>{company.company_tagline}</p>
                    )}
                    <div style={{ fontSize: '0.7rem', color: '#555', marginTop: '0.2rem' }}>
                      {[company?.company_address_line1, company?.company_city, company?.company_state, company?.company_pincode].filter(Boolean).join(', ')}
                      {company?.company_phone && ` | Tel: ${company.company_phone}`}
                      {company?.company_email && ` | ${company.company_email}`}
                    </div>
                  </div>
                </div>

                <div style={{ textAlign: 'right', fontSize: '0.75rem', color: '#444' }}>
                  {company?.company_tax_id && <div><strong>GSTIN/Tax ID:</strong> {company.company_tax_id}</div>}
                  {company?.company_reg_number && <div><strong>CIN/Reg:</strong> {company.company_reg_number}</div>}
                  {company?.custom_field_1_value && (
                    <div><strong>{company.custom_field_1_label}:</strong> {company.custom_field_1_value}</div>
                  )}
                  {company?.custom_field_2_value && (
                    <div><strong>{company.custom_field_2_label}:</strong> {company.custom_field_2_value}</div>
                  )}
                </div>
              </div>

              {/* Title & Date Bar */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#f1f5f9', padding: '0.5rem 0.75rem', borderRadius: '6px', marginBottom: '1rem' }}>
                <span style={{ fontWeight: 700, fontSize: '0.95rem', color: '#0f172a' }}>
                  {company?.report_header_text || 'OFFICIAL TIMESHEET ACTIVITY LOG'}
                </span>
                <span style={{ fontSize: '0.8rem' }}>
                  Date: <strong>{new Date(selectedDate).toLocaleDateString([], { dateStyle: 'full' })}</strong> | Status: <strong style={{ textTransform: 'uppercase', color: timesheet?.status === 'APPROVED' ? '#16a34a' : '#2563eb' }}>{timesheet?.status || 'DRAFT'}</strong>
                </span>
              </div>

              {/* Employee Details Grid */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1rem', background: '#f8f9fa', padding: '0.75rem', borderRadius: '6px', marginBottom: '1.25rem', fontSize: '0.85rem' }}>
                <div>
                  <span style={{ color: '#666', fontSize: '0.75rem', display: 'block' }}>EMPLOYEE NAME</span>
                  <strong>{user?.full_name}</strong>
                </div>
                <div>
                  <span style={{ color: '#666', fontSize: '0.75rem', display: 'block' }}>EMPLOYEE CODE</span>
                  <strong>{user?.employee_code}</strong>
                </div>
                <div>
                  <span style={{ color: '#666', fontSize: '0.75rem', display: 'block' }}>DEPARTMENT</span>
                  <strong>{user?.department_name}</strong>
                </div>
                <div>
                  <span style={{ color: '#666', fontSize: '0.75rem', display: 'block' }}>TOTAL LOGGED</span>
                  <strong style={{ fontSize: '1.05rem', color: '#2563eb' }}>{totalHours.toFixed(2)} hrs</strong>
                </div>
              </div>

              {/* Entries Table */}
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem', marginBottom: '1.25rem' }}>
                <thead>
                  <tr style={{ background: '#e5e7eb', textAlign: 'left' }}>
                    <th style={{ padding: '6px 8px', border: '1px solid #d1d5db' }}>#</th>
                    <th style={{ padding: '6px 8px', border: '1px solid #d1d5db' }}>SO Number</th>
                    <th style={{ padding: '6px 8px', border: '1px solid #d1d5db' }}>Start Time</th>
                    <th style={{ padding: '6px 8px', border: '1px solid #d1d5db' }}>End Time</th>
                    <th style={{ padding: '6px 8px', border: '1px solid #d1d5db' }}>Total Hrs</th>
                    <th style={{ padding: '6px 8px', border: '1px solid #d1d5db' }}>Activity Remark</th>
                  </tr>
                </thead>
                <tbody>
                  {entries.map((e, idx) => {
                    const matchedProj = assignedProjects.find(p => p.id === (typeof e.so_project === 'object' ? e.so_project.id : e.so_project));
                    return (
                      <tr key={idx}>
                        <td style={{ padding: '6px 8px', border: '1px solid #d1d5db' }}>{idx + 1}</td>
                        <td style={{ padding: '6px 8px', border: '1px solid #d1d5db' }}>
                          <strong>{matchedProj ? matchedProj.so_number : 'SO Project'}</strong> - {matchedProj?.client_name || ''}
                        </td>
                        <td style={{ padding: '6px 8px', border: '1px solid #d1d5db' }}>{e.start_time}</td>
                        <td style={{ padding: '6px 8px', border: '1px solid #d1d5db' }}>{e.end_time}</td>
                        <td style={{ padding: '6px 8px', border: '1px solid #d1d5db' }}><strong>{parseFloat(e.total_hours).toFixed(2)}</strong></td>
                        <td style={{ padding: '6px 8px', border: '1px solid #d1d5db' }}>{e.remark}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              {/* Legal / Certification Disclaimer Footer */}
              {company?.report_footer_text && (
                <div style={{ fontSize: '0.72rem', color: '#64748b', fontStyle: 'italic', marginBottom: '1.5rem', borderLeft: '3px solid #cbd5e1', paddingLeft: '0.5rem' }}>
                  {company.report_footer_text}
                </div>
              )}

              {/* Signature Blocks */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '3rem', marginTop: '1.5rem', paddingTop: '1rem', borderTop: '1px dashed #ccc' }}>
                <div style={{ textAlign: 'center' }}>
                  <div style={{ height: '36px' }}></div>
                  <div style={{ borderTop: '1px solid #444', paddingTop: '4px', fontSize: '0.8rem', color: '#555' }}>
                    Employee Signature ({user?.full_name})
                  </div>
                </div>
                <div style={{ textAlign: 'center' }}>
                  <div style={{ height: '36px' }}></div>
                  <div style={{ borderTop: '1px solid #444', paddingTop: '4px', fontSize: '0.8rem', color: '#555' }}>
                    {company?.report_signoff_designation || 'Department Head / Manager Approval'}
                  </div>
                </div>
              </div>
            </div>

            <div className="modal-footer no-print">
              <button className="btn btn-secondary" onClick={() => setShowSlipModal(false)}>Close</button>
              <button className="btn btn-primary" onClick={() => window.print()}>
                <Printer size={15} />
                <span>Print Document</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* BROWSE & SEARCH ALL ASSIGNED SO PROJECTS MODAL */}
      {showSOModal && (
        <div className="modal-overlay" style={{ zIndex: 1060 }}>
          <div className="modal-content" style={{ maxWidth: '800px', maxHeight: '85vh', display: 'flex', flexDirection: 'column' }}>
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <Briefcase size={20} style={{ color: 'var(--primary)' }} />
                <h3 className="modal-title" style={{ margin: 0 }}>
                  Assigned Project / SO Directory ({assignedProjects.length})
                </h3>
              </div>
              <button className="modal-close" onClick={() => setShowSOModal(false)}>×</button>
            </div>

            {/* Modal Search Bar */}
            <div style={{ padding: '1rem 1.5rem', background: 'var(--bg-header)', borderBottom: '1px solid var(--border-color)' }}>
              <div style={{ position: 'relative' }}>
                <Search size={18} style={{ position: 'absolute', top: '10px', left: '12px', color: 'var(--text-muted)' }} />
                <input 
                  type="text" 
                  className="form-input" 
                  style={{ paddingLeft: '2.5rem', width: '100%', fontSize: '0.92rem' }}
                  placeholder="Type to search by SO Number (e.g. SO-2026), Client Name, or Project Title..."
                  value={soSearchQuery}
                  onChange={(e) => setSoSearchQuery(e.target.value)}
                  autoFocus
                />
                {soSearchQuery && (
                  <button 
                    onClick={() => setSoSearchQuery('')}
                    style={{ position: 'absolute', top: '8px', right: '12px', background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
                  >
                    ×
                  </button>
                )}
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.5rem', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                <span>Showing {filteredProjects.length} of {assignedProjects.length} active assigned SO projects</span>
                {isTimerPicker ? (
                  <span style={{ color: 'var(--primary)', fontWeight: 600 }}>Selecting project for Live Stopwatch</span>
                ) : targetRowIndex !== null ? (
                  <span style={{ color: 'var(--primary)', fontWeight: 600 }}>Selecting project for Table Row #{targetRowIndex + 1}</span>
                ) : (
                  <span style={{ color: 'var(--primary)', fontWeight: 600 }}>Clicking select will add as a new row</span>
                )}
              </div>
            </div>

            {/* Modal Project Table */}
            <div className="modal-body" style={{ flex: 1, overflowY: 'auto', padding: '1rem 1.5rem' }}>
              {filteredProjects.length === 0 ? (
                <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                  <FolderOpen size={40} style={{ margin: '0 auto 0.75rem', opacity: 0.3 }} />
                  <p>No assigned SO projects match "{soSearchQuery}".</p>
                </div>
              ) : (
                <div className="table-container">
                  <table className="org-table">
                    <thead>
                      <tr>
                        <th style={{ width: '22%' }}>SO Number</th>
                        <th style={{ width: '30%' }}>Client Name</th>
                        <th style={{ width: '30%' }}>Project / Description</th>
                        <th style={{ width: '18%', textAlign: 'right' }}>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredProjects.map((p) => (
                        <tr key={p.id} style={{ cursor: 'pointer' }} onClick={() => handleSelectSO(p.id)}>
                          <td>
                            <strong style={{ color: 'var(--primary)', fontSize: '0.92rem' }}>{p.so_number}</strong>
                          </td>
                          <td>
                            <span style={{ fontWeight: 600 }}>{p.client_name}</span>
                          </td>
                          <td>
                            <div style={{ fontSize: '0.85rem' }}>{p.project_name || '-'}</div>
                            {p.description && (
                              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.15rem' }}>{p.description}</div>
                            )}
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <button 
                              type="button" 
                              className="btn btn-primary"
                              style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                              onClick={(e) => { e.stopPropagation(); handleSelectSO(p.id); }}
                            >
                              <Check size={13} />
                              <span>Select</span>
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="modal-footer">
              <button type="button" className="btn btn-secondary" onClick={() => setShowSOModal(false)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TimesheetGrid;
