import React, {
  useState, useRef, useEffect, useCallback, useMemo,
} from 'react';
import axios from 'axios';
import { ChatEngineWrapper, Socket, ChatFeed } from 'react-chat-engine';
import { BACKEND_URL } from '../../../../../customHooks/helper';
import { useAuth } from '../../../../../context/AuthContext';
import './chat.css';

import {
  FaCommentDots, FaTimes, FaPaperPlane,
  FaTrash, FaHeart, FaUserTie, FaRobot,
  FaArrowLeft,
} from 'react-icons/fa';
import { MdFlightTakeoff, MdSupportAgent } from 'react-icons/md';
import { LoadingOutlined } from '@ant-design/icons';

/* ── constants ── */
const CE_PROJECT_ID  = process.env.REACT_APP_CE_PROJECT_ID;
/** Private keys must not ship in the browser — live CE handoff is disabled without a server proxy. */
const CE_PRIVATE_KEY = null;
const AGENT_USERNAME = 'makomborero'; // ChatEngine.io agent username
const LIVE_CHAT_AVAILABLE = Boolean(CE_PROJECT_ID && CE_PRIVATE_KEY);

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/* ── markdown-lite renderer. Text is escaped before tags are added. ── */
function renderMarkdown(text) {
  if (!text) return '';
  return escapeHtml(text)
    .replace(/\[([^\]]+)\]\(((?:https?:\/\/|mailto:|tel:)[^)\s]+|\/[^)\s]+)\)/g, (_, label, href) => {
      const external = /^(https?:|mailto:|tel:)/.test(href);
      const rel = external ? ' target="_blank" rel="noopener noreferrer"' : '';
      return `<a class="tc-msg__link" href="${href}"${rel}>${label}</a>`;
    })
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.*?)\*/g, '<em>$1</em>')
    .replace(/\n/g, '<br />');
}

const fmtTime = () =>
  new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

/* ── escalation triggers — these chips/phrases hand off to live agent ── */
const ESCALATION_TRIGGERS = [
  'talk to an agent', 'talk to agent', 'live agent', 'live consultant',
  'real person', 'speak to someone', 'call now', 'whatsapp us',
];
const shouldEscalate = (text) =>
  ESCALATION_TRIGGERS.some(t => text.toLowerCase().includes(t));

/* ── initial AI message ── */
const INIT_MSG = {
  id: 0, role: 'bot', time: fmtTime(),
  text: "Hello — I'm **Tara** at **Sisonke Travels**.\n\nAsk me about packages, flight estimates, payments, or your own bookings once you're signed in.",
  chips: ['Show me packages', 'Flight prices', 'How do I pay?', 'My bookings'],
};

/* ═══════════════════════════════════════════════════════════
   MAIN COMPONENT
═══════════════════════════════════════════════════════════ */
const STARTERS = [
  'Weekend in Victoria Falls',
  'Safari packages',
  'Flight prices',
  'How do I pay?',
];

