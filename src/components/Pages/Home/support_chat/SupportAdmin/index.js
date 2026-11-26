import React, { useState } from 'react';
import { ChatEngine } from 'react-chat-engine';
import LoginForm from './LoginForm';
import logo from '../../../../../assets/sisonke-logo.png';
import { FaSignOutAlt, FaBell, FaCircle } from 'react-icons/fa';
import { MdSupportAgent } from 'react-icons/md';

const AGENT_HEADER_STYLE = {
  position: 'fixed', top: 0, left: 0, right: 0, zIndex: 1000,
  background: 'linear-gradient(135deg, #0A1628 0%, #1E3460 100%)',
  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
  padding: '0 24px', height: 60,
  boxShadow: '0 2px 16px rgba(10,22,40,0.35)',
  borderBottom: '2px solid rgba(201,168,76,0.35)',
};

const SupportAdmin = () => {
  const [notifyCount, setNotifyCount] = useState(0);

  const username = localStorage.getItem('username');
  const password = localStorage.getItem('password');

  const handleLogout = () => {
    localStorage.removeItem('username');
    localStorage.removeItem('password');
    window.location.reload();
  };

  if (!username) return <LoginForm />;

  return (
    <div style={{ paddingTop: 60, height: '100vh', background: '#FAF7F2' }}>

      {/* ── AGENT HEADER ── */}
      <div style={AGENT_HEADER_STYLE}>
        {/* left: logo + title */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <img src={logo} alt="Sisonke Travels" style={{ height:46, width:'auto', objectFit:'contain', filter:'brightness(0) invert(1)', opacity:0.92 }} />
          <div style={{ width:1, height:32, background:'rgba(255,255,255,.15)', margin:'0 4px' }} />
          <div>
            <div style={{ fontFamily:"'Inter',serif", fontSize:'0.95rem', fontWeight:700, color:'#FFFFFF', lineHeight:1 }}>Agent Dashboard</div>
            <div style={{ fontSize:'0.7rem', color:'rgba(255,255,255,0.55)', marginTop:2 }}>Sisonke Travels · Support Centre</div>
          </div>
        </div>

        {/* centre: online indicator */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <MdSupportAgent style={{ color: '#C9A84C', fontSize: '1.1rem' }} />
          <div>
            <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#FFFFFF' }}>
              {username}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: '0.68rem', color: 'rgba(255,255,255,0.60)' }}>
              <FaCircle style={{ fontSize: '0.5rem', color: '#48BB78' }} />
              Online
            </div>
          </div>
        </div>

        {/* right: notifications + logout */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {notifyCount > 0 && (
            <div style={{ position: 'relative' }}>
              <FaBell style={{ color: 'rgba(255,255,255,0.70)', fontSize: '1rem' }} />
              <span style={{
                position: 'absolute', top: -6, right: -6,
                background: '#E53E3E', color: '#fff',
                width: 16, height: 16, borderRadius: '50%',
                fontSize: '0.6rem', fontWeight: 800,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                border: '1.5px solid #0A1628',
              }}>
                {notifyCount}
              </span>
            </div>
          )}
          <button
            onClick={handleLogout}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 6,
              background: 'rgba(229,62,62,0.15)',
              border: '1px solid rgba(229,62,62,0.35)',
              color: '#FC8181', fontSize: '0.78rem', fontWeight: 700,
              padding: '7px 14px', borderRadius: 50, cursor: 'pointer',
              fontFamily: 'inherit', transition: 'all 0.22s ease',
            }}
            onMouseEnter={e => {
              e.currentTarget.style.background = 'rgba(229,62,62,0.30)';
              e.currentTarget.style.color = '#FEB2B2';
            }}
            onMouseLeave={e => {
              e.currentTarget.style.background = 'rgba(229,62,62,0.15)';
              e.currentTarget.style.color = '#FC8181';
            }}
          >
            <FaSignOutAlt /> Sign Out
          </button>
        </div>
      </div>

      {/* ── CHAT ENGINE ── */}
      <ChatEngine
        projectID={process.env.REACT_APP_CE_PROJECT_ID}
        userName={username}
        userSecret={password}
        height='calc(100vh - 60px)'
        onNewMessage={() => {
          setNotifyCount(p => p + 1);
          /* Audio cue is a short click only (no speech). Written cue via badge count. */
          try {
            new Audio('https://chat-engine-assets.s3.amazonaws.com/click.mp3').play().catch(() => {});
          } catch (_) { /* ignore */ }
        }}
        style={{ border: 'none', borderRadius: 0 }}
      />
    </div>
  );
};

export default SupportAdmin;
