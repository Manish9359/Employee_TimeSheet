import React, { useState, useRef, useEffect } from 'react';
import { useTheme } from '../context/ThemeContext';
import { Sun, Moon, Laptop, Check } from 'lucide-react';

const ThemeToggle = ({ compact = false, style = {} }) => {
  const { mode, setMode, effectiveTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (ref.current && !ref.current.contains(event.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const getIcon = () => {
    if (mode === 'system') return <Laptop size={17} style={{ color: '#06b6d4' }} />;
    if (mode === 'light') return <Sun size={17} style={{ color: '#f59e0b' }} />;
    return <Moon size={17} style={{ color: '#818cf8' }} />;
  };

  const getLabel = () => {
    if (mode === 'system') return 'System';
    if (mode === 'light') return 'Light';
    return 'Dark';
  };

  return (
    <div ref={ref} style={{ position: 'relative', display: 'inline-block', ...style }}>
      <button
        type="button"
        className="btn btn-secondary"
        onClick={() => setOpen(!open)}
        title={`Current Theme: ${getLabel()} (Click to change)`}
        style={{
          padding: compact ? '0.45rem' : '0.4rem 0.75rem',
          display: 'flex',
          alignItems: 'center',
          gap: '0.4rem',
          borderRadius: '8px',
          fontSize: '0.85rem'
        }}
      >
        {getIcon()}
        {!compact && <span style={{ textTransform: 'capitalize' }}>{getLabel()}</span>}
      </button>

      {open && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 6px)',
            right: 0,
            width: '180px',
            backgroundColor: 'var(--bg-sidebar)',
            border: '1px solid var(--border-color)',
            borderRadius: '10px',
            boxShadow: 'var(--shadow-lg)',
            padding: '0.4rem',
            zIndex: 1000,
            animation: 'fadeIn 0.15s ease'
          }}
        >
          <div style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-muted)', padding: '0.35rem 0.6rem 0.25rem', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            UI Theme Mode
          </div>

          {[
            { id: 'light', label: 'Light Mode', icon: <Sun size={15} style={{ color: '#f59e0b' }} /> },
            { id: 'dark', label: 'Dark Mode', icon: <Moon size={15} style={{ color: '#818cf8' }} /> },
            { id: 'system', label: 'System Default', icon: <Laptop size={15} style={{ color: '#06b6d4' }} /> }
          ].map((item) => {
            const isSelected = mode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setMode(item.id);
                  setOpen(false);
                }}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '0.5rem 0.65rem',
                  borderRadius: '6px',
                  background: isSelected ? 'var(--primary-glow)' : 'transparent',
                  color: isSelected ? 'var(--primary)' : 'var(--text-main)',
                  border: 'none',
                  fontSize: '0.85rem',
                  fontWeight: isSelected ? 600 : 500,
                  cursor: 'pointer',
                  textAlign: 'left',
                  transition: 'background 0.15s ease'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  {item.icon}
                  <span>{item.label}</span>
                </div>
                {isSelected && <Check size={14} style={{ color: 'var(--primary)' }} />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default ThemeToggle;
