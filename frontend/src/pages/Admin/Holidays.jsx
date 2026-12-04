import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import { Plus, Trash2, CalendarDays } from 'lucide-react';

const Holidays = () => {
  const { user } = useAuth();
  const [holidays, setHolidays] = useState([]);
  const [loading, setLoading] = useState(true);

  // Form Fields
  const [hDate, setHDate] = useState('');
  const [hName, setHName] = useState('');
  const [hDesc, setHDesc] = useState('');
  
  const [feedback, setFeedback] = useState({ type: '', message: '' });
  const [submitting, setSubmitting] = useState(false);

  const loadHolidays = async () => {
    setLoading(true);
    try {
      const res = await api.get('/date-control/holidays/');
      if (res.ok) {
        setHolidays(await res.json());
      }
    } catch (err) {
      setFeedback({ type: 'danger', message: 'Failed to connect to holiday calendar.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHolidays();
  }, []);

  const handleAddHoliday = async (e) => {
    e.preventDefault();
    if (!hDate || !hName) {
      setFeedback({ type: 'danger', message: 'Date and Holiday Name are required.' });
      return;
    }

    setSubmitting(true);
    setFeedback({ type: '', message: '' });

    const payload = {
      date: hDate,
      name: hName,
      description: hDesc,
      is_active: true
    };

    try {
      const res = await api.post('/date-control/holidays/', payload);
      if (res.ok) {
        setFeedback({ type: 'success', message: `Holiday '${hName}' added successfully.` });
        setHDate('');
        setHName('');
        setHDesc('');
        loadHolidays();
      } else {
        const err = await res.json();
        setFeedback({ type: 'danger', message: err.date?.[0] || err.detail || 'Failed to add holiday.' });
      }
    } catch (err) {
      setFeedback({ type: 'danger', message: 'Network error occurred.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteHoliday = async (id, name) => {
    if (!window.confirm(`Are you sure you want to delete the holiday '${name}'?`)) {
      return;
    }
    try {
      const res = await api.delete(`/date-control/holidays/${id}/`);
      if (res.ok) {
        setFeedback({ type: 'success', message: 'Holiday deleted.' });
        loadHolidays();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const isAdmin = user?.role === 'ADMIN';

  return (
    <div>
      <div className="page-header">
        <div className="page-title-group">
          <h2 className="page-title">Holidays Calendar</h2>
          <p className="page-subtitle">Working days configuration and public holidays calendar</p>
        </div>
      </div>

      {feedback.message && (
        <div className={`alert-box alert-${feedback.type}`}>{feedback.message}</div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: isAdmin ? '360px 1fr' : '1fr', gap: '2rem', alignItems: 'flex-start' }}>
        {/* Left Side: Create Holiday (Admins Only) */}
        {isAdmin && (
          <div className="card">
            <div className="card-header">
              <h3 className="card-title">Add Public Holiday</h3>
            </div>
            <form onSubmit={handleAddHoliday}>
              <div className="form-group">
                <label className="form-label">Holiday Date *</label>
                <input 
                  type="date" 
                  className="form-input" 
                  value={hDate} 
                  onChange={(e) => setHDate(e.target.value)} 
                  required 
                />
              </div>

              <div className="form-group">
                <label className="form-label">Holiday Name *</label>
                <input 
                  type="text" 
                  className="form-input" 
                  placeholder="e.g. Independence Day" 
                  value={hName} 
                  onChange={(e) => setHName(e.target.value)} 
                  required 
                />
              </div>

              <div className="form-group">
                <label className="form-label">Description / Details</label>
                <textarea 
                  className="form-textarea" 
                  rows="2" 
                  placeholder="Additional context..." 
                  value={hDesc} 
                  onChange={(e) => setHDesc(e.target.value)} 
                />
              </div>

              <button type="submit" className="btn btn-primary" style={{ width: '100%', justifyContent: 'center' }} disabled={submitting}>
                <Plus size={16} />
                <span>{submitting ? 'Registering...' : 'Add Holiday'}</span>
              </button>
            </form>
          </div>
        )}

        {/* Right Side: Holidays List */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Scheduled Holidays</h3>
          </div>

          {loading ? (
            <div style={{ textAlign: 'center', padding: '2rem' }}>
              <div className="loader-spinner" style={{ margin: '0 auto', width: '35px', height: '35px' }}></div>
            </div>
          ) : holidays.length === 0 ? (
            <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
              No holidays currently registered. All standard weekdays are marked as working days.
            </div>
          ) : (
            <div className="table-container">
              <table className="org-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Holiday Name</th>
                    <th>Description</th>
                    {isAdmin && <th style={{ width: '50px' }}></th>}
                  </tr>
                </thead>
                <tbody>
                  {holidays.map(h => (
                    <tr key={h.id}>
                      <td>
                        <span style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <CalendarDays size={14} style={{ color: 'var(--primary)' }} />
                          {new Date(h.date).toLocaleDateString([], { dateStyle: 'medium' })}
                        </span>
                      </td>
                      <td><strong>{h.name}</strong></td>
                      <td style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>{h.description || '-'}</td>
                      {isAdmin && (
                        <td>
                          <button 
                            className="btn btn-secondary btn-icon" 
                            style={{ color: 'var(--danger)', padding: '0.3rem' }}
                            title="Delete Holiday"
                            onClick={() => handleDeleteHoliday(h.id, h.name)}
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Holidays;
