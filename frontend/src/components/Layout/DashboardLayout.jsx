import React, { useState, useEffect } from 'react';
import { NavLink, Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useCompany } from '../../context/CompanyContext';
import { useTheme } from '../../context/ThemeContext';
import ThemeToggle from '../ThemeToggle';
import api from '../../services/api';
import { 
  LayoutDashboard, 
  CalendarDays, 
  FileText, 
  Bell, 
  LogOut, 
  Users, 
  Building2, 
  Briefcase, 
  UserCheck, 
  Clock, 
  CalendarRange, 
  History, 
  Settings, 
  Menu, 
  X, 
  ChevronRight, 
  ClipboardList, 
  UploadCloud, 
  Trash2, 
  CheckCheck, 
  Check, 
  AlertTriangle, 
  CheckCircle2, 
  Info,
  Layers,
  Search,
  Send,
  Megaphone,
  Sparkles,
  Calculator,
  DollarSign,
  TrendingUp,
  FileSpreadsheet
} from 'lucide-react';

const DashboardLayout = ({ children }) => {
  const { user, logout } = useAuth();
  const { company } = useCompany();
  const { theme, toggleTheme, isDark } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showAllModal, setShowAllModal] = useState(false);
  const [notifSearch, setNotifSearch] = useState('');
  const [notifFilter, setNotifFilter] = useState('ALL');
  const [unreadCount, setUnreadCount] = useState(0);

  // Admin Broadcast / Custom notification state
  const [showBroadcastModal, setShowBroadcastModal] = useState(false);
  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastMsg, setBroadcastMsg] = useState('');
  const [broadcastType, setBroadcastType] = useState('INFO');
  const [broadcastScope, setBroadcastScope] = useState('all'); // all, department, role, users
  const [broadcastDept, setBroadcastDept] = useState('');
  const [broadcastRole, setBroadcastRole] = useState('EMPLOYEE');
  const [broadcastUserIds, setBroadcastUserIds] = useState([]);
  const [broadcastSending, setBroadcastSending] = useState(false);
  const [broadcastFeedback, setBroadcastFeedback] = useState({ type: '', message: '' });
  const [deptList, setDeptList] = useState([]);
  const [userList, setUserList] = useState([]);

  // Fetch in-app notifications
  const fetchNotifications = async () => {
    try {
      const res = await api.get('/notifications/');
      if (res.ok) {
        const data = await res.json();
        setNotifications(data);
        setUnreadCount(data.filter(n => !n.is_read).length);
      }
    } catch (err) {
      console.error("Failed to load notifications", err);
    }
  };

  useEffect(() => {
    window.scrollTo(0, 0);
    const pageEl = document.querySelector('.page-container');
    if (pageEl) pageEl.scrollTop = 0;
  }, [location.pathname]);

  // Mouse pointer horizontal slide drag for all tables and horizontal tabs
  useEffect(() => {
    let activeContainer = null;
    let startX = 0;
    let scrollLeft = 0;
    let isDown = false;

    const handleMouseDown = (e) => {
      const container = e.target.closest('.table-container, .horizontal-tabs-container');
      if (!container) return;

      // Skip interactive inputs or actions
      if (
        ['BUTTON', 'INPUT', 'SELECT', 'A', 'TEXTAREA'].includes(e.target.tagName) ||
        e.target.closest('button') ||
        e.target.closest('a') ||
        e.target.closest('input') ||
        e.target.closest('select') ||
        e.target.closest('.modal-close')
      ) {
        return;
      }

      isDown = true;
      activeContainer = container;
      container.classList.add('is-dragging');
      startX = e.pageX - container.offsetLeft;
      scrollLeft = container.scrollLeft;
    };

    const handleMouseMove = (e) => {
      if (!isDown || !activeContainer) return;
      e.preventDefault();
      const x = e.pageX - activeContainer.offsetLeft;
      const walk = (x - startX) * 1.5;
      activeContainer.scrollLeft = scrollLeft - walk;
    };

    const handleMouseUp = () => {
      if (activeContainer) {
        activeContainer.classList.remove('is-dragging');
      }
      isDown = false;
      activeContainer = null;
    };

    window.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);

    return () => {
      window.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, []);

  useEffect(() => {
    if (user) {
      fetchNotifications();
      // Set interval to poll notifications every 30 seconds
      const interval = setInterval(fetchNotifications, 30000);
      return () => clearInterval(interval);
    }
  }, [user]);

  const markAsRead = async (id, e) => {
    if (e) e.stopPropagation();
    try {
      const res = await api.patch(`/notifications/${id}/read/`);
      if (res.ok) {
        setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n));
        setUnreadCount(prev => Math.max(0, prev - 1));
      }
    } catch (err) {
      console.error(err);
    }
  };

  const markAllAsRead = async () => {
    try {
      const res = await api.post('/notifications/mark-all-read/');
      if (res.ok) {
        setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
        setUnreadCount(0);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const deleteNotification = async (id, e) => {
    if (e) e.stopPropagation();
    try {
      const res = await api.delete(`/notifications/${id}/`);
      if (res.ok || res.status === 204) {
        const target = notifications.find(n => n.id === id);
        setNotifications(prev => prev.filter(n => n.id !== id));
        if (target && !target.is_read) {
          setUnreadCount(prev => Math.max(0, prev - 1));
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  const clearAllNotifications = async () => {
    if (!window.confirm("Are you sure you want to clear all notifications?")) return;
    try {
      const res = await api.post('/notifications/clear-all/');
      if (res.ok) {
        setNotifications([]);
        setUnreadCount(0);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const openBroadcastModal = async () => {
    setShowNotifications(false);
    setShowAllModal(false);
    setBroadcastTitle('');
    setBroadcastMsg('');
    setBroadcastType('INFO');
    setBroadcastScope('all');
    setBroadcastDept('');
    setBroadcastRole('EMPLOYEE');
    setBroadcastUserIds([]);
    setBroadcastFeedback({ type: '', message: '' });
    setShowBroadcastModal(true);

    try {
      const [dRes, uRes] = await Promise.all([
        api.get('/departments/'),
        api.get('/users/')
      ]);
      if (dRes.ok) {
        const d = await dRes.json();
        setDeptList(Array.isArray(d) ? d : (d.results || []));
      }
      if (uRes.ok) {
        const u = await uRes.json();
        const users = Array.isArray(u) ? u : (u.results || []);
        setUserList(users.filter(x => x.is_active));
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleSendBroadcast = async (e) => {
    e.preventDefault();
    if (!broadcastTitle.trim() || !broadcastMsg.trim()) {
      setBroadcastFeedback({ type: 'danger', message: 'Notification title and message are required.' });
      return;
    }

    if (broadcastScope === 'department' && !broadcastDept) {
      setBroadcastFeedback({ type: 'danger', message: 'Please choose a department.' });
      return;
    }

    if (broadcastScope === 'users' && broadcastUserIds.length === 0) {
      setBroadcastFeedback({ type: 'danger', message: 'Please select at least one recipient user.' });
      return;
    }

    setBroadcastSending(true);
    setBroadcastFeedback({ type: '', message: '' });

    const payload = {
      title: broadcastTitle.trim(),
      message: broadcastMsg.trim(),
      type: broadcastType,
      target_scope: broadcastScope,
      department_id: broadcastScope === 'department' ? broadcastDept : null,
      role: broadcastScope === 'role' ? broadcastRole : null,
      user_ids: broadcastScope === 'users' ? broadcastUserIds : []
    };

    try {
      const res = await api.post('/notifications/send-custom/', payload);
      if (res.ok) {
        const data = await res.json();
        setBroadcastFeedback({ type: 'success', message: data.message || 'Custom notification sent successfully!' });
        setTimeout(() => {
          setShowBroadcastModal(false);
          fetchNotifications();
        }, 1200);
      } else {
        const err = await res.json();
        setBroadcastFeedback({ type: 'danger', message: err.error || 'Failed to dispatch notification.' });
      }
    } catch (err) {
      setBroadcastFeedback({ type: 'danger', message: 'Network error sending notification.' });
    } finally {
      setBroadcastSending(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const getPageTitle = () => {
    const path = location.pathname;
    if (path.includes('/dashboard')) return 'Dashboard Overview';
    if (path.includes('/payroll')) return 'Monthly Payroll & Salary Register';
    if (path.includes('/profitability')) return 'Project Profitability & Margins';
    if (path.includes('/shift-roster')) return 'Shift Roster & Team Scheduling';
    if (path.includes('/bulk-timesheets')) return 'Bulk Supervisor Timesheet Upload';
    if (path.includes('/my-timesheets')) return 'My Timesheets';
    if (path.includes('/reports')) return 'Reports & Analytics';
    if (path.includes('/holidays')) return 'Holidays & Calendar';
    if (path.includes('/admin/upload')) return 'Bulk Upload Center';
    if (path.includes('/admin/users')) return 'User Accounts Control';
    if (path.includes('/admin/departments')) return 'Departments Management';
    if (path.includes('/admin/so-projects')) return 'SO Number Management';
    if (path.includes('/admin/so-assignments')) return 'User SO Assignments';
    if (path.includes('/admin/timesheet-control')) return 'Timesheet Control Center';
    if (path.includes('/admin/date-control')) return 'Date Management';
    if (path.includes('/admin/audit-logs')) return 'System Audit History';
    if (path.includes('/admin/cost-formulas')) return 'Cost Formulation Matrix';
    if (path.includes('/admin/settings')) return 'System Configuration Settings';
    if (path.includes('/dept-head/approvals')) return 'Pending Timesheet Reviews';
    if (path.includes('/dept-head/timesheets')) return 'Department Records';
    return 'Timesheet Manager';
  };

  // Define navigation items based on user role
  const getNavItems = () => {
    if (!user) return [];
    
    const role = user.role;
    if (role === 'ADMIN') {
      return [
        { path: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { path: '/admin/payroll', label: 'Monthly Payroll', icon: DollarSign },
        { path: '/admin/profitability', label: 'Project Profitability', icon: TrendingUp },
        { path: '/admin/shift-roster', label: 'Shift Roster', icon: CalendarDays },
        { path: '/admin/bulk-timesheets', label: 'Bulk Timesheet Upload', icon: UploadCloud },
        { path: '/admin/users', label: 'Users Control', icon: Users },
        { path: '/admin/departments', label: 'Departments', icon: Building2 },
        { path: '/admin/so-projects', label: 'SO Numbers', icon: Briefcase },
        { path: '/admin/so-assignments', label: 'SO Assignments', icon: UserCheck },
        { path: '/admin/cost-formulas', label: 'Cost Formulation', icon: Calculator },
        { path: '/admin/timesheet-control', label: 'Timesheets Control', icon: Clock },
        { path: '/admin/date-control', label: 'Date Control', icon: CalendarRange },
        { path: '/admin/holidays', label: 'Holiday Calendar', icon: CalendarDays },
        { path: '/admin/reports', label: 'Reports Console', icon: FileText },
        { path: '/admin/audit-logs', label: 'System Audit Logs', icon: History },
        { path: '/admin/settings', label: 'System Settings', icon: Settings },
      ];
    } else if (role === 'DEPT_HEAD') {
      return [
        { path: '/dept-head/dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { path: '/dept-head/approvals', label: 'Pending Reviews', icon: ClipboardList },
        { path: '/dept-head/timesheets', label: 'Department Sheets', icon: Clock },
        { path: '/dept-head/payroll', label: 'Department Payroll', icon: DollarSign },
        { path: '/dept-head/profitability', label: 'Project Margins', icon: TrendingUp },
        { path: '/dept-head/shift-roster', label: 'Shift Roster', icon: CalendarDays },
        { path: '/dept-head/bulk-timesheets', label: 'Bulk Upload', icon: UploadCloud },
        { path: '/my-timesheets', label: 'My Timesheets', icon: CalendarDays },
        { path: '/holidays', label: 'Holidays List', icon: CalendarDays },
        { path: '/dept-head/reports', label: 'Department Reports', icon: FileText },
      ];
    } else {
      // Employee (Reports removed as per organization policy)
      return [
        { path: '/employee/dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { path: '/my-timesheets', label: 'My Timesheets', icon: CalendarDays },
        { path: '/holidays', label: 'Holidays List', icon: CalendarDays },
      ];
    }
  };

  const navItems = getNavItems();

  return (
    <div className="app-container">
      {/* Mobile Toggle Button */}
      <button 
        className="btn btn-secondary btn-icon mobile-menu-toggle no-print" 
        style={{ position: 'fixed', top: '15px', right: '15px', zIndex: 1001, display: 'none' }}
        onClick={() => setMobileOpen(!mobileOpen)}
      >
        {mobileOpen ? <X size={20} /> : <Menu size={20} />}
      </button>

      {/* Sidebar Navigation */}
      <aside className={`sidebar ${mobileOpen ? 'mobile-open' : ''} no-print`}>
        <div 
          className="sidebar-logo" 
          style={{ 
            display: 'flex', 
            flexDirection: 'column', 
            alignItems: 'center', 
            textAlign: 'center',
            padding: '1.25rem 1rem 1rem', 
            gap: '0.65rem' 
          }} 
          title={company?.portal_title || 'TimeSheet Portal'}
        >
          {/* Brand Logo centered at the top */}
          {company?.company_logo_url ? (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', minHeight: '46px' }}>
              <img 
                src={company.company_logo_url} 
                alt="Logo" 
                style={{ 
                  maxHeight: '52px', 
                  maxWidth: '200px', 
                  objectFit: 'contain',
                  filter: 'drop-shadow(0 1px 4px rgba(0, 0, 0, 0.15))'
                }} 
              />
            </div>
          ) : (
            <div style={{ width: '42px', height: '42px', borderRadius: '10px', background: 'var(--primary-glow)', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px solid var(--border-color)', margin: '0 auto' }}>
              <Clock size={24} style={{ color: 'var(--primary)' }} />
            </div>
          )}

          {/* Only Portal Title directly below the logo */}
          <div style={{ width: '100%', textAlign: 'center' }}>
            <span style={{ fontSize: '1.05rem', fontWeight: 800, letterSpacing: '-0.02em', display: 'block', lineHeight: 1.25, color: 'var(--text-main)' }}>
              {company?.portal_title || 'TimeSheet Portal'}
            </span>
          </div>
        </div>

        <ul className="sidebar-menu">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.path} className={`sidebar-item ${location.pathname === item.path ? 'active' : ''}`}>
                <NavLink to={item.path} onClick={() => setMobileOpen(false)}>
                  <Icon size={18} />
                  <span>{item.label}</span>
                </NavLink>
              </li>
            );
          })}
        </ul>

        <div className="sidebar-footer">
          <div className="user-profile-badge">
            <div className="user-avatar">
              {user?.full_name ? user.full_name.charAt(0).toUpperCase() : 'U'}
            </div>
            <div className="user-details">
              <span className="user-name">{user?.full_name}</span>
              <span className="user-role">{user?.role === 'DEPT_HEAD' ? 'Dept Head' : user?.role?.toLowerCase()}</span>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Panel */}
      <div className="main-wrapper">
        <header className="header no-print">
          <h1 className="header-title">{getPageTitle()}</h1>
          
          <div className="header-actions">
            {/* UI Theme Mode Switcher (Light / Dark / System Default) */}
            <ThemeToggle />

            {/* Notification Bell */}
            <div className="notification-bell-container">
              <button 
                className="notification-bell" 
                style={{ background: 'none', border: 'none' }}
                onClick={() => setShowNotifications(!showNotifications)}
              >
                <Bell size={20} />
                {unreadCount > 0 && <span className="notification-badge"></span>}
              </button>

              {showNotifications && (
                <div className="notification-dropdown" style={{ width: '380px', borderRadius: '12px' }}>
                  <div className="notification-dropdown-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.75rem 1rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <span style={{ fontWeight: 700, fontSize: '0.92rem' }}>Notifications</span>
                      {unreadCount > 0 && (
                        <span className="badge badge-submitted" style={{ padding: '0.15rem 0.45rem', fontSize: '0.72rem' }}>
                          {unreadCount} new
                        </span>
                      )}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                      {(user?.role === 'ADMIN' || user?.role === 'DEPT_HEAD') && (
                        <button 
                          type="button" 
                          className="btn btn-secondary btn-icon"
                          onClick={openBroadcastModal}
                          title="Send / Broadcast Custom Notification"
                          style={{ padding: '0.3rem', fontSize: '0.75rem', borderRadius: '6px', color: 'var(--primary)' }}
                        >
                          <Megaphone size={14} />
                        </button>
                      )}
                      {unreadCount > 0 && (
                        <button 
                          type="button" 
                          className="btn btn-secondary btn-icon"
                          onClick={markAllAsRead}
                          title="Mark all as read"
                          style={{ padding: '0.3rem', fontSize: '0.75rem', borderRadius: '6px' }}
                        >
                          <CheckCheck size={14} style={{ color: 'var(--primary)' }} />
                        </button>
                      )}
                      {notifications.length > 0 && (
                        <button 
                          type="button" 
                          className="btn btn-secondary btn-icon"
                          onClick={clearAllNotifications}
                          title="Clear all notifications"
                          style={{ padding: '0.3rem', fontSize: '0.75rem', borderRadius: '6px' }}
                        >
                          <Trash2 size={14} style={{ color: 'var(--danger)' }} />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="notification-list" style={{ maxHeight: '320px' }}>
                    {notifications.length === 0 ? (
                      <div style={{ padding: '2rem 1rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                        <Bell size={28} style={{ margin: '0 auto 0.5rem', opacity: 0.4 }} />
                        <div>No notifications to show</div>
                      </div>
                    ) : (
                      notifications.slice(0, 10).map((n) => (
                        <div 
                          key={n.id} 
                          className={`notification-item ${!n.is_read ? 'unread' : ''}`}
                          style={{ position: 'relative', padding: '0.75rem 1rem', cursor: 'pointer', display: 'flex', gap: '0.75rem', alignItems: 'flex-start' }}
                          onClick={(e) => !n.is_read && markAsRead(n.id, e)}
                        >
                          <div style={{ marginTop: '0.2rem' }}>
                            {n.type === 'WARNING' ? (
                              <AlertTriangle size={16} style={{ color: 'var(--warning)' }} />
                            ) : n.type === 'SUCCESS' ? (
                              <CheckCircle2 size={16} style={{ color: 'var(--success)' }} />
                            ) : (
                              <Info size={16} style={{ color: 'var(--primary)' }} />
                            )}
                          </div>

                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div className="notification-item-title" style={{ fontSize: '0.85rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <span style={{ fontWeight: n.is_read ? 500 : 700, color: n.is_read ? 'var(--text-muted)' : 'var(--text-main)' }}>
                                {n.title}
                              </span>
                              {!n.is_read && (
                                <span style={{ width: '6px', height: '6px', backgroundColor: 'var(--primary)', borderRadius: '50%', flexShrink: 0 }}></span>
                              )}
                            </div>
                            <div className="notification-item-desc" style={{ fontSize: '0.78rem', marginTop: '0.2rem', wordBreak: 'break-word' }}>
                              {n.message}
                            </div>
                            <div className="notification-item-time" style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '0.35rem' }}>
                              {new Date(n.created_at).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                            </div>
                          </div>

                          <button 
                            type="button" 
                            className="btn btn-secondary btn-icon"
                            onClick={(e) => deleteNotification(n.id, e)}
                            title="Delete notification"
                            style={{ padding: '0.25rem', borderRadius: '4px', opacity: 0.6, flexShrink: 0 }}
                            onMouseEnter={(e) => e.currentTarget.style.opacity = 1}
                            onMouseLeave={(e) => e.currentTarget.style.opacity = 0.6}
                          >
                            <Trash2 size={13} style={{ color: 'var(--danger)' }} />
                          </button>
                        </div>
                      ))
                    )}
                  </div>

                  <div className="notification-dropdown-footer" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.6rem 1rem' }}>
                    <button 
                      type="button" 
                      className="btn btn-secondary" 
                      onClick={() => { setShowNotifications(false); setShowAllModal(true); }}
                      style={{ fontSize: '0.8rem', padding: '0.3rem 0.65rem', border: 'none', background: 'transparent', color: 'var(--primary)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.35rem' }}
                    >
                      <Layers size={14} />
                      <span>View all ({notifications.length})</span>
                    </button>

                    <button 
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => setShowNotifications(false)}
                      style={{ fontSize: '0.78rem', padding: '0.25rem 0.6rem' }}
                    >
                      Close
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Logout Panel */}
            <button className="btn btn-secondary" onClick={handleLogout} style={{ padding: '0.4rem 0.8rem', fontSize: '0.85rem' }}>
              <LogOut size={16} />
              <span>Log out</span>
            </button>
          </div>
        </header>

        <main className="page-container">
          <div key={location.pathname} className="horizontal-slide-page">
            {children}
          </div>
        </main>
      </div>

      {/* ALL NOTIFICATIONS MODAL */}
      {showAllModal && (
        <div className="modal-overlay" style={{ zIndex: 1050 }}>
          <div className="modal-content" style={{ maxWidth: '720px', maxHeight: '85vh', display: 'flex', flexDirection: 'column' }}>
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <Bell size={20} style={{ color: 'var(--primary)' }} />
                <h3 className="modal-title" style={{ margin: 0 }}>Notification History ({notifications.length})</h3>
                {unreadCount > 0 && (
                  <span className="badge badge-submitted">{unreadCount} Unread</span>
                )}
              </div>
              <button className="modal-close" onClick={() => setShowAllModal(false)}>×</button>
            </div>

            {/* Search & Filter Bar */}
            <div style={{ padding: '1rem 1.5rem', background: 'var(--bg-header)', borderBottom: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <div style={{ position: 'relative' }}>
                <Search size={16} style={{ position: 'absolute', top: '10px', left: '12px', color: 'var(--text-muted)' }} />
                <input 
                  type="text"
                  className="form-input"
                  style={{ paddingLeft: '2.4rem', width: '100%', fontSize: '0.88rem' }}
                  placeholder="Search notifications by title or message keyword..."
                  value={notifSearch}
                  onChange={(e) => setNotifSearch(e.target.value)}
                />
                {notifSearch && (
                  <button 
                    onClick={() => setNotifSearch('')}
                    style={{ position: 'absolute', top: '8px', right: '12px', background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
                  >
                    ×
                  </button>
                )}
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                  <button 
                    type="button" 
                    className={`btn ${notifFilter === 'ALL' ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => setNotifFilter('ALL')}
                    style={{ padding: '0.2rem 0.6rem', fontSize: '0.78rem', borderRadius: '6px' }}
                  >
                    All ({notifications.length})
                  </button>
                  <button 
                    type="button" 
                    className={`btn ${notifFilter === 'UNREAD' ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => setNotifFilter('UNREAD')}
                    style={{ padding: '0.2rem 0.6rem', fontSize: '0.78rem', borderRadius: '6px' }}
                  >
                    Unread ({unreadCount})
                  </button>
                  <button 
                    type="button" 
                    className={`btn ${notifFilter === 'WARNING' ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => setNotifFilter('WARNING')}
                    style={{ padding: '0.2rem 0.6rem', fontSize: '0.78rem', borderRadius: '6px' }}
                  >
                    Reminders & Warnings
                  </button>
                  <button 
                    type="button" 
                    className={`btn ${notifFilter === 'SUCCESS' ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => setNotifFilter('SUCCESS')}
                    style={{ padding: '0.2rem 0.6rem', fontSize: '0.78rem', borderRadius: '6px' }}
                  >
                    Approvals
                  </button>
                </div>

                <div style={{ display: 'flex', gap: '0.4rem' }}>
                  {(user?.role === 'ADMIN' || user?.role === 'DEPT_HEAD') && (
                    <button 
                      type="button"
                      className="btn btn-primary"
                      onClick={openBroadcastModal}
                      style={{ fontSize: '0.78rem', padding: '0.25rem 0.65rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}
                    >
                      <Megaphone size={13} />
                      <span>Send Broadcast</span>
                    </button>
                  )}
                  {unreadCount > 0 && (
                    <button 
                      type="button"
                      className="btn btn-secondary"
                      onClick={markAllAsRead}
                      style={{ fontSize: '0.78rem', padding: '0.25rem 0.65rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}
                    >
                      <CheckCheck size={13} style={{ color: 'var(--primary)' }} />
                      <span>Mark all read</span>
                    </button>
                  )}
                  {notifications.length > 0 && (
                    <button 
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => { clearAllNotifications(); setShowAllModal(false); }}
                      style={{ fontSize: '0.78rem', padding: '0.25rem 0.65rem', display: 'flex', alignItems: 'center', gap: '0.35rem', color: 'var(--danger)' }}
                    >
                      <Trash2 size={13} />
                      <span>Clear all</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Modal Notification List */}
            <div className="modal-body" style={{ flex: 1, overflowY: 'auto', padding: '1rem 1.5rem' }}>
              {notifications.filter(n => {
                if (notifFilter === 'UNREAD' && n.is_read) return false;
                if (notifFilter === 'WARNING' && n.type !== 'WARNING') return false;
                if (notifFilter === 'SUCCESS' && n.type !== 'SUCCESS') return false;
                if (notifSearch.trim()) {
                  const q = notifSearch.toLowerCase();
                  const matchesTitle = n.title && n.title.toLowerCase().includes(q);
                  const matchesMsg = n.message && n.message.toLowerCase().includes(q);
                  if (!matchesTitle && !matchesMsg) return false;
                }
                return true;
              }).length === 0 ? (
                <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                  <Bell size={40} style={{ margin: '0 auto 0.75rem', opacity: 0.3 }} />
                  <p>No notifications matching current filter.</p>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  {notifications.filter(n => {
                    if (notifFilter === 'UNREAD' && n.is_read) return false;
                    if (notifFilter === 'WARNING' && n.type !== 'WARNING') return false;
                    if (notifFilter === 'SUCCESS' && n.type !== 'SUCCESS') return false;
                    if (notifSearch.trim()) {
                      const q = notifSearch.toLowerCase();
                      const matchesTitle = n.title && n.title.toLowerCase().includes(q);
                      const matchesMsg = n.message && n.message.toLowerCase().includes(q);
                      if (!matchesTitle && !matchesMsg) return false;
                    }
                    return true;
                  }).map((n) => (
                    <div 
                      key={n.id}
                      style={{
                        padding: '1rem',
                        borderRadius: '10px',
                        border: '1px solid var(--border-color)',
                        backgroundColor: n.is_read ? 'var(--bg-card)' : 'var(--primary-glow)',
                        display: 'flex',
                        gap: '0.85rem',
                        alignItems: 'flex-start',
                        transition: 'all 0.15s ease'
                      }}
                    >
                      <div style={{ marginTop: '0.2rem' }}>
                        {n.type === 'WARNING' ? (
                          <AlertTriangle size={18} style={{ color: 'var(--warning)' }} />
                        ) : n.type === 'SUCCESS' ? (
                          <CheckCircle2 size={18} style={{ color: 'var(--success)' }} />
                        ) : (
                          <Info size={18} style={{ color: 'var(--primary)' }} />
                        )}
                      </div>

                      <div style={{ flex: 1 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                          <h4 style={{ margin: 0, fontSize: '0.92rem', fontWeight: n.is_read ? 600 : 700, color: 'var(--text-main)' }}>
                            {n.title}
                          </h4>
                          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                            {new Date(n.created_at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
                          </span>
                        </div>

                        <p style={{ margin: '0.35rem 0 0', fontSize: '0.85rem', color: 'var(--text-main)', lineHeight: 1.45 }}>
                          {n.message}
                        </p>

                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '0.6rem' }}>
                          {!n.is_read && (
                            <button
                              type="button"
                              className="btn btn-secondary"
                              onClick={(e) => markAsRead(n.id, e)}
                              style={{ fontSize: '0.75rem', padding: '0.2rem 0.5rem', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                            >
                              <Check size={12} />
                              <span>Mark read</span>
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn btn-secondary"
                            onClick={(e) => deleteNotification(n.id, e)}
                            style={{ fontSize: '0.75rem', padding: '0.2rem 0.5rem', display: 'inline-flex', alignItems: 'center', gap: '0.3rem', color: 'var(--danger)' }}
                          >
                            <Trash2 size={12} />
                            <span>Delete</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="modal-footer">
              <button type="button" className="btn btn-secondary" onClick={() => setShowAllModal(false)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SEND CUSTOM NOTIFICATION / BROADCAST MODAL */}
      {showBroadcastModal && (
        <div className="modal-overlay" style={{ zIndex: 1060 }}>
          <div className="modal-content" style={{ maxWidth: '680px', maxHeight: '90vh', display: 'flex', flexDirection: 'column' }}>
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <Megaphone size={20} style={{ color: 'var(--primary)' }} />
                <h3 className="modal-title" style={{ margin: 0 }}>Dispatch Custom In-App Notification</h3>
              </div>
              <button className="modal-close" onClick={() => setShowBroadcastModal(false)}>×</button>
            </div>

            <form onSubmit={handleSendBroadcast} style={{ display: 'flex', flexDirection: 'column', flex: 1, overflowY: 'auto' }}>
              <div className="modal-body" style={{ padding: '1.25rem 1.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                
                {broadcastFeedback.message && (
                  <div className={`alert-box alert-${broadcastFeedback.type}`}>
                    {broadcastFeedback.type === 'success' && <CheckCircle2 size={16} style={{ marginRight: '0.5rem', float: 'left' }} />}
                    {broadcastFeedback.type === 'danger' && <AlertTriangle size={16} style={{ marginRight: '0.5rem', float: 'left' }} />}
                    {broadcastFeedback.message}
                  </div>
                )}

                {/* Quick Templates */}
                <div>
                  <label className="form-label" style={{ fontSize: '0.78rem', display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--text-muted)' }}>
                    <Sparkles size={14} style={{ color: 'var(--primary)' }} />
                    <span>Quick Announcement Templates:</span>
                  </label>
                  <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', marginTop: '0.35rem' }}>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      style={{ fontSize: '0.75rem', padding: '0.2rem 0.55rem', borderRadius: '6px' }}
                      onClick={() => {
                        setBroadcastTitle('Monthly Timesheet Submission Cutoff');
                        setBroadcastMsg('Gentle reminder: Please ensure all your daily timesheets for the current cycle are logged and submitted for manager review before the deadline.');
                        setBroadcastType('WARNING');
                      }}
                    >
                      🕒 Timesheet Cutoff
                    </button>

                    <button
                      type="button"
                      className="btn btn-secondary"
                      style={{ fontSize: '0.75rem', padding: '0.2rem 0.55rem', borderRadius: '6px' }}
                      onClick={() => {
                        setBroadcastTitle('Upcoming Public Holiday Notice');
                        setBroadcastMsg('Please note that the office will remain closed on upcoming scheduled public holidays. Check the official Holiday Calendar for details.');
                        setBroadcastType('INFO');
                      }}
                    >
                      🏖️ Holiday Notice
                    </button>

                    <button
                      type="button"
                      className="btn btn-secondary"
                      style={{ fontSize: '0.75rem', padding: '0.2rem 0.55rem', borderRadius: '6px' }}
                      onClick={() => {
                        setBroadcastTitle('Scheduled System Maintenance');
                        setBroadcastMsg('The Timesheet Portal will undergo a brief scheduled update tonight. Please save all timesheet drafts prior to the window.');
                        setBroadcastType('INFO');
                      }}
                    >
                      🔧 Maintenance Alert
                    </button>

                    <button
                      type="button"
                      className="btn btn-secondary"
                      style={{ fontSize: '0.75rem', padding: '0.2rem 0.55rem', borderRadius: '6px' }}
                      onClick={() => {
                        setBroadcastTitle('Urgent: Outstanding Timesheet Action');
                        setBroadcastMsg('You have unsubmitted or rejected timesheet records requiring immediate review. Please correct and submit promptly.');
                        setBroadcastType('DANGER');
                      }}
                    >
                      🚨 Urgent Action
                    </button>
                  </div>
                </div>

                {/* Target Scope & Audience */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
                  <div>
                    <label className="form-label" style={{ fontSize: '0.82rem' }}>Target Audience Scope *</label>
                    <select
                      className="form-select"
                      value={broadcastScope}
                      onChange={(e) => setBroadcastScope(e.target.value)}
                    >
                      {user?.role === 'ADMIN' && <option value="all">🌐 All Active Users (Organization-Wide)</option>}
                      {user?.role === 'ADMIN' && <option value="department">🏢 By Specific Department</option>}
                      {user?.role === 'ADMIN' && <option value="role">👥 By User Role</option>}
                      <option value="users">👤 Specific User(s)</option>
                    </select>
                  </div>

                  {broadcastScope === 'department' && (
                    <div>
                      <label className="form-label" style={{ fontSize: '0.82rem' }}>Choose Department *</label>
                      <select
                        className="form-select"
                        value={broadcastDept}
                        onChange={(e) => setBroadcastDept(e.target.value)}
                        required
                      >
                        <option value="">-- Select Department --</option>
                        {deptList.map(d => (
                          <option key={d.id} value={d.id}>{d.name} ({d.code})</option>
                        ))}
                      </select>
                    </div>
                  )}

                  {broadcastScope === 'role' && (
                    <div>
                      <label className="form-label" style={{ fontSize: '0.82rem' }}>Choose Role *</label>
                      <select
                        className="form-select"
                        value={broadcastRole}
                        onChange={(e) => setBroadcastRole(e.target.value)}
                      >
                        <option value="EMPLOYEE">Employees Only</option>
                        <option value="DEPT_HEAD">Department Heads Only</option>
                        <option value="ADMIN">Administrators</option>
                      </select>
                    </div>
                  )}

                  <div>
                    <label className="form-label" style={{ fontSize: '0.82rem' }}>Alert Type / Severity *</label>
                    <select
                      className="form-select"
                      value={broadcastType}
                      onChange={(e) => setBroadcastType(e.target.value)}
                    >
                      <option value="INFO">ℹ️ Information (Standard Blue)</option>
                      <option value="WARNING">⚠️ Warning / Reminder (Amber)</option>
                      <option value="SUCCESS">✅ Success / Milestone (Green)</option>
                      <option value="DANGER">🚨 Urgent Alert (Red)</option>
                    </select>
                  </div>
                </div>

                {/* Multi User Selector if scope is users */}
                {broadcastScope === 'users' && (
                  <div>
                    <label className="form-label" style={{ fontSize: '0.82rem' }}>Select Target Users * (Hold Ctrl/Cmd to select multiple)</label>
                    <select
                      multiple
                      className="form-select"
                      style={{ minHeight: '110px' }}
                      value={broadcastUserIds.map(String)}
                      onChange={(e) => {
                        const selected = Array.from(e.target.selectedOptions, opt => parseInt(opt.value));
                        setBroadcastUserIds(selected);
                      }}
                      required
                    >
                      {userList
                        .filter(u => user?.role === 'ADMIN' || u.department === user?.department_id)
                        .map(u => (
                          <option key={u.id} value={u.id}>
                            {u.full_name} ({u.employee_code || u.username}) - {u.department_name || u.role}
                          </option>
                        ))}
                    </select>
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                      Selected: {broadcastUserIds.length} user(s)
                    </span>
                  </div>
                )}

                {/* Title & Message */}
                <div>
                  <label className="form-label" style={{ fontSize: '0.82rem' }}>Notification Title *</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g., Timesheet Submission Cutoff Reminder"
                    value={broadcastTitle}
                    onChange={(e) => setBroadcastTitle(e.target.value)}
                    maxLength={150}
                    required
                  />
                </div>

                <div>
                  <label className="form-label" style={{ fontSize: '0.82rem' }}>Notification Message / Instructions *</label>
                  <textarea
                    className="form-textarea"
                    rows={3}
                    placeholder="Type the message body that will be delivered into recipients' notification bells..."
                    value={broadcastMsg}
                    onChange={(e) => setBroadcastMsg(e.target.value)}
                    required
                  />
                </div>

                {/* Live Preview Card */}
                {broadcastTitle && (
                  <div style={{ background: 'var(--bg-card)', padding: '0.85rem 1rem', borderRadius: '8px', border: '1px dashed var(--border-color)' }}>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '0.4rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                      Recipient Preview:
                    </div>
                    <div style={{ display: 'flex', gap: '0.65rem', alignItems: 'flex-start' }}>
                      <div style={{ marginTop: '0.2rem' }}>
                        {broadcastType === 'WARNING' && <AlertTriangle size={16} style={{ color: 'var(--warning)' }} />}
                        {broadcastType === 'SUCCESS' && <CheckCircle2 size={16} style={{ color: 'var(--success)' }} />}
                        {broadcastType === 'DANGER' && <AlertTriangle size={16} style={{ color: 'var(--danger)' }} />}
                        {broadcastType === 'INFO' && <Info size={16} style={{ color: 'var(--primary)' }} />}
                      </div>
                      <div>
                        <strong style={{ fontSize: '0.85rem', display: 'block', color: 'var(--text-main)' }}>
                          {broadcastTitle}
                        </strong>
                        <p style={{ margin: '0.2rem 0 0', fontSize: '0.78rem', color: 'var(--text-muted)', lineHeight: 1.4 }}>
                          {broadcastMsg || 'Message preview...'}
                        </p>
                        <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', marginTop: '0.3rem', display: 'inline-block' }}>
                          Just now • Official Notice
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowBroadcastModal(false)} disabled={broadcastSending}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={broadcastSending} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                  <Send size={14} />
                  <span>{broadcastSending ? 'Dispatching...' : 'Dispatch Notification'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Styled toggle media CSS overrides */}
      <style>{`
        @media (max-width: 992px) {
          .mobile-menu-toggle {
            display: inline-flex !important;
          }
          .sidebar {
            transform: translateX(-100%);
          }
          .sidebar.mobile-open {
            transform: translateX(0) !important;
          }
          .hide-mobile {
            display: none;
          }
        }
      `}</style>
    </div>
  );
};

export default DashboardLayout;
