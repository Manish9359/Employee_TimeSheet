import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import SlideDrawer from '../../components/Common/SlideDrawer';
import { 
  Calculator, 
  Plus, 
  Edit2, 
  Trash2, 
  CheckCircle2, 
  AlertCircle, 
  Sparkles, 
  Play, 
  Users, 
  Building, 
  Factory, 
  Check, 
  Sliders, 
  DollarSign, 
  Layers, 
  RefreshCw,
  Clock,
  Coffee,
  Zap,
  Moon,
  Coins,
  BookOpen,
  Code
} from 'lucide-react';

const CATEGORIES = [
  { id: 'ALL', label: 'All Formulas', icon: Layers },
  { id: 'TIME_CONVERSION', label: '⏱️ Time Conversion', icon: Clock },
  { id: 'BREAK_DEDUCTION', label: '🥪 Break Deductions', icon: Coffee },
  { id: 'OVERTIME_THRESHOLD', label: '⚡ Overtime (OT/DT)', icon: Zap },
  { id: 'PAYROLL_WAGE', label: '💰 Wage Multipliers', icon: Coins },
  { id: 'SHIFT_DIFFERENTIAL', label: '🌙 Shift Differentials', icon: Moon },
  { id: 'CTC_DERIVATION', label: '🏢 CTC Derivations', icon: Building },
];

const PRESET_TEMPLATES = [
  {
    name: '⏱️ 15-Minute Clock-In Rounding',
    category: 'TIME_CONVERSION',
    formula_type: 'EXCEL_FORMULA',
    description: 'Enforces corporate 15-minute rounding policy for clock-ins and daily hours.',
    excel_formula: '=MROUND(daily_hours, 0.25)',
  },
  {
    name: '🥪 Conditional 30-Min Lunch Break (>6h)',
    category: 'BREAK_DEDUCTION',
    formula_type: 'EXCEL_FORMULA',
    description: 'Automatically deducts 30 mins (0.5h) unpaid lunch only if a shift exceeds 6 hours.',
    excel_formula: '=IF(daily_hours > 6, daily_hours - 0.5, daily_hours)',
  },
  {
    name: '⚡ Standard 8-Hour Daily Overtime (OT)',
    category: 'OVERTIME_THRESHOLD',
    formula_type: 'EXCEL_FORMULA',
    description: 'Calculates overtime hours worked beyond 8 hours in a single daily shift.',
    excel_formula: '=MAX(0, daily_hours - 8)',
  },
  {
    name: '🚀 Double-Time OT Threshold (>12h)',
    category: 'OVERTIME_THRESHOLD',
    formula_type: 'EXCEL_FORMULA',
    description: 'Calculates statutory 2.0x double-time hours for shifts extending past 12 hours.',
    excel_formula: '=IF(daily_hours > 12, daily_hours - 12, 0)',
  },
  {
    name: '💰 Statutory Wage Pay (1.0x Reg + 1.5x OT + 2.0x DT)',
    category: 'PAYROLL_WAGE',
    formula_type: 'EXCEL_FORMULA',
    description: 'Calculates total shift wage earnings with standard base + 1.5x overtime + 2.0x double-time.',
    excel_formula: '=(regular_hours * hourly_rate) + (ot_hours * hourly_rate * 1.5) + (dt_hours * hourly_rate * 2.0)',
  },
  {
    name: '🏖️ Paid Leave & Holiday Aggregation',
    category: 'SHIFT_DIFFERENTIAL',
    formula_type: 'EXCEL_FORMULA',
    description: 'Aggregates worked shift hours, paid sick leave, and paid holiday hours into total payable hours.',
    excel_formula: '=SUM(worked_hours, sick_hours, holiday_hours)',
  },
  {
    name: '🏢 Standard Office CTC Divisor (22d × 8.5h)',
    category: 'CTC_DERIVATION',
    formula_type: 'CTC_DIVISOR',
    description: 'Converts Monthly CTC into hourly rate by dividing by 187 standard hours (22 days × 8.5 hrs).',
    excel_formula: '=(ctc / (working_days * daily_hours)) * (1 + overhead_pct / 100) + fixed_allowance',
  }
];

