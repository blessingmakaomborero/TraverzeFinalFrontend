import React, { useState } from 'react';
import logo from '../../../../../assets/sisonke-logo.png';
import { FaEye, FaEyeSlash, FaSpinner } from 'react-icons/fa';
import { MdSupportAgent } from 'react-icons/md';
import { BACKEND_URL } from '../../../../../customHooks/helper';
import { saveAgentSession } from '../liveChatClient';
import { requestChatNotifications } from '../liveAlerts';

const LoginForm = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd,  setShowPwd]  = useState(false);
  const [loading,  setLoading]  = useState(false);
  const [error,    setError]    = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const res = await fetch(`${BACKEND_URL}/api/auth/local`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: email.trim(), password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error?.message || 'Incorrect email or password.');
      saveAgentSession(data.jwt, data.user);
      requestChatNotifications();
      window.location.reload();
    } catch (err) {
      setError(err.message || 'Incorrect email or password. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      minHeight: '100vh',
      background: 'linear-gradient(135deg, #0A1628 0%, #1E3460 55%, #0A1628 100%)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: 24,
    }}>
      <div style={{
        background: '#FFFFFF', borderRadius: 20,
        boxShadow: '0 24px 80px rgba(10,22,40,0.45)',
        width: '100%', maxWidth: 420,
        overflow: 'hidden',
        border: '1px solid rgba(201,168,76,0.20)',
      }}>

        {/* header */}
        <div style={{
          background: 'linear-gradient(135deg, #C9A84C, #E8C97A)',
          padding: '24px 32px',
          textAlign: 'center',
        }}>
          <img src={logo} alt="Sisonke Travels" style={{ height: 72, width: 'auto', objectFit:'contain', marginBottom:10 }} />
          <div style={{
            fontFamily: "'Inter', serif",
            fontSize: '1.2rem', fontWeight: 700, color: '#0A1628',
          }}>
            Agent Portal
          </div>
          <div style={{ fontSize: '0.78rem', color: 'rgba(10,22,40,0.60)', marginTop: 3 }}>
            Sisonke Travels · Support Centre
          </div>
        </div>

        {/* form */}
        <div style={{ padding: '28px 32px 24px' }}>
          <div style={{
            display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'center',
            marginBottom: 22, fontSize: '0.88rem', color: '#6B7280',
          }}>
            <MdSupportAgent style={{ color: '#C9A84C', fontSize: '1rem' }} />
            Sign in with your Sisonke account to answer live chats
          </div>

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <label style={{ fontSize: '0.7rem', fontWeight: 700, color: '#0A1628', textTransform: 'uppercase', letterSpacing: '0.07em', display: 'block', marginBottom: 5 }}>
                Email
              </label>
              <input
                type="email"
                value={email}
                onChange={e => { setEmail(e.target.value); setError(''); }}
                placeholder="you@sisonketravels.co.zw"
                autoComplete="username"
                required
                style={{
                  width: '100%', border: '1.5px solid rgba(10,22,40,0.12)',
                  borderRadius: 10, padding: '11px 14px',
                  fontSize: '0.9rem', color: '#0A1628',
                  outline: 'none', fontFamily: 'inherit',
                  boxSizing: 'border-box',
                  transition: 'border-color 0.22s',
                }}
                onFocus={e => e.target.style.borderColor = '#C9A84C'}
                onBlur={e => e.target.style.borderColor = 'rgba(10,22,40,0.12)'}
              />
            </div>

            <div>
              <label style={{ fontSize: '0.7rem', fontWeight: 700, color: '#0A1628', textTransform: 'uppercase', letterSpacing: '0.07em', display: 'block', marginBottom: 5 }}>
                Password
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  type={showPwd ? 'text' : 'password'}
                  value={password}
                  onChange={e => { setPassword(e.target.value); setError(''); }}
                  placeholder="Your password"
                  required
                  style={{
                    width: '100%', border: '1.5px solid rgba(10,22,40,0.12)',
                    borderRadius: 10, padding: '11px 40px 11px 14px',
                    fontSize: '0.9rem', color: '#0A1628',
                    outline: 'none', fontFamily: 'inherit',
                    boxSizing: 'border-box',
                    transition: 'border-color 0.22s',
                  }}
                  onFocus={e => e.target.style.borderColor = '#C9A84C'}
                  onBlur={e => e.target.style.borderColor = 'rgba(10,22,40,0.12)'}
                />
                <button
                  type="button"
                  onClick={() => setShowPwd(p => !p)}
                  style={{
                    position: 'absolute', right: 12, top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none', border: 'none',
                    color: '#9CA3AF', cursor: 'pointer', fontSize: '0.9rem',
                  }}
                >
                  {showPwd ? <FaEyeSlash /> : <FaEye />}
                </button>
              </div>
            </div>

            {error && (
              <div style={{
                background: 'rgba(229,62,62,0.09)',
                border: '1px solid rgba(229,62,62,0.28)',
                borderRadius: 9, padding: '10px 14px',
                fontSize: '0.82rem', color: '#C53030',
              }}>
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              style={{
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                width: '100%', padding: 13, borderRadius: 50, border: 'none',
                background: loading ? 'rgba(10,22,40,0.4)' : 'linear-gradient(135deg, #0A1628, #1E3460)',
                color: '#FFFFFF', fontWeight: 700, fontSize: '0.95rem',
                cursor: loading ? 'not-allowed' : 'pointer',
                fontFamily: 'inherit',
                boxShadow: '0 4px 16px rgba(10,22,40,0.22)',
                transition: 'all 0.25s ease',
                marginTop: 4,
              }}
            >
              {loading
                ? <><FaSpinner style={{ animation: 'spin 0.8s linear infinite' }} /> Signing in…</>
                : <><MdSupportAgent /> Sign In to Agent Portal</>}
            </button>
          </form>
        </div>

        {/* footer */}
        <div style={{
          textAlign: 'center', padding: '12px 0 16px',
          fontSize: '0.72rem', color: '#9CA3AF',
          borderTop: '1px solid rgba(10,22,40,0.07)',
        }}>
          Sisonke Travels · Agent Access Only
        </div>
      </div>

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
};

export default LoginForm;
