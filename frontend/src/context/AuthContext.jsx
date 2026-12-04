import React, { createContext, useState, useEffect, useContext, useCallback, useRef } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

const INACTIVITY_TIMEOUT_MS = Number(import.meta.env.VITE_IDLE_TIMEOUT_MS) || 15 * 60 * 1000;
const LAST_ACTIVITY_KEY = 'last_activity_at';
const ACTIVITY_EVENTS = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart', 'click'];

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const timeoutRef = useRef(null);
  const lastRecordedRef = useRef(0);

  const logout = useCallback((reason = null) => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    if (reason) {
      sessionStorage.setItem('logout_reason', reason);
    }
    api.setTokens(null, null);
    setUser(null);
    localStorage.removeItem('user');
    localStorage.removeItem(LAST_ACTIVITY_KEY);
  }, []);

  // Initialize and check local tokens
  useEffect(() => {
    const initializeAuth = async () => {
      const savedUser = localStorage.getItem('user');
      const accessToken = localStorage.getItem('access_token');
      
      if (savedUser && accessToken) {
        setUser(JSON.parse(savedUser));
        
        // Proactively fetch updated user profile from backend
        try {
          const res = await api.get('/auth/profile/');
          if (res.ok) {
            const data = await res.json();
            
            // Map keys to match the initial login payload format
            const updatedUser = {
              id: data.id,
              username: data.username,
              email: data.email,
              full_name: data.full_name,
              employee_code: data.employee_code,
              role: data.role,
              department_id: data.department,
              department_code: data.department_code,
              department_name: data.department_name,
              is_first_login: data.is_first_login,
            };
            
            setUser(updatedUser);
            localStorage.setItem('user', JSON.stringify(updatedUser));
          }
        } catch (err) {
          console.error("Failed to fetch fresh user profile", err);
        }
      }
      setLoading(false);
    };

    initializeAuth();

    // Listen to global logout events
    const handleLogoutEvent = () => {
      logout();
    };

    window.addEventListener('auth-logout', handleLogoutEvent);
    return () => window.removeEventListener('auth-logout', handleLogoutEvent);
  }, [logout]);

  // Auto-logout after period of user inactivity
  useEffect(() => {
    if (!user) return;

    const triggerIdleLogout = () => {
      logout('You have been automatically logged out due to inactivity.');
    };

    const scheduleTimer = (delayMs = INACTIVITY_TIMEOUT_MS) => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
      timeoutRef.current = setTimeout(triggerIdleLogout, Math.max(0, delayMs));
    };

    const recordActivity = () => {
      const now = Date.now();
      if (now - lastRecordedRef.current < 1000) {
        return;
      }
      lastRecordedRef.current = now;
      localStorage.setItem(LAST_ACTIVITY_KEY, String(now));
      scheduleTimer(INACTIVITY_TIMEOUT_MS);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        const lastActive = Number(localStorage.getItem(LAST_ACTIVITY_KEY) || lastRecordedRef.current);
        if (lastActive && Date.now() - lastActive >= INACTIVITY_TIMEOUT_MS) {
          triggerIdleLogout();
        } else if (lastActive) {
          scheduleTimer(INACTIVITY_TIMEOUT_MS - (Date.now() - lastActive));
        }
      }
    };

    const handleStorageChange = (event) => {
      if (event.key === 'access_token' && !event.newValue) {
        logout();
      } else if (event.key === LAST_ACTIVITY_KEY && event.newValue) {
        const syncedTime = Number(event.newValue);
        lastRecordedRef.current = syncedTime;
        scheduleTimer(INACTIVITY_TIMEOUT_MS - (Date.now() - syncedTime));
      }
    };

    recordActivity();

    ACTIVITY_EVENTS.forEach((eventName) => {
      window.addEventListener(eventName, recordActivity, { passive: true });
    });
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('storage', handleStorageChange);

    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
      ACTIVITY_EVENTS.forEach((eventName) => {
        window.removeEventListener(eventName, recordActivity);
      });
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('storage', handleStorageChange);
    };
  }, [user, logout]);

  const login = async (username, password) => {
    try {
      const res = await api.post('/auth/login/', { username, password });
      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.detail || "Authentication failed. Please verify credentials.");
      }
      
      const data = await res.json();
      api.setTokens(data.access, data.refresh);
      setUser(data.user);
      localStorage.setItem('user', JSON.stringify(data.user));
      localStorage.setItem(LAST_ACTIVITY_KEY, String(Date.now()));
      sessionStorage.removeItem('logout_reason');
      return data.user;
    } catch (err) {
      throw err;
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