const CostFormulas = () => {
  const [formulas, setFormulas] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [usersList, setUsersList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  // Modal / Drawer States
  const [showEditDrawer, setShowEditDrawer] = useState(false);
  const [showSimulatorDrawer, setShowSimulatorDrawer] = useState(false);
  const [selectedFormula, setSelectedFormula] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Form Fields
  const [name, setName] = useState('');
  const [category, setCategory] = useState('CTC_DERIVATION');
  const [formulaType, setFormulaType] = useState('CTC_DIVISOR');
  const [description, setDescription] = useState('');
  const [excelFormula, setExcelFormula] = useState('');
  const [workingDaysOffice, setWorkingDaysOffice] = useState(22);
  const [workingDaysFactory, setWorkingDaysFactory] = useState(26);
  const [dailyWorkHours, setDailyWorkHours] = useState(8.5);
  const [overheadPct, setOverheadPct] = useState(0);
  const [fixedAllowance, setFixedAllowance] = useState(0);
  const [billingMarkupPct, setBillingMarkupPct] = useState(50);
  const [otMultiplier, setOtMultiplier] = useState(1.5);
  const [dtMultiplier, setDtMultiplier] = useState(2.0);
  const [targetRole, setTargetRole] = useState('ALL');
  const [targetStaffType, setTargetStaffType] = useState('ALL');
  const [targetDepartment, setTargetDepartment] = useState('');
  const [isAutoApply, setIsAutoApply] = useState(true);
  const [isDefault, setIsDefault] = useState(false);

  // Live Expression Sandbox Tester in Drawer
  const [testVars, setTestVars] = useState({ daily_hours: '8.5', regular_hours: '8', ot_hours: '2', dt_hours: '0', hourly_rate: '500', ctc: '50000', working_days: '22', worked_hours: '32', sick_hours: '8', holiday_hours: '8' });
  const [testResult, setTestResult] = useState(null);
  const [evaluatingTest, setEvaluatingTest] = useState(false);

  // Simulator & Preview State
  const [previewFormula, setPreviewFormula] = useState(null);
  const [previewData, setPreviewData] = useState({ total_users: 0, preview_rows: [], total_old_hourly_sum: 0, total_new_hourly_sum: 0 });
  const [previewFilterRole, setPreviewFilterRole] = useState('ALL');
  const [previewFilterStaff, setPreviewFilterStaff] = useState('ALL');
  const [previewFilterDept, setPreviewFilterDept] = useState('');
  const [evaluating, setEvaluating] = useState(false);
  const [applyingBulk, setApplyingBulk] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [fRes, dRes, uRes] = await Promise.all([
        api.get('/cost-formulas/'),
        api.get('/departments/'),
        api.get('/users/')
      ]);

      if (fRes.ok) {
        const fData = await fRes.json();
        setFormulas(fData);
      }
      if (dRes.ok) {
        const dData = await dRes.json();
        setDepartments(dData);
      }
      if (uRes.ok) {
        const uData = await uRes.json();
        setUsersList(uData);
      }
    } catch (err) {
      setFeedback({ type: 'danger', message: 'Failed to load formulas or users.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const openCreateDrawer = (template = null) => {
    setSelectedFormula(null);
    if (template) {
      setName(template.name);
      setCategory(template.category || 'CTC_DERIVATION');
      setFormulaType(template.formula_type || 'EXCEL_FORMULA');
      setDescription(template.description || '');
      setExcelFormula(template.excel_formula || '');
    } else {
      setName('');
      setCategory('CTC_DERIVATION');
      setFormulaType('CTC_DIVISOR');
      setDescription('');
      setExcelFormula('');
    }
    setWorkingDaysOffice(22);
    setWorkingDaysFactory(26);
    setDailyWorkHours(8.5);
    setOverheadPct(0);
    setFixedAllowance(0);
    setBillingMarkupPct(50);
    setOtMultiplier(1.5);
    setDtMultiplier(2.0);
    setTargetRole('ALL');
    setTargetStaffType('ALL');
    setTargetDepartment('');
    setIsAutoApply(true);
    setIsDefault(false);
    setTestResult(null);
    setShowEditDrawer(true);
  };

  const openEditDrawer = (f) => {
    setSelectedFormula(f);
    setName(f.name);
    setCategory(f.category || 'CTC_DERIVATION');
    setFormulaType(f.formula_type);
    setDescription(f.description || '');
    setExcelFormula(f.excel_formula || f.custom_expression || '');
    setWorkingDaysOffice(f.working_days_office || 22);
    setWorkingDaysFactory(f.working_days_factory || 26);
    setDailyWorkHours(parseFloat(f.daily_work_hours || 8.5));
    setOverheadPct(parseFloat(f.overhead_pct || 0));
    setFixedAllowance(parseFloat(f.fixed_allowance_hourly || 0));
    setBillingMarkupPct(parseFloat(f.billing_markup_pct || 50));
    setOtMultiplier(parseFloat(f.ot_multiplier || 1.5));
    setDtMultiplier(parseFloat(f.dt_multiplier || 2.0));
    setTargetRole(f.target_role || 'ALL');
    setTargetStaffType(f.target_staff_type || 'ALL');
    setTargetDepartment(f.target_department || '');
    setIsAutoApply(f.is_auto_apply ?? true);
    setIsDefault(f.is_default ?? false);
    setTestResult(null);
    setShowEditDrawer(true);
  };

  // Run live test of expression in drawer
  const handleTestExpression = async () => {
    const expr = excelFormula.trim();
    if (!expr) {
      alert("Please enter a formula expression to test.");
      return;
    }
    setEvaluatingTest(true);
    try {
      const res = await api.post('/cost-formulas/eval-expression/', {
        expression: expr,
        sample_vars: testVars
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setTestResult({ success: true, result: data.result, expr: data.expression });
      } else {
        setTestResult({ success: false, error: data.error || 'Syntax error in formula.' });
      }
    } catch (err) {
      setTestResult({ success: false, error: 'Network error evaluating expression.' });
    } finally {
      setEvaluatingTest(false);
    }
  };

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    setSubmitting(true);
    setFeedback({ type: '', message: '' });

    const payload = {
      name,
      category,
      formula_type: formulaType,
      description,
      excel_formula: excelFormula,
      custom_expression: excelFormula,
      working_days_office: parseInt(workingDaysOffice),
      working_days_factory: parseInt(workingDaysFactory),
      daily_work_hours: parseFloat(dailyWorkHours),
      overhead_pct: parseFloat(overheadPct),
      fixed_allowance_hourly: parseFloat(fixedAllowance),
      billing_markup_pct: parseFloat(billingMarkupPct),
      ot_multiplier: parseFloat(otMultiplier),
      dt_multiplier: parseFloat(dtMultiplier),
      target_role: targetRole,
      target_staff_type: targetStaffType,
      target_department: targetDepartment ? parseInt(targetDepartment) : null,
      is_auto_apply: isAutoApply,
      is_default: isDefault
    };

    try {
      let res;
      if (selectedFormula) {
        res = await api.put(`/cost-formulas/${selectedFormula.id}/`, payload);
      } else {
        res = await api.post('/cost-formulas/', payload);
      }

      if (res.ok) {
        setFeedback({ 
          type: 'success', 
          message: `Formula "${name}" ${selectedFormula ? 'updated' : 'created'} successfully!` 
        });
        setShowEditDrawer(false);
        loadData();
      } else {
        const err = await res.json();
        setFeedback({ type: 'danger', message: JSON.stringify(err) });
      }
    } catch (err) {
      setFeedback({ type: 'danger', message: 'Failed to save formula.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id, fname) => {
    if (!window.confirm(`Are you sure you want to delete formula "${fname}"?`)) return;
    try {
      const res = await api.delete(`/cost-formulas/${id}/`);
      if (res.ok) {
        setFeedback({ type: 'success', message: `Formula "${fname}" deleted successfully.` });
        loadData();
      }
    } catch (err) {
      setFeedback({ type: 'danger', message: 'Failed to delete formula.' });
    }
  };

  // Simulator / Preview Sandbox
  const openSimulator = (formulaToSimulate) => {
    setPreviewFormula(formulaToSimulate);
    setPreviewFilterRole(formulaToSimulate.target_role || 'ALL');
    setPreviewFilterStaff(formulaToSimulate.target_staff_type || 'ALL');
    setPreviewFilterDept(formulaToSimulate.target_department || '');
    setShowSimulatorDrawer(true);
    runSimulation(formulaToSimulate, formulaToSimulate.target_role, formulaToSimulate.target_staff_type, formulaToSimulate.target_department);
  };

  const runSimulation = async (f = previewFormula, role = previewFilterRole, staff = previewFilterStaff, dept = previewFilterDept) => {
    if (!f) return;
    setEvaluating(true);
    try {
      const payload = {
        formula: f,
        target_role: role,
        target_staff_type: staff,
        target_department: dept ? parseInt(dept) : null
      };
      const res = await api.post('/cost-formulas/preview/', payload);
      if (res.ok) {
        const data = await res.json();
        setPreviewData(data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setEvaluating(false);
    }
  };

  const handleApplyBulk = async () => {
    if (!previewFormula?.id) {
      alert("Please save this formula first before executing a bulk database apply.");
      return;
    }

    if (!window.confirm(`Are you sure you want to calculate and apply "${previewFormula.name}" to all matching employees in the database? This will update their hourly cost and billing rates.`)) {
      return;
    }

    setApplyingBulk(true);
    try {
      const payload = {
        formula_id: previewFormula.id,
        target_role: previewFilterRole,
        target_staff_type: previewFilterStaff,
        target_department: previewFilterDept ? parseInt(previewFilterDept) : null,
        force_all: true
      };
      const res = await api.post('/cost-formulas/apply-bulk/', payload);
      if (res.ok) {
        const data = await res.json();
        setFeedback({ type: 'success', message: data.message });
        setShowSimulatorDrawer(false);
        loadData();
      } else {
        const err = await res.json();
        setFeedback({ type: 'danger', message: err.detail || 'Failed to apply formula in bulk.' });
      }
    } catch (err) {
      setFeedback({ type: 'danger', message: 'Network error during bulk calculation.' });
    } finally {
      setApplyingBulk(false);
    }
  };

  // Helper to insert snippet/variable into formula editor
  const insertSnippet = (snippet) => {
    setExcelFormula(prev => {
      if (!prev) return snippet.startsWith('=') ? snippet : `=${snippet}`;
      return `${prev} ${snippet}`;
    });
  };

  // Filter formulas by tab
  const filteredFormulas = formulas.filter(f => {
    if (selectedCategory === 'ALL') return true;
    return f.category === selectedCategory;
  });

  // Stats
  const defaultFormula = formulas.find(f => f.is_default);
  const usersWithCtc = usersList.filter(u => parseFloat(u.monthly_ctc || 0) > 0).length;
  const avgHourlyCost = usersList.length > 0
    ? (usersList.reduce((acc, u) => acc + parseFloat(u.hourly_rate || 0), 0) / usersList.length).toFixed(2)
    : '0.00';

  return (
    <div>
      {/* Page Header */}
      <div className="page-header">
        <div className="page-title-group">
          <h2 className="page-title">🧮 Excel-Style HRM Formula Studio & Calculation Matrix</h2>
          <p className="page-subtitle">
            Create, edit, and apply Excel formulas for Clock-In Rounding, Break Deductions, Overtime Thresholds (1.5x / 2.0x), Shift Differentials, and Payroll Wage Multipliers.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
          <button className="btn btn-secondary" onClick={() => loadData()}>
            <RefreshCw size={16} />
            <span>Refresh</span>
          </button>
          <button className="btn btn-primary" onClick={() => openCreateDrawer()}>
            <Plus size={16} />
            <span>Create Custom Formula</span>
          </button>
        </div>
      </div>

      {feedback.message && (
        <div className={`alert-box alert-${feedback.type}`}>{feedback.message}</div>
      )}

      {/* KPI Stats Grid */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-header">
            <span className="stat-title">Active Formula Library</span>
            <div className="stat-icon"><Sliders size={20} /></div>
          </div>
          <div className="stat-value">{formulas.length}</div>
          <div className="stat-meta">Formulas & calculation rules</div>
        </div>

        <div className="stat-card">
          <div className="stat-header">
            <span className="stat-title">Default Org Rate Rule</span>
            <div className="stat-icon"><Sparkles size={20} style={{ color: 'var(--primary)' }} /></div>
          </div>
          <div className="stat-value" style={{ fontSize: '1.15rem', color: 'var(--primary)' }}>
            {defaultFormula ? defaultFormula.name : 'None Set'}
          </div>
          <div className="stat-meta">Auto-applied to new employees</div>
        </div>

        <div className="stat-card">
          <div className="stat-header">
            <span className="stat-title">Employees with CTC</span>
            <div className="stat-icon"><Users size={20} /></div>
          </div>
          <div className="stat-value">{usersWithCtc} <span style={{ fontSize: '1rem', color: 'var(--text-muted)' }}>/ {usersList.length}</span></div>
          <div className="stat-meta">Available for auto-calculation</div>
        </div>

        <div className="stat-card">
          <div className="stat-header">
            <span className="stat-title">Avg Employee Hourly Cost</span>
            <div className="stat-icon"><DollarSign size={20} style={{ color: 'var(--success)' }} /></div>
          </div>
          <div className="stat-value" style={{ color: 'var(--success)' }}>₹{avgHourlyCost}<span style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>/hr</span></div>
          <div className="stat-meta">Current internal cost rate</div>
        </div>
      </div>

      {/* PRESET FORMULA TEMPLATE CAROUSEL BAR */}
      <div className="card" style={{ marginBottom: '1.5rem', border: '1px solid rgba(79, 70, 229, 0.3)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <BookOpen size={18} style={{ color: 'var(--primary)' }} />
            <strong style={{ fontSize: '0.95rem' }}>⚡ Standard Excel Formula Library (1-Click Insert)</strong>
          </div>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            Click any template to customize or apply as per your corporate policy
          </span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '0.75rem' }}>
          {PRESET_TEMPLATES.map((tmpl, idx) => (
            <div 
              key={idx}
              style={{
                padding: '0.75rem 1rem',
                background: 'rgba(255, 255, 255, 0.04)',
                borderRadius: '8px',
                border: '1px solid var(--border-color)',
                cursor: 'pointer',
                transition: 'all 0.2s ease',
              }}
              onClick={() => openCreateDrawer(tmpl)}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                <strong style={{ fontSize: '0.85rem', color: 'var(--text-main)' }}>{tmpl.name}</strong>
                <span className="badge" style={{ fontSize: '0.65rem' }}>+ Use Template</span>
              </div>
              <code style={{ fontSize: '0.75rem', color: '#38bdf8', display: 'block', marginBottom: '0.3rem' }}>
                {tmpl.excel_formula}
              </code>
              <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', margin: 0 }}>{tmpl.description}</p>
            </div>
          ))}
        </div>
      </div>

      {/* CATEGORY TABS */}
      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
        {CATEGORIES.map(cat => {
          const Icon = cat.icon;
          const isActive = selectedCategory === cat.id;
          const count = cat.id === 'ALL' ? formulas.length : formulas.filter(f => f.category === cat.id).length;
          return (
            <button
              key={cat.id}
              className={`btn ${isActive ? 'btn-primary' : 'btn-secondary'}`}
              style={{ padding: '0.45rem 0.85rem', fontSize: '0.82rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}
              onClick={() => setSelectedCategory(cat.id)}
            >
              <Icon size={14} />
              <span>{cat.label}</span>
              <span style={{ 
                fontSize: '0.7rem', 
                background: isActive ? 'rgba(255,255,255,0.25)' : 'rgba(0,0,0,0.2)', 
                padding: '0.1rem 0.4rem', 
                borderRadius: '10px' 
              }}>
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Formulas List Table */}
      <div className="card">
        <div className="card-header">
          <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Calculator size={18} style={{ color: 'var(--primary)' }} />
            <span>Configured Formula Rules ({filteredFormulas.length})</span>
          </h3>
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: '3rem' }}>
            <div className="loader-spinner" style={{ margin: '0 auto' }}></div>
          </div>
        ) : filteredFormulas.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>
            <Calculator size={42} style={{ opacity: 0.3, marginBottom: '1rem' }} />
            <p>No formulas found in this category.</p>
            <button className="btn btn-primary" onClick={() => openCreateDrawer()} style={{ marginTop: '0.75rem' }}>
              <Plus size={16} />
              <span>Create New Formula</span>
            </button>
          </div>
        ) : (
          <div className="table-container">
            <table className="org-table">
              <thead>
                <tr>
                  <th>Formula Title & Category</th>
                  <th>Excel / Calculation Expression</th>
                  <th>Shift / Targeting Scope</th>
                  <th>Auto-Apply</th>
                  <th>Default</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredFormulas.map(f => (
                  <tr key={f.id}>
                    <td>
                      <div>
                        <strong>{f.name}</strong>
                        <div style={{ marginTop: '0.2rem', display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                          <span className="badge" style={{ fontSize: '0.68rem', background: 'rgba(79, 70, 229, 0.15)', color: 'var(--primary)' }}>
                            {f.category || 'CTC_DERIVATION'}
                          </span>
                        </div>
                        {f.description && (
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
                            {f.description}
                          </div>
                        )}
                      </div>
                    </td>
                    <td>
                      <div style={{ fontSize: '0.82rem', lineHeight: '1.4' }}>
                        {f.excel_formula ? (
                          <code style={{ fontSize: '0.8rem', color: '#38bdf8', padding: '0.2rem 0.4rem', background: 'rgba(0,0,0,0.25)', borderRadius: '4px', display: 'inline-block' }}>
                            {f.excel_formula}
                          </code>
                        ) : (
                          <>
                            <div>🏢 Office: <strong>{f.working_days_office}d × {parseFloat(f.daily_work_hours)}h</strong></div>
                            <div>🏭 Factory: <strong>{f.working_days_factory}d × {parseFloat(f.daily_work_hours)}h</strong></div>
                            {parseFloat(f.overhead_pct) > 0 && <div>Overhead: <strong>+{parseFloat(f.overhead_pct)}%</strong></div>}
                          </>
                        )}
                      </div>
                    </td>
                    <td>
                      <div style={{ fontSize: '0.8rem' }}>
                        <div>Role: <strong>{f.target_role}</strong></div>
                        <div>Staff: <strong>{f.target_staff_type}</strong></div>
                        {f.target_department_name && <div>Dept: <strong>{f.target_department_name}</strong></div>}
                      </div>
                    </td>
                    <td>
                      {f.is_auto_apply ? (
                        <span className="badge badge-approved" style={{ fontSize: '0.72rem' }}>
                          <Check size={11} style={{ marginRight: '0.2rem' }} /> Auto-Apply
                        </span>
                      ) : (
                        <span className="badge badge-draft" style={{ fontSize: '0.72rem' }}>Manual Run</span>
                      )}
                    </td>
                    <td>
                      {f.is_default ? (
                        <span className="badge" style={{ background: 'rgba(245, 158, 11, 0.2)', color: '#f59e0b', border: '1px solid rgba(245, 158, 11, 0.4)', fontSize: '0.72rem' }}>
                          Default Rule
                        </span>
                      ) : (
                        <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>-</span>
                      )}
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '0.4rem' }}>
                        <button 
                          className="btn btn-secondary" 
                          style={{ padding: '0.35rem 0.65rem', fontSize: '0.78rem' }}
                          onClick={() => openSimulator(f)}
                          title="Simulate & Test Calculation against employees"
                        >
                          <Play size={13} style={{ color: 'var(--success)' }} />
                          <span>Simulate & Apply</span>
                        </button>
                        <button 
                          className="btn btn-secondary" 
                          style={{ padding: '0.35rem 0.5rem', fontSize: '0.78rem' }}
                          onClick={() => openEditDrawer(f)}
                          title="Edit Formula"
                        >
                          <Edit2 size={13} />
                        </button>
                        <button 
                          className="btn btn-danger" 
                          style={{ padding: '0.35rem 0.5rem', fontSize: '0.78rem' }}
                          onClick={() => handleDelete(f.id, f.name)}
                          title="Delete Formula"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* CREATE / EDIT FORMULA SLIDE DRAWER WITH EXCEL FORMULA STUDIO */}
      <SlideDrawer
        isOpen={showEditDrawer}
        onClose={() => setShowEditDrawer(false)}
        title={selectedFormula ? 'Edit Formula Calculation Rule' : 'Create Formula Calculation Rule'}
        subtitle="Define Excel formulas or standard HRM rules with mathematical operators and functions."
        maxWidth="740px"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setShowEditDrawer(false)}>Cancel</button>
            <button type="button" className="btn btn-primary" onClick={handleSubmit} disabled={submitting}>
              {submitting ? 'Saving Formula...' : 'Save Formula Rule'}
            </button>
          </>
        }
      >
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">Formula Name *</label>
            <input 
              type="text" 
              className="form-input" 
              placeholder="e.g. 15-Minute Clock-In Rounding or Standard 8h OT" 
              value={name} 
              onChange={(e) => setName(e.target.value)} 
              required 
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
            <div className="form-group">
              <label className="form-label">Category *</label>
              <select 
                className="form-select" 
                value={category} 
                onChange={(e) => setCategory(e.target.value)}
              >
                <option value="TIME_CONVERSION">⏱️ Clock-In & Time Conversion</option>
                <option value="BREAK_DEDUCTION">🥪 Break & Lunch Deductions</option>
                <option value="OVERTIME_THRESHOLD">⚡ Overtime Threshold Tracking (OT/DT)</option>
                <option value="PAYROLL_WAGE">💰 Payroll Wage Multipliers</option>
                <option value="SHIFT_DIFFERENTIAL">🌙 Shift Differential & Special Hours</option>
                <option value="CTC_DERIVATION">🏢 Monthly CTC / Working Hours (HRM Standard)</option>
                <option value="CUSTOM_EXPRESSION">🧮 Custom Mathematical Formula</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Calculation Model *</label>
              <select 
                className="form-select" 
                value={formulaType} 
                onChange={(e) => setFormulaType(e.target.value)}
              >
                <option value="EXCEL_FORMULA">Excel-Style Formula (=IF, =MAX, =MROUND, etc.)</option>
                <option value="CTC_DIVISOR">Monthly CTC / Standard Working Hours</option>
                <option value="OVERHEAD_BURDEN">Base Rate + Overhead % & Allowance</option>
                <option value="OVERTIME_WAGE">Standard Pay + OT (1.5x) & DT (2.0x) Multipliers</option>
                <option value="BILLING_MARKUP">Client Billing Rate Markup %</option>
              </select>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Description / Explanation</label>
            <textarea 
              className="form-textarea" 
              rows="2" 
              placeholder="Explain how this formula works and where it is applied..." 
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          {/* EXCEL FORMULA EDITOR & FUNCTION STUDIO */}
          <div style={{ marginTop: '1rem', padding: '1rem', background: 'rgba(0, 0, 0, 0.25)', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
              <label className="form-label" style={{ margin: 0, fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--text-main)' }}>
                <Code size={16} style={{ color: 'var(--primary)' }} />
                <span>Excel Formula Expression *</span>
              </label>
              <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Supports =, IF, MAX, MIN, MROUND, SUM, ABS, ROUND</span>
            </div>

            <input 
              type="text" 
              className="form-input" 
              placeholder="e.g. =IF(daily_hours > 6, daily_hours - 0.5, daily_hours)" 
              value={excelFormula} 
              onChange={(e) => setExcelFormula(e.target.value)} 
              style={{ fontFamily: 'monospace', fontSize: '0.95rem', color: '#38bdf8', background: 'rgba(15, 23, 42, 0.7)' }}
              required 
            />

            {/* Quick-Insert Function Chips */}
            <div style={{ marginTop: '0.75rem' }}>
              <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.35rem' }}>
                Insert Excel Function:
              </span>
              <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                {[
                  { label: 'IF(cond, true, false)', snippet: '=IF(daily_hours > 6, daily_hours - 0.5, daily_hours)' },
                  { label: 'MAX(0, x - 8)', snippet: '=MAX(0, daily_hours - 8)' },
                  { label: 'MIN(a, b)', snippet: '=MIN(daily_hours, 8)' },
                  { label: 'MROUND(val, 0.25)', snippet: '=MROUND(daily_hours, 0.25)' },
                  { label: 'SUM(a, b, c)', snippet: '=SUM(worked_hours, sick_hours, holiday_hours)' },
                  { label: 'ABS(a - b)', snippet: '=ABS(clock_out - clock_in) * 24' },
                ].map(fn => (
                  <button 
                    key={fn.label}
                    type="button" 
                    className="btn btn-secondary" 
                    style={{ fontSize: '0.72rem', padding: '0.2rem 0.5rem', fontFamily: 'monospace' }}
                    onClick={() => setExcelFormula(fn.snippet)}
                  >
                    {fn.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Quick-Insert Variable Chips */}
            <div style={{ marginTop: '0.75rem' }}>
              <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.35rem' }}>
                Insert Variables:
              </span>
              <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                {[
                  'daily_hours', 'weekly_hours', 'regular_hours', 'ot_hours', 'dt_hours', 
                  'hourly_rate', 'billing_rate', 'monthly_ctc', 'working_days', 
                  'worked_hours', 'sick_hours', 'holiday_hours', 'overhead_pct'
                ].map(v => (
                  <button 
                    key={v}
                    type="button" 
                    className="btn btn-secondary" 
                    style={{ fontSize: '0.7rem', padding: '0.15rem 0.45rem', fontFamily: 'monospace' }}
                    onClick={() => insertSnippet(v)}
                  >
                    +{v}
                  </button>
                ))}
              </div>
            </div>

            {/* LIVE TESTER & PLAYGROUND */}
            <div style={{ marginTop: '1rem', paddingTop: '0.75rem', borderTop: '1px solid rgba(255,255,255,0.1)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-main)' }}>
                  🧪 Live Formula Sandbox Tester
                </span>
                <button 
                  type="button" 
                  className="btn btn-secondary" 
                  style={{ fontSize: '0.72rem', padding: '0.2rem 0.6rem' }}
                  onClick={handleTestExpression}
                  disabled={evaluatingTest}
                >
                  <Play size={12} style={{ color: 'var(--success)' }} />
                  <span>{evaluatingTest ? 'Evaluating...' : 'Test Formula'}</span>
                </button>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '0.5rem' }}>
                <div>
                  <label style={{ fontSize: '0.68rem', color: 'var(--text-muted)', display: 'block' }}>daily_hours</label>
                  <input 
                    type="number" 
                    step="0.1" 
                    className="form-input" 
                    style={{ padding: '0.25rem 0.5rem', fontSize: '0.8rem' }}
                    value={testVars.daily_hours} 
                    onChange={(e) => setTestVars({...testVars, daily_hours: e.target.value})} 
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.68rem', color: 'var(--text-muted)', display: 'block' }}>hourly_rate</label>
                  <input 
                    type="number" 
                    className="form-input" 
                    style={{ padding: '0.25rem 0.5rem', fontSize: '0.8rem' }}
                    value={testVars.hourly_rate} 
                    onChange={(e) => setTestVars({...testVars, hourly_rate: e.target.value})} 
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.68rem', color: 'var(--text-muted)', display: 'block' }}>ot_hours</label>
                  <input 
                    type="number" 
                    className="form-input" 
                    style={{ padding: '0.25rem 0.5rem', fontSize: '0.8rem' }}
                    value={testVars.ot_hours} 
                    onChange={(e) => setTestVars({...testVars, ot_hours: e.target.value})} 
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.68rem', color: 'var(--text-muted)', display: 'block' }}>monthly_ctc</label>
                  <input 
                    type="number" 
                    className="form-input" 
                    style={{ padding: '0.25rem 0.5rem', fontSize: '0.8rem' }}
                    value={testVars.ctc} 
                    onChange={(e) => setTestVars({...testVars, ctc: e.target.value})} 
                  />
                </div>
              </div>

              {testResult && (
                <div style={{ marginTop: '0.6rem', padding: '0.5rem 0.75rem', borderRadius: '6px', background: testResult.success ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)', border: `1px solid ${testResult.success ? 'rgba(16, 185, 129, 0.4)' : 'rgba(239, 68, 68, 0.4)'}` }}>
                  {testResult.success ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.82rem', color: 'var(--success)' }}>
                      <CheckCircle2 size={16} />
                      <span>Result: <strong>{testResult.result}</strong> (Formula evaluated cleanly ✅)</span>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.82rem', color: 'var(--danger)' }}>
                      <AlertCircle size={16} />
                      <span>{testResult.error}</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Scope & Overtime Settings */}
          <div style={{ marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid var(--border-color)' }}>
            <h4 style={{ margin: '0 0 0.75rem 0', fontSize: '0.9rem', color: 'var(--text-main)' }}>
              Scope Targeting & Multipliers
            </h4>
            
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.75rem' }}>
              <div className="form-group">
                <label className="form-label">Target Role</label>
                <select className="form-select" value={targetRole} onChange={(e) => setTargetRole(e.target.value)}>
                  <option value="ALL">All Roles</option>
                  <option value="EMPLOYEE">Employees Only</option>
                  <option value="DEPT_HEAD">Department Heads</option>
                  <option value="ADMIN">Admins Only</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Target Shift Schedule</label>
                <select className="form-select" value={targetStaffType} onChange={(e) => setTargetStaffType(e.target.value)}>
                  <option value="ALL">All Staff Shifts</option>
                  <option value="OFFICE">🏢 Office Staff Only</option>
                  <option value="FACTORY">🏭 Factory Staff Only</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Target Department</label>
                <select className="form-select" value={targetDepartment} onChange={(e) => setTargetDepartment(e.target.value)}>
                  <option value="">All Departments</option>
                  {departments.map(d => (
                    <option key={d.id} value={d.id}>{d.name} ({d.code})</option>
                  ))}
                </select>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginTop: '0.5rem' }}>
              <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                <input type="checkbox" checked={isAutoApply} onChange={(e) => setIsAutoApply(e.target.checked)} />
                Auto-calculate rate whenever matching employee CTC or shift schedule is saved
              </label>

              <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                <input type="checkbox" checked={isDefault} onChange={(e) => setIsDefault(e.target.checked)} />
                Set as Default Organization Cost Formula
              </label>
            </div>
          </div>
        </form>
      </SlideDrawer>

      {/* SIMULATOR & BULK APPLICATION DRAWER */}
      <SlideDrawer
        isOpen={showSimulatorDrawer}
        onClose={() => setShowSimulatorDrawer(false)}
        title={`Simulation & Bulk Apply: ${previewFormula?.name || ''}`}
        subtitle="Simulate formula calculations in real time and execute bulk updates across the organization."
        maxWidth="960px"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setShowSimulatorDrawer(false)}>Close</button>
            <button 
              type="button" 
              className="btn btn-success" 
              onClick={handleApplyBulk}
              disabled={applyingBulk || previewData.preview_rows.length === 0}
            >
              {applyingBulk ? 'Applying to Database...' : `Apply & Save to All (${previewData.total_users}) Employees`}
            </button>
          </>
        }
      >
        <div>
          {/* Target Filters for Simulator */}
          <div style={{ 
            display: 'flex', 
            gap: '1rem', 
            alignItems: 'center', 
            flexWrap: 'wrap', 
            padding: '1rem', 
            background: 'rgba(255, 255, 255, 0.03)', 
            borderRadius: '8px', 
            marginBottom: '1rem',
            border: '1px solid var(--border-color)' 
          }}>
            <div style={{ flex: 1, minWidth: '150px' }}>
              <label className="form-label" style={{ fontSize: '0.75rem', marginBottom: '0.25rem' }}>Filter Role</label>
              <select 
                className="form-select" 
                value={previewFilterRole} 
                onChange={(e) => {
                  setPreviewFilterRole(e.target.value);
                  runSimulation(previewFormula, e.target.value, previewFilterStaff, previewFilterDept);
                }}
                style={{ padding: '0.4rem 0.6rem', fontSize: '0.85rem' }}
              >
                <option value="ALL">All Roles</option>
                <option value="EMPLOYEE">Employees Only</option>
                <option value="DEPT_HEAD">Department Heads</option>
              </select>
            </div>

            <div style={{ flex: 1, minWidth: '150px' }}>
              <label className="form-label" style={{ fontSize: '0.75rem', marginBottom: '0.25rem' }}>Filter Shift</label>
              <select 
                className="form-select" 
                value={previewFilterStaff} 
                onChange={(e) => {
                  setPreviewFilterStaff(e.target.value);
                  runSimulation(previewFormula, previewFilterRole, e.target.value, previewFilterDept);
                }}
                style={{ padding: '0.4rem 0.6rem', fontSize: '0.85rem' }}
              >
                <option value="ALL">All Shifts</option>
                <option value="OFFICE">Office Staff</option>
                <option value="FACTORY">Factory Staff</option>
              </select>
            </div>

            <div style={{ flex: 1, minWidth: '180px' }}>
              <label className="form-label" style={{ fontSize: '0.75rem', marginBottom: '0.25rem' }}>Filter Department</label>
              <select 
                className="form-select" 
                value={previewFilterDept} 
                onChange={(e) => {
                  setPreviewFilterDept(e.target.value);
                  runSimulation(previewFormula, previewFilterRole, previewFilterStaff, e.target.value);
                }}
                style={{ padding: '0.4rem 0.6rem', fontSize: '0.85rem' }}
              >
                <option value="">All Departments</option>
                {departments.map(d => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            </div>

            <button 
              type="button" 
              className="btn btn-primary" 
              style={{ alignSelf: 'flex-end', padding: '0.45rem 0.8rem', fontSize: '0.85rem' }}
              onClick={() => runSimulation()}
              disabled={evaluating}
            >
              <RefreshCw size={14} className={evaluating ? 'spin' : ''} />
              <span>{evaluating ? 'Calculating...' : 'Recalculate'}</span>
            </button>
          </div>

          {/* Impact Summary Bar */}
          <div style={{ 
            display: 'grid', 
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', 
            gap: '0.75rem', 
            marginBottom: '1rem' 
          }}>
            <div style={{ padding: '0.75rem 1rem', background: 'rgba(255,255,255,0.03)', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Employees Matched</span>
              <div style={{ fontSize: '1.3rem', fontWeight: 700 }}>{previewData.total_users}</div>
            </div>

            <div style={{ padding: '0.75rem 1rem', background: 'rgba(255,255,255,0.03)', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Current Total Hourly Sum</span>
              <div style={{ fontSize: '1.3rem', fontWeight: 700 }}>₹{previewData.total_old_hourly_sum.toFixed(2)}</div>
            </div>

            <div style={{ padding: '0.75rem 1rem', background: 'rgba(255,255,255,0.03)', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Simulated New Total Hourly Sum</span>
              <div style={{ fontSize: '1.3rem', fontWeight: 700, color: 'var(--primary)' }}>₹{previewData.total_new_hourly_sum.toFixed(2)}</div>
            </div>
          </div>

          {/* Preview Comparison Table */}
          <div className="table-container" style={{ maxHeight: '420px' }}>
            <table className="org-table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Employee</th>
                  <th>Dept / Shift</th>
                  <th>Monthly CTC (₹)</th>
                  <th>Current Cost (₹/hr)</th>
                  <th>New Cost (₹/hr)</th>
                  <th>Diff (₹)</th>
                  <th>New Billing Rate (₹/hr)</th>
                </tr>
              </thead>
              <tbody>
                {previewData.preview_rows.length === 0 ? (
                  <tr>
                    <td colSpan="8" style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
                      No employees match the selected filters.
                    </td>
                  </tr>
                ) : (
                  previewData.preview_rows.map(row => (
                    <tr key={row.id}>
                      <td><code>{row.employee_code}</code></td>
                      <td>
                        <strong>{row.full_name}</strong>
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{row.role}</div>
                      </td>
                      <td>
                        <div style={{ fontSize: '0.8rem' }}>{row.department_name}</div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{row.staff_type}</div>
                      </td>
                      <td>
                        {row.monthly_ctc > 0 ? (
                          <strong>₹{row.monthly_ctc.toLocaleString('en-IN')}</strong>
                        ) : (
                          <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>₹0 (Not Set)</span>
                        )}
                      </td>
                      <td>₹{row.current_hourly_rate.toFixed(2)}</td>
                      <td>
                        <strong style={{ color: 'var(--primary)', fontSize: '0.95rem' }}>
                          ₹{row.new_hourly_rate.toFixed(2)}
                        </strong>
                      </td>
                      <td>
                        {row.hourly_diff > 0 ? (
                          <span style={{ color: 'var(--success)', fontWeight: 600 }}>+₹{row.hourly_diff.toFixed(2)}</span>
                        ) : row.hourly_diff < 0 ? (
                          <span style={{ color: 'var(--danger)', fontWeight: 600 }}>₹{row.hourly_diff.toFixed(2)}</span>
                        ) : (
                          <span style={{ color: 'var(--text-muted)' }}>₹0.00</span>
                        )}
                      </td>
                      <td>
                        <strong style={{ color: 'var(--success)' }}>₹{row.new_billing_rate.toFixed(2)}</strong>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </SlideDrawer>
    </div>
  );
};

export default CostFormulas;