export default function TravelChat() {
  const { jwt, user, isLoggedIn } = useAuth();
  /* window state */
  const [open,    setOpen]    = useState(false);
  const [started, setStarted] = useState(false);
  const [unread,  setUnread]  = useState(1);

  /* AI chat state */
  const [messages, setMessages] = useState([INIT_MSG]);
  const [input,    setInput]    = useState('');
  const [aiLoading, setAiLoading] = useState(false);

  /* mode: 'ai' | 'escalating' | 'live' */
  const [mode, setMode] = useState('ai');

  /* live chat (ChatEngine) state */
  const [liveEmail,  setLiveEmail]  = useState('');
  const [liveUser,   setLiveUser]   = useState(null);
  const [liveChat,   setLiveChat]   = useState(null);
  const [ceLoading,  setCeLoading]  = useState(false);
  const [ceError,    setCeError]    = useState('');
  const [showLiveChat, setShowLiveChat] = useState(false);

  const bottomRef   = useRef(null);
  const textareaRef = useRef(null);
  const msgIdRef    = useRef(1);

  /* scroll to bottom */
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, aiLoading]);

  /* clear unread on open */
  useEffect(() => {
    if (open) setUnread(0);
  }, [open]);

  /* show live chat feed 600ms after CE connection established */
  useEffect(() => {
    if (liveUser && liveChat) {
      const t = setTimeout(() => setShowLiveChat(true), 600);
      return () => clearTimeout(t);
    }
  }, [liveUser, liveChat]);

  /* ── AI: send message ── */
  const sendAI = useCallback(async (text) => {
    const msg = (typeof text === 'string' ? text : input).trim();
    if (!msg || aiLoading) return;

    const userId = ++msgIdRef.current;
    setMessages(prev => [...prev, { id: userId, role: 'user', text: msg, time: fmtTime() }]);
    setInput('');
    if (textareaRef.current) textareaRef.current.style.height = 'auto';
    setAiLoading(true);

    /* check if this message should trigger escalation */
    if (shouldEscalate(msg)) {
      setAiLoading(false);
      const eid = ++msgIdRef.current;
      setMessages(prev => [...prev, {
        id: eid, role: 'bot', time: fmtTime(),
        text: "I'll connect you with one of our **live consultants** right away! 🧑‍💼\n\nPlease enter your email below to start your live chat.",
        chips: [],
      }]);
      setMode('escalating');
      return;
    }

    try {
      const givenName = (user?.username || '').split(/[.\s@]/)[0];
      const res  = await fetch(`${BACKEND_URL}/api/ai-chat`, {
        method:  'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(jwt ? { Authorization: `Bearer ${jwt}` } : {}),
        },
        body:    JSON.stringify({
          message: msg,
          name: /^[A-Za-z]{2,30}$/.test(givenName) ? givenName : '',
          history: messages.slice(-8).map(m => ({ role: m.role, text: m.text })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || 'No response');

      const botId = ++msgIdRef.current;
      setMessages(prev => [...prev, {
        id: botId, role: 'bot', time: fmtTime(),
        text: data.reply, chips: data.chips || [],
      }]);

      /* auto-escalate if AI recommends it */
      if (data.intent === 'human') {
        setTimeout(() => setMode('escalating'), 800);
      }
    } catch {
      const eid = ++msgIdRef.current;
      setMessages(prev => [...prev, {
        id: eid, role: 'bot', time: fmtTime(),
        text: "I'm having trouble connecting right now. Please **try again** or speak to a consultant.",
        chips: ['Try again', '💬 Talk to an agent'],
      }]);
    } finally {
      setAiLoading(false);
    }
  }, [input, aiLoading, messages, jwt, user]);

  const handleKeyDown = e => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendAI(); }
  };

  const handleChip = chip => {
    if (chip === 'Try again') {
      const last = [...messages].reverse().find(m => m.role === 'user');
      if (last) sendAI(last.text);
      return;
    }
    sendAI(chip);
  };

  const clearChat = () => {
    setMessages([{ ...INIT_MSG, id: ++msgIdRef.current, time: fmtTime() }]);
    setMode('ai');
    setLiveUser(null);
    setLiveChat(null);
    setShowLiveChat(false);
    setCeError('');
  };

  /* ── LIVE: create ChatEngine user + chat ── */
  const connectLive = async (e) => {
    e.preventDefault();
    if (!liveEmail.trim()) return;
    if (!LIVE_CHAT_AVAILABLE) {
      setCeError(
        'Live chat is temporarily unavailable. Email enquiries@sisonketravels.co.zw or WhatsApp +263 719 239 230 — or keep chatting with Tara.'
      );
      return;
    }
    setCeLoading(true);
    setCeError('');

    try {
      /* 1. create / get user */
      const userRes = await axios.put(
        'https://api.chatengine.io/users/',
        { username: liveEmail, email: liveEmail, secret: liveEmail },
        { headers: { 'Private-Key': CE_PRIVATE_KEY } }
      );
      const user = userRes.data;

      /* 2. create / get direct chat with agent */
      const chatRes = await axios.put(
        'https://api.chatengine.io/chats/',
        { usernames: [liveEmail, AGENT_USERNAME], is_direct_chat: true },
        {
          headers: {
            'Project-ID': CE_PROJECT_ID,
            'User-Name':  liveEmail,
            'User-Secret': liveEmail,
          },
        }
      );
      const chat = chatRes.data;

      setLiveUser(user);
      setLiveChat(chat);
      setMode('live');

      /* add handoff notice to AI transcript */
      const hid = ++msgIdRef.current;
      setMessages(prev => [...prev, {
        id: hid, role: 'bot', time: fmtTime(),
        text: `✅ You're now connected to a **live consultant**. A Sisonke Travels agent will respond shortly!\n\n_Your AI conversation history is available above for context._`,
        chips: [],
      }]);
    } catch (err) {
      const status = err?.response?.status;
      const detail = err?.response?.data
        ? JSON.stringify(err.response.data).slice(0, 120)
        : err?.message || 'unknown error';

      console.error('ChatEngine connect error:', status, detail);

      /* ── FALLBACK: if CE is unreachable, give direct contact instead ── */
      if (!err?.response || err?.code === 'ERR_NETWORK' || err?.message?.includes('Network')) {
        setMode('ai');
        const fid = ++msgIdRef.current;
        setMessages(prev => [...prev, {
          id: fid, role: 'bot', time: fmtTime(),
          text: `I'm unable to connect to the live chat service right now.\n\nPlease reach a consultant directly:\n\n📞 **+263 719 239 230** (Call/WhatsApp)\n📧 **enquiries@sisonketravels.co.zw**\n\nOr send an enquiry and the office will reply.`,
          chips: ['Submit enquiry', 'WhatsApp us', 'Back to AI'],
        }]);
      } else {
        setCeError(
          status === 401 || status === 403
            ? 'Authentication failed. Please call +263 719 239 230.'
            : status === 404
            ? 'Agent not available right now. Please try again shortly.'
            : `Connection failed (${status || 'network error'}). Please try again or call +263 719 239 230.`
        );
      }
    } finally {
      setCeLoading(false);
    }
  };

  const activeChips = useMemo(() => {
    const lastBot = [...messages].reverse().find(m => m.role === 'bot');
    return lastBot?.chips || [];
  }, [messages]);

  /* ── HEADER label by mode ── */
  const headerLabel = mode === 'live'
    ? 'Live Consultant'
    : mode === 'escalating'
    ? 'Connecting to Agent…'
    : 'Tara · AI Assistant';

  const headerStatus = mode === 'live'
    ? 'Connected · Agent online'
    : mode === 'escalating'
    ? 'Please enter your email'
    : isLoggedIn
    ? 'Online · Can see your trips'
    : 'Online · Responds instantly';

  /* ═══════════════════════════════════════════════════════
     RENDER
  ═══════════════════════════════════════════════════════ */
  return (
    <>
      {/* ── FAB ── */}
      <button
        className={`tc-fab${open ? ' tc-fab--open' : ''}${mode === 'live' ? ' tc-fab--live' : ''}`}
        onClick={() => setOpen(p => !p)}
        aria-label={open ? 'Close chat' : 'Open chat'}
      >
        {open
          ? <FaTimes />
          : mode === 'live'
          ? <MdSupportAgent />
          : <FaCommentDots />}
        {!open && unread > 0 && <span className="tc-fab__badge">{unread}</span>}
      </button>

      {/* ── WINDOW ── */}
      <div
        className={`tc-window${open ? ' tc-window--visible' : ' tc-window--hidden'}`}
        role="dialog" aria-label="Sisonke Travels Chat"
      >
        {/* HEADER */}
        <div className={`tc-header${mode === 'live' ? ' tc-header--live' : ''}`}>
          <div className={`tc-header__avatar${mode === 'live' ? ' tc-header__avatar--live' : ''}`}>
            {mode === 'live' ? <MdSupportAgent /> : <MdFlightTakeoff />}
          </div>
          <div className="tc-header__info">
            <div className="tc-header__name">{headerLabel}</div>
            <div className="tc-header__status">
              <span className={`tc-header__dot${mode === 'live' ? ' tc-header__dot--live' : ''}`} />
              {headerStatus}
            </div>
          </div>
          <div className="tc-header__actions">
            {/* mode toggle */}
            {mode === 'live' && (
              <button
                className="tc-header__btn tc-header__btn--ai"
                title="Switch back to AI"
                onClick={() => setMode('ai')}
              >
                <FaRobot style={{ fontSize:'0.78rem' }} />
              </button>
            )}
            {mode === 'ai' && started && (
              <button
                className="tc-header__btn tc-header__btn--agent"
                title="Connect to live agent"
                onClick={() => setMode('escalating')}
              >
                <FaUserTie style={{ fontSize:'0.75rem' }} />
              </button>
            )}
            <button className="tc-header__btn" onClick={clearChat} title="New conversation">
              <FaTrash style={{ fontSize:'0.72rem' }} />
            </button>
            <button className="tc-header__btn" onClick={() => setOpen(false)} title="Close">
              <FaTimes />
            </button>
          </div>
        </div>

        {/* ── MODE: WELCOME ── */}
        {!started && mode === 'ai' && (
          <div className="tc-welcome">
            <div className="tc-welcome__icon">✈️</div>
            <div className="tc-welcome__title">Plan Your Perfect Trip</div>
            <p className="tc-welcome__sub">
              Tara looks up live packages and flight estimates
              {isLoggedIn ? ', and the bookings on your account' : ''}.
              A consultant is one tap away.
            </p>
            <div className="tc-starters">
              {(isLoggedIn ? ['My bookings', ...STARTERS.slice(0, 3)] : STARTERS).map((prompt) => (
                <button key={prompt} type="button" className="tc-chip" onClick={() => { setStarted(true); sendAI(prompt); }}>
                  {prompt}
                </button>
              ))}
            </div>
            <div style={{ display:'flex', gap:10, flexWrap:'wrap', justifyContent:'center' }}>
              <button type="button" className="tc-welcome__start" onClick={() => setStarted(true)}>
                <FaRobot /> Ask Tara
              </button>
              <button
                className="tc-welcome__start tc-welcome__start--agent"
                onClick={() => { setStarted(true); setMode('escalating'); }}
              >
                <MdSupportAgent /> Live Agent
              </button>
            </div>
          </div>
        )}

        {/* ── MODE: AI CHAT ── */}
        {started && mode === 'ai' && (
          <>
            <div className="tc-messages" role="log" aria-live="polite">
              {messages.map(msg => (
                <div key={msg.id} className={`tc-msg tc-msg--${msg.role}`}>
                  {msg.role === 'bot' && <div className="tc-msg__avatar">T</div>}
                  <div>
                    <div
                      className="tc-msg__bubble"
                      dangerouslySetInnerHTML={{ __html: renderMarkdown(msg.text) }}
                    />
                    <div className="tc-msg__time">{msg.time}</div>
                  </div>
                </div>
              ))}
              {aiLoading && (
                <div className="tc-typing">
                  <div className="tc-msg__avatar">T</div>
                  <div className="tc-typing__dots">
                    <div className="tc-typing__dot" />
                    <div className="tc-typing__dot" />
                    <div className="tc-typing__dot" />
                  </div>
                </div>
              )}
              <div ref={bottomRef} />
            </div>

            {activeChips.length > 0 && !aiLoading && (
              <div className="tc-chips">
                {activeChips.map((chip, i) => (
                  <button key={i} className={`tc-chip${chip.includes('agent') || chip.includes('Agent') ? ' tc-chip--agent' : ''}`} onClick={() => handleChip(chip)}>
                    {chip}
                  </button>
                ))}
              </div>
            )}

            <div className="tc-input-bar">
              <textarea
                ref={textareaRef} rows={1} value={input}
                onChange={e => { setInput(e.target.value); e.target.style.height = 'auto'; e.target.style.height = Math.min(e.target.scrollHeight, 100) + 'px'; }}
                onKeyDown={handleKeyDown}
                placeholder="Ask about flights, packages, bookings…"
                disabled={aiLoading}
              />
              <button className="tc-send" onClick={() => sendAI()} disabled={!input.trim() || aiLoading}>
                <FaPaperPlane />
              </button>
            </div>

            <div className="tc-footer">
              <FaHeart style={{ fontSize:'0.6rem' }} />
              AI · <span style={{ cursor:'pointer', textDecoration:'underline' }} onClick={() => setMode('escalating')}>Switch to live agent</span>
            </div>
          </>
        )}

        {/* ── MODE: ESCALATING — email form ── */}
        {started && mode === 'escalating' && (
          <div className="tc-escalate">
            <div className="tc-escalate__icon"><MdSupportAgent /></div>
            <h3 className="tc-escalate__title">Connect to a Live Consultant</h3>
            <p className="tc-escalate__sub">
              Enter your email to start a live chat with a Sisonke consultant.
            </p>
            <form onSubmit={connectLive} className="tc-escalate__form">
              <input
                type="email"
                placeholder="your@email.com"
                value={liveEmail}
                onChange={e => { setLiveEmail(e.target.value); setCeError(''); }}
                required
                className="tc-escalate__input"
              />
              <button
                type="submit"
                className="tc-escalate__btn"
                disabled={ceLoading || !liveEmail.trim()}
              >
                {ceLoading
                  ? <LoadingOutlined style={{ fontSize:16, color:'#C9A84C' }} />
                  : <><MdSupportAgent /> Start Live Chat</>}
              </button>
            </form>
            {ceError && <p className="tc-escalate__error">{ceError}</p>}

            {/* direct contact alternatives */}
            <div style={{
              width:'100%', maxWidth:300,
              borderTop:'1px solid rgba(10,22,40,0.08)',
              paddingTop:14, marginTop:4,
            }}>
              <p style={{ fontSize:'0.74rem', color:'#9CA3AF', textAlign:'center', marginBottom:10 }}>
                Or reach us directly:
              </p>
              <div style={{ display:'flex', flexDirection:'column', gap:7 }}>
                {[
                  { label:'📞 Call / WhatsApp', href:'https://wa.me/263719239230', val:'+263 719 239 230' },
                  { label:'📧 Email us',         href:'mailto:enquiries@sisonketravels.co.zw', val:'enquiries@...' },
                ].map(c => (
                  <a key={c.href} href={c.href} style={{
                    display:'flex', alignItems:'center', justifyContent:'space-between',
                    padding:'8px 14px', borderRadius:9,
                    background:'rgba(10,22,40,0.04)',
                    border:'1px solid rgba(10,22,40,0.07)',
                    fontSize:'0.78rem', color:'#0A1628',
                    textDecoration:'none', fontWeight:600,
                    transition:'all 0.2s',
                  }}
                  onMouseEnter={e => e.currentTarget.style.background='rgba(201,168,76,0.10)'}
                  onMouseLeave={e => e.currentTarget.style.background='rgba(10,22,40,0.04)'}
                  >
                    <span>{c.label}</span>
                    <span style={{ color:'#9CA3AF', fontWeight:400 }}>{c.val}</span>
                  </a>
                ))}
              </div>
            </div>

            <button className="tc-escalate__back" onClick={() => setMode('ai')}>
              <FaArrowLeft /> Back to AI assistant
            </button>
          </div>
        )}

        {/* ── MODE: LIVE — ChatEngine feed ── */}
        {started && mode === 'live' && (
          <div className="tc-live-wrap">
            {!showLiveChat && (
              <div className="tc-live-connecting">
                <LoadingOutlined style={{ fontSize: 28, color: '#C9A84C' }} />
                <p>Connecting to your consultant…</p>
              </div>
            )}
            {showLiveChat && liveUser && liveChat && (
              <ChatEngineWrapper>
                <Socket
                  projectID={CE_PROJECT_ID}
                  userName={liveUser.username}
                  userSecret={liveUser.secret || liveEmail}
                />
                <ChatFeed
                  activeChat={liveChat.id}
                  style={{ height: '100%', border: 'none' }}
                />
              </ChatEngineWrapper>
            )}
          </div>
        )}

      </div>
    </>
  );
}
