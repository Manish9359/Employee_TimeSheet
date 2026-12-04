import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import { Clock, CheckCircle2, FileEdit, HelpCircle, AlertTriangle, ChevronRight, Plus } from 'lucide-react';

const EmployeeDashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [timesheets, setTimesheets] = useState([]);
  const [loading, setLoading] = useState(true);

  // Stats
  const [stats, setStats] = useState({
    today: 0,
    week: 0,
    month: 0,
    draftCount: 0,
    submittedCount: 0,
    approvedCount: 0,
    rejectedCount: 0,
  });

  const [recentRejected, setRecentRejected] = useState([]);
  const [projectHours, setProjectHours] = useState({});
  const [dailyHours, setDailyHours] = useState([]);

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        const res = await api.get('/timesheets/');
        if (res.ok) {
          const data = await res.json();
          setTimesheets(data);
          calculateStats(data);
        }
      } catch (err) {
        console.error("Error loading dashboard data", err);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, []);

  const calculateStats = (data) => {
    const todayStr = new Date().toISOString().split('T')[0];
    
    // Get start of week (Sunday)
    const todayObj = new Date();
    const sunday = new Date(todayObj.setDate(todayObj.getDate() - todayObj.getDay()));
    const sundayStr = sunday.toISOString().split('T')[0];
    
    // Get start of month (YYYY-MM-01)
    const monthPrefix = new Date().toISOString().substring(0, 7); // e.g. "2026-08"

    let todayHours = 0;
    let weekHours = 0;
    let monthHours = 0;

    let draft = 0;
    let submitted = 0;
    let approved = 0;
    let rejected = 0;

    const rejectedList = [];
    const projHoursMap = {};
    const dailyHoursMap = {};

    data.forEach(ts => {
      const tsDateStr = ts.date;
      const tsHours = parseFloat(ts.total_hours_sum) || 0;

      // Count statuses
      if (ts.status === 'DRAFT') draft++;
      else if (ts.status === 'SUBMITTED') submitted++;
      else if (ts.status === 'APPROVED') approved++;
      else if (ts.status === 'REJECTED') {
        rejected++;
        rejectedList.push(ts);
      }

      // Sum timesheet values
      if (tsDateStr === todayStr) {
        todayHours += tsHours;
      }
      if (tsDateStr >= sundayStr) {
        weekHours += tsHours;
      }
      if (tsDateStr.startsWith(monthPrefix)) {
        monthHours += tsHours;
      }

      // Aggregate by project for charts
      ts.entries.forEach(entry => {
        const soNum = entry.so_number;
        const hrs = parseFloat(entry.total_hours) || 0;
        projHoursMap[soNum] = (projHoursMap[soNum] || 0) + hrs;
      });

      // Aggregate daily hours (last 7 entries)
      dailyHoursMap[tsDateStr] = (dailyHoursMap[tsDateStr] || 0) + tsHours;
    });

    // Format daily hours for chart
    const dailySorted = Object.keys(dailyHoursMap)
      .sort()
      .slice(-7)
      .map(d => ({
        date: new Date(d).toLocaleDateString([], { day: '2-digit', month: 'short' }),
        hours: dailyHoursMap[d]
      }));

    setStats({
      today: todayHours,
      week: weekHours,
      month: monthHours,
      draftCount: draft,
      submittedCount: submitted,
      approvedCount: approved,
      rejectedCount: rejected
    });
    setRecentRejected(rejectedList.slice(0, 3));
    setProjectHours(projHoursMap);
    setDailyHours(dailySorted);
  };

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '3rem' }}>
        <div className="loader-spinner" style={{ margin: '0 auto' }}></div>
        <p style={{ marginTop: '1rem', color: 'var(--text-muted)' }}>Loading dashboard...</p>
      </div>
    );
  }

  // Calculate project chart scaling
  const maxProjectHour = Math.max(...Object.values(projectHours), 1);
  const maxDailyHour = Math.max(...dailyHours.map(d => d.hours), 1);

  return (
    <div className="dashboard-container">
      <div className="page-header">
        <div className="page-title-group">
          <h2 className="page-title">Welcome back, {user?.full_name}</h2>
          <p className="page-subtitle">
            Department: <strong>{user?.department_name || 'N/A'}</strong> | Code: <code>{user?.employee_code}</code> | Schedule: <strong>{user?.staff_type === 'FACTORY' ? '🏭 Factory Staff (Sun Off Only)' : '🏢 Office Staff (Sat & Sun Off)'}</strong>
          </p>
        </div>
        <Link to="/my-timesheets" className="btn btn-primary">
          <Plus size={16} />
          <span>New Timesheet Entry</span>
        </Link>
      </div>

      {/* Top Sections: Stats & Progress Ring */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.5rem', marginBottom: '2rem' }}>
        {/* Stats Columns */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '1rem', gridColumn: 'span 2' }}>
          <div className="stat-card">
            <div className="stat-header">
              <span className="stat-title">Hours Today</span>
              <Clock className="stat-icon" size={18} style={{ color: 'var(--primary)' }} />
            </div>
            <span className="stat-value">{stats.today.toFixed(2)}</span>
            <span className="stat-meta">Hours registered today</span>
          </div>

          <div className="stat-card">
            <div className="stat-header">
              <span className="stat-title">Hours This Week</span>
              <Clock className="stat-icon" size={18} style={{ color: 'var(--info)' }} />
            </div>
            <span className="stat-value">{stats.week.toFixed(2)}</span>
            <span className="stat-meta">Registered since Sunday</span>
          </div>

          <div className="stat-card" style={{ gridColumn: 'span 2' }}>
            <div className="stat-header">
              <span className="stat-title">Hours This Month</span>
              <Clock className="stat-icon" size={18} style={{ color: 'var(--success)' }} />
            </div>
            <span className="stat-value">{stats.month.toFixed(2)}</span>
            <span className="stat-meta">Monthly aggregated hours</span>
          </div>
        </div>

        {/* Progress Gauge Ring */}
        <div className="stat-card" style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', padding: '1.25rem' }}>
          <div className="progress-ring-container">
            <svg width="100" height="100" viewBox="0 0 100 100">
              <circle 
                cx="50" 
                cy="50" 
                r="40" 
                fill="none" 
                stroke="rgba(255,255,255,0.03)" 
                strokeWidth="7"
              />
              <circle 
                className="progress-ring-circle"
                cx="50" 
                cy="50" 
                r="40" 
                fill="none" 
                stroke="var(--primary)" 
                strokeWidth="7"
                strokeDasharray={2 * Math.PI * 40}
                strokeDashoffset={2 * Math.PI * 40 - (2 * Math.PI * 40 * Math.min(Math.round((stats.month / 160) * 100), 100)) / 100}
                strokeLinecap="round"
                transform="rotate(-90 50 50)"
              />
              <text 
                x="50" 
                y="55" 
                textAnchor="middle" 
                fill="var(--text-main)" 
                fontSize="1rem" 
                fontWeight="700"
              >
                {Math.min(Math.round((stats.month / 160) * 100), 100)}%
              </text>
            </svg>
          </div>
          <div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', marginBottom: '0.15rem' }}>Target Progress</div>
            <div style={{ fontSize: '1.1rem', fontWeight: 700 }}>{stats.month.toFixed(1)} / 160 hrs</div>
            <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '0.15rem' }}>Standard monthly allocation</div>
          </div>
        </div>
      </div>

      {/* Workflow Status Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem', marginBottom: '2rem' }}>
        <div className="stat-card" style={{ padding: '1rem 1.25rem', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 500 }}>DRAFTS</div>
            <div style={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats.draftCount}</div>
          </div>
          <FileEdit size={24} style={{ color: 'var(--text-muted)', opacity: 0.5 }} />
        </div>

        <div className="stat-card" style={{ padding: '1rem 1.25rem', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 500 }}>SUBMITTED</div>
            <div style={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats.submittedCount}</div>
          </div>
          <HelpCircle size={24} style={{ color: 'var(--info)', opacity: 0.5 }} />
        </div>

        <div className="stat-card" style={{ padding: '1rem 1.25rem', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 500 }}>APPROVED</div>
            <div style={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats.approvedCount}</div>
          </div>
          <CheckCircle2 size={24} style={{ color: 'var(--success)', opacity: 0.5 }} />
        </div>

        <div className="stat-card" style={{ padding: '1rem 1.25rem', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 500 }}>REJECTED</div>
            <div style={{ fontSize: '1.5rem', fontWeight: 700, color: stats.rejectedCount > 0 ? 'var(--danger)' : 'inherit' }}>{stats.rejectedCount}</div>
          </div>
          <AlertTriangle size={24} style={{ color: 'var(--danger)', opacity: 0.5 }} />
        </div>
      </div>

      {/* Rejected Corrections Alert */}
      {recentRejected.length > 0 && (
        <div className="alert-box alert-danger">
          <h4 style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
            <AlertTriangle size={18} />
            Timesheet Corrections Required
          </h4>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {recentRejected.map(ts => (
              <div key={ts.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.85rem' }}>
                <span>Timesheet for <strong>{new Date(ts.date).toLocaleDateString([], { dateStyle: 'medium' })}</strong> was rejected. Reason: <em>"{ts.rejection_reason}"</em></span>
                <Link to="/my-timesheets" state={{ editDate: ts.date }} className="btn btn-secondary" style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem' }}>
                  <span>Correct Entry</span>
                  <ChevronRight size={14} />
                </Link>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Monthly Submission Calendar Heatmap */}
      <div className="card" style={{ marginBottom: '2rem' }}>
        <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 className="card-title">Monthly Timesheet Submission Calendar</h3>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', fontSize: '0.85rem' }}>
            <div style={{ display: 'flex', gap: '0.75rem' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}><span style={{ width: '10px', height: '10px', borderRadius: '50%', background: 'var(--success)' }}></span> Approved</span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}><span style={{ width: '10px', height: '10px', borderRadius: '50%', background: 'var(--info)' }}></span> Submitted</span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}><span style={{ width: '10px', height: '10px', borderRadius: '50%', background: 'var(--warning)' }}></span> Draft</span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}><span style={{ width: '10px', height: '10px', borderRadius: '50%', background: 'var(--danger)' }}></span> Rejected / Missing</span>
            </div>
          </div>
        </div>

        <div style={{ padding: '1rem 0' }}>
          {/* Day Names */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', textAlign: 'center', fontWeight: 600, fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '0.5rem' }}>
            <div>Sun</div>
            <div>Mon</div>
            <div>Tue</div>
            <div>Wed</div>
            <div>Thu</div>
            <div>Fri</div>
            <div>Sat</div>
          </div>

          {/* Days Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '0.4rem' }}>
            {(() => {
              const now = new Date();
              const year = now.getFullYear();
              const month = now.getMonth();
              const firstDayIndex = new Date(year, month, 1).getDay();
              const daysInMonth = new Date(year, month + 1, 0).getDate();
              const todayStr = now.toISOString().split('T')[0];

              const grid = [];
              // Blank padding days
              for (let i = 0; i < firstDayIndex; i++) {
                grid.push(<div key={`pad-${i}`} style={{ minHeight: '60px', opacity: 0.2 }}></div>);
              }

              const isFactory = user?.staff_type === 'FACTORY';

              for (let day = 1; day <= daysInMonth; day++) {
                const dayStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                const sheet = timesheets.find(t => t.date === dayStr);
                const dayOfWeek = new Date(year, month, day).getDay();
                // Factory Staff works on Saturday (Sunday is only off day); Office Staff has Sat & Sun off
                const isWeekend = isFactory ? (dayOfWeek === 0) : (dayOfWeek === 0 || dayOfWeek === 6);
                const isPast = dayStr < todayStr;
                const isToday = dayStr === todayStr;

                let bg = 'rgba(255,255,255,0.02)';
                let border = '1px solid var(--border-color)';
                let badgeColor = '';
                let statusText = isWeekend ? 'Off Day' : 'Not logged';

                if (sheet) {
                  if (sheet.status === 'APPROVED') {
                    bg = 'rgba(34, 197, 94, 0.12)';
                    border = '1px solid var(--success)';
                    badgeColor = 'var(--success)';
                    statusText = `${parseFloat(sheet.total_hours_sum).toFixed(1)}h (Approved)`;
                  } else if (sheet.status === 'SUBMITTED') {
                    bg = 'rgba(59, 130, 246, 0.12)';
                    border = '1px solid var(--info)';
                    badgeColor = 'var(--info)';
                    statusText = `${parseFloat(sheet.total_hours_sum).toFixed(1)}h (Pending)`;
                  } else if (sheet.status === 'DRAFT') {
                    bg = 'rgba(234, 179, 8, 0.12)';
                    border = '1px solid var(--warning)';
                    badgeColor = 'var(--warning)';
                    statusText = `${parseFloat(sheet.total_hours_sum).toFixed(1)}h (Draft)`;
                  } else if (sheet.status === 'REJECTED') {
                    bg = 'rgba(239, 68, 68, 0.12)';
                    border = '1px solid var(--danger)';
                    badgeColor = 'var(--danger)';
                    statusText = 'Rejected';
                  }
                } else if (isPast && !isWeekend) {
                  bg = 'rgba(239, 68, 68, 0.05)';
                  border = '1px dashed rgba(239, 68, 68, 0.3)';
                  badgeColor = 'var(--danger)';
                  statusText = 'Missing';
                }

                grid.push(
                  <div
                    key={day}
                    onClick={() => navigate('/my-timesheets', { state: { editDate: dayStr } })}
                    style={{
                      minHeight: '65px',
                      padding: '0.4rem 0.5rem',
                      borderRadius: '8px',
                      background: bg,
                      border: border,
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      transition: 'transform 0.15s ease',
                      outline: isToday ? '2px solid var(--primary)' : 'none'
                    }}
                    title={`Click to open timesheet for ${dayStr}`}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontWeight: isToday ? 800 : 600, fontSize: '0.85rem', color: isToday ? 'var(--primary)' : 'inherit' }}>
                        {day}
                      </span>
                      {badgeColor && (
                        <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: badgeColor }}></span>
                      )}
                    </div>
                    <span style={{ fontSize: '0.7rem', color: badgeColor || 'var(--text-muted)', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
                      {statusText}
                    </span>
                  </div>
                );
              }
              return grid;
            })()}
          </div>
        </div>
      </div>

      {/* Charts Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '2rem', marginBottom: '2rem' }}>
        {/* Daily Hours Chart */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Daily Hours (Last 7 Entries)</h3>
          </div>
          {dailyHours.length === 0 ? (
            <p style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '2rem' }}>No historical entries</p>
          ) : (
            <div className="bar-chart-container">
              {dailyHours.map((d, index) => {
                const heightPct = (d.hours / maxDailyHour) * 85;
                return (
                  <div className="bar-column" key={index}>
                    <div className="bar-filled" style={{ height: `${heightPct}%` }}>
                      <span className="bar-tooltip">{d.hours.toFixed(1)} hrs</span>
                    </div>
                    <span className="bar-label">{d.date}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Hours by SO Number Chart */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Hours by Project SO Number</h3>
          </div>
          {Object.keys(projectHours).length === 0 ? (
            <p style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '2rem' }}>No hours allocated to projects</p>
          ) : (
            <div className="bar-chart-container">
              {Object.keys(projectHours).map((so, index) => {
                const hrs = projectHours[so];
                const heightPct = (hrs / maxProjectHour) * 85;
                return (
                  <div className="bar-column" key={index}>
                    <div className="bar-filled" style={{ height: `${heightPct}%` }}>
                      <span className="bar-tooltip">{hrs.toFixed(1)} hrs</span>
                    </div>
                    <span className="bar-label" title={so}>{so}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default EmployeeDashboard;
