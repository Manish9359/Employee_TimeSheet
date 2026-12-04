import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useCompany } from '../../context/CompanyContext';
import api from '../../services/api';
import { 
  TrendingUp, 
  DollarSign, 
  Briefcase, 
  AlertTriangle, 
  CheckCircle2, 
  Clock, 
  Search, 
  Filter, 
  Layers, 
  Building2, 
  ChevronRight,
  ArrowUpRight,
  ArrowDownRight,
  Printer,
  Sparkles
} from 'lucide-react';

const ProjectProfitability = () => {
  const { user } = useAuth();
  const { company } = useCompany();

  // State
  const [data, setData] = useState({ summary: {}, projects: [], top_departments: [] });
  const [loading, setLoading] = useState(false);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [selectedDept, setSelectedDept] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [healthFilter, setHealthFilter] = useState('ALL'); // ALL, EXCELLENT, HEALTHY, LOW_MARGIN, OVER_BUDGET, LOSS
  const [departments, setDepartments] = useState([]);

  // Default month range
  useEffect(() => {
    const today = new Date();
    const y = today.getFullYear();
    const m = String(today.getMonth() + 1).padStart(2, '0');
    setDateFrom(`${y}-${m}-01`);
    const lastDay = new Date(y, today.getMonth() + 1, 0).getDate();
    setDateTo(`${y}-${m}-${lastDay}`);
  }, []);

  // Fetch departments
  useEffect(() => {
    const loadDepts = async () => {
      try {
        const res = await api.get('/departments/');
        if (res.ok) {
          const d = await res.json();
          setDepartments(Array.isArray(d) ? d : (d.results || []));
        }
      } catch (err) {
        console.error(err);
      }
    };
    loadDepts();
  }, []);

  // Fetch Profitability Analytics
  const fetchAnalytics = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (dateFrom) params.append('date_from', dateFrom);
      if (dateTo) params.append('date_to', dateTo);
      if (selectedDept) params.append('department', selectedDept);
      if (selectedStatus) params.append('status', selectedStatus);

      const res = await api.get(`/reports/profitability-analytics/?${params.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setData(json);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (dateFrom && dateTo) {
      fetchAnalytics();
    }
  }, [dateFrom, dateTo, selectedDept, selectedStatus]);

  const summary = data.summary || {};
  const projects = data.projects || [];
  const topDepts = data.top_departments || [];

  // Filtered projects
  const filteredProjects = projects.filter(p => {
    const matchesSearch = searchQuery === '' || 
      p.project_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.so_number.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.client_name.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesHealth = healthFilter === 'ALL' || p.health === healthFilter;
    return matchesSearch && matchesHealth;
  });

  return (
    <div>
      {/* Page Header */}
      <div className="page-header no-print">
        <div className="page-title-group">
          <h2 className="page-title">📊 Project Profitability Heatmap & Burn-Down</h2>
          <p className="page-subtitle">Real-time gross margins, client billable revenue, budget ceiling burn-down rates, and project health meters.</p>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <button className="btn btn-secondary" onClick={() => window.print()}>
            <Printer size={16} />
            <span>Print Financial Summary</span>
          </button>
        </div>
      </div>

      {/* KPI Cards Banner */}
      <div className="no-print" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
        <div className="stat-card" style={{ padding: '1rem' }}>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Gross Client Billable</span>
          <div style={{ fontSize: '1.45rem', fontWeight: 800, color: 'var(--success)' }}>
            ₹{summary.grand_revenue?.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </div>
          <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Gross billable value</span>
        </div>

        <div className="stat-card" style={{ padding: '1rem' }}>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Internal Payroll Cost</span>
          <div style={{ fontSize: '1.45rem', fontWeight: 800, color: 'var(--primary)' }}>
            ₹{summary.grand_cost?.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </div>
          <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Labor expenditure</span>
        </div>

        <div className="stat-card" style={{ padding: '1rem' }}>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Net Profit Margin</span>
          <div style={{ fontSize: '1.45rem', fontWeight: 800, color: summary.grand_margin >= 0 ? 'var(--success)' : 'var(--danger)' }}>
            ₹{summary.grand_margin?.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </div>
          <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Overall Margin: <strong>{summary.overall_margin_pct}%</strong></span>
        </div>

        <div className="stat-card" style={{ padding: '1rem' }}>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Overall Budget Consumed</span>
          <div style={{ fontSize: '1.45rem', fontWeight: 800, color: '#a855f7' }}>
            {summary.overall_budget_consumed_pct}%
          </div>
          <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Of ₹{summary.grand_budget?.toLocaleString('en-IN')} Cap</span>
        </div>

        <div className="stat-card" style={{ padding: '1rem' }}>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>High Margin Projects</span>
          <div style={{ fontSize: '1.45rem', fontWeight: 800, color: 'var(--success)' }}>
            {summary.high_margin_projects_count} <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>/ {summary.total_projects}</span>
          </div>
          <span style={{ fontSize: '0.72rem', color: 'var(--danger)' }}>{summary.at_risk_projects_count} projects need attention</span>
        </div>
      </div>

      {/* Top Cost-Intensive Departments Breakdown */}
      {topDepts.length > 0 && (
        <div className="card no-print" style={{ marginBottom: '1.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
            <Building2 size={18} style={{ color: 'var(--primary)' }} />
            <strong style={{ fontSize: '0.95rem' }}>Top Department Cost Contributors</strong>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
            {topDepts.map((d, idx) => (
              <div key={idx} style={{ padding: '0.75rem', background: 'rgba(255,255,255,0.02)', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', fontWeight: 700, marginBottom: '0.25rem' }}>
                  <span>{d.department_name}</span>
                  <span style={{ color: 'var(--primary)' }}>₹{d.total_cost.toLocaleString('en-IN')}</span>
                </div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{d.total_hours.toFixed(1)} hours logged</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Health Status Filter Buttons */}
      <div className="horizontal-tabs-container no-print" style={{ marginBottom: '1rem' }}>
        <button 
          type="button" 
          className={`horizontal-tab-btn ${healthFilter === 'ALL' ? 'active' : ''}`}
          onClick={() => setHealthFilter('ALL')}
        >
          <span>All Projects ({projects.length})</span>
        </button>
        <button 
          type="button" 
          className={`horizontal-tab-btn ${healthFilter === 'EXCELLENT' ? 'active' : ''}`}
          onClick={() => setHealthFilter('EXCELLENT')}
        >
          <span>🟢 High Margin &gt;40%</span>
        </button>
        <button 
          type="button" 
          className={`horizontal-tab-btn ${healthFilter === 'HEALTHY' ? 'active' : ''}`}
          onClick={() => setHealthFilter('HEALTHY')}
        >
          <span>🔵 Healthy 20-40%</span>
        </button>
        <button 
          type="button" 
          className={`horizontal-tab-btn ${healthFilter === 'LOW_MARGIN' ? 'active' : ''}`}
          onClick={() => setHealthFilter('LOW_MARGIN')}
        >
          <span>🟡 Slim Margin &lt;20%</span>
        </button>
        <button 
          type="button" 
          className={`horizontal-tab-btn ${healthFilter === 'OVER_BUDGET' || healthFilter === 'LOSS' ? 'active' : ''}`}
          onClick={() => setHealthFilter('OVER_BUDGET')}
        >
          <span>🔴 Over Budget / Risk</span>
        </button>
      </div>

      {/* Filter Panel */}
      <div className="filter-panel no-print">
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label">Date From</label>
          <input type="date" className="form-input" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
        </div>

        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label">Date To</label>
          <input type="date" className="form-input" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
        </div>

        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label">Department</label>
          <select className="form-select" value={selectedDept} onChange={(e) => setSelectedDept(e.target.value)}>
            <option value="">All Departments</option>
            {departments.map(d => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>
        </div>

        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label">Project Status</label>
          <select className="form-select" value={selectedStatus} onChange={(e) => setSelectedStatus(e.target.value)}>
            <option value="">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="COMPLETED">Completed</option>
            <option value="ON_HOLD">On Hold</option>
          </select>
        </div>

        <div className="form-group" style={{ marginBottom: 0, flex: 1, minWidth: '180px' }}>
          <label className="form-label">Search Project</label>
          <input 
            type="text" 
            className="form-input" 
            placeholder="Search SO, Client, or Name..." 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <button className="btn btn-primary" onClick={fetchAnalytics}>
          <Search size={16} />
          <span>Filter</span>
        </button>
      </div>

      {/* Profitability Table Card */}
      <div className="card">
        {loading ? (
          <div style={{ textAlign: 'center', padding: '3rem' }}>
            <div className="loader-spinner" style={{ margin: '0 auto' }}></div>
            <p style={{ marginTop: '1rem', color: 'var(--text-muted)' }}>Analyzing project burn rates & profitability...</p>
          </div>
        ) : filteredProjects.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>
            <Briefcase size={40} style={{ opacity: 0.3, marginBottom: '0.75rem' }} />
            <p>No projects match the selected criteria.</p>
          </div>
        ) : (
          <div className="table-container">
            <table className="org-table">
              <thead>
                <tr>
                  <th>Health</th>
                  <th>SO Number</th>
                  <th>Client Name</th>
                  <th>Project Name</th>
                  <th>Department</th>
                  <th>Budget Cap (₹)</th>
                  <th>Hours</th>
                  <th>Labor Cost (₹)</th>
                  <th>Billable Value (₹)</th>
                  <th>Gross Margin (₹)</th>
                  <th>Margin %</th>
                  <th>Budget Burn</th>
                </tr>
              </thead>
              <tbody>
                {filteredProjects.map((p) => {
                  const burnPct = p.budget_cost_consumed_pct;
                  const burnColor = burnPct > 90 ? '#ef4444' : burnPct > 70 ? '#f59e0b' : '#10b981';

                  return (
                    <tr key={p.id}>
                      <td>
                        <span 
                          className="badge" 
                          style={{ 
                            background: `${p.health_color}18`, 
                            color: p.health_color, 
                            border: `1px solid ${p.health_color}40`,
                            fontSize: '0.75rem',
                            fontWeight: 700
                          }}
                        >
                          {p.health_label}
                        </span>
                      </td>
                      <td><code>{p.so_number}</code></td>
                      <td><strong>{p.client_name}</strong></td>
                      <td>{p.project_name}</td>
                      <td>{p.department_name}</td>
                      <td>₹{p.budget_amount.toLocaleString('en-IN')}</td>
                      <td><strong>{p.total_hours.toFixed(1)} hrs</strong></td>
                      <td><strong style={{ color: 'var(--primary)' }}>₹{p.total_cost.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong></td>
                      <td><strong style={{ color: 'var(--success)' }}>₹{p.total_billable.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong></td>
                      <td><strong style={{ color: p.margin >= 0 ? 'var(--success)' : 'var(--danger)' }}>₹{p.margin.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong></td>
                      <td>
                        <strong style={{ color: p.margin_pct >= 40 ? 'var(--success)' : p.margin_pct >= 20 ? '#3b82f6' : 'var(--danger)' }}>
                          {p.margin_pct}%
                        </strong>
                      </td>
                      <td>
                        {p.budget_amount > 0 ? (
                          <div style={{ minWidth: '100px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem', marginBottom: '0.2rem' }}>
                              <span style={{ fontWeight: 700, color: burnColor }}>{burnPct}%</span>
                              <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>used</span>
                            </div>
                            <div style={{ width: '100%', height: '5px', background: 'rgba(255,255,255,0.1)', borderRadius: '3px', overflow: 'hidden' }}>
                              <div style={{ width: `${Math.min(burnPct, 100)}%`, height: '100%', background: burnColor, borderRadius: '3px' }}></div>
                            </div>
                          </div>
                        ) : (
                          <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>No Cap</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default ProjectProfitability;
