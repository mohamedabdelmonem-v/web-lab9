import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { loginUser, registerUser } from './api/auth.js';
import { setApiToken, setUnauthorizedHandler } from './api/request.js';

const AuthContext = createContext(null);
const SESSION_KEY = 'reading_list_session';

function readInitialSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return { token: null, user: null };
    const parsed = JSON.parse(raw);
    if (parsed?.token && parsed?.user) {
      // Set token synchronously before any child component fires its first fetch
      setApiToken(parsed.token);
      return { token: parsed.token, user: parsed.user };
    }
  } catch {
    localStorage.removeItem(SESSION_KEY);
  }
  return { token: null, user: null };
}

export function AuthProvider({ children }) {
  const initial = readInitialSession();
  const [token, setToken] = useState(initial.token);
  const [user, setUser] = useState(initial.user);
  const [sessionMessage, setSessionMessage] = useState('');

  const logout = useCallback((message = '') => {
    setApiToken(null);
    setToken(null);
    setUser(null);
    localStorage.removeItem(SESSION_KEY);
    if (message) setSessionMessage(message);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      logout('Your session has expired. Please sign in again.');
    });
  }, [logout]);

  const login = async (email, password) => {
    setSessionMessage('');
    const result = await loginUser(email, password);
    setApiToken(result.token);
    setToken(result.token);
    setUser(result.user);
    localStorage.setItem(SESSION_KEY, JSON.stringify({ token: result.token, user: result.user }));
    return result.user;
  };

  const register = async (email, password) => {
    setSessionMessage('');
    await registerUser(email, password);
    return login(email, password);
  };

  return (
    <AuthContext.Provider value={{ user, token, login, register, logout, sessionMessage, setSessionMessage }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}