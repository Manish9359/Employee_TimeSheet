import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import { Users, Building, Briefcase, Clock, FileCheck, FileX, RefreshCw, Layers } from 'lucide-react';

const AdminDashboard = () => {
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    totalUsers: 0,
    activeUsers: 0,
    departments: 0,
    activeSO: 0,
    assignments: 0,
    pendingApprovals: 0,
    approvedSheets: 0,
    rejectedSheets: 0,
    reopenedSheets: 0,
    totalHours: 0
  });

  const [deptHours, setDeptHours] = useState({});
  const [soHours, setSoHours] = useState({});

  const loadStats = async () => {
    setLoading(true);
    try {
      const userRes = await api.get('/users/');
      const deptRes = await api.get('/departments/');
      const soRes = await api.get('/so-projects/');
      const assignRes = await api.get('/so-assignments/');
      const tsRes = await api.get('/timesheets/');

      if (userRes.ok && deptRes.ok && soRes.ok && assignRes.ok && tsRes.ok) {
        const users = await userRes.json();
        const depts = await deptRes.json();
        const projects = await soRes.json();
        const assignments = await assignRes.json();
        const timesheets = await tsRes.json();

        // Calculate counts
        const activeUsersCount = users.filter(u => u.is_active).length;
        const activeSOCount = projects.filter(p => p.status === 'ACTIVE').length;
        const pendingCount = timesheets.filter(t => t.status === 'SUBMITTED').length;
        const approvedCount = timesheets.filter(t => t.status === 'APPROVED').length;
        const rejectedCount = timesheets.filter(t => t.status === 'REJECTED').length;
        const reopenedCount = timesheets.filter(t => t.status === 'REOPENED').length;

        let hoursSum = 0;
        const dHours = {};
        const sHours = {};

        timesheets.forEach(ts => {
          const hrs = parseFloat(ts.total_hours_sum) || 0;
          hoursSum += hrs;

          // Group by department
          if (ts.department_code) {
            dHours[ts.department_code] = (dHours[ts.department_code] || 0) + hrs;
          }

          // Group by SO
          ts.entries.forEach(e => {
            sHours[e.so_number] = (sHours[e.so_number] || 0) + parseFloat(e.total_hours);
          });
        });

        setStats({
          totalUsers: users.length,
          activeUsers: activeUsersCount,
          departments: depts.length,
          activeSO: activeSOCount,
          assignments: assignments.length,
          pendingApprovals: pendingCount,
          approvedSheets: approvedCount,
          rejectedSheets: rejectedCount,
          reopenedSheets: reopenedCount,
          totalHours: hoursSum
        });

        setDeptHours(dHours);
        setSoHours(sHours);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStats();
  }, []);

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '3rem' }}>
        <div className="loader-spinner" style={{ margin: '0 auto' }}></div>
        <p style={{ marginTop: '1rem', color: 'var(--text-muted)' }}>Loading Admin Console...</p>
      </div>
    );
  }

  const maxDeptHour = Math.max(...Object.values(deptHours), 1);
  const maxSOHour = Math.max(...Object.values(soHours), 1);

  return (
    <div>
      <div className="page-header">
        <div className="page-title-group">
          <h2 className="page-title">Admin Command Dashboard</h2>
          <p className="page-subtitle">Organization-wide resource utilization and system status overview</p>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-header">
            <span className="stat-title">Employees</span>
            <Users className="stat-icon" size={18} style={{ color: 'var(--primary)' }} />
          </div>
          <span className="stat-value">{stats.activeUsers}</span>
          <span className="stat-meta">Active / {stats.totalUsers} Total</span>
        </div>

        <div className="stat-card">
          <div className="stat-header">
            <span className="stat-title">Departments</span>
            <Building className="stat-icon" size={18} style={{ color: 'var(--success)' }} />
          </div>
          <span className="stat-value">{stats.departments}</span>
          <span className="stat-meta">Active units configured</span>
        </div>

        <div className="stat-card">
          <div className="stat-header">
            <span className="stat-title">SO projects</span>
            <Briefcase className="stat-icon" size={18} style={{ color: 'var(--info)' }} />
          </div>
          <span className="stat-value">{stats.activeSO}</span>
          <span className="stat-meta">Active / {stats.assignments} assignments</span>
        </div>

        <div className="stat-card">
          <div className="stat-header">
            <span className="stat-title">Total Hours Booked</span>
            <Clock className="stat-icon" size={18} style={{ color: 'var(--primary)' }} />
          </div>
          <span className="stat-value">{stats.totalHours.toFixed(1)}</span>
          <span className="stat-meta">All historical hours</span>
        </div>
      </div>

      {/* Timesheet States count */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '2rem' }}>
        <div className="stat-card" style={{ padding: '1rem', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>PENDING REVIEWS</div>
            <div style={{ fontSize: '1.4rem', fontWeight: 700, color: 'var(--warning)' }}>{stats.pendingApprovals}</div>
          </div>
          <Clock size={20} style={{ color: 'var(--warning)', opacity: 0.5 }} />
        </div>

        <div className="stat-card" style={{ padding: '1rem', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>APPROVED</div>
            <div style={{ fontSize: '1.4rem', fontWeight: 700, color: 'var(--success)' }}>{stats.approvedSheets}</div>
          </div>
          <FileCheck size={20} style={{ color: 'var(--success)', opacity: 0.5 }} />
        </div>

        <div className="stat-card" style={{ padding: '1rem', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>REJECTED</div>
            <div style={{ fontSize: '1.4rem', fontWeight: 700, color: 'var(--danger)' }}>{stats.rejectedSheets}</div>
          </div>
          <FileX size={20} style={{ color: 'var(--danger)', opacity: 0.5 }} />
        </div>

        <div className="stat-card" style={{ padding: '1rem', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>REOPENED</div>
            <div style={{ fontSize: '1.4rem', fontWeight: 700, color: 'var(--warning)' }}>{stats.reopenedSheets}</div>
          </div>
          <RefreshCw size={20} style={{ color: 'var(--warning)', opacity: 0.5 }} />
        </div>
      </div>

      {/* SVG Charts */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '2rem' }}>
        {/* Hours by Department */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Approved Hours by Department</h3>
          </div>
          {Object.keys(deptHours).length === 0 ? (
            <p style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '2rem' }}>No hours allocated</p>
          ) : (
            <div className="bar-chart-container">
              {Object.keys(deptHours).map((dept, index) => {
                const hrs = deptHours[dept];
                const heightPct = (hrs / maxDeptHour) * 85;
                return (
                  <div className="bar-column" key={index}>
                    <div className="bar-filled" style={{ height: `${heightPct}%`, background: 'linear-gradient(180deg, #10b981 0%, #059669 100%)' }}>
                      <span className="bar-tooltip">{hrs.toFixed(1)} hrs</span>
                    </div>
                    <span className="bar-label">{dept}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Hours by SO project */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Approved Hours by Project SO</h3>
          </div>
          {Object.keys(soHours).length === 0 ? (
            <p style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '2rem' }}>No hours allocated</p>
          ) : (
            <div className="bar-chart-container">
              {Object.keys(soHours).map((so, index) => {
                const hrs = soHours[so];
                const heightPct = (hrs / maxSOHour) * 85;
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

export default AdminDashboard;
