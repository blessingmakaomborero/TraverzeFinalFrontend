import React, {
  useState, useRef, useEffect, useCallback, useMemo,
} from 'react';
import { BACKEND_URL } from '../../../../../customHooks/helper';
import { useAuth } from '../../../../../context/AuthContext';
import {
  clearCustomerSession,
  endLiveChat,
  getLiveSession,
  loadCustomerSession,
  markCustomerRead,
  saveCustomerSession,
  sendCustomerMessage,
  shareLiveEmail,
  startLiveChat,
} from '../liveChatClient';
import './chat.css';

import {
  FaCommentDots, FaTimes, FaPaperPlane,
  FaTrash, FaHeart, FaUserTie, FaRobot,
  FaArrowLeft,
} from 'react-icons/fa';
import { MdFlightTakeoff, MdSupportAgent } from 'react-icons/md';
import { LoadingOutlined } from '@ant-design/icons';

/* ── constants ── */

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
  text: "Hello — I'm **Tara** at **Sisonke Travels**.\n\nI can book a trip in this chat: destination, dates, travellers, then an enquiry or a booking. I can also check prices and, once you're signed in, your own trips.",
  chips: ['Book a trip', 'Show me packages', 'Flight prices', 'My bookings'],
};

/* ═══════════════════════════════════════════════════════════
   MAIN COMPONENT
═══════════════════════════════════════════════════════════ */
const STARTERS = [
  'Book a trip',
  'Show me packages',
  'Flight prices',
  'How do I pay?',
];

