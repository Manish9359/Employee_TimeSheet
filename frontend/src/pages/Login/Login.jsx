import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useCompany } from '../../context/CompanyContext';
import ThemeToggle from '../../components/ThemeToggle';
import ChangePasswordModal from '../../components/ChangePasswordModal';
import { Building2 } from 'lucide-react';

const Login = () => {
  const { company } = useCompany();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [pendingUser, setPendingUser] = useState(null);
  const [showFirstTimeModal, setShowFirstTimeModal] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const logoutReason = sessionStorage.getItem('logout_reason');
    if (logoutReason) {
      setError(logoutReason);
      sessionStorage.removeItem('logout_reason');
    }
  }, []);

  const handleRedirect = (user) => {
    if (user.role === 'ADMIN') {
      navigate('/admin/dashboard');
    } else if (user.role === 'DEPT_HEAD') {
      navigate('/dept-head/dashboard');
    } else {
      navigate('/employee/dashboard');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!username || !password) {
      setError('Please fill in all fields.');
      return;
    }

    setError('');
    setSubmitting(true);

    try {
      const loggedUser = await login(username, password);
      
      // If first-time login, prompt password change
      if (loggedUser.is_first_login) {
        setPendingUser(loggedUser);
        setShowFirstTimeModal(true);
      } else {
        handleRedirect(loggedUser);
      }
    } catch (err) {
      setError(err.message || 'Login failed. Please check your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePasswordChanged = (updatedUser) => {
    setShowFirstTimeModal(false);
    handleRedirect(updatedUser || pendingUser);
  };

  return (
    <div className="login-page" style={{ position: 'relative' }}>
      <ThemeToggle style={{ position: 'absolute', top: '1.5rem', right: '1.5rem', zIndex: 10 }} />

      <div className="login-box" style={{ maxWidth: '440px' }}>
        <div className="login-header" style={{ marginBottom: '1.75rem', textAlign: 'center' }}>
          {/* Logo prominently at the very top */}
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', marginBottom: '1.25rem', minHeight: '65px' }}>
            {company?.company_logo_url ? (
              <img 
                src={company.company_logo_url} 
                alt={company.company_name || 'Company Logo'} 
                style={{ 
                  maxHeight: '75px', 
                  maxWidth: '240px', 
                  objectFit: 'contain',
                  filter: 'drop-shadow(0 2px 8px rgba(0, 0, 0, 0.12))'
                }} 
              />
            ) : (
              <div style={{ width: '56px', height: '56px', borderRadius: '14px', background: 'var(--primary-glow)', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px solid var(--border-color)' }}>
                <Building2 size={30} style={{ color: 'var(--primary)' }} />
              </div>
            )}
          </div>

          {/* Portal Title directly following the logo */}
          <h2 className="login-logo" style={{ fontSize: '1.45rem', fontWeight: 800, letterSpacing: '-0.02em', margin: '0 0 0.35rem 0', color: 'var(--text-main)' }}>
            {company?.portal_title || 'TimeSheet Portal'}
          </h2>

          {/* Company Name */}
          {company?.company_name && (
            <div style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--text-main)', opacity: 0.9, marginTop: '0.15rem' }}>
              {company.company_name}
            </div>
          )}

          {/* Company Tagline */}
          {company?.company_tagline && (
            <p className="login-subtitle" style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: '0.35rem', lineHeight: 1.4 }}>
              {company.company_tagline}
            </p>
          )}
        </div>

        {error && <div className="login-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label" htmlFor="username">
              Employee ID or Username
            </label>
            <input
              type="text"
              id="username"
              className="form-input"
              placeholder="e.g. EMP001"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              disabled={submitting}
              autoFocus
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="password">
              Password
            </label>
            <input
              type="password"
              id="password"
              className="form-input"
              placeholder="Initial password: Emp ID (e.g. EMP001)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={submitting}
            />
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%', justifyContent: 'center', marginTop: '0.75rem' }}
            disabled={submitting}
          >
            {submitting ? 'Authenticating...' : 'Sign In'}
          </button>
        </form>
      </div>

      {/* First-Time Login Mandatory Password Setup Modal */}
      {showFirstTimeModal && (
        <ChangePasswordModal
          isOpen={showFirstTimeModal}
          isMandatory={true}
          user={pendingUser}
          onPasswordChanged={handlePasswordChanged}
        />
      )}
    </div>
  );
};

export default Login;
