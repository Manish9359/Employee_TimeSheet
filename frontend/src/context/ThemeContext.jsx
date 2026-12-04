import React, { createContext, useContext, useState, useEffect } from 'react';

const ThemeContext = createContext();

export const ThemeProvider = ({ children }) => {
  // 'light' | 'dark' | 'system'
  const [mode, setModeState] = useState(() => {
    return localStorage.getItem('timesheet_ui_mode') || 'system';
  });

  const [effectiveTheme, setEffectiveTheme] = useState(() => {
    const savedMode = localStorage.getItem('timesheet_ui_mode') || 'system';
    if (savedMode === 'system') {
      return (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light';
    }
    return savedMode;
  });

  useEffect(() => {
    const updateTheme = () => {
      let resolvedTheme = mode;
      if (mode === 'system') {
        const isOsDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
        resolvedTheme = isOsDark ? 'dark' : 'light';
      }
      setEffectiveTheme(resolvedTheme);
      document.documentElement.setAttribute('data-theme', resolvedTheme);
      localStorage.setItem('timesheet_ui_mode', mode);
    };

    updateTheme();

    if (mode === 'system' && window.matchMedia) {
      const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
      const handleChange = () => updateTheme();
      mediaQuery.addEventListener('change', handleChange);
      return () => mediaQuery.removeEventListener('change', handleChange);
    }
  }, [mode]);

  const setMode = (newMode) => {
    if (newMode === 'light' || newMode === 'dark' || newMode === 'system') {
      setModeState(newMode);
    }
  };

  const cycleMode = () => {
    // Cycles: system -> light -> dark -> system
    if (mode === 'system') setMode('light');
    else if (mode === 'light') setMode('dark');
    else setMode('system');
  };

  const toggleTheme = () => {
    cycleMode();
  };

  return (
    <ThemeContext.Provider value={{ 
      mode, 
      theme: effectiveTheme,
      effectiveTheme,
      setMode, 
      setTheme: setMode,
      toggleTheme,
      cycleMode,
      isDark: effectiveTheme === 'dark' 
    }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};