export default function TravelChat() {
  const { jwt, user, isLoggedIn, loginFromBooking } = useAuth();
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

  /* live chat — Sisonke consultant session */
  const [liveEmail, setLiveEmail] = useState('');
  const [liveSession, setLiveSession] = useState(null);
  const [liveMessages, setLiveMessages] = useState([]);
  const [liveMeta, setLiveMeta] = useState(null);
  const [liveDraft, setLiveDraft] = useState('');
  const [liveSending, setLiveSending] = useState(false);
  const [ceLoading, setCeLoading] = useState(false);
  const [ceError, setCeError] = useState('');
  const [armLive, setArmLive] = useState(false);
  const [savingEmail, setSavingEmail] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [endingChat, setEndingChat] = useState(false);
  const liveReadRef = useRef(false);
  const bookingDraftRef = useRef(null);
  const connectingRef = useRef(false);

  const bottomRef   = useRef(null);
  const textareaRef = useRef(null);
  const msgIdRef    = useRef(1);

  /* scroll to bottom */
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, aiLoading, liveMessages]);

  useEffect(() => {
    if (user?.email) setLiveEmail((prev) => prev || user.email);
  }, [user]);

  /* clear unread on open */
  useEffect(() => {
    if (open) setUnread(0);
  }, [open]);

  /* resume a chat started earlier in this browser */
  useEffect(() => {
    const saved = loadCustomerSession();
    if (!saved) return undefined;
    let cancel = false;
    (async () => {
      try {
        const data = await getLiveSession(saved);
        if (cancel) return;
        setLiveSession(saved);
        setLiveMeta(data.chat);
        setLiveMessages(data.messages || []);
        setLiveEmail(saved.email || data.chat?.customerEmail || '');
        if (data.chat?.status !== 'closed') {
          setStarted(true);
          setMode('live');
          if ((data.chat?.unreadForCustomer || 0) > 0) setUnread(data.chat.unreadForCustomer);
        }
      } catch {
        if (!cancel) {
          clearCustomerSession();
          setLiveSession(null);
        }
      }
    })();
    return () => { cancel = true; };
  }, []);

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
        text: "I'll connect you with a **live consultant** now. You can chat as a guest.",
        chips: [],
      }]);
      setArmLive(true);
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
          draft: bookingDraftRef.current,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || 'No response');
      if (Object.prototype.hasOwnProperty.call(data, 'draft')) {
        bookingDraftRef.current = data.draft;
      }
      if (data.auth?.jwt) {
        loginFromBooking(data.auth.jwt, {
          id: data.auth.id,
          email: data.auth.email,
          username: data.auth.username,
        });
      }

      const botId = ++msgIdRef.current;
      setMessages(prev => [...prev, {
        id: botId, role: 'bot', time: fmtTime(),
        text: data.reply, chips: data.chips || [],
      }]);

      /* auto-escalate if AI recommends it */
      if (data.intent === 'human') {
        setTimeout(() => setArmLive(true), 800);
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
  }, [input, aiLoading, messages, jwt, user, loginFromBooking]);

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
    setCeError('');
    bookingDraftRef.current = null;
  };

  const applyLive = (session, data) => {
    setLiveSession(session);
    setLiveMeta(data.chat);
    setLiveMessages(data.messages || []);
    setMode('live');
    setStarted(true);
  };

  /* ── LIVE: open a consultant chat. Email is optional. ── */
  const connectLive = async (event) => {
    event?.preventDefault?.();
    if (connectingRef.current) return;
    connectingRef.current = true;
    setStarted(true);
    setOpen(true);
    setMode('escalating');
    setCeLoading(true);
    setCeError('');
    const typed = event ? liveEmail.trim() : '';
    const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(typed) ? typed : '';

    try {
      const saved = loadCustomerSession();
      if (saved?.publicId && saved?.token) {
        try {
          const existing = await getLiveSession(saved);
          if (existing.chat?.status !== 'closed') {
            applyLive(saved, existing);
            return;
          }
        } catch {
          clearCustomerSession();
        }
      }

      const givenName = (user?.username || '').split(/[.\s@]/)[0];
      const data = await startLiveChat({
        email,
        name: /^[A-Za-z]{2,30}$/.test(givenName) ? givenName : '',
        transcript: messages.slice(-6).map((m) => ({ role: m.role, text: m.text })),
        jwt,
      });
      const session = {
        publicId: data.publicId,
        token: data.token,
        email: data.chat?.customerEmail || email,
      };
      saveCustomerSession(session);
      applyLive(session, data);
    } catch (err) {
      setMode('escalating');
      setCeError(err.message || 'Live chat could not start. Call +263 719 239 230 or try again.');
    } finally {
      connectingRef.current = false;
      setCeLoading(false);
    }
  };

  useEffect(() => {
    if (!armLive) return;
    setArmLive(false);
    connectLive();
  }, [armLive]);

  const saveFollowUpEmail = async (event) => {
    event.preventDefault();
    if (!liveSession || savingEmail) return;
    setSavingEmail(true);
    setCeError('');
    try {
      const data = await shareLiveEmail({ ...liveSession, email: liveEmail.trim() });
      setLiveMeta(data.chat);
      saveCustomerSession({ ...liveSession, email: data.chat?.customerEmail || liveEmail.trim() });
    } catch (err) {
      setCeError(err.message || 'That email was not saved.');
    } finally {
      setSavingEmail(false);
    }
  };

  const endLive = async () => {
    if (!liveSession || endingChat) return;
    setEndingChat(true);
    setCeError('');
    try {
      const data = await endLiveChat(liveSession);
      setLiveMeta(data.chat);
      setLiveMessages(data.messages || []);
      setConfirmEnd(false);
    } catch (err) {
      setCeError(err.message || 'The chat could not be ended.');
    } finally {
      setEndingChat(false);
    }
  };

  const sendLive = async (e) => {
    e?.preventDefault();
    const text = liveDraft.trim();
    if (!text || !liveSession || liveSending || liveMeta?.status === 'closed') return;
    setLiveSending(true);
    setCeError('');
    try {
      const data = await sendCustomerMessage({ ...liveSession, text });
      setLiveDraft('');
      setLiveMessages((prev) => [...prev, data.message]);
      if (data.chat) setLiveMeta(data.chat);
    } catch (err) {
      setCeError(err.message || 'Message was not sent.');
    } finally {
      setLiveSending(false);
    }
  };

  useEffect(() => {
    if (!liveSession?.publicId || !liveSession?.token) return undefined;
    let cancel = false;
    const tick = async () => {
      try {
        const data = await getLiveSession(liveSession);
        if (cancel) return;
        setLiveMeta(data.chat);
        setLiveMessages((prev) => {
          const next = data.messages || [];
          if (prev.length === next.length && prev.every((item, index) => item.id === next[index].id && item.body === next[index].body)) {
            return prev;
          }
          return next;
        });
        setCeError((prev) => (prev === 'Reconnecting to the consultant…' ? '' : prev));
        const unreadCount = data.chat?.unreadForCustomer || 0;
        if (!open || mode !== 'live') {
          if (unreadCount > 0) setUnread(unreadCount);
        } else if (unreadCount > 0 && !liveReadRef.current) {
          liveReadRef.current = true;
          markCustomerRead(liveSession).then(() => { liveReadRef.current = false; }).catch(() => { liveReadRef.current = false; });
          setUnread(0);
        }
      } catch (err) {
        if (!cancel && err.status !== 401) {
          setCeError('Reconnecting to the consultant…');
        }
      }
    };
    tick();
    const id = setInterval(tick, 2500);
    return () => {
      cancel = true;
      clearInterval(id);
    };
  }, [liveSession, open, mode]);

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
    ? (liveMeta?.status === 'active'
      ? 'Consultant is here'
      : liveMeta?.status === 'closed'
      ? 'Chat closed'
      : 'Waiting for a consultant')
    : mode === 'escalating'
    ? 'Connecting you now'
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
              <span className="tc-header__status-text">{headerStatus}</span>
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
                onClick={() => setArmLive(true)}
              >
                <FaUserTie style={{ fontSize:'0.75rem' }} />
              </button>
            )}
            {mode !== 'live' && (
              <button className="tc-header__btn" onClick={clearChat} title="New conversation">
                <FaTrash style={{ fontSize:'0.72rem' }} />
              </button>
            )}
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
              Tara can book a trip in this chat, and look up packages and flight estimates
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
                onClick={() => setArmLive(true)}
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
                  <div className="tc-msg__body">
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
              AI · <span style={{ cursor:'pointer', textDecoration:'underline' }} onClick={() => setArmLive(true)}>Switch to live agent</span>
            </div>
          </>
        )}

        {/* ── MODE: ESCALATING — email form ── */}
        {started && mode === 'escalating' && (
          <div className="tc-escalate">
            <div className="tc-escalate__icon"><MdSupportAgent /></div>
            <h3 className="tc-escalate__title">Connect to a Live Consultant</h3>
            <p className="tc-escalate__sub">
              {ceLoading
                ? 'Connecting you now. No email is required.'
                : 'Chat as a guest. Add an email only if you want a follow-up.'}
            </p>
            {ceLoading ? (
              <div className="tc-live-connecting">
                <LoadingOutlined style={{ fontSize: 28, color: '#059669' }} />
                <p>Connecting you to a consultant…</p>
              </div>
            ) : (
              <form onSubmit={connectLive} className="tc-escalate__form">
                <label className="tc-sr" htmlFor="tc-optional-email">Email for a follow-up, optional</label>
                <input
                  id="tc-optional-email"
                  type="email"
                  placeholder="Email for a follow-up (optional)"
                  value={liveEmail}
                  onChange={e => { setLiveEmail(e.target.value); setCeError(''); }}
                  className="tc-escalate__input"
                />
                <button
                  type="submit"
                  className="tc-escalate__btn"
                  disabled={ceLoading}
                >
                  <MdSupportAgent /> Start chat
                </button>
              </form>
            )}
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

        {/* ── MODE: LIVE — consultant thread ── */}
        {started && mode === 'live' && (
          <div className="tc-live-wrap">
            <div className="tc-messages" role="log" aria-live="polite" aria-label="Live chat">
              {liveMessages.length === 0 && (
                <div className="tc-live-connecting">
                  <LoadingOutlined style={{ fontSize: 28, color: '#059669' }} />
                  <p>Connecting to your consultant…</p>
                </div>
              )}
              {liveMessages.map((msg) => (
                <div key={msg.id} className={`tc-msg tc-msg--${msg.sender === 'customer' ? 'user' : msg.sender === 'agent' ? 'bot' : 'system'}`}>
                  {msg.sender === 'agent' && <div className="tc-msg__avatar">S</div>}
                  <div className="tc-msg__body">
                    <div className="tc-msg__bubble">{msg.body}</div>
                    <div className="tc-msg__time">
                      {msg.sender === 'agent' ? 'Consultant' : msg.sender === 'customer' ? 'You' : 'Sisonke'}
                    </div>
                  </div>
                </div>
              ))}
              <div ref={bottomRef} />
            </div>
            {ceError && <p className="tc-escalate__error">{ceError}</p>}
            {liveMeta?.status === 'closed' ? (
              <div className="tc-footer">
                <button type="button" className="tc-escalate__back" onClick={() => {
                  clearCustomerSession();
                  setLiveSession(null);
                  setLiveMessages([]);
                  setLiveMeta(null);
                  setArmLive(true);
                }}>
                  Start a new chat
                </button>
              </div>
            ) : (
              <div className="tc-composer">
                {confirmEnd ? (
                  <div className="tc-end">
                    <p>End this chat? The desk keeps the transcript, and you can start a new one afterwards.</p>
                    <div className="tc-end__actions">
                      <button type="button" className="tc-end-chat" onClick={() => setConfirmEnd(false)} disabled={endingChat}>
                        Keep chatting
                      </button>
                      <button type="button" className="tc-end-chat tc-end-chat--confirm" onClick={endLive} disabled={endingChat}>
                        {endingChat ? 'Ending…' : 'End chat'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                {!liveMeta?.customerEmail && (
                  <form className="tc-guest-email" onSubmit={saveFollowUpEmail}>
                    <label className="tc-sr" htmlFor="tc-followup-email">Email for a follow-up, optional</label>
                    <input
                      id="tc-followup-email"
                      type="email"
                      value={liveEmail}
                      onChange={(e) => setLiveEmail(e.target.value)}
                      placeholder="Email, optional"
                    />
                    <button className="tc-guest-email__btn" type="submit" disabled={savingEmail || !liveEmail.trim()}>
                      {savingEmail ? 'Saving…' : 'Save'}
                    </button>
                  </form>
                )}
                <form className="tc-input-bar" onSubmit={sendLive}>
                  <textarea
                    rows={1}
                    value={liveDraft}
                    onChange={(e) => setLiveDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        sendLive(e);
                      }
                    }}
                    placeholder="Message your consultant…"
                    disabled={liveSending}
                    aria-label="Message to consultant"
                  />
                  <button className="tc-send" type="submit" disabled={!liveDraft.trim() || liveSending} aria-label="Send">
                    <FaPaperPlane />
                  </button>
                </form>
                <button type="button" className="tc-end-chat" onClick={() => setConfirmEnd(true)}>
                  End chat
                </button>
                  </>
                )}
              </div>
            )}
          </div>
        )}

      </div>
    </>
  );
}
