import React, { useEffect } from 'react';
import { X } from 'lucide-react';

const SlideDrawer = ({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  footer,
  maxWidth = '620px'
}) => {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="slide-drawer-overlay" onClick={onClose}>
      <div 
        className="slide-drawer-panel" 
        style={{ maxWidth }} 
        onClick={(e) => e.stopPropagation()}
      >
        <div className="slide-drawer-header">
          <div>
            <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 700, color: 'var(--text-main)' }}>
              {title}
            </h3>
            {subtitle && (
              <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                {subtitle}
              </p>
            )}
          </div>
          <button 
            type="button" 
            className="modal-close" 
            onClick={onClose}
            title="Close Drawer (Esc)"
          >
            <X size={20} />
          </button>
        </div>

        <div className="slide-drawer-body">
          {children}
        </div>

        {footer && (
          <div className="slide-drawer-footer">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

export default SlideDrawer;
