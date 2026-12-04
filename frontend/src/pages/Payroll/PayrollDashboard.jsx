import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useCompany } from '../../context/CompanyContext';
import api from '../../services/api';
import SlideDrawer from '../../components/Common/SlideDrawer';
import { 
  DollarSign, 
  Plus, 
  Calendar, 
  Users, 
  FileSpreadsheet, 
  Printer, 
  TrendingUp, 
  Clock, 
  CheckCircle2, 
  Building2, 
  ShieldCheck, 
  FileText,
  Search,
  Trash2,
  Download,
  AlertCircle,
  Sparkles,
  Award
} from 'lucide-react';

const PayrollDashboard = () => {
  const { user } = useAuth();
  const { company } = useCompany();

  // State
  const [payrollPeriods, setPayrollPeriods] = useState([]);
  const [selectedPeriod, setSelectedPeriod] = useState(null);
  const [periodEntries, setPeriodEntries] = useState([]);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  // Generate Payroll Run Modal
  const [showGenerateModal, setShowGenerateModal] = useState(false);
  const [runName, setRunName] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [selectedDept, setSelectedDept] = useState('');
  const [departments, setDepartments] = useState([]);
  const [generating, setGenerating] = useState(false);

  // Payslip Modal State
  const [showPayslipModal, setShowPayslipModal] = useState(false);
  const [payslipData, setPayslipData] = useState(null);
  const [payslipLoading, setPayslipLoading] = useState(false);

  // Table Search & Filtering
  const [searchQuery, setSearchQuery] = useState('');
  const [deptFilter, setDeptFilter] = useState('');

  // Default month range
  useEffect(() => {
    const today = new Date();
    const y = today.getFullYear();
    const m = String(today.getMonth() + 1).padStart(2, '0');
    setStartDate(`${y}-${m}-01`);
    const lastDay = new Date(y, today.getMonth() + 1, 0).getDate();
    setEndDate(`${y}-${m}-${lastDay}`);
    setRunName(`${today.toLocaleString('default', { month: 'long' })} ${y} Monthly Salary Register`);
  }, []);

  // Fetch Payroll Periods
  const fetchPayrollPeriods = async () => {
    setLoading(true);
    try {
      const res = await api.get('/payroll/');
      if (res.ok) {
        const data = await res.json();
        setPayrollPeriods(data);
        if (data.length > 0 && !selectedPeriod) {
          loadPeriodDetail(data[0].id);
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  // Load Departments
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
    fetchPayrollPeriods();
  }, []);

  // Load Specific Period Details
  const loadPeriodDetail = async (id) => {
    setLoading(true);
    setFeedback({ type: '', message: '' });
    try {
      const res = await api.get(`/payroll/${id}/`);
      if (res.ok) {
        const data = await res.json();
        setSelectedPeriod(data.period);
        setPeriodEntries(data.entries);
      } else {
        const err = await res.json();
        setFeedback({ type: 'danger', message: err.error || 'Failed to load payroll period details.' });
      }
    } catch (err) {
      setFeedback({ type: 'danger', message: 'Network error loading payroll details.' });
    } finally {
      setLoading(false);
    }
  };

  // Generate New Payroll Run
  const handleGeneratePayroll = async (e) => {
    e.preventDefault();
    if (!startDate || !endDate) {
      alert("Start and End dates are required.");
      return;
    }

    setGenerating(true);
    setFeedback({ type: '', message: '' });

    try {
      const res = await api.post('/payroll/', {
        name: runName,
        start_date: startDate,
        end_date: endDate,
        department: selectedDept ? parseInt(selectedDept) : null
      });

      if (res.ok) {
        const data = await res.json();
        setFeedback({ type: 'success', message: data.message });
        setShowGenerateModal(false);
        await fetchPayrollPeriods();
        if (data.payroll_id) {
          loadPeriodDetail(data.payroll_id);
        }
      } else {
        const err = await res.json();
        setFeedback({ type: 'danger', message: err.error || 'Failed to generate payroll.' });
      }
    } catch (err) {
      setFeedback({ type: 'danger', message: 'Error communicating with payroll server.' });
    } finally {
      setGenerating(false);
    }
  };

  // Delete Payroll Run
  const handleDeletePeriod = async (id, name, e) => {
    if (e) e.stopPropagation();
    if (!window.confirm(`Are you sure you want to delete "${name}"?`)) return;

    try {
      const res = await api.delete(`/payroll/${id}/`);
      if (res.ok || res.status === 204) {
        setFeedback({ type: 'success', message: `Deleted "${name}".` });
        const updated = payrollPeriods.filter(p => p.id !== id);
        setPayrollPeriods(updated);
        if (selectedPeriod?.id === id) {
          if (updated.length > 0) {
            loadPeriodDetail(updated[0].id);
          } else {
            setSelectedPeriod(null);
            setPeriodEntries([]);
          }
        }
      }
    } catch (err) {
      setFeedback({ type: 'danger', message: 'Failed to delete payroll period.' });
    }
  };

  // View & Print Payslip
  const handleViewPayslip = async (empId) => {
    if (!selectedPeriod) return;
    setPayslipLoading(true);
    setShowPayslipModal(true);
    try {
      const res = await api.get(`/payroll/${selectedPeriod.id}/payslip/${empId}/`);
      if (res.ok) {
        const data = await res.json();
        setPayslipData(data);
      } else {
        alert("Failed to load employee payslip.");
        setShowPayslipModal(false);
      }
    } catch (err) {
      alert("Error loading payslip.");
      setShowPayslipModal(false);
    } finally {
      setPayslipLoading(false);
    }
  };

  const handleExportBankDisbursal = async () => {
    if (!selectedPeriod) return;
    try {
      const res = await api.get(`/payroll/${selectedPeriod.id}/export/`);
      if (res.ok) {
        const blob = await res.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `salary_disbursal_register_${selectedPeriod.start_date}.csv`;
        document.body.appendChild(a);
        a.click();
        a.remove();
      } else {
        window.open(`/api/payroll/${selectedPeriod.id}/export/`, '_blank');
      }
    } catch (err) {
      window.open(`/api/payroll/${selectedPeriod.id}/export/`, '_blank');
    }
  };

  // Filtered Entries
  const filteredEntries = periodEntries.filter(e => {
    const matchesSearch = searchQuery === '' || 
      e.employee_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      e.employee_code.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesDept = deptFilter === '' || e.department_name === deptFilter;
    return matchesSearch && matchesDept;
  });

  return (
    <div>
      {/* Page Header */}
      <div className="page-header no-print">
        <div className="page-title-group">
          <h2 className="page-title">💰 Monthly Payroll & Salary Register</h2>
          <p className="page-subtitle">Auto-compute monthly gross wages, 1.5x Overtime, 2.0x Double-Time, and export bank salary disbursals.</p>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
          <button className="btn btn-primary" onClick={() => setShowGenerateModal(true)}>
            <Plus size={16} />
            <span>Generate Monthly Payroll</span>
          </button>
          {selectedPeriod && (
            <button className="btn btn-secondary" onClick={handleExportBankDisbursal}>
              <FileSpreadsheet size={16} />
              <span>Export Bank Disbursal CSV</span>
            </button>
          )}
        </div>
      </div>

      {feedback.message && (
        <div className={`alert-box alert-${feedback.type} no-print`}>{feedback.message}</div>
      )}

      {/* Payroll Periods Horizontal Selector Bar */}
      {payrollPeriods.length > 0 && (
        <div className="horizontal-tabs-container no-print" style={{ marginBottom: '1.25rem' }}>
          {payrollPeriods.map(p => {
            const isSelected = selectedPeriod?.id === p.id;
            return (
              <button
                key={p.id}
                type="button"
                className={`horizontal-tab-btn ${isSelected ? 'active' : ''}`}
                onClick={() => loadPeriodDetail(p.id)}
                style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
              >
                <Calendar size={15} />
                <span>{p.name}</span>
                <span className="badge" style={{ fontSize: '0.7rem', background: isSelected ? 'rgba(255,255,255,0.2)' : 'rgba(0,0,0,0.2)' }}>
                  ₹{p.total_net_payout.toLocaleString('en-IN')}
                </span>
                {user?.role === 'ADMIN' && (
                  <span 
                    onClick={(e) => handleDeletePeriod(p.id, p.name, e)}
                    style={{ padding: '0 2px', opacity: 0.7, cursor: 'pointer' }}
                    title="Delete payroll run"
                  >
                    <Trash2 size={13} />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Selected Period KPI Summary Cards */}
      {selectedPeriod && (
        <div className="no-print" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
          <div className="stat-card" style={{ padding: '1rem' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Total Net Salary Payout</span>
            <div style={{ fontSize: '1.45rem', fontWeight: 800, color: 'var(--success)' }}>
              ₹{selectedPeriod.total_net_payout?.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </div>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Net payable after deductions</span>
          </div>

          <div className="stat-card" style={{ padding: '1rem' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Gross Wages Incurred</span>
            <div style={{ fontSize: '1.45rem', fontWeight: 800, color: 'var(--primary)' }}>
              ₹{selectedPeriod.total_gross_pay?.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </div>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Base + Overtime + Premiums</span>
          </div>

          <div className="stat-card" style={{ padding: '1rem' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Total Staff Processed</span>
            <div style={{ fontSize: '1.45rem', fontWeight: 800, color: 'var(--text-main)' }}>
              {selectedPeriod.total_employees} <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Employees</span>
            </div>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Period: {selectedPeriod.start_date} to {selectedPeriod.end_date}</span>
          </div>

          <div className="stat-card" style={{ padding: '1rem' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Regular Work Hours</span>
            <div style={{ fontSize: '1.45rem', fontWeight: 800, color: 'var(--text-main)' }}>
              {selectedPeriod.total_regular_hours?.toFixed(2)} <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>hrs</span>
            </div>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Standard shift hours</span>
          </div>

          <div className="stat-card" style={{ padding: '1rem' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Overtime & Double-Time</span>
            <div style={{ fontSize: '1.45rem', fontWeight: 800, color: 'var(--warning)' }}>
              {(selectedPeriod.total_ot_hours + selectedPeriod.total_dt_hours)?.toFixed(2)} <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>hrs</span>
            </div>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{selectedPeriod.total_ot_hours}h (1.5x) + {selectedPeriod.total_dt_hours}h (2.0x)</span>
          </div>
        </div>
      )}

      {/* Main Register Table Card */}
      <div className="card">
        {/* Table Filters Bar */}
        <div className="no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.75rem' }}>
          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }}>
            <div style={{ position: 'relative', width: '220px' }}>
              <Search size={15} style={{ position: 'absolute', left: '10px', top: '10px', color: 'var(--text-muted)' }} />
              <input 
                type="text" 
                className="form-input" 
                style={{ paddingLeft: '32px' }} 
                placeholder="Search employee..." 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <select 
              className="form-select" 
              style={{ width: '180px' }} 
              value={deptFilter} 
              onChange={(e) => setDeptFilter(e.target.value)}
            >
              <option value="">All Departments</option>
              {departments.map(d => (
                <option key={d.id} value={d.name}>{d.name}</option>
              ))}
            </select>
          </div>

          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            Showing <strong>{filteredEntries.length}</strong> of {periodEntries.length} employees
          </span>
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: '3rem' }}>
            <div className="loader-spinner" style={{ margin: '0 auto' }}></div>
            <p style={{ marginTop: '1rem', color: 'var(--text-muted)' }}>Loading payroll salary register...</p>
          </div>
        ) : periodEntries.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>
            <DollarSign size={40} style={{ opacity: 0.3, marginBottom: '0.75rem' }} />
            <p>No payroll runs found. Click "Generate Monthly Payroll" to compute salary register.</p>
          </div>
        ) : (
          <div className="table-container">
            <table className="org-table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Code</th>
                  <th>Department</th>
                  <th>Working Days</th>
                  <th>Regular Hours</th>
                  <th>OT (1.5x)</th>
                  <th>DT (2.0x)</th>
                  <th>Base Pay (₹)</th>
                  <th>OT Pay (₹)</th>
                  <th>Gross Wages (₹)</th>
                  <th>Deductions (₹)</th>
                  <th>Net Payable (₹)</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredEntries.map((e) => (
                  <tr key={e.id}>
                    <td><strong>{e.employee_name}</strong></td>
                    <td><code>{e.employee_code}</code></td>
                    <td>{e.department_name}</td>
                    <td>{e.working_days} days</td>
                    <td>{e.regular_hours.toFixed(2)} hrs</td>
                    <td><span style={{ color: e.ot_hours > 0 ? 'var(--warning)' : 'inherit', fontWeight: e.ot_hours > 0 ? 600 : 'normal' }}>{e.ot_hours.toFixed(2)}</span></td>
                    <td><span style={{ color: e.dt_hours > 0 ? 'var(--danger)' : 'inherit', fontWeight: e.dt_hours > 0 ? 700 : 'normal' }}>{e.dt_hours.toFixed(2)}</span></td>
                    <td>₹{e.base_pay.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                    <td>₹{(e.ot_pay + e.dt_pay).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                    <td><strong>₹{e.gross_pay.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong></td>
                    <td style={{ color: 'var(--danger)' }}>-₹{e.deductions.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                    <td>
                      <strong style={{ color: 'var(--success)', fontSize: '0.95rem' }}>
                        ₹{e.net_pay.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </strong>
                    </td>
                    <td>
                      <button 
                        type="button" 
                        className="btn btn-secondary" 
                        style={{ padding: '0.25rem 0.6rem', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}
                        onClick={() => handleViewPayslip(e.employee_id)}
                        title="View & Print Official Payslip"
                      >
                        <FileText size={13} />
                        <span>Payslip</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* GENERATE PAYROLL MODAL DRAWER */}
      <SlideDrawer
        isOpen={showGenerateModal}
        onClose={() => setShowGenerateModal(false)}
        title="Generate Monthly Salary Register"
        subtitle="Calculates regular hours, overtime multiples, and statutory deductions for all employees."
        maxWidth="540px"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setShowGenerateModal(false)}>Cancel</button>
            <button type="button" className="btn btn-primary" onClick={handleGeneratePayroll} disabled={generating}>
              {generating ? 'Calculating Salary Register...' : 'Run Payroll Calculation'}
            </button>
          </>
        }
      >
        <form onSubmit={handleGeneratePayroll}>
          <div className="form-group">
            <label className="form-label">Payroll Run Title *</label>
            <input 
              type="text" 
              className="form-input" 
              value={runName} 
              onChange={(e) => setRunName(e.target.value)} 
              required 
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div className="form-group">
              <label className="form-label">Date From *</label>
              <input 
                type="date" 
                className="form-input" 
                value={startDate} 
                onChange={(e) => setStartDate(e.target.value)} 
                required 
              />
            </div>
            <div className="form-group">
              <label className="form-label">Date To *</label>
              <input 
                type="date" 
                className="form-input" 
                value={endDate} 
                onChange={(e) => setEndDate(e.target.value)} 
                required 
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Scope Department</label>
            <select 
              className="form-select" 
              value={selectedDept} 
              onChange={(e) => setSelectedDept(e.target.value)}
            >
              <option value="">All Departments (Entire Organization)</option>
              {departments.map(d => (
                <option key={d.id} value={d.id}>{d.name} ({d.code})</option>
              ))}
            </select>
          </div>

          <div style={{ padding: '0.85rem', background: 'rgba(79, 70, 229, 0.08)', borderRadius: '8px', border: '1px solid rgba(79, 70, 229, 0.25)', fontSize: '0.8rem', lineHeight: 1.5 }}>
            <div style={{ fontWeight: 700, marginBottom: '0.3rem', color: 'var(--primary)' }}>⚡ Automated Statutory Overtime Rules:</div>
            <div>• Regular Pay: Up to 8.0 hours / day @ 1.0x Hourly Cost Rate</div>
            <div>• Standard Overtime (OT): 8.0h to 12.0h / day @ 1.5x Base Rate</div>
            <div>• Double-Time Premium (DT): Beyond 12.0h / day @ 2.0x Base Rate</div>
            <div>• Statutory Provident Fund & Deductions: 10% on Gross Earnings</div>
          </div>
        </form>
      </SlideDrawer>

      {/* OFFICIAL PRINTABLE PAYSLIP MODAL */}
      <SlideDrawer
        isOpen={showPayslipModal}
        onClose={() => setShowPayslipModal(false)}
        title="Official Employee Payslip"
        subtitle={payslipData ? `${payslipData.employee?.full_name} (${payslipData.period_name})` : 'Salary Slip'}
        maxWidth="680px"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setShowPayslipModal(false)}>Close</button>
            <button type="button" className="btn btn-primary" onClick={() => window.print()}>
              <Printer size={16} />
              <span>Print Official Payslip</span>
            </button>
          </>
        }
      >
        {payslipLoading ? (
          <div style={{ textAlign: 'center', padding: '3rem' }}>
            <div className="loader-spinner" style={{ margin: '0 auto' }}></div>
            <p style={{ marginTop: '1rem', color: 'var(--text-muted)' }}>Formatting payslip...</p>
          </div>
        ) : payslipData ? (
          <div className="payslip-container" style={{ background: '#fff', color: '#0f172a', padding: '1.5rem', borderRadius: '8px', border: '1px solid #cbd5e1' }}>
            {/* Header / Letterhead */}
            <div style={{ borderBottom: '2px solid #0f172a', paddingBottom: '0.75rem', marginBottom: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <h3 style={{ fontSize: '1.25rem', fontWeight: 800, margin: 0, color: '#0f172a' }}>
                  {company?.company_name || 'TIMESHEET ENTERPRISE'}
                </h3>
                <div style={{ fontSize: '0.75rem', color: '#475569', marginTop: '0.2rem' }}>
                  {company?.company_address_line1 || 'Main Organizational Office'}
                  {company?.company_city && `, ${company.company_city}`}
                  {company?.company_tax_id && ` | GSTIN: ${company.company_tax_id}`}
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <span className="badge" style={{ background: '#eef2ff', color: '#4f46e5', fontWeight: 700, fontSize: '0.75rem', border: '1px solid #c7d2fe' }}>
                  SALARY PAYSLIP
                </span>
                <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '0.25rem' }}>
                  Slip Ref: <strong>{payslipData.payslip_number}</strong>
                </div>
              </div>
            </div>

            {/* Employee Metadata Matrix */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', background: '#f8fafc', padding: '0.75rem', borderRadius: '6px', border: '1px solid #e2e8f0', fontSize: '0.8rem', marginBottom: '1rem' }}>
              <div><span style={{ color: '#64748b' }}>Employee Name:</span> <strong>{payslipData.employee?.full_name}</strong></div>
              <div><span style={{ color: '#64748b' }}>Employee Code:</span> <strong>{payslipData.employee?.employee_code}</strong></div>
              <div><span style={{ color: '#64748b' }}>Department:</span> <strong>{payslipData.employee?.department_name}</strong></div>
              <div><span style={{ color: '#64748b' }}>Staff Schedule:</span> <strong>{payslipData.employee?.staff_type === 'FACTORY' ? '🏭 Factory Shift' : '🏢 Office Shift'}</strong></div>
              <div><span style={{ color: '#64748b' }}>Pay Period:</span> <strong>{payslipData.start_date} to {payslipData.end_date}</strong></div>
              <div><span style={{ color: '#64748b' }}>Working Days:</span> <strong>{payslipData.attendance?.working_days} Days</strong></div>
            </div>

            {/* Earnings & Deductions Tables Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
              {/* Earnings */}
              <div>
                <div style={{ background: '#f1f5f9', padding: '0.4rem 0.6rem', fontWeight: 700, fontSize: '0.8rem', borderTopLeftRadius: '4px', borderTopRightRadius: '4px', border: '1px solid #cbd5e1', borderBottom: 'none' }}>
                  💰 Earnings & Allowances
                </div>
                <table style={{ width: '100%', fontSize: '0.78rem', borderCollapse: 'collapse', border: '1px solid #cbd5e1' }}>
                  <tbody>
                    {payslipData.earnings?.map((e, idx) => (
                      <tr key={idx} style={{ borderBottom: '1px solid #e2e8f0' }}>
                        <td style={{ padding: '0.4rem 0.6rem' }}>
                          <div>{e.label}</div>
                          {e.hours > 0 && <span style={{ fontSize: '0.7rem', color: '#64748b' }}>{e.hours}h @ ₹{e.rate}/h</span>}
                        </td>
                        <td style={{ padding: '0.4rem 0.6rem', textAlign: 'right', fontWeight: 600 }}>
                          ₹{e.amount?.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Deductions */}
              <div>
                <div style={{ background: '#f1f5f9', padding: '0.4rem 0.6rem', fontWeight: 700, fontSize: '0.8rem', borderTopLeftRadius: '4px', borderTopRightRadius: '4px', border: '1px solid #cbd5e1', borderBottom: 'none' }}>
                  🛡️ Statutory Deductions
                </div>
                <table style={{ width: '100%', fontSize: '0.78rem', borderCollapse: 'collapse', border: '1px solid #cbd5e1' }}>
                  <tbody>
                    {payslipData.deductions?.map((d, idx) => (
                      <tr key={idx} style={{ borderBottom: '1px solid #e2e8f0' }}>
                        <td style={{ padding: '0.4rem 0.6rem' }}>{d.label}</td>
                        <td style={{ padding: '0.4rem 0.6rem', textAlign: 'right', fontWeight: 600, color: '#dc2626' }}>
                          -₹{d.amount?.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Total Net Payout Banner */}
            <div style={{ background: '#f0fdf4', border: '1.5px solid #86efac', padding: '0.85rem 1rem', borderRadius: '6px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <div>
                <span style={{ fontSize: '0.75rem', color: '#166534', fontWeight: 600, display: 'block' }}>TOTAL NET PAYABLE SALARY</span>
                <span style={{ fontSize: '0.7rem', color: '#475569' }}>Transferred to registered bank account</span>
              </div>
              <div style={{ fontSize: '1.45rem', fontWeight: 800, color: '#15803d' }}>
                ₹{payslipData.totals?.net_pay?.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </div>
            </div>

            {/* Signatures */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem', paddingTop: '1rem', borderTop: '1px dashed #cbd5e1' }}>
              <div style={{ textAlign: 'center' }}>
                <div style={{ height: '32px' }}></div>
                <div style={{ borderTop: '1px solid #64748b', paddingTop: '4px', fontSize: '0.72rem', color: '#475569' }}>
                  Employee Signature / Acknowledgement
                </div>
              </div>
              <div style={{ textAlign: 'center' }}>
                <div style={{ height: '32px' }}></div>
                <div style={{ borderTop: '1px solid #64748b', paddingTop: '4px', fontSize: '0.72rem', color: '#475569', fontWeight: 600 }}>
                  {company?.report_signoff_designation || 'Authorized HR / Accounts Signatory'}
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </SlideDrawer>
    </div>
  );
};

export default PayrollDashboard;
