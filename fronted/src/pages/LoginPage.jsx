import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import './LoginPage.css';

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname;
  const { login } = useAuth();

  const [formData, setFormData] = useState({ email: '', password: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleChange = (e) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await login(formData.email, formData.password);
      const userRole = res?.user?.role;

      if (from && userRole !== 'admin' && !from.startsWith('/admin')) {
        navigate(from, { replace: true });
      } else {
        navigate(userRole === 'admin' ? '/admin' : '/', { replace: true });
      }
    } catch (err) {
      setError(err.message || 'Login failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };


  return (
    <div className="login-page">
      <div className="login-background">
        <div className="login-overlay" />
      </div>
      
      <div className="login-card">
        {/* Left Branding Panel with Rich Background */}
        <div className="login-brand">
          <div className="brand-content">
            <span className="brand-small">WELCOME TO</span>
            <h1>Handcrafted<br /><span>Stories.</span></h1>
            <p>Discover unique handmade products crafted with passion, creativity, and tradition.</p>
            <div className="brand-line" />
            <span className="brand-bottom">SHOP • CREATE • INSPIRE</span>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="login-form-section">
          <div className="login-header">
            <h2>Welcome Back</h2>
            <p>Sign in to continue to your account</p>
          </div>

          {error && <div className="login-error"><span>!</span><p>{error}</p></div>}

          <form onSubmit={handleSubmit} className="login-form">
            <div className="form-group">
              <label htmlFor="email">Email Address</label>
              <div className="input-wrapper">
                <span className="input-icon">✉</span>
                <input
                  id="email" type="email" name="email"
                  value={formData.email} onChange={handleChange}
                  placeholder="Enter your email" autoComplete="email" required
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="password">Password</label>
              <div className="input-wrapper">
                <span className="input-icon">🔒</span>
                <input
                  id="password" type="password" name="password"
                  value={formData.password} onChange={handleChange}
                  placeholder="Enter your password" autoComplete="current-password" required
                />
              </div>
            </div>

            <button type="submit" disabled={loading} className="login-submit">
              {loading ? (
                <><span className="loader" />Logging in...</>
              ) : (
                <>Sign in<span className="arrow">→</span></>
              )}
            </button>
          </form>

          {/* Footer Navigation Options */}
          <div className="auth-footer-links">
              <p className="signup-text">
                Don't have an account? <Link to="/signup">Create an account</Link>
              </p>
            <div className="login-footer">
              <span>Secure Login</span> • <span>Your information is protected</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
