import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  getInbox,
  getAgentThread,
  sendAgentMessage,
  markAgentRead,
  closeAgentChat,
} from './liveChatClient';
import { desktopChatNotice, playChatBeep, requestChatNotifications } from './liveAlerts';
import './agent-inbox.css';

const POLL_MS = 2500;

function formatWhen(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

function statusLabel(status) {
  if (status === 'active') return 'In conversation';
  if (status === 'closed') return 'Closed';
  return 'Waiting';
}

export function LiveChatBell({ jwt }) {
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [error, setError] = useState('');
  const lastUnread = useRef(null);

  useEffect(() => {
    if (!jwt || open) return undefined;
    let cancel = false;
    const tick = async () => {
      try {
        const data = await getInbox(jwt);
        if (cancel) return;
        const next = data.unreadTotal || 0;
        if (next > (lastUnread.current ?? -1) && lastUnread.current != null) {
          playChatBeep();
          const newest = (data.chats || []).find((chat) => chat.unreadForAgent > 0);
          desktopChatNotice(
            'Sisonke live chat',
            newest
              ? `${newest.customerName || newest.customerEmail}: ${newest.lastMessagePreview || 'New message'}`
              : 'A customer sent a new message.'
          );
        } else if (lastUnread.current == null && next > 0) {
          playChatBeep();
        }
        lastUnread.current = next;
        setUnread(next);
        setError('');
      } catch (err) {
        if (!cancel) setError(err.status === 403 ? 'not-agent' : err.message);
      }
    };
    tick();
    const id = setInterval(tick, POLL_MS);
    return () => {
      cancel = true;
      clearInterval(id);
    };
  }, [jwt, open]);

  if (error === 'not-agent') return null;

  return (
    <>
      <button
        type="button"
        className="lc-bell"
        aria-label={unread ? `Live chats, ${unread} unread` : 'Live chats'}
        onClick={() => {
          requestChatNotifications();
          setOpen(true);
        }}
      >
        Live chats
        {unread > 0 && <span className="lc-bell__badge">{unread > 9 ? '9+' : unread}</span>}
      </button>
      {open && (
        <div className="lc-drawer" role="dialog" aria-label="Live chats">
          <AgentInbox jwt={jwt} silent onClose={() => setOpen(false)} />
        </div>
      )}
    </>
  );
}

export default function AgentInbox({ jwt, silent = false, onClose }) {
  const [chats, setChats] = useState([]);
  const [unreadTotal, setUnreadTotal] = useState(0);
  const [activeId, setActiveId] = useState('');
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [closing, setClosing] = useState(false);
  const lastUnread = useRef(null);
  const bottomRef = useRef(null);
  const activeIdRef = useRef('');

  useEffect(() => { activeIdRef.current = activeId; }, [activeId]);

  const active = useMemo(
    () => chats.find((chat) => chat.publicId === activeId) || null,
    [chats, activeId]
  );

  const refreshInbox = useCallback(async () => {
    const data = await getInbox(jwt);
    setChats(data.chats || []);
    setUnreadTotal(data.unreadTotal || 0);
    return data;
  }, [jwt]);

  useEffect(() => {
    if (!jwt) return undefined;
    let cancel = false;
    const tick = async () => {
      try {
        const data = await refreshInbox();
        if (cancel) return;
        const next = data.unreadTotal || 0;
        if (!silent && next > (lastUnread.current || 0) && (lastUnread.current != null || next > 0)) {
          if (lastUnread.current != null || next > 0) {
            playChatBeep();
            const newest = (data.chats || []).find((chat) => chat.unreadForAgent > 0);
            desktopChatNotice(
              'Sisonke live chat',
              newest
                ? `${newest.customerName || newest.customerEmail}: ${newest.lastMessagePreview || 'New message'}`
                : 'A customer is waiting.'
            );
          }
        }
        lastUnread.current = next;
        if (!silent) {
          document.title = next > 0 ? `(${next}) Agent console · Sisonke` : 'Agent console · Sisonke';
        }
        setError('');
        const current = activeIdRef.current;
        if (current) {
          const thread = await getAgentThread(jwt, current);
          if (cancel) return;
          setMessages(thread.messages || []);
          if ((thread.chat?.unreadForAgent || 0) > 0) {
            await markAgentRead(jwt, current);
          }
        }
      } catch (err) {
        if (!cancel) {
          setError(err.status === 401
            ? 'Your agent session expired. Sign in again.'
            : err.message);
        }
      }
    };
    tick();
    const id = setInterval(tick, POLL_MS);
    return () => {
      cancel = true;
      clearInterval(id);
      if (!silent) document.title = 'Sisonke Travels';
    };
  }, [jwt, refreshInbox, silent]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, activeId]);

  const openChat = async (publicId) => {
    setActiveId(publicId);
    setError('');
    try {
      const thread = await getAgentThread(jwt, publicId);
      setMessages(thread.messages || []);
      if ((thread.chat?.unreadForAgent || 0) > 0) {
        await markAgentRead(jwt, publicId);
        refreshInbox().catch(() => {});
      }
    } catch (err) {
      setError(err.message);
    }
  };

  const send = async (event) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text || !activeId || sending) return;
    setSending(true);
    setError('');
    try {
      const data = await sendAgentMessage(jwt, activeId, text);
      setDraft('');
      setMessages((prev) => [...prev, data.message]);
      await refreshInbox();
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  };

  const closeChat = async () => {
    if (!activeId || closing) return;
    setClosing(true);
    setError('');
    try {
      await closeAgentChat(jwt, activeId);
      setActiveId('');
      setMessages([]);
      await refreshInbox();
    } catch (err) {
      setError(err.message);
    } finally {
      setClosing(false);
    }
  };

  return (
    <div className={`lc-inbox${onClose ? ' lc-inbox--drawer' : ''}`}>
      <aside className="lc-inbox__list" aria-label="Live conversations">
        <div className="lc-inbox__list-head">
          <h2>Live chats</h2>
          {unreadTotal > 0 && <span className="lc-inbox__count">{unreadTotal} unread</span>}
          {onClose && (
            <button type="button" className="lc-inbox__close" onClick={onClose}>
              Close
            </button>
          )}
        </div>
        {chats.length === 0 && (
          <p className="lc-inbox__empty">No open chats. New customer chats appear here.</p>
        )}
        <ul>
          {chats.map((chat) => (
            <li key={chat.publicId}>
              <button
                type="button"
                className={chat.publicId === activeId ? 'is-active' : ''}
                onClick={() => openChat(chat.publicId)}
              >
                <span className="lc-inbox__who">
                  {chat.customerName || chat.customerEmail}
                  {chat.unreadForAgent > 0 && (
                    <span className="lc-inbox__dot">{chat.unreadForAgent}</span>
                  )}
                </span>
                <span className="lc-inbox__meta">
                  {statusLabel(chat.status)} · {formatWhen(chat.lastMessageAt)}
                </span>
                <span className="lc-inbox__preview">{chat.lastMessagePreview || 'Waiting'}</span>
              </button>
            </li>
          ))}
        </ul>
      </aside>

      <section className="lc-inbox__thread" aria-live="polite">
        {!active && (
          <div className="lc-inbox__placeholder">
            <h3>Select a conversation</h3>
            <p>Customer messages show up within a few seconds. A sound and a browser alert fire when you are in another window.</p>
          </div>
        )}
        {active && (
          <>
            <header className="lc-thread__head">
              <div>
                <h3>{active.customerName || 'Customer'}</h3>
                <p>{active.customerEmail || 'No email yet'} · {active.publicId} · {statusLabel(active.status)}</p>
              </div>
              {active.status !== 'closed' && (
                <button type="button" className="lc-thread__close" onClick={closeChat} disabled={closing}>
                  {closing ? 'Closing…' : 'Close chat'}
                </button>
              )}
            </header>
            <div className="lc-thread__log" role="log" aria-label="Messages">
              {messages.map((msg) => (
                <article key={msg.id} className={`lc-bubble lc-bubble--${msg.sender}`}>
                  <p>{msg.body}</p>
                  <time dateTime={msg.createdAt}>{formatWhen(msg.createdAt)}</time>
                </article>
              ))}
              <div ref={bottomRef} />
            </div>
            {active.status === 'closed' ? (
              <p className="lc-thread__ended">This chat has ended. The transcript stays here.</p>
            ) : (
            <form className="lc-thread__form" onSubmit={send}>
              <label className="lc-sr" htmlFor="agent-reply">Reply to customer</label>
              <textarea
                id="agent-reply"
                rows={2}
                value={draft}
                placeholder="Write a reply…"
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    send(e);
                  }
                }}
              />
              <button type="submit" disabled={sending || !draft.trim()}>
                {sending ? 'Sending…' : 'Send'}
              </button>
            </form>
            )}
          </>
        )}
        {error && <p className="lc-inbox__error" role="alert">{error}</p>}
      </section>
    </div>
  );
}
