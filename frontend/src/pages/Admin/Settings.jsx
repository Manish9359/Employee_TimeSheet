import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { useCompany, extractDominantColors, updateFavicon } from '../../context/CompanyContext';
import { 
  Building2, 
  Settings, 
  Save, 
  AlertCircle, 
  Image, 
  FileText, 
  MapPin, 
  Phone, 
  Mail, 
  Globe, 
  ShieldCheck, 
  FileSpreadsheet,
  CheckCircle2,
  Sliders,
  Clock,
  Palette,
  Sparkles,
  RefreshCw
} from 'lucide-react';

const PRESET_PALETTES = [
  { name: '🔴 ChemDist / Crimson Red', primary: '#d9232a', secondary: '#1e3a8a' },
  { name: '🔵 Enterprise Royal Blue', primary: '#2563eb', secondary: '#06b6d4' },
  { name: '🟣 Modern Indigo Theme', primary: '#4f46e5', secondary: '#ec4899' },
  { name: '🟢 Emerald / Clean Tech', primary: '#059669', secondary: '#10b981' },
  { name: '🟠 Industrial Energy', primary: '#ea580c', secondary: '#f59e0b' },
  { name: '⚫ Modern Slate & Steel', primary: '#334155', secondary: '#64748b' },
];

const SystemSettingsControl = () => {
  const { refreshCompany, applyTheme } = useCompany();
  const [activeTab, setActiveTab] = useState('branding'); // 'branding' or 'policy'
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  // 1. Company Identity & Branding Fields
  const [portalTitle, setPortalTitle] = useState('TimeSheet Portal');
  const [companyName, setCompanyName] = useState('TimeSheet Enterprise');
  const [companyTagline, setCompanyTagline] = useState('');
  const [companyLogoUrl, setCompanyLogoUrl] = useState('');
  const [companyFaviconUrl, setCompanyFaviconUrl] = useState('');
  const [primaryColor, setPrimaryColor] = useState('#4f46e5');
  const [secondaryColor, setSecondaryColor] = useState('#06b6d4');

  // 2. Company Address & Contact Information
  const [addressLine1, setAddressLine1] = useState('');
  const [addressLine2, setAddressLine2] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [pincode, setPincode] = useState('');
  const [country, setCountry] = useState('India');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [website, setWebsite] = useState('');

  // 3. Statutory Identifiers & User Defined Standard Fields
  const [taxId, setTaxId] = useState('');
  const [regNumber, setRegNumber] = useState('');
  const [customField1Label, setCustomField1Label] = useState('Plant / Branch Code');
  const [customField1Value, setCustomField1Value] = useState('');
  const [customField2Label, setCustomField2Label] = useState('Quality System Standard');
  const [customField2Value, setCustomField2Value] = useState('');

  // 4. Report Customization
  const [reportHeader, setReportHeader] = useState('Official Timesheet & Utilization Record');
  const [reportFooter, setReportFooter] = useState('This is a computer-generated official document. Certified for organizational payroll and client project billing.');
  const [reportSignoff, setReportSignoff] = useState('Department Head / Authorized Signatory');

  // 5. Timesheet Submission & System Policy Settings
  const [deadlineOffset, setDeadlineOffset] = useState(1);
  const [deadlineTime, setDeadlineTime] = useState('12:00');
  const [hourThreshold, setHourThreshold] = useState(12.0);
  const [isDeadlineEnabled, setIsDeadlineEnabled] = useState(true);
  const [workingDays, setWorkingDays] = useState({
    1: true, 2: true, 3: true, 4: true, 5: true, 6: false, 7: false
  });

  const loadSettings = async () => {
    setLoading(true);
    try {
      const res = await api.get('/settings/current/');
      if (res.ok) {
        const data = await res.json();
        setPortalTitle(data.portal_title || 'TimeSheet Portal');
        setCompanyName(data.company_name || 'TimeSheet Enterprise');
        setCompanyTagline(data.company_tagline || '');
        setCompanyLogoUrl(data.company_logo_url || '');
        setCompanyFaviconUrl(data.company_favicon_url || '');
        setPrimaryColor(data.primary_color || '#4f46e5');
        setSecondaryColor(data.secondary_color || '#06b6d4');

        setAddressLine1(data.company_address_line1 || '');
        setAddressLine2(data.company_address_line2 || '');
        setCity(data.company_city || '');
        setState(data.company_state || '');
        setPincode(data.company_pincode || '');
        setCountry(data.company_country || 'India');
        setPhone(data.company_phone || '');
        setEmail(data.company_email || '');
        setWebsite(data.company_website || '');
        setTaxId(data.company_tax_id || '');
        setRegNumber(data.company_reg_number || '');
        setCustomField1Label(data.custom_field_1_label || 'Plant / Branch Code');
        setCustomField1Value(data.custom_field_1_value || '');
        setCustomField2Label(data.custom_field_2_label || 'Quality System Standard');
        setCustomField2Value(data.custom_field_2_value || '');
        setReportHeader(data.report_header_text || 'Official Timesheet & Utilization Record');
        setReportFooter(data.report_footer_text || '');
        setReportSignoff(data.report_signoff_designation || 'Department Head / Authorized Signatory');

        setDeadlineOffset(data.deadline_offset_days || 1);
        setDeadlineTime((data.deadline_time || '12:00:00').substring(0, 5));
        setHourThreshold(parseFloat(data.daily_hour_threshold || 12.0));
        setIsDeadlineEnabled(data.is_deadline_enabled ?? true);

        if (data.working_days_mask) {
          const mask = data.working_days_mask.split(',').map(Number);
          const wDays = { 1: false, 2: false, 3: false, 4: false, 5: false, 6: false, 7: false };
          mask.forEach(day => {
            if (wDays.hasOwnProperty(day)) wDays[day] = true;
          });
          setWorkingDays(wDays);
        }

        if (data.primary_color) {
          applyTheme(data.primary_color, data.secondary_color || '#06b6d4');
        }
      }
    } catch (err) {
      setFeedback({ type: 'danger', message: 'Failed to connect to configuration server.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const handleLogoUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      setFeedback({ type: 'danger', message: 'Logo file exceeds 2MB limit. Please upload a smaller image.' });
      return;
    }

    const reader = new FileReader();
    reader.onload = async (evt) => {
      const dataUri = evt.target.result;
      setCompanyLogoUrl(dataUri);
      
      // Auto extract brand colors from the uploaded logo image
      try {
        setExtracting(true);
        const { primary, secondary } = await extractDominantColors(dataUri);
        setPrimaryColor(primary);
        setSecondaryColor(secondary);
        applyTheme(primary, secondary);
        setFeedback({ 
          type: 'success', 
          message: `Logo uploaded! Auto-detected brand theme: ${primary}. Click Save All Settings to commit.` 
        });
      } catch (err) {
        setFeedback({ type: 'success', message: 'Logo uploaded. Click Save All Settings to commit.' });
      } finally {
        setExtracting(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleFaviconUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (file.size > 1 * 1024 * 1024) {
      setFeedback({ type: 'danger', message: 'Favicon file exceeds 1MB limit. Please upload a smaller icon (16x16, 32x32 or 64x64 recommended).' });
      return;
    }

    const reader = new FileReader();
    reader.onload = (evt) => {
      const dataUri = evt.target.result;
      setCompanyFaviconUrl(dataUri);
      updateFavicon(dataUri);
      setFeedback({ type: 'success', message: 'Favicon updated! Live browser tab icon refreshed. Click Save All Settings to commit.' });
    };
    reader.readAsDataURL(file);
  };

  const handleUseLogoAsFavicon = () => {
    if (!companyLogoUrl) {
      setFeedback({ type: 'warning', message: 'Please upload a company logo first.' });
      return;
    }
    setCompanyFaviconUrl(companyLogoUrl);
    updateFavicon(companyLogoUrl);
    setFeedback({ type: 'success', message: 'Applied company logo as browser tab favicon.' });
  };

  const handleResetFavicon = () => {
    setCompanyFaviconUrl('');
    updateFavicon('/favicon.ico');
    setFeedback({ type: 'success', message: 'Favicon reset to default.' });
  };

  // Trigger manual auto-extract from current logo
  const handleAutoExtract = async () => {
    if (!companyLogoUrl) {
      setFeedback({ type: 'warning', message: 'Please upload or specify a company logo first.' });
      return;
    }

    setExtracting(true);
    try {
      const { primary, secondary } = await extractDominantColors(companyLogoUrl);
      setPrimaryColor(primary);
      setSecondaryColor(secondary);
      applyTheme(primary, secondary);
      setFeedback({ type: 'success', message: `Extracted brand colors: Primary ${primary}, Accent ${secondary}.` });
    } catch (e) {
      setFeedback({ type: 'danger', message: 'Could not extract colors from logo.' });
    } finally {
      setExtracting(false);
    }
  };

  const handleSelectPalette = (p) => {
    setPrimaryColor(p.primary);
    setSecondaryColor(p.secondary);
    applyTheme(p.primary, p.secondary);
  };

  const handleColorChange = (newColor) => {
    setPrimaryColor(newColor);
    applyTheme(newColor, secondaryColor);
  };

  const handleSecondaryColorChange = (newColor) => {
    setSecondaryColor(newColor);
    applyTheme(primaryColor, newColor);
  };

  const handleDayToggle = (day) => {
    setWorkingDays(prev => ({
      ...prev,
      [day]: !prev[day]
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFeedback({ type: '', message: '' });

    const maskArray = [];
    for (let day = 1; day <= 7; day++) {
      if (workingDays[day]) maskArray.push(day);
    }

    const payload = {
      portal_title: portalTitle,
      company_name: companyName,
      company_tagline: companyTagline,
      company_logo_url: companyLogoUrl,
      company_favicon_url: companyFaviconUrl,
      primary_color: primaryColor,
      secondary_color: secondaryColor,
      company_address_line1: addressLine1,
      company_address_line2: addressLine2,
      company_city: city,
      company_state: state,
      company_pincode: pincode,
      company_country: country,
      company_phone: phone,
      company_email: email,
      company_website: website,
      company_tax_id: taxId,
      company_reg_number: regNumber,
      custom_field_1_label: customField1Label,
      custom_field_1_value: customField1Value,
      custom_field_2_label: customField2Label,
      custom_field_2_value: customField2Value,
      report_header_text: reportHeader,
      report_footer_text: reportFooter,
      report_signoff_designation: reportSignoff,
      deadline_offset_days: deadlineOffset,
      deadline_time: deadlineTime + ':00',
      daily_hour_threshold: hourThreshold,
      working_days_mask: maskArray.join(','),
      is_deadline_enabled: isDeadlineEnabled
    };

    try {
      const res = await api.put('/settings/current/', payload);
      if (res.ok) {
        setFeedback({ type: 'success', message: 'Organization branding, theme colors, and standard configurations saved successfully.' });
        applyTheme(primaryColor, secondaryColor);
        refreshCompany();
      } else {
        const err = await res.json();
        setFeedback({ type: 'danger', message: err.detail || 'Failed to save configurations.' });
      }
    } catch (err) {
      setFeedback({ type: 'danger', message: 'Network error while saving settings.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="dashboard-container">
      <div className="page-header">
        <div className="page-title-group">
          <h2 className="page-title">System & Company Configurations</h2>
          <p className="page-subtitle">Customize organizational identity, brand colors, logo, address, statutory IDs, report templates, and submission policies</p>
        </div>
        <button 
          className="btn btn-primary" 
          onClick={handleSave} 
          disabled={saving}
          style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
        >
          <Save size={16} />
          <span>{saving ? 'Saving Changes...' : 'Save All Settings'}</span>
        </button>
      </div>

      {feedback.message && (
        <div className={`alert-box alert-${feedback.type}`} style={{ marginBottom: '1.5rem' }}>
          {feedback.message}
        </div>
      )}

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1.5rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.75rem' }}>
        <button 
          className={`btn ${activeTab === 'branding' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('branding')}
          style={{ padding: '0.5rem 1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
        >
          <Building2 size={16} />
          <span>Company Profile & Brand Theme</span>
        </button>

        <button 
          className={`btn ${activeTab === 'policy' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('policy')}
          style={{ padding: '0.5rem 1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
        >
          <Sliders size={16} />
          <span>Timesheet & Submission Policies</span>
        </button>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: '3rem' }}>
          <div className="loader-spinner" style={{ margin: '0 auto' }}></div>
        </div>
      ) : (
        <form onSubmit={handleSave}>
          {/* TAB 1: COMPANY BRANDING, ADDRESS, STATUTORY & REPORT STANDARDS */}
          {activeTab === 'branding' && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '1.5rem' }}>
              
              {/* Card A: Company Identity, Logo & Theme Colors */}
              <div className="card">
                <div className="card-header">
                  <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <Building2 size={18} style={{ color: 'var(--primary)' }} />
                    <span>Company Name, Logo & Theme</span>
                  </h3>
                </div>

                <div className="form-group">
                  <label className="form-label">Portal / Application Title (Shown beside logo & on login)</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    value={portalTitle} 
                    onChange={(e) => setPortalTitle(e.target.value)} 
                    placeholder="e.g. JNKC Timesheet Portal" 
                  />
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Displays next to logo in sidebar header and login title</span>
                </div>

                <div className="form-group">
                  <label className="form-label">Company / Organization Legal Name *</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    value={companyName} 
                    onChange={(e) => setCompanyName(e.target.value)} 
                    placeholder="e.g. JNK Chemdist Technologies Pvt Ltd" 
                    required 
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Company Tagline / Subtitle</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    value={companyTagline} 
                    onChange={(e) => setCompanyTagline(e.target.value)} 
                    placeholder="e.g. Enterprise Engineering & Plant Timesheet System" 
                  />
                </div>

                {/* Logo Upload & Auto Color Extractor */}
                <div className="form-group">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                    <label className="form-label" style={{ marginBottom: 0 }}>Company Logo</label>
                    {companyLogoUrl && (
                      <button 
                        type="button" 
                        className="btn btn-secondary" 
                        onClick={handleAutoExtract}
                        disabled={extracting}
                        style={{ fontSize: '0.75rem', padding: '0.2rem 0.5rem', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                      >
                        <Sparkles size={12} style={{ color: 'var(--warning)' }} />
                        <span>{extracting ? 'Analyzing...' : 'Auto-Extract Theme Colors'}</span>
                      </button>
                    )}
                  </div>

                  <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', marginBottom: '0.5rem' }}>
                    <div style={{ width: '64px', height: '64px', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'rgba(0,0,0,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                      {companyLogoUrl ? (
                        <img src={companyLogoUrl} alt="Logo Preview" style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
                      ) : (
                        <Building2 size={28} style={{ color: 'var(--primary)' }} />
                      )}
                    </div>
                    <div style={{ flex: 1 }}>
                      <input 
                        type="file" 
                        accept="image/*" 
                        className="form-input" 
                        onChange={handleLogoUpload}
                        style={{ fontSize: '0.8rem', padding: '0.35rem 0.5rem' }}
                      />
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>PNG, JPG, or SVG (Max 2MB)</div>
                    </div>
                  </div>
                  <input 
                    type="text" 
                    className="form-input" 
                    placeholder="Or enter public Logo Image URL..." 
                    value={companyLogoUrl}
                    onChange={(e) => setCompanyLogoUrl(e.target.value)}
                  />
                </div>

                {/* 🌐 BROWSER TAB FAVICON SECTION */}
                <div className="form-group" style={{ marginTop: '1.25rem', paddingTop: '1rem', borderTop: '1px solid var(--border-color)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                    <label className="form-label" style={{ marginBottom: 0, fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                      <Globe size={16} style={{ color: 'var(--primary)' }} />
                      <span>Browser Tab Favicon (Page Icon)</span>
                    </label>
                    <div style={{ display: 'flex', gap: '0.4rem' }}>
                      {companyLogoUrl && (
                        <button 
                          type="button" 
                          className="btn btn-secondary" 
                          onClick={handleUseLogoAsFavicon}
                          style={{ fontSize: '0.72rem', padding: '0.2rem 0.5rem' }}
                          title="Copy current company logo as the tab favicon"
                        >
                          Use Logo
                        </button>
                      )}
                      {companyFaviconUrl && (
                        <button 
                          type="button" 
                          className="btn btn-secondary" 
                          onClick={handleResetFavicon}
                          style={{ fontSize: '0.72rem', padding: '0.2rem 0.5rem' }}
                        >
                          Reset Default
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Browser Tab Simulation Preview */}
                  <div style={{ 
                    display: 'inline-flex', 
                    alignItems: 'center', 
                    gap: '0.65rem', 
                    padding: '0.4rem 0.75rem', 
                    background: 'rgba(255,255,255,0.04)', 
                    border: '1px solid var(--border-color)', 
                    borderRadius: '8px', 
                    marginBottom: '0.75rem',
                    maxWidth: '300px'
                  }}>
                    <div style={{ width: '22px', height: '22px', borderRadius: '4px', background: 'rgba(0,0,0,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                      {companyFaviconUrl || companyLogoUrl ? (
                        <img src={companyFaviconUrl || companyLogoUrl} alt="Favicon" style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
                      ) : (
                        <Globe size={14} style={{ color: 'var(--primary)' }} />
                      )}
                    </div>
                    <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-main)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '200px' }}>
                      {portalTitle || 'TimeSheet Portal'}
                    </span>
                    <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginLeft: 'auto' }}>×</span>
                  </div>

                  <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', marginBottom: '0.5rem' }}>
                    <div style={{ flex: 1 }}>
                      <input 
                        type="file" 
                        accept=".ico,.png,.svg,.jpg,.jpeg,image/*" 
                        className="form-input" 
                        onChange={handleFaviconUpload}
                        style={{ fontSize: '0.8rem', padding: '0.35rem 0.5rem' }}
                      />
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
                        Supports .ico, .png, .svg (Recommended: 32×32 or 64×64 px, Max 1MB)
                      </div>
                    </div>
                  </div>
                  <input 
                    type="text" 
                    className="form-input" 
                    placeholder="Or enter public Favicon Image URL..." 
                    value={companyFaviconUrl}
                    onChange={(e) => {
                      setCompanyFaviconUrl(e.target.value);
                      updateFavicon(e.target.value);
                    }}
                  />
                </div>

                {/* DYNAMIC BRAND THEME COLORS */}
                <div style={{ marginTop: '1.25rem', paddingTop: '1rem', borderTop: '1px solid var(--border-color)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 600, fontSize: '0.88rem', marginBottom: '0.75rem' }}>
                    <Palette size={16} style={{ color: 'var(--primary)' }} />
                    <span>Brand Theme Colors (Applied Everywhere Dynamically)</span>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '1rem' }}>
                    <div>
                      <label className="form-label" style={{ fontSize: '0.78rem' }}>Primary Brand Color</label>
                      <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                        <input 
                          type="color" 
                          value={primaryColor} 
                          onChange={(e) => handleColorChange(e.target.value)} 
                          style={{ width: '42px', height: '36px', border: '1px solid var(--border-color)', borderRadius: '6px', cursor: 'pointer', background: 'transparent' }} 
                        />
                        <input 
                          type="text" 
                          className="form-input" 
                          value={primaryColor} 
                          onChange={(e) => handleColorChange(e.target.value)} 
                          style={{ fontFamily: 'monospace', textTransform: 'uppercase', fontSize: '0.85rem' }} 
                        />
                      </div>
                    </div>

                    <div>
                      <label className="form-label" style={{ fontSize: '0.78rem' }}>Accent / Secondary Color</label>
                      <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                        <input 
                          type="color" 
                          value={secondaryColor} 
                          onChange={(e) => handleSecondaryColorChange(e.target.value)} 
                          style={{ width: '42px', height: '36px', border: '1px solid var(--border-color)', borderRadius: '6px', cursor: 'pointer', background: 'transparent' }} 
                        />
                        <input 
                          type="text" 
                          className="form-input" 
                          value={secondaryColor} 
                          onChange={(e) => handleSecondaryColorChange(e.target.value)} 
                          style={{ fontFamily: 'monospace', textTransform: 'uppercase', fontSize: '0.85rem' }} 
                        />
                      </div>
                    </div>
                  </div>

                  {/* Preset Theme Chips */}
                  <div>
                    <label className="form-label" style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Quick Brand Presets:</label>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                      {PRESET_PALETTES.map((p, idx) => (
                        <button
                          key={idx}
                          type="button"
                          className="btn btn-secondary"
                          onClick={() => handleSelectPalette(p)}
                          style={{ fontSize: '0.75rem', padding: '0.25rem 0.5rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem', border: primaryColor === p.primary ? '1px solid var(--primary)' : '1px solid var(--border-color)' }}
                        >
                          <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: p.primary, display: 'inline-block' }}></span>
                          <span>{p.name}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

              </div>

              {/* Card B: Company Address & Contact Information */}
              <div className="card">
                <div className="card-header">
                  <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <MapPin size={18} style={{ color: 'var(--primary)' }} />
                    <span>Company Address & Contact Info</span>
                  </h3>
                </div>

                <div className="form-group">
                  <label className="form-label">Address Line 1</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    placeholder="e.g. Tower-2, Kohinoor World Towers, Office No: 204" 
                    value={addressLine1} 
                    onChange={(e) => setAddressLine1(e.target.value)} 
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Address Line 2 (Optional)</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    placeholder="e.g. Old Mumbai - Pune Highway" 
                    value={addressLine2} 
                    onChange={(e) => setAddressLine2(e.target.value)} 
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                  <div className="form-group">
                    <label className="form-label">City</label>
                    <input type="text" className="form-input" value={city} onChange={(e) => setCity(e.target.value)} placeholder="e.g. Pune" />
                  </div>
                  <div className="form-group">
                    <label className="form-label">State / Province</label>
                    <input type="text" className="form-input" value={state} onChange={(e) => setState(e.target.value)} placeholder="e.g. Maharashtra" />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                  <div className="form-group">
                    <label className="form-label">PIN / Postal Code</label>
                    <input type="text" className="form-input" value={pincode} onChange={(e) => setPincode(e.target.value)} placeholder="e.g. 411019" />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Country</label>
                    <input type="text" className="form-input" value={country} onChange={(e) => setCountry(e.target.value)} placeholder="e.g. India" />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                  <div className="form-group">
                    <label className="form-label">Phone Number</label>
                    <input type="text" className="form-input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="095455 57224" />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Official Email</label>
                    <input type="email" className="form-input" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="info@jnkchemdist.com" />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Website</label>
                  <input type="text" className="form-input" value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="www.jnkchemdist.com" />
                </div>
              </div>

              {/* Card C: Statutory Identifiers & Standard Custom Fields */}
              <div className="card">
                <div className="card-header">
                  <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <ShieldCheck size={18} style={{ color: 'var(--primary)' }} />
                    <span>Statutory IDs & User-Defined Fields</span>
                  </h3>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                  <div className="form-group">
                    <label className="form-label">Tax ID / GSTIN / VAT</label>
                    <input 
                      type="text" 
                      className="form-input" 
                      placeholder="e.g. 27AAAAA0000A1Z5" 
                      value={taxId} 
                      onChange={(e) => setTaxId(e.target.value)} 
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">CIN / Registration No.</label>
                    <input 
                      type="text" 
                      className="form-input" 
                      placeholder="e.g. U29100MH2020PTC123456" 
                      value={regNumber} 
                      onChange={(e) => setRegNumber(e.target.value)} 
                    />
                  </div>
                </div>

                <div style={{ marginTop: '1rem', borderTop: '1px solid var(--border-color)', paddingTop: '1rem' }}>
                  <div style={{ fontWeight: 600, fontSize: '0.85rem', marginBottom: '0.75rem' }}>
                    Custom User-Defined Organizational Standard Fields:
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '0.75rem' }}>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label className="form-label">Custom Field 1 Label</label>
                      <input 
                        type="text" 
                        className="form-input" 
                        value={customField1Label} 
                        onChange={(e) => setCustomField1Label(e.target.value)} 
                        placeholder="e.g. Plant / Cost Center" 
                      />
                    </div>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label className="form-label">Custom Field 1 Value</label>
                      <input 
                        type="text" 
                        className="form-input" 
                        value={customField1Value} 
                        onChange={(e) => setCustomField1Value(e.target.value)} 
                        placeholder="e.g. PLANT-PUNE-01" 
                      />
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label className="form-label">Custom Field 2 Label</label>
                      <input 
                        type="text" 
                        className="form-input" 
                        value={customField2Label} 
                        onChange={(e) => setCustomField2Label(e.target.value)} 
                        placeholder="e.g. Quality Standard" 
                      />
                    </div>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label className="form-label">Custom Field 2 Value</label>
                      <input 
                        type="text" 
                        className="form-input" 
                        value={customField2Value} 
                        onChange={(e) => setCustomField2Value(e.target.value)} 
                        placeholder="e.g. ISO 9001:2015" 
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Card D: Report Letterhead & Certification Disclaimer */}
              <div className="card">
                <div className="card-header">
                  <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <FileSpreadsheet size={18} style={{ color: 'var(--primary)' }} />
                    <span>Report Header, Footer & Sign-off</span>
                  </h3>
                </div>

                <div className="form-group">
                  <label className="form-label">Report Letterhead Title</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    value={reportHeader} 
                    onChange={(e) => setReportHeader(e.target.value)} 
                    placeholder="e.g. Certified Organizational Timesheet & Job Allocation Summary" 
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Authorized Signatory Designation</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    value={reportSignoff} 
                    onChange={(e) => setReportSignoff(e.target.value)} 
                    placeholder="e.g. Plant Head / Operations Director" 
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Report Legal / Certification Disclaimer Footer</label>
                  <textarea 
                    className="form-textarea" 
                    rows="3" 
                    value={reportFooter} 
                    onChange={(e) => setReportFooter(e.target.value)} 
                    placeholder="Legal disclaimer printed at the bottom of official timesheet records and reports..." 
                  />
                </div>

                {/* Real-time Live Letterhead Preview */}
                <div style={{ marginTop: '1rem', borderTop: '1px solid var(--border-color)', paddingTop: '1rem' }}>
                  <div style={{ fontWeight: 600, fontSize: '0.85rem', marginBottom: '0.5rem' }}>
                    Real-time Letterhead Preview:
                  </div>
                  <div style={{ padding: '0.75rem', borderRadius: '8px', background: '#0f172a', border: '1px solid #334155', color: '#f8fafc', fontSize: '0.8rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #334155', paddingBottom: '0.5rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        {companyLogoUrl ? (
                          <img src={companyLogoUrl} alt="Logo" style={{ height: '24px', objectFit: 'contain' }} />
                        ) : (
                          <Building2 size={20} style={{ color: primaryColor }} />
                        )}
                        <div>
                          <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>{companyName || 'Company Name'}</div>
                          <div style={{ fontSize: '0.7rem', color: '#94a3b8' }}>{companyTagline}</div>
                        </div>
                      </div>
                      {taxId && <div style={{ fontSize: '0.7rem', color: '#94a3b8' }}>GSTIN: <code>{taxId}</code></div>}
                    </div>
                    <div style={{ marginTop: '0.4rem', fontSize: '0.7rem', color: '#cbd5e1' }}>
                      {[addressLine1, city, state, pincode].filter(Boolean).join(', ')} | Tel: {phone || '-'} | {email || '-'}
                    </div>
                  </div>
                </div>
              </div>

            </div>
          )}

          {/* TAB 2: TIMESHEET SUBMISSION & WORKING DAYS POLICY */}
          {activeTab === 'policy' && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '1.5rem' }}>
              <div className="card">
                <div className="card-header">
                  <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <Clock size={18} style={{ color: 'var(--primary)' }} />
                    <span>Submission Deadlines & Limits</span>
                  </h3>
                </div>

                <div className="form-group">
                  <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                    <input 
                      type="checkbox" 
                      checked={isDeadlineEnabled} 
                      onChange={(e) => setIsDeadlineEnabled(e.target.checked)} 
                    />
                    Enable Timesheet Submission Deadline Rules
                  </label>
                </div>

                <div className="form-group">
                  <label className="form-label">Submission Grace Days (Offset)</label>
                  <input 
                    type="number" 
                    className="form-input" 
                    min="0" 
                    max="30" 
                    value={deadlineOffset} 
                    onChange={(e) => setDeadlineOffset(parseInt(e.target.value) || 0)} 
                  />
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    Days after timesheet date when it is strictly due (e.g., 1 day for next-day submission)
                  </span>
                </div>

                <div className="form-group">
                  <label className="form-label">Daily Submission Deadline Cut-off Time</label>
                  <input 
                    type="time" 
                    className="form-input" 
                    value={deadlineTime} 
                    onChange={(e) => setDeadlineTime(e.target.value)} 
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Daily Maximum Hours Warning Threshold</label>
                  <input 
                    type="number" 
                    step="0.5" 
                    min="1" 
                    max="24" 
                    className="form-input" 
                    value={hourThreshold} 
                    onChange={(e) => setHourThreshold(parseFloat(e.target.value) || 12.0)} 
                  />
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    Alert user and manager if daily logged hours exceed this number
                  </span>
                </div>
              </div>

              <div className="card">
                <div className="card-header">
                  <h3 className="card-title">Default Organization Working Days Mask</h3>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                  {[
                    { id: 1, name: 'Monday' },
                    { id: 2, name: 'Tuesday' },
                    { id: 3, name: 'Wednesday' },
                    { id: 4, name: 'Thursday' },
                    { id: 5, name: 'Friday' },
                    { id: 6, name: 'Saturday (Factory Active, Office Off)' },
                    { id: 7, name: 'Sunday (Weekly Off)' }
                  ].map(d => (
                    <label key={d.id} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontSize: '0.9rem' }}>
                      <input 
                        type="checkbox" 
                        checked={workingDays[d.id]} 
                        onChange={() => handleDayToggle(d.id)} 
                      />
                      <span>{d.name}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          )}

          <div style={{ marginTop: '1.5rem', display: 'flex', justifyContent: 'flex-end' }}>
            <button type="submit" className="btn btn-primary" disabled={saving} style={{ padding: '0.6rem 2rem' }}>
              <Save size={16} />
              <span>{saving ? 'Saving Configurations...' : 'Save All Settings'}</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
};

export default SystemSettingsControl;
