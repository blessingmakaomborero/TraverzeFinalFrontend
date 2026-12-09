import React, { useState } from 'react';
import LoginForm from './LoginForm';
import logo from '../../../../../assets/sisonke-logo.png';
import { FaSignOutAlt, FaCircle } from 'react-icons/fa';
import { MdSupportAgent } from 'react-icons/md';
import AgentInbox from '../AgentInbox';
import { clearAgentSession, loadAgentSession } from '../liveChatClient';

const AGENT_HEADER_STYLE = {
  position: 'fixed', top: 0, left: 0, right: 0, zIndex: 1000,
  background: 'linear-gradient(135deg, #0A1628 0%, #1E3460 100%)',
  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
  padding: '0 24px', height: 60,
  boxShadow: '0 2px 16px rgba(10,22,40,0.35)',
  borderBottom: '2px solid rgba(201,168,76,0.35)',
};

const SupportAdmin = () => {
  const [session, setSession] = useState(() => loadAgentSession());

  const handleLogout = () => {
    clearAgentSession();
    setSession(null);
  };

  if (!session?.jwt) return <LoginForm />;

  const label = session.user?.email || session.user?.username || 'Agent';

  return (
    <div style={{ paddingTop: 60, height: '100vh', background: '#FAF7F2' }}>
      <div style={AGENT_HEADER_STYLE}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <img src={logo} alt="Sisonke Travels" style={{ height: 46, width: 'auto', objectFit: 'contain', filter: 'brightness(0) invert(1)', opacity: 0.92 }} />
          <div style={{ width: 1, height: 32, background: 'rgba(255,255,255,.15)', margin: '0 4px' }} />
          <div>
            <div style={{ fontFamily: "'Inter',serif", fontSize: '0.95rem', fontWeight: 700, color: '#FFFFFF', lineHeight: 1 }}>Agent console</div>
            <div style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.55)', marginTop: 2 }}>Sisonke Travels · Live chat</div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <MdSupportAgent style={{ color: '#C9A84C', fontSize: '1.1rem' }} />
          <div>
            <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#FFFFFF' }}>{label}</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: '0.68rem', color: 'rgba(255,255,255,0.60)' }}>
              <FaCircle style={{ fontSize: '0.5rem', color: '#48BB78' }} />
              Monitoring live chats
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          style={{
            display: 'inline-flex', alignItems: 'center', gap: 6,
            background: 'rgba(229,62,62,0.15)',
            border: '1px solid rgba(229,62,62,0.35)',
            color: '#FC8181', fontSize: '0.78rem', fontWeight: 700,
            padding: '7px 14px', borderRadius: 50, cursor: 'pointer',
            fontFamily: 'inherit',
          }}
        >
          <FaSignOutAlt /> Sign Out
        </button>
      </div>

      <AgentInbox jwt={session.jwt} />
    </div>
  );
};

export default SupportAdmin;
