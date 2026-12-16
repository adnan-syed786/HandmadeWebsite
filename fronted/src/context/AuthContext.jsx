import React, { useEffect, useState } from 'react';
import { apiUrl } from '../config/api';
import { AuthContext } from './useAuth';


export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem('token') || '');
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem('token')));

  useEffect(() => {
    if (token) {
      localStorage.setItem('token', token);
      fetchProfile();
    } else {
      localStorage.removeItem('token');
      setUser(null);
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  async function fetchProfile() {
    try {
      setLoading(true);
      const res = await fetch(apiUrl('/api/auth/getuser'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', authToken: token },
      });
      if (res.ok) {
        const data = await res.json();
        setUser(data);
      } else {
        setUser(null);
        localStorage.removeItem('token');
        setToken('');
      }
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }

  async function login(email, password) {
    const res = await fetch(apiUrl('/api/auth/login'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email.trim().toLowerCase(), password })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || (Array.isArray(data.errors) ? data.errors[0]?.msg : null) || 'Login failed');
    const profileRes = await fetch(apiUrl('/api/auth/getuser'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', authToken: data.authToken },
    });
    if (profileRes.ok) {
      const userData = await profileRes.json();
      localStorage.setItem('token', data.authToken);
      setToken(data.authToken);
      setUser(userData);
      return { ...data, user: userData };
    }
    throw new Error('Unable to load your account. Please try again.');
  }

  async function signup(payload) {
    const res = await fetch(apiUrl('/api/auth/createuser'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || (Array.isArray(data.errors) ? data.errors[0]?.msg : null) || 'Signup failed');
    localStorage.setItem('token', data.authToken);
    setToken(data.authToken);
    try {
      const profileRes = await fetch(apiUrl('/api/auth/getuser'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', authToken: data.authToken },
      });
      if (profileRes.ok) {
        const userData = await profileRes.json();
        setUser(userData);
        return { ...data, user: userData };
      }
    } catch {
      // ignore
    }
    return data;
  }

  function logout() {
    localStorage.removeItem('token');
    setToken('');
    setUser(null);
  }

  const value = { token, user, loading, login, signup, logout };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
