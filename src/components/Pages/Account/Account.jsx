import React, { useState } from 'react';
import { Navigate, Link } from 'react-router-dom';
import Navbar from '../../navbar/Navbar copy';
import Footer from '../Home/Sections/Footer';
import { navlinks } from '../../../data/travigodata';
import { useAuth } from '../../../context/AuthContext';
import './account.css';

import {
  FaEnvelope, FaLock, FaEye, FaEyeSlash,
  FaSpinner, FaCheckCircle, FaTimesCircle,
  FaSuitcase, FaShieldAlt,
} from 'react-icons/fa';
import { MdHotel } from 'react-icons/md';

/* ═══════════════════════════════════════════════════════════════
   ACCOUNT PAGE — login only (accounts are auto-created on booking)
═══════════════════════════════════════════════════════════════ */
export default function Account() {
  const { isLoggedIn, login, error: authError } = useAuth();

  const [email,    setEmail]    = useState('');
  const [password, setPassword] = useState('');
  const [showPwd,  setShowPwd]  = useState(false);
  const [status,   setStatus]   = useState('idle');   // idle | submitting | error
  const [msg,      setMsg]      = useState('');

  /* already logged in → straight to dashboard */
  if (isLoggedIn) return <Navigate to="/dashboard" replace />;

  const handleSubmit = async e => {
    e.preventDefault();
    if (!email || !password) { setMsg('Please enter your email and password.'); setStatus('error'); return; }
    setStatus('submitting'); setMsg('');
    const result = await login(email.trim().toLowerCase(), password);
    if (!result.ok) {
      setStatus('error');
      setMsg(result.error || 'Invalid email or password.');
    }
    /* on success the AuthProvider updates state → Navigate fires */
  };

  return (
    <div className="acc-page">
      <Navbar navlinks={navlinks} />

      <div className="acc-body">

        {/* ── LEFT PANEL ── */}
        <div className="acc-left">
          <div className="acc-left__inner">
            <div className="acc-brand">
              <MdHotel className="acc-brand__icon" />
              <span>Sisonke Travels</span>
            </div>
            <h1 className="acc-left__title">
              Your journey,<br /><span>tracked &amp; managed.</span>
            </h1>
            <p className="acc-left__sub">
              Sign in to view your bookings, track payments, and manage your travel history.
              Your account is created automatically when you make your first booking.
            </p>

            <ul className="acc-features">
              <li><FaCheckCircle /> View all booking details</li>
              <li><FaCheckCircle /> Track payment progress</li>
              <li><FaCheckCircle /> Record partial payments</li>
              <li><FaCheckCircle /> Download booking confirmations</li>
              <li><FaShieldAlt  /> Secure, private account</li>
            </ul>

            <div className="acc-left__note">
              Don't have an account?{' '}
              <Link to="/Holiday_Packages" className="acc-link">
                Browse packages and book to get started →
              </Link>
            </div>
          </div>
        </div>

        {/* ── RIGHT PANEL ── */}
        <div className="acc-right">
          <div className="acc-form-card">
            <div className="acc-form-card__header">
              <h2 className="acc-form-card__title">Sign In</h2>
              <p className="acc-form-card__sub">
                Use the email you booked with and the password from your confirmation email.
              </p>
            </div>

            <form className="acc-form" onSubmit={handleSubmit} noValidate>
              {/* email */}
              <div className="acc-field">
                <label htmlFor="acc-email">Email Address</label>
                <div className="acc-input-wrap">
                  <FaEnvelope className="acc-input-icon" />
                  <input
                    id="acc-email"
                    type="email"
                    placeholder="jane.smith@email.com"
                    value={email}
                    onChange={e => { setEmail(e.target.value); setMsg(''); }}
                    autoComplete="email"
                    required
                  />
                </div>
              </div>

              {/* password */}
              <div className="acc-field">
                <label htmlFor="acc-password">Password</label>
                <div className="acc-input-wrap">
                  <FaLock className="acc-input-icon" />
                  <input
                    id="acc-password"
                    type={showPwd ? 'text' : 'password'}
                    placeholder="Your password"
                    value={password}
                    onChange={e => { setPassword(e.target.value); setMsg(''); }}
                    autoComplete="current-password"
                    required
                  />
                  <button
                    type="button"
                    className="acc-toggle-pwd"
                    onClick={() => setShowPwd(p => !p)}
                    aria-label={showPwd ? 'Hide password' : 'Show password'}
                  >
                    {showPwd ? <FaEyeSlash /> : <FaEye />}
                  </button>
                </div>
              </div>

              {/* error banner */}
              {(msg || authError) && (
                <div className="acc-alert acc-alert--error">
                  <FaTimesCircle />
                  {msg || authError}
                </div>
              )}

              {/* submit */}
              <button
                type="submit"
                className="acc-btn-submit"
                disabled={status === 'submitting'}
              >
                {status === 'submitting'
                  ? <><FaSpinner className="acc-spin" /> Signing in…</>
                  : 'Sign In to My Account'}
              </button>

              <p className="acc-help-text">
                Forgot your password? Contact us at{' '}
                <a href="mailto:enquiries@sisonketravels.co.zw" className="acc-link">
                  enquiries@sisonketravels.co.zw
                </a>{' '}
                and we'll reset it for you.
              </p>
            </form>

            <div className="acc-form-card__footer">
              <FaSuitcase style={{ color:'#C9A84C' }} />
              <span>New customer? <Link to="/Holiday_Packages" className="acc-link">Book a package</Link> to create your account automatically.</span>
            </div>
          </div>
        </div>

      </div>
      <Footer />
    </div>
  );
}
