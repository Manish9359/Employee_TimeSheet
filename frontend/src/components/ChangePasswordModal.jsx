import React, { useState } from 'react';
import api from '../services/api';
import { KeyRound, Check, AlertCircle, Lock, X } from 'lucide-react';

const ChangePasswordModal = ({ isOpen, onClose, isMandatory = false, onPasswordChanged, user }) => {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [feedback, setFeedback] = useState({ type: '', message: '' });
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFeedback({ type: '', message: '' });

    if (!currentPassword || !newPassword || !confirmPassword) {
      setFeedback({ type: 'danger', message: 'All fields are required.' });
      return;
    }

    if (newPassword.length < 4) {
      setFeedback({ type: 'danger', message: 'New password must be at least 4 characters long.' });
      return;
    }

    if (newPassword !== confirmPassword) {
      setFeedback({ type: 'danger', message: 'New password and confirmation do not match.' });
      return;
    }

    if (currentPassword === newPassword) {
      setFeedback({ type: 'danger', message: 'New password must be different from current password.' });
      return;
    }

    setSubmitting(true);

    try {
      const res = await api.post('/auth/change-password/', {
        current_password: currentPassword,
        new_password: newPassword,
        confirm_password: confirmPassword,
      });

      if (res.ok) {
        const data = await res.json();
        setFeedback({ type: 'success', message: 'Password changed successfully!' });
        
        // Update user session in localStorage
        const savedUser = localStorage.getItem('user');
        if (savedUser) {
          const parsed = JSON.parse(savedUser);
          parsed.is_first_login = false;
          localStorage.setItem('user', JSON.stringify(parsed));
        }

        setTimeout(() => {
          if (onPasswordChanged) onPasswordChanged(data.user);
          if (onClose) onClose();
        }, 1200);
      } else {
        const err = await res.json();
        setFeedback({ type: 'danger', message: err.error || err.detail || 'Failed to update password.' });
      }
    } catch (err) {
      setFeedback({ type: 'danger', message: 'Network error occurred while changing password.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-overlay" style={{ zIndex: 9999 }}>
      <div className="modal-content" style={{ maxWidth: '440px' }}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <div style={{ padding: '0.4rem', borderRadius: '8px', background: 'rgba(99, 102, 241, 0.15)', color: 'var(--primary)' }}>
              <KeyRound size={20} />
            </div>
            <div>
              <h3 className="modal-title" style={{ fontSize: '1.1rem', margin: 0 }}>
                {isMandatory ? 'Set Your New Password' : 'Change Account Password'}
              </h3>
              {isMandatory && (
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: '0.2rem 0 0 0' }}>
                  First-time login: Please update your initial password to continue.
                </p>
              )}
            </div>
          </div>
          {!isMandatory && onClose && (
            <button className="modal-close" onClick={onClose}>
              <X size={18} />
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '1rem', padding: '1.25rem' }}>
            {feedback.message && (
              <div className={`alert-box alert-${feedback.type}`} style={{ padding: '0.6rem 0.8rem', fontSize: '0.85rem' }}>
                {feedback.type === 'danger' && <AlertCircle size={15} style={{ marginRight: '0.4rem', verticalAlign: 'middle' }} />}
                {feedback.type === 'success' && <Check size={15} style={{ marginRight: '0.4rem', verticalAlign: 'middle' }} />}
                {feedback.message}
              </div>
            )}

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label" style={{ fontSize: '0.85rem', fontWeight: 600 }}>
                {isMandatory ? 'Current / Initial Password (Emp ID)' : 'Current Password'} *
              </label>
              <input
                type="password"
                className="form-input"
                placeholder={isMandatory ? `e.g. ${user?.employee_code || 'EMP001'}` : 'Enter current password'}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                disabled={submitting}
                required
                autoFocus
              />
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label" style={{ fontSize: '0.85rem', fontWeight: 600 }}>
                New Password *
              </label>
              <input
                type="password"
                className="form-input"
                placeholder="Enter new strong password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                disabled={submitting}
                required
              />
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label" style={{ fontSize: '0.85rem', fontWeight: 600 }}>
                Confirm New Password *
              </label>
              <input
                type="password"
                className="form-input"
                placeholder="Re-enter new password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                disabled={submitting}
                required
              />
            </div>
          </div>

          <div className="modal-footer" style={{ padding: '1rem 1.25rem', borderTop: '1px solid var(--border-color)', display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
            {!isMandatory && (
              <button type="button" className="btn btn-secondary" onClick={onClose} disabled={submitting}>
                Cancel
              </button>
            )}
            <button
              type="submit"
              className="btn btn-primary"
              style={{ width: isMandatory ? '100%' : 'auto', justifyContent: 'center' }}
              disabled={submitting}
            >
              <Lock size={15} />
              <span>{submitting ? 'Updating...' : isMandatory ? 'Set Password & Access Dashboard' : 'Update Password'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ChangePasswordModal;
