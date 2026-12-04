import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import SlideDrawer from '../../components/Common/SlideDrawer';
import { 
  CalendarDays, 
  Plus, 
  Users, 
  Clock, 
  Sun, 
  Moon, 
  Building2, 
  Search, 
  Filter, 
  Sparkles, 
  Check, 
  Calendar,
  Layers,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  AlertCircle,
  Settings2,
  Edit2,
  Trash2,
  CheckSquare,
  Square,
  ArrowDownCircle,
  Sliders,
  Palette
} from 'lucide-react';

const ShiftRoster = () => {
  const { user } = useAuth();

  // State
  const [rosterList, setRosterList] = useState([]);
  const [shiftTypes, setShiftTypes] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  // Date range state (Current Week by default)
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [selectedDept, setSelectedDept] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  // Multi-Selection for Bulk Actions
  const [selectedEmpIds, setSelectedEmpIds] = useState([]);
  const [selectedDates, setSelectedDates] = useState([]);

  // Shift Types Management Drawer
  const [showShiftTypesDrawer, setShowShiftTypesDrawer] = useState(false);
  const [editingShiftType, setEditingShiftType] = useState(null);
  const [shiftTypeName, setShiftTypeName] = useState('');
  const [shiftTypeCode, setShiftTypeCode] = useState('');
  const [shiftTypeStart, setShiftTypeStart] = useState('09:00');
  const [shiftTypeEnd, setShiftTypeEnd] = useState('17:30');
  const [shiftTypeColor, setShiftTypeColor] = useState('#3b82f6');
  const [shiftTypeIsNight, setShiftTypeIsNight] = useState(false);
  const [shiftTypeIsOff, setShiftTypeIsOff] = useState(false);
  const [shiftTypeBreakHours, setShiftTypeBreakHours] = useState(0.5);
  const [savingShiftType, setSavingShiftType] = useState(false);

  // Assign Shift Drawer (One-by-One and Bulk)
  const [showAssignDrawer, setShowAssignDrawer] = useState(false);
  const [assignEmpIds, setAssignEmpIds] = useState([]);
  const [assignDates, setAssignDates] = useState([]);
  const [assignShiftCode, setAssignShiftCode] = useState('GENERAL');
  const [assignNotes, setAssignNotes] = useState('');
  const [savingShift, setSavingShift] = useState(false);

  // Quick In-Cell Popover State
  const [activeCellPopover, setActiveCellPopover] = useState(null); // { empId, dateStr, x, y }

  // Auto-Generate Roster Drawer
  const [showAutoDrawer, setShowAutoDrawer] = useState(false);
  const [autoStart, setAutoStart] = useState('');
  const [autoEnd, setAutoEnd] = useState('');
  const [autoDept, setAutoDept] = useState('');
  const [autoShift, setAutoShift] = useState('GENERAL');
  const [autoPattern, setAutoPattern] = useState('STANDARD');
  const [generatingRoster, setGeneratingRoster] = useState(false);

  // Initialize dates to current week
  useEffect(() => {
    const curr = new Date();
    const day = curr.getDay();
    const diff = curr.getDate() - day + (day === 0 ? -6 : 1); // adjust when day is sunday
    const firstDay = new Date(curr.setDate(diff));
    const lastDay = new Date(firstDay);
    lastDay.setDate(firstDay.getDate() + 6);

    const sStr = firstDay.toISOString().slice(0, 10);
    const eStr = lastDay.toISOString().slice(0, 10);
    setStartDate(sStr);
    setEndDate(eStr);
    setAutoStart(sStr);
    setAutoEnd(eStr);
  }, []);

  // Fetch Shift Types
  const fetchShiftTypes = async () => {
    try {
      const res = await api.get('/roster/shift-types/');
      if (res.ok) {
        const types = await res.json();
        setShiftTypes(types);
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Fetch Selectors
  useEffect(() => {
    const loadSelectors = async () => {
      try {
        const [empRes, deptRes] = await Promise.all([
          api.get('/users/'),
          api.get('/departments/')
        ]);
        if (empRes.ok) {
          const emps = await empRes.json();
          setEmployees(Array.isArray(emps) ? emps : (emps.results || []));
        }
        if (deptRes.ok) {
          const depts = await deptRes.json();
          setDepartments(Array.isArray(depts) ? depts : (depts.results || []));
        }
      } catch (err) {
        console.error(err);
      }
    };
    loadSelectors();
    fetchShiftTypes();
  }, []);

  // Fetch Rosters
  const fetchRosters = async () => {
    if (!startDate || !endDate) return;
    setLoading(true);
    try {
      const params = new URLSearchParams({
        date_from: startDate,
        date_to: endDate
      });
      if (selectedDept) params.append('department', selectedDept);

      const res = await api.get(`/roster/?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setRosterList(data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRosters();
  }, [startDate, endDate, selectedDept]);

  // Generate Date Columns array
  const getDateRangeDays = () => {
    if (!startDate || !endDate) return [];
    const list = [];
    let cur = new Date(startDate);
    const stop = new Date(endDate);
    while (cur <= stop) {
      list.push(new Date(cur).toISOString().slice(0, 10));
      cur.setDate(cur.getDate() + 1);
    }
    return list;
  };

  const daysList = getDateRangeDays();

  // Create Matrix map: employee_id -> date -> roster record
  const rosterMatrix = {};
  rosterList.forEach(r => {
    if (!rosterMatrix[r.employee_id]) {
      rosterMatrix[r.employee_id] = {};
    }
    rosterMatrix[r.employee_id][r.date] = r;
  });

  // Shift Types Lookup Map
  const shiftMap = {};
  shiftTypes.forEach(t => {
    shiftMap[t.code] = t;
  });

  // Filtered employees
  const filteredEmployees = employees.filter(e => {
    const matchesSearch = searchQuery === '' || 
      e.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      e.employee_code.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesDept = selectedDept === '' || String(e.department) === String(selectedDept) || String(e.department_id) === String(selectedDept);
    return matchesSearch && matchesDept && e.is_active;
  });

  // Quick In-Cell Click Handler
  const handleCellClick = (emp, dStr, e) => {
    e.stopPropagation();
    const existing = rosterMatrix[emp.id]?.[dStr];
    setAssignEmpIds([emp.id]);
    setAssignDates([dStr]);
    setAssignShiftCode(existing?.shift_type || (shiftTypes[0]?.code || 'GENERAL'));
    setAssignNotes(existing?.notes || '');
    setShowAssignDrawer(true);
  };

  // Instant Quick-Assign from In-Cell Popover
  const handleInstantCellAssign = async (empId, dateStr, shiftCode) => {
    setActiveCellPopover(null);
    try {
      const res = await api.post('/roster/', {
        employee_ids: [empId],
        dates: [dateStr],
        shift_type: shiftCode
      });
      if (res.ok) {
        fetchRosters();
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Row Shortcut: Assign Entire Week for One Employee
  const handleAssignEntireRow = (emp) => {
    setAssignEmpIds([emp.id]);
    setAssignDates(daysList);
    setAssignShiftCode('GENERAL');
    setAssignNotes(`Full week assignment for ${emp.full_name}`);
    setShowAssignDrawer(true);
  };

  // Column Shortcut: Assign Entire Day for All Filtered Employees
  const handleAssignEntireColumn = (dStr) => {
    setAssignEmpIds(filteredEmployees.map(e => e.id));
    setAssignDates([dStr]);
    setAssignShiftCode('GENERAL');
    setAssignNotes(`Day assignment for ${dStr}`);
    setShowAssignDrawer(true);
  };

  // Multi-Select Employee Toggles
  const toggleSelectEmployee = (empId) => {
    setSelectedEmpIds(prev => 
      prev.includes(empId) ? prev.filter(id => id !== empId) : [...prev, empId]
    );
  };

  const selectAllFilteredEmployees = () => {
    if (selectedEmpIds.length === filteredEmployees.length) {
      setSelectedEmpIds([]);
    } else {
      setSelectedEmpIds(filteredEmployees.map(e => e.id));
    }
  };

  // Multi-Select Date Toggles
  const toggleSelectDate = (dStr) => {
    setSelectedDates(prev => 
      prev.includes(dStr) ? prev.filter(d => d !== dStr) : [...prev, dStr]
    );
  };

  const selectAllDays = () => {
    if (selectedDates.length === daysList.length) {
      setSelectedDates([]);
    } else {
      setSelectedDates(daysList);
    }
  };

  // Trigger Bulk Assign for Selected Employees & Selected Dates
  const handleOpenBulkAssign = () => {
    const targetEmps = selectedEmpIds.length > 0 ? selectedEmpIds : filteredEmployees.map(e => e.id);
    const targetDates = selectedDates.length > 0 ? selectedDates : daysList;
    setAssignEmpIds(targetEmps);
    setAssignDates(targetDates);
    setAssignShiftCode(shiftTypes[0]?.code || 'GENERAL');
    setAssignNotes('');
    setShowAssignDrawer(true);
  };

  // Save Shift Assignment (One-by-one or Bulk)
  const handleSaveShift = async (e) => {
    e.preventDefault();
    setSavingShift(true);
    try {
      const res = await api.post('/roster/', {
        employee_ids: assignEmpIds,
        dates: assignDates,
        shift_type: assignShiftCode,
        notes: assignNotes
      });
      if (res.ok) {
        setFeedback({ type: 'success', message: `Saved shift assignments for ${assignEmpIds.length} employee(s) across ${assignDates.length} day(s).` });
        setShowAssignDrawer(false);
        fetchRosters();
      } else {
        const err = await res.json();
        setFeedback({ type: 'danger', message: err.error || 'Failed to save shift.' });
      }
    } catch (err) {
      setFeedback({ type: 'danger', message: 'Error saving shift.' });
    } finally {
      setSavingShift(false);
    }
  };

  // Shift Types CRUD Handlers
  const handleOpenNewShiftType = () => {
    setEditingShiftType(null);
    setShiftTypeName('');
    setShiftTypeCode('');
    setShiftTypeStart('09:00');
    setShiftTypeEnd('17:30');
    setShiftTypeColor('#3b82f6');
    setShiftTypeIsNight(false);
    setShiftTypeIsOff(false);
    setShiftTypeBreakHours(0.5);
    setShowShiftTypesDrawer(true);
  };

  const handleEditShiftType = (t) => {
    setEditingShiftType(t);
    setShiftTypeName(t.name);
    setShiftTypeCode(t.code);
    setShiftTypeStart(t.start_time);
    setShiftTypeEnd(t.end_time);
    setShiftTypeColor(t.color);
    setShiftTypeIsNight(t.is_night_shift);
    setShiftTypeIsOff(t.is_off_day);
    setShiftTypeBreakHours(t.break_duration_hours);
    setShowShiftTypesDrawer(true);
  };

  const handleSaveShiftType = async (e) => {
    e.preventDefault();
    setSavingShiftType(true);
    try {
      const payload = {
        name: shiftTypeName,
        code: shiftTypeCode || shiftTypeName.toUpperCase().replace(/\s+/g, '_'),
        start_time: shiftTypeStart,
        end_time: shiftTypeEnd,
        color: shiftTypeColor,
        is_night_shift: shiftTypeIsNight,
        is_off_day: shiftTypeIsOff,
        break_duration_hours: shiftTypeBreakHours
      };

      let res;
      if (editingShiftType) {
        res = await api.put(`/roster/shift-types/${editingShiftType.id}/`, payload);
      } else {
        res = await api.post('/roster/shift-types/', payload);
      }

      if (res.ok) {
        setFeedback({ type: 'success', message: `Shift type "${shiftTypeName}" saved successfully!` });
        setShowShiftTypesDrawer(false);
        fetchShiftTypes();
        fetchRosters();
      } else {
        const err = await res.json();
        setFeedback({ type: 'danger', message: err.error || 'Failed to save shift type.' });
      }
    } catch (err) {
      setFeedback({ type: 'danger', message: 'Error communicating with server.' });
    } finally {
      setSavingShiftType(false);
    }
  };

  const handleDeleteShiftType = async (id, name) => {
    if (!window.confirm(`Are you sure you want to delete shift type "${name}"?`)) return;
    try {
      const res = await api.delete(`/roster/shift-types/${id}/`);
      if (res.ok || res.status === 204) {
        setFeedback({ type: 'success', message: `Deleted shift type "${name}".` });
        fetchShiftTypes();
        fetchRosters();
      }
    } catch (err) {
      setFeedback({ type: 'danger', message: 'Failed to delete shift type.' });
    }
  };

  // Auto-Generate Submit
  const handleAutoGenerate = async (e) => {
    e.preventDefault();
    setGeneratingRoster(true);
    try {
      const res = await api.post('/roster/auto-generate/', {
        start_date: autoStart,
        end_date: autoEnd,
        department: autoDept ? parseInt(autoDept) : null,
        default_shift: autoShift,
        pattern: autoPattern
      });
      if (res.ok) {
        const data = await res.json();
        setFeedback({ type: 'success', message: data.message });
        setShowAutoDrawer(false);
        setStartDate(autoStart);
        setEndDate(autoEnd);
        fetchRosters();
      } else {
        const err = await res.json();
        setFeedback({ type: 'danger', message: err.error || 'Failed to generate roster.' });
      }
    } catch (err) {
      setFeedback({ type: 'danger', message: 'Error communicating with server.' });
    } finally {
      setGeneratingRoster(false);
    }
  };

  return (
    <div>
      {/* Page Header */}
      <div className="page-header no-print">
        <div className="page-title-group">
          <h2 className="page-title">📅 Enterprise Shift Roster & Scheduling Studio</h2>
          <p className="page-subtitle">Configure custom shift types, assign shifts one-by-one or in bulk, and auto-generate organizational shift schedules.</p>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
          {user?.role === 'ADMIN' && (
            <button className="btn btn-secondary" onClick={handleOpenNewShiftType} title="Create and customize shift types">
              <Settings2 size={16} />
              <span>Shift Types Manager ({shiftTypes.length})</span>
            </button>
          )}
          <button className="btn btn-secondary" onClick={() => setShowAutoDrawer(true)}>
            <Sparkles size={16} />
            <span>Auto-Schedule Roster</span>
          </button>
          <button className="btn btn-primary" onClick={handleOpenBulkAssign}>
            <Plus size={16} />
            <span>
              {selectedEmpIds.length > 0 || selectedDates.length > 0 
                ? `Bulk Assign (${selectedEmpIds.length || filteredEmployees.length} emps, ${selectedDates.length || daysList.length} days)` 
                : 'Bulk Assign Shifts'}
            </span>
          </button>
        </div>
      </div>

      {feedback.message && (
        <div className={`alert-box alert-${feedback.type} no-print`}>{feedback.message}</div>
      )}

      {/* SHIFT TYPES CHIPS / LEGEND BAR */}
      <div className="card no-print" style={{ padding: '0.85rem 1rem', marginBottom: '1.25rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Sliders size={16} style={{ color: 'var(--primary)' }} />
            <strong style={{ fontSize: '0.82rem', color: 'var(--text-main)' }}>Active Shift Types:</strong>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
            {shiftTypes.map(t => (
              <div 
                key={t.id}
                style={{ 
                  display: 'flex', 
                  alignItems: 'center', 
                  gap: '0.4rem', 
                  padding: '0.3rem 0.65rem', 
                  borderRadius: '20px', 
                  background: t.bg_color || `${t.color}22`, 
                  border: `1px solid ${t.color}55`,
                  color: t.color,
                  fontSize: '0.75rem',
                  fontWeight: 700
                }}
              >
                <span>{t.name}</span>
                <span style={{ fontSize: '0.68rem', opacity: 0.85 }}>({t.start_time}-{t.end_time})</span>
                {user?.role === 'ADMIN' && (
                  <button 
                    type="button" 
                    onClick={() => handleEditShiftType(t)}
                    style={{ background: 'none', border: 'none', color: t.color, cursor: 'pointer', padding: 0, display: 'flex', opacity: 0.8 }}
                    title={`Edit ${t.name}`}
                  >
                    <Edit2 size={11} />
                  </button>
                )}
              </div>
            ))}
            {user?.role === 'ADMIN' && (
              <button 
                type="button" 
                className="btn btn-secondary" 
                style={{ padding: '0.2rem 0.5rem', fontSize: '0.72rem', borderRadius: '15px' }}
                onClick={handleOpenNewShiftType}
              >
                + Add Shift Type
              </button>
            )}
          </div>
        </div>
      </div>

      {/* FILTER & SELECTION TOOLBAR */}
      <div className="filter-panel no-print">
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label">Date From</label>
          <input type="date" className="form-input" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
        </div>

        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label">Date To</label>
          <input type="date" className="form-input" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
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

        <div className="form-group" style={{ marginBottom: 0, flex: 1, minWidth: '180px' }}>
          <label className="form-label">Search Employee</label>
          <input 
            type="text" 
            className="form-input" 
            placeholder="Search name or employee code..." 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <button className="btn btn-primary" onClick={fetchRosters}>
          <Search size={16} />
          <span>Apply</span>
        </button>
      </div>

      {/* MULTI-SELECT ACTION BAR */}
      {(selectedEmpIds.length > 0 || selectedDates.length > 0) && (
        <div className="card no-print" style={{ background: 'rgba(79, 70, 229, 0.1)', border: '1px solid var(--primary)', padding: '0.75rem 1rem', marginBottom: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', fontSize: '0.85rem' }}>
            <span style={{ fontWeight: 700, color: 'var(--primary)' }}>Multi-Select Active:</span>
            <span><strong>{selectedEmpIds.length}</strong> employees selected</span>
            <span>•</span>
            <span><strong>{selectedDates.length}</strong> date columns selected</span>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button 
              type="button" 
              className="btn btn-primary" 
              style={{ padding: '0.3rem 0.75rem', fontSize: '0.8rem' }}
              onClick={handleOpenBulkAssign}
            >
              Assign Shifts to Selection
            </button>
            <button 
              type="button" 
              className="btn btn-secondary" 
              style={{ padding: '0.3rem 0.6rem', fontSize: '0.8rem' }}
              onClick={() => { setSelectedEmpIds([]); setSelectedDates([]); }}
            >
              Clear Selection
            </button>
          </div>
        </div>
      )}

      {/* ROSTER MATRIX TABLE CARD */}
      <div className="card">
        {loading ? (
          <div style={{ textAlign: 'center', padding: '3rem' }}>
            <div className="loader-spinner" style={{ margin: '0 auto' }}></div>
            <p style={{ marginTop: '1rem', color: 'var(--text-muted)' }}>Loading shift schedule matrix...</p>
          </div>
        ) : filteredEmployees.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>
            <CalendarDays size={40} style={{ opacity: 0.3, marginBottom: '0.75rem' }} />
            <p>No employees match the selected department or search filter.</p>
          </div>
        ) : (
          <div className="table-container">
            <table className="org-table" style={{ fontSize: '0.8rem' }}>
              <thead>
                <tr>
                  <th style={{ width: '36px', textAlign: 'center' }}>
                    <input 
                      type="checkbox" 
                      checked={selectedEmpIds.length === filteredEmployees.length && filteredEmployees.length > 0}
                      onChange={selectAllFilteredEmployees}
                      title="Select / Deselect all employees"
                    />
                  </th>
                  <th style={{ minWidth: '180px' }}>Employee</th>
                  <th style={{ minWidth: '100px' }}>Schedule</th>
                  <th style={{ width: '80px', textAlign: 'center' }}>Action</th>
                  {daysList.map(dStr => {
                    const d = new Date(dStr);
                    const dayName = d.toLocaleDateString('en-US', { weekday: 'short' });
                    const isSun = d.getDay() === 0;
                    const isDateSelected = selectedDates.includes(dStr);

                    return (
                      <th 
                        key={dStr} 
                        style={{ 
                          textAlign: 'center', 
                          minWidth: '105px', 
                          background: isDateSelected ? 'rgba(79, 70, 229, 0.2)' : (isSun ? 'rgba(239, 68, 68, 0.08)' : 'inherit'),
                          borderBottom: isDateSelected ? '2px solid var(--primary)' : 'inherit'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.3rem' }}>
                          <input 
                            type="checkbox" 
                            checked={isDateSelected} 
                            onChange={() => toggleSelectDate(dStr)} 
                            title={`Select all rows for ${dStr}`}
                          />
                          <span style={{ fontWeight: 700 }}>{dayName}</span>
                        </div>
                        <div style={{ fontSize: '0.7rem', fontWeight: 'normal', color: 'var(--text-muted)' }}>{dStr.slice(5)}</div>
                        <button 
                          type="button" 
                          onClick={() => handleAssignEntireColumn(dStr)}
                          style={{ background: 'none', border: 'none', color: 'var(--primary)', cursor: 'pointer', fontSize: '0.68rem', padding: '1px 0', display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', gap: '2px' }}
                          title={`Assign shift to all visible employees on ${dStr}`}
                        >
                          <ArrowDownCircle size={10} />
                          <span>Fill Day</span>
                        </button>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {filteredEmployees.map((emp) => {
                  const isEmpSelected = selectedEmpIds.includes(emp.id);

                  return (
                    <tr key={emp.id} style={{ background: isEmpSelected ? 'rgba(79, 70, 229, 0.06)' : 'inherit' }}>
                      <td style={{ textAlign: 'center' }}>
                        <input 
                          type="checkbox" 
                          checked={isEmpSelected} 
                          onChange={() => toggleSelectEmployee(emp.id)} 
                        />
                      </td>
                      <td>
                        <strong>{emp.full_name}</strong>
                        <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{emp.employee_code} • {emp.department_name || 'General'}</div>
                      </td>
                      <td>
                        {emp.staff_type === 'FACTORY' ? (
                          <span className="badge" style={{ background: 'rgba(245, 158, 11, 0.15)', color: '#f59e0b', fontSize: '0.68rem' }}>
                            🏭 Factory
                          </span>
                        ) : (
                          <span className="badge" style={{ background: 'rgba(59, 130, 246, 0.15)', color: '#3b82f6', fontSize: '0.68rem' }}>
                            🏢 Office
                          </span>
                        )}
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <button 
                          type="button" 
                          className="btn btn-secondary" 
                          style={{ padding: '0.18rem 0.45rem', fontSize: '0.68rem', whiteSpace: 'nowrap' }}
                          onClick={() => handleAssignEntireRow(emp)}
                          title={`Assign shift for entire week to ${emp.full_name}`}
                        >
                          Assign Week
                        </button>
                      </td>
                      {daysList.map(dStr => {
                        const roster = rosterMatrix[emp.id]?.[dStr];
                        const code = roster?.shift_type || 'GENERAL';
                        const typeObj = shiftMap[code] || {
                          name: code,
                          color: '#3b82f6',
                          bg_color: 'rgba(59, 130, 246, 0.12)',
                          start_time: '09:00',
                          end_time: '17:30'
                        };

                        return (
                          <td 
                            key={dStr} 
                            style={{ textAlign: 'center', padding: '0.35rem', cursor: 'pointer' }}
                            onClick={(e) => handleCellClick(emp, dStr, e)}
                            title={`${emp.full_name} on ${dStr}: ${typeObj.name} (${typeObj.start_time}-${typeObj.end_time}). Click to modify.`}
                          >
                            <div 
                              style={{ 
                                padding: '0.3rem 0.4rem', 
                                borderRadius: '6px', 
                                background: typeObj.bg_color || `${typeObj.color}22`, 
                                color: typeObj.color, 
                                fontWeight: 700,
                                fontSize: '0.72rem',
                                border: `1px solid ${typeObj.color}55`,
                                transition: 'all 0.15s ease'
                              }}
                            >
                              <div>{typeObj.name}</div>
                              {typeObj.start_time && typeObj.end_time && typeObj.start_time !== '00:00' && (
                                <div style={{ fontSize: '0.65rem', opacity: 0.8, fontWeight: 'normal' }}>
                                  {typeObj.start_time}-{typeObj.end_time}
                                </div>
                              )}
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ASSIGN SHIFTS SLIDE DRAWER (ONE-BY-ONE AND BULK) */}
      <SlideDrawer
        isOpen={showAssignDrawer}
        onClose={() => setShowAssignDrawer(false)}
        title="Assign Shift Schedule"
        subtitle={`Assigning shift to ${assignEmpIds.length} employee(s) across ${assignDates.length} date(s).`}
        maxWidth="520px"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setShowAssignDrawer(false)}>Cancel</button>
            <button type="button" className="btn btn-primary" onClick={handleSaveShift} disabled={savingShift}>
              {savingShift ? 'Saving...' : 'Apply Shift Assignment'}
            </button>
          </>
        }
      >
        <form onSubmit={handleSaveShift}>
          <div className="form-group">
            <label className="form-label">Choose Shift Type *</label>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {shiftTypes.map(t => (
                <label 
                  key={t.id} 
                  style={{ 
                    display: 'flex', 
                    alignItems: 'center', 
                    justifyContent: 'space-between',
                    padding: '0.6rem 0.85rem', 
                    borderRadius: '8px', 
                    background: assignShiftCode === t.code ? (t.bg_color || `${t.color}22`) : 'rgba(255,255,255,0.02)',
                    border: `1.5px solid ${assignShiftCode === t.code ? t.color : 'var(--border-color)'}`,
                    cursor: 'pointer',
                    fontSize: '0.85rem',
                    color: assignShiftCode === t.code ? t.color : 'var(--text-main)',
                    fontWeight: assignShiftCode === t.code ? 700 : 'normal'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                    <input 
                      type="radio" 
                      name="assign_shift_type" 
                      value={t.code} 
                      checked={assignShiftCode === t.code} 
                      onChange={() => setAssignShiftCode(t.code)} 
                    />
                    <span>{t.name}</span>
                  </div>
                  <span style={{ fontSize: '0.75rem', opacity: 0.85 }}>
                    {t.is_off_day ? 'Weekly Off' : `${t.start_time} - ${t.end_time}`}
                  </span>
                </label>
              ))}
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Assignment Reason / Notes</label>
            <input 
              type="text" 
              className="form-input" 
              placeholder="e.g. Plant production line rotation" 
              value={assignNotes} 
              onChange={(e) => setAssignNotes(e.target.value)} 
            />
          </div>

          <div style={{ padding: '0.75rem', background: 'rgba(255,255,255,0.03)', borderRadius: '6px', border: '1px solid var(--border-color)', fontSize: '0.78rem', lineHeight: 1.5 }}>
            <div>Target Employees: <strong>{assignEmpIds.length} employee(s)</strong></div>
            <div>Target Dates: <strong>{assignDates.join(', ') || 'None'}</strong></div>
          </div>
        </form>
      </SlideDrawer>

      {/* SHIFT TYPES MANAGEMENT DRAWER (CREATE & EDIT) */}
      <SlideDrawer
        isOpen={showShiftTypesDrawer}
        onClose={() => setShowShiftTypesDrawer(false)}
        title={editingShiftType ? `Edit Shift Type: ${editingShiftType.name}` : "Create Custom Shift Type"}
        subtitle="Define operational start/end timings, break durations, color badges, and night differentials."
        maxWidth="540px"
        footer={
          <>
            {editingShiftType && (
              <button 
                type="button" 
                className="btn btn-danger" 
                onClick={() => handleDeleteShiftType(editingShiftType.id, editingShiftType.name)}
                style={{ marginRight: 'auto' }}
              >
                Delete
              </button>
            )}
            <button type="button" className="btn btn-secondary" onClick={() => setShowShiftTypesDrawer(false)}>Cancel</button>
            <button type="button" className="btn btn-primary" onClick={handleSaveShiftType} disabled={savingShiftType}>
              {savingShiftType ? 'Saving...' : 'Save Shift Type'}
            </button>
          </>
        }
      >
        <form onSubmit={handleSaveShiftType}>
          <div className="form-group">
            <label className="form-label">Shift Name *</label>
            <input 
              type="text" 
              className="form-input" 
              placeholder="e.g. Morning Shift A or Early Shift" 
              value={shiftTypeName} 
              onChange={(e) => setShiftTypeName(e.target.value)} 
              required 
            />
          </div>

          <div className="form-group">
            <label className="form-label">Shift Code *</label>
            <input 
              type="text" 
              className="form-input" 
              placeholder="e.g. MORNING_A" 
              value={shiftTypeCode} 
              onChange={(e) => setShiftTypeCode(e.target.value.toUpperCase())} 
              required 
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div className="form-group">
              <label className="form-label">Start Time (HH:MM) *</label>
              <input 
                type="time" 
                className="form-input" 
                value={shiftTypeStart} 
                onChange={(e) => setShiftTypeStart(e.target.value)} 
                required 
              />
            </div>

            <div className="form-group">
              <label className="form-label">End Time (HH:MM) *</label>
              <input 
                type="time" 
                className="form-input" 
                value={shiftTypeEnd} 
                onChange={(e) => setShiftTypeEnd(e.target.value)} 
                required 
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div className="form-group">
              <label className="form-label">Badge Color</label>
              <input 
                type="color" 
                className="form-input" 
                style={{ height: '40px', padding: '2px' }}
                value={shiftTypeColor} 
                onChange={(e) => setShiftTypeColor(e.target.value)} 
              />
            </div>

            <div className="form-group">
              <label className="form-label">Break Duration (Hours)</label>
              <input 
                type="number" 
                step="0.25" 
                min="0" 
                max="4" 
                className="form-input" 
                value={shiftTypeBreakHours} 
                onChange={(e) => setShiftTypeBreakHours(parseFloat(e.target.value) || 0)} 
              />
            </div>
          </div>

          <div className="form-group" style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontSize: '0.85rem' }}>
              <input 
                type="checkbox" 
                checked={shiftTypeIsNight} 
                onChange={(e) => setShiftTypeIsNight(e.target.checked)} 
              />
              <span>🌙 Is Night Shift (Qualifies for night differential pay)</span>
            </label>

            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontSize: '0.85rem' }}>
              <input 
                type="checkbox" 
                checked={shiftTypeIsOff} 
                onChange={(e) => setShiftTypeIsOff(e.target.checked)} 
              />
              <span>🏖️ Is Weekly Off / Rest Day</span>
            </label>
          </div>
        </form>
      </SlideDrawer>

      {/* AUTO-GENERATE ROSTER DRAWER */}
      <SlideDrawer
        isOpen={showAutoDrawer}
        onClose={() => setShowAutoDrawer(false)}
        title="1-Click Auto-Schedule Team Roster"
        subtitle="Applies standard schedule policies (Office: Mon-Fri General, Sat-Sun Off; Factory: Mon-Sat, Sun Off; or 3-Shift Rotational)."
        maxWidth="540px"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setShowAutoDrawer(false)}>Cancel</button>
            <button type="button" className="btn btn-primary" onClick={handleAutoGenerate} disabled={generatingRoster}>
              {generatingRoster ? 'Generating Schedule...' : 'Run Auto-Scheduling'}
            </button>
          </>
        }
      >
        <form onSubmit={handleAutoGenerate}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div className="form-group">
              <label className="form-label">Period Start Date *</label>
              <input type="date" className="form-input" value={autoStart} onChange={(e) => setAutoStart(e.target.value)} required />
            </div>
            <div className="form-group">
              <label className="form-label">Period End Date *</label>
              <input type="date" className="form-input" value={autoEnd} onChange={(e) => setAutoEnd(e.target.value)} required />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Scope Department</label>
            <select className="form-select" value={autoDept} onChange={(e) => setAutoDept(e.target.value)}>
              <option value="">All Departments</option>
              {departments.map(d => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label className="form-label">Scheduling Pattern Mode</label>
            <select className="form-select" value={autoPattern} onChange={(e) => setAutoPattern(e.target.value)}>
              <option value="STANDARD">🏢 Standard Fixed Schedule (Office: Mon-Fri, Factory: Mon-Sat)</option>
              <option value="ROTATING_3_SHIFTS">🔄 3-Shift Rotating Schedule (Morning ➔ Evening ➔ Night Weekly Cycle)</option>
            </select>
          </div>

          {autoPattern === 'STANDARD' && (
            <div className="form-group">
              <label className="form-label">Default Base Shift</label>
              <select className="form-select" value={autoShift} onChange={(e) => setAutoShift(e.target.value)}>
                {shiftTypes.map(t => (
                  <option key={t.id} value={t.code}>{t.name} ({t.start_time} - {t.end_time})</option>
                ))}
              </select>
            </div>
          )}
        </form>
      </SlideDrawer>
    </div>
  );
};

export default ShiftRoster;
