import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { History, Eye, Search } from 'lucide-react';

const AuditLogs = () => {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  
  const [selectedLog, setSelectedLog] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  const loadLogs = async () => {
    setLoading(true);
    try {
      const res = await api.get('/audit-logs/');
      if (res.ok) {
        setLogs(await res.json());
      }
    } catch (err) {
      setFeedback({ type: 'danger', message: 'Failed to retrieve audit log database.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogs();
  }, []);

  const openDetails = (log) => {
    setSelectedLog(log);
    setShowModal(true);
  };

  // Filter logs
  const filteredLogs = logs.filter(l => {
    const query = search.toLowerCase();
    return (l.user_name || '').toLowerCase().includes(query) ||
           (l.action || '').toLowerCase().includes(query) ||
           (l.model_name || '').toLowerCase().includes(query) ||
           (l.reason || '').toLowerCase().includes(query);
  });

  return (
    <div>
      <div className="page-header">
        <div className="page-title-group">
          <h2 className="page-title">System Audit Trails</h2>
          <p className="page-subtitle">Historical log of all database mutations and administrative corrections</p>
        </div>
      </div>

      {feedback.message && (
        <div className={`alert-box alert-${feedback.type}`}>{feedback.message}</div>
      )}

      {/* Search panel */}
      <div className="filter-panel" style={{ gridTemplateColumns: '1fr', maxWidth: '360px', marginBottom: '1.5rem' }}>
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label">Search Audit Logs</label>
          <input 
            type="text" 
            className="form-input" 
            placeholder="User, action, model, reason..." 
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {/* Logs Table */}
      {loading ? (
        <div style={{ textAlign: 'center', padding: '3rem' }}>
          <div className="loader-spinner" style={{ margin: '0 auto' }}></div>
        </div>
      ) : (
        <div className="card">
          <div className="table-container">
            <table className="org-table" style={{ fontSize: '0.85rem' }}>
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>Action</th>
                  <th>Performed By</th>
                  <th>Model / Record ID</th>
                  <th>IP Address</th>
                  <th>Reason / Comment</th>
                  <th style={{ width: '50px' }}></th>
                </tr>
              </thead>
              <tbody>
                {filteredLogs.map(log => (
                  <tr key={log.id}>
                    <td>
                      <span style={{ color: 'var(--text-muted)' }}>
                        {new Date(log.created_at).toLocaleString()}
                      </span>
                    </td>
                    <td>
                      <span className="badge badge-draft" style={{ fontFamily: 'monospace' }}>
                        {log.action}
                      </span>
                    </td>
                    <td>
                      <strong>{log.user_name || 'System'}</strong>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        {log.user_role ? log.user_role.toLowerCase() : ''}
                      </div>
                    </td>
                    <td>
                      {log.model_name ? (
                        <span>{log.model_name} #{log.record_id}</span>
                      ) : '-'}
                    </td>
                    <td><code>{log.ip_address}</code></td>
                    <td style={{ maxWidth: '240px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={log.reason}>
                      {log.reason || '-'}
                    </td>
                    <td>
                      {(log.previous_data || log.new_data) && (
                        <button className="btn btn-secondary btn-icon" title="View Snapshot Diff" onClick={() => openDetails(log)}>
                          <Eye size={13} />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* JSON SNAPSHOT MODAL */}
      {showModal && selectedLog && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '600px' }}>
            <div className="modal-header">
              <h3 className="modal-title">Log Details: {selectedLog.action}</h3>
              <button className="modal-close" onClick={() => setShowModal(false)}>×</button>
            </div>
            <div className="modal-body" style={{ maxHeight: '420px', overflowY: 'auto' }}>
              <div style={{ marginBottom: '1rem', fontSize: '0.85rem' }}>
                <div>Performed By: <strong>{selectedLog.user_name}</strong></div>
                <div>Reason: <em>"{selectedLog.reason}"</em></div>
              </div>
              
              {selectedLog.previous_data && (
                <div style={{ marginBottom: '1rem' }}>
                  <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--danger)', marginBottom: '0.25rem' }}>BEFORE STATE SNAPSHOT:</div>
                  <pre style={{ fontSize: '0.75rem', padding: '0.75rem', backgroundColor: 'rgba(0,0,0,0.3)', borderRadius: '6px', overflowX: 'auto', border: '1px solid var(--border-color)', color: 'var(--text-muted)' }}>
                    {JSON.stringify(selectedLog.previous_data, null, 2)}
                  </pre>
                </div>
              )}

              {selectedLog.new_data && (
                <div>
                  <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--success)', marginBottom: '0.25rem' }}>AFTER STATE SNAPSHOT:</div>
                  <pre style={{ fontSize: '0.75rem', padding: '0.75rem', backgroundColor: 'rgba(0,0,0,0.3)', borderRadius: '6px', overflowX: 'auto', border: '1px solid var(--border-color)' }}>
                    {JSON.stringify(selectedLog.new_data, null, 2)}
                  </pre>
                </div>
              )}
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setShowModal(false)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AuditLogs;
