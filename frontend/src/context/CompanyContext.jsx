import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../services/api';

const CompanyContext = createContext();

// Helper to convert hex to RGB
const hexToRgb = (hex) => {
  if (!hex) return { r: 79, g: 70, b: 229 };
  let c = hex.replace('#', '');
  if (c.length === 3) {
    c = c.split('').map(x => x + x).join('');
  }
  const num = parseInt(c, 16);
  if (isNaN(num)) return { r: 79, g: 70, b: 229 };
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255
  };
};

// Helper to adjust color brightness
const adjustBrightness = (hex, percent) => {
  const { r, g, b } = hexToRgb(hex);
  const amt = Math.round(2.55 * percent);
  const clamp = (val) => Math.min(255, Math.max(0, val));
  const R = clamp(r + amt);
  const G = clamp(g + amt);
  const B = clamp(b + amt);
  return '#' + (0x1000000 + (R << 16) + (G << 8) + B).toString(16).slice(1);
};

// Dynamically inject CSS variables onto document root
const injectThemeColors = (primary, secondary) => {
  if (!primary) primary = '#4f46e5';
  if (!secondary) secondary = '#06b6d4';

  const { r, g, b } = hexToRgb(primary);
  const hover = adjustBrightness(primary, -15);
  const active = adjustBrightness(primary, -25);
  const light = adjustBrightness(primary, 25);

  const root = document.documentElement;
  root.style.setProperty('--primary', primary);
  root.style.setProperty('--primary-hover', hover);
  root.style.setProperty('--primary-active', active);
  root.style.setProperty('--primary-light', light);
  root.style.setProperty('--primary-glow', `rgba(${r}, ${g}, ${b}, 0.22)`);
  root.style.setProperty('--primary-rgb', `${r}, ${g}, ${b}`);
  root.style.setProperty('--secondary', secondary);
  root.style.setProperty('--primary-gradient', `linear-gradient(135deg, ${primary}, ${secondary})`);
};

// Auto extract dominant brand colors from uploaded logo image
export const extractDominantColors = (imageSrc) => {
  return new Promise((resolve) => {
    if (!imageSrc) {
      resolve({ primary: '#4f46e5', secondary: '#06b6d4' });
      return;
    }

    const img = new Image();
    img.crossOrigin = 'Anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        const width = Math.min(img.width, 100);
        const height = Math.min(img.height, 100);
        canvas.width = width;
        canvas.height = height;
        ctx.drawImage(img, 0, 0, width, height);

        const imgData = ctx.getImageData(0, 0, width, height).data;
        const colorCounts = {};

        for (let i = 0; i < imgData.length; i += 16) {
          const r = imgData[i];
          const g = imgData[i + 1];
          const b = imgData[i + 2];
          const a = imgData[i + 3];

          if (a < 128) continue; // Skip transparent
          
          // Skip pure white or pure black backgrounds
          const brightness = (r * 299 + g * 587 + b * 114) / 1000;
          if (brightness > 240 || brightness < 15) continue;

          // Bucket to nearest 16 to group similar shades
          const rB = Math.round(r / 16) * 16;
          const gB = Math.round(g / 16) * 16;
          const bB = Math.round(b / 16) * 16;
          
          // Measure color saturation
          const max = Math.max(r, g, b);
          const min = Math.min(r, g, b);
          const saturation = max === 0 ? 0 : (max - min) / max;
          if (saturation < 0.15) continue; // Skip gray

          const key = `#${((1 << 24) + (rB << 16) + (gB << 8) + bB).toString(16).slice(1)}`;
          colorCounts[key] = (colorCounts[key] || 0) + (1 + saturation * 2);
        }

        const sorted = Object.entries(colorCounts).sort((a, b) => b[1] - a[1]);
        if (sorted.length > 0) {
          const primary = sorted[0][0];
          const secondary = sorted.length > 1 ? sorted[1][0] : adjustBrightness(primary, 30);
          resolve({ primary, secondary });
        } else {
          resolve({ primary: '#4f46e5', secondary: '#06b6d4' });
        }
      } catch (e) {
        resolve({ primary: '#4f46e5', secondary: '#06b6d4' });
      }
    };
    img.onerror = () => resolve({ primary: '#4f46e5', secondary: '#06b6d4' });
    img.src = imageSrc;
  });
};

// Dynamically update document favicon in browser tab
export const updateFavicon = (faviconUrl) => {
  if (!faviconUrl) return;
  let link = document.querySelector("link[rel*='icon']");
  if (!link) {
    link = document.createElement('link');
    link.rel = 'shortcut icon';
    document.head.appendChild(link);
  }
  link.type = faviconUrl.startsWith('data:image/svg') ? 'image/svg+xml' : 'image/x-icon';
  link.href = faviconUrl;
};

export const CompanyProvider = ({ children }) => {
  const [company, setCompany] = useState({
    portal_title: 'TimeSheet Portal',
    company_name: 'TimeSheet Enterprise',
    company_tagline: 'Enterprise Resource Planning & Timesheet Portal',
    company_logo_url: '',
    company_favicon_url: '',
    primary_color: '#4f46e5',
    secondary_color: '#06b6d4',
    company_address_line1: '',
    company_address_line2: '',
    company_city: '',
    company_state: '',
    company_pincode: '',
    company_country: 'India',
    company_phone: '',
    company_email: '',
    company_website: '',
    company_tax_id: '',
    company_reg_number: '',
    custom_field_1_label: 'Plant / Branch Code',
    custom_field_1_value: '',
    custom_field_2_label: 'Quality System Standard',
    custom_field_2_value: '',
    report_header_text: 'Official Timesheet & Utilization Record',
    report_footer_text: 'This is a computer-generated official document. Certified for organizational payroll and client project billing.',
    report_signoff_designation: 'Department Head / Authorized Signatory'
  });
  const [loading, setLoading] = useState(true);

  const fetchCompanySettings = async () => {
    try {
      const res = await api.get('/settings/current/');
      if (res.ok) {
        const data = await res.json();
        setCompany(prev => ({ ...prev, ...data }));
        if (data.primary_color) {
          injectThemeColors(data.primary_color, data.secondary_color);
        }
        if (data.company_favicon_url) {
          updateFavicon(data.company_favicon_url);
        } else if (data.company_logo_url) {
          updateFavicon(data.company_logo_url);
        }
      }
    } catch (err) {
      console.error("Failed to load company branding", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCompanySettings();
  }, []);

  // Update brand colors dynamically
  const applyTheme = (primary, secondary) => {
    injectThemeColors(primary, secondary);
    setCompany(prev => ({
      ...prev,
      primary_color: primary,
      secondary_color: secondary
    }));
  };

  return (
    <CompanyContext.Provider value={{ 
      company, 
      setCompany, 
      refreshCompany: fetchCompanySettings, 
      applyTheme,
      loading 
    }}>
      {children}
    </CompanyContext.Provider>
  );
};

export const useCompany = () => {
  const context = useContext(CompanyContext);
  if (!context) {
    throw new Error('useCompany must be used within a CompanyProvider');
  }
  return context;
};
