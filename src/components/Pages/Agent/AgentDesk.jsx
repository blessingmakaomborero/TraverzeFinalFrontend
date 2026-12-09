import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../../context/AuthContext';
import { BACKEND_URL } from '../../../customHooks/helper';
import './agent-desk.css';
import { formInput, formSelect, formTextarea, formCheckbox } from '../../forms/formClasses';
import { LiveChatBell } from '../Home/support_chat/AgentInbox';

/** Ops-only chrome — public luxury Navbar is hidden on /agent/desk (fixed/light contrast clash). */
function DeskOpsBar({ email, onRefresh, busy, extra }) {
  return (
    <header className="ad-opsbar" role="banner">
      <div className="ad-opsbar__brand">
        <Link to="/" className="ad-opsbar__logo">Sisonke Travels</Link>
        <span className="ad-opsbar__sep" aria-hidden="true">/</span>
        <span className="ad-opsbar__product">Agent desk</span>
      </div>
      <div className="ad-opsbar__right">
        {email ? (
          <p className="ad-opsbar__user">
            Signed in as <strong>{email}</strong>
          </p>
        ) : (
          <p className="ad-opsbar__user">Ops console · sign in required</p>
        )}
        <nav className="ad-opsbar__nav" aria-label="Desk shortcuts">
          <Link to="/">Site home</Link>
          <Link to="/dashboard">Dashboard</Link>
          {typeof onRefresh === 'function' && (
            <button type="button" className="ad-opsbar__refresh" disabled={busy} onClick={onRefresh}>
              Refresh
            </button>
          )}
          {extra}
        </nav>
      </div>
    </header>
  );
}

const TAMS_STAGES = [
  'new', 'profiling', 'requirements', 'research', 'quotation',
  'awaiting_approval', 'approved', 'booking', 'in_progress',
  'travel', 'post_travel', 'closed', 'cancelled',
];

const FLT_STATUSES = [
  'New', 'Under Review', 'Searching', 'Quotation Sent', 'Awaiting Response',
  'Accepted', 'Awaiting Payment', 'Ticket Issued', 'Cancelled', 'Closed',
];

const FLT_KPI = ['New', 'Under Review', 'Searching', 'Quotation Sent', 'Awaiting Response', 'Accepted'];
const TAMS_KPI = ['new', 'quotation', 'awaiting_approval', 'approved', 'in_progress', 'closed'];

const defaultQuoteLines = [
  { type: 'flight', description: 'Return flights', amount: 0, supplier: '' },
  { type: 'hotel', description: 'Hotel stay', amount: 0, supplier: '' },
];

function chipClass(status) {
  const s = String(status || '');
  if (/cancel|reject/i.test(s)) return 'ad-chip ad-chip--bad';
  if (/accept|approv|issued|closed|ticket/i.test(s)) return 'ad-chip ad-chip--ok';
  if (/search|quot|await|payment|review/i.test(s)) return 'ad-chip ad-chip--warn';
  return 'ad-chip ad-chip--new';
}

function fmtDate(v) {
  if (!v) return '—';
  try {
    return new Date(v).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  } catch {
    return String(v);
  }
}

function matchesRef(row, q) {
  if (!q) return true;
  const needle = q.trim().toLowerCase();
  const hay = [
    row.enquiryRef,
    row.ref,
    row.destination,
    row.DepartureAirport,
    row.ArrivalAirport,
    row.FirstName,
    row.LastName,
    row.Email,
    row.customer?.fullName,
    row.customer?.email,
    row.assignedAgent,
    row.status,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return hay.includes(needle);
}

export default function AgentDesk() {
  const { jwt, isLoggedIn, login, user } = useAuth();
  const [tab, setTab] = useState('flights');
  const [view, setView] = useState('table');
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [msg, setMsg] = useState('');
  const [msgErr, setMsgErr] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loginForm, setLoginForm] = useState({ email: '', password: '' });

  /* Flights */
  const [fltBoard, setFltBoard] = useState({});
  const [fltRows, setFltRows] = useState([]);
  const [fltId, setFltId] = useState(null);
  const [flt, setFlt] = useState(null);
  const [fltAgent, setFltAgent] = useState('Harare Agent');
  const [fltSearch, setFltSearch] = useState('');
  const [fltQuote, setFltQuote] = useState({ amount: '850', currency: 'USD', details: '' });
  const [fltContact, setFltContact] = useState('');
  const [fltReply, setFltReply] = useState('');
  const [fltAttachName, setFltAttachName] = useState('');
  const [fltAttachText, setFltAttachText] = useState('');
  const [fltTicket, setFltTicket] = useState({ pnr: '', eTicket: '' });
  const [tamsPay, setTamsPay] = useState({ amount: '', method: 'Bank Transfer', reference: '' });
  const [tamsTicket, setTamsTicket] = useState({ reservationId: '', pnr: '', eTicket: '' });
  const [tamsVisa, setTamsVisa] = useState({ country: '', visaType: 'tourist', applicantName: '', passportNumber: '' });

  /* TAMS */
  const [board, setBoard] = useState({});
  const [selectedId, setSelectedId] = useState(null);
  const [enquiry, setEnquiry] = useState(null);
  const [booking, setBooking] = useState(null);
  const [profileForm, setProfileForm] = useState({ nationality: '', passportNumber: '', assignedAgent: 'Agent' });
  const [researchNotes, setResearchNotes] = useState('');
  const [quoteLines, setQuoteLines] = useState(defaultQuoteLines);
  const [reqText, setReqText] = useState('flight|HRE-DXB return\nhotel|City hotel\nvisa|Tourist visa');

  const authHeaders = useMemo(() => ({
    'Content-Type': 'application/json',
    ...(jwt ? { Authorization: `Bearer ${jwt}` } : {}),
  }), [jwt]);

  const notify = (text, isError = false) => {
    setMsg(text);
    setMsgErr(isError);
  };

  const refreshFlights = useCallback(async () => {
    const res = await fetch(`${BACKEND_URL}/api/flight-enquiries`);
    const data = await res.json();
    if (res.ok) {
      setFltBoard(data.byStatus || {});
      setFltRows(data.rows || []);
    }
  }, []);

  const refreshBoard = useCallback(async () => {
    if (!jwt) return;
    const res = await fetch(`${BACKEND_URL}/api/tams/board`, { headers: authHeaders });
    const data = await res.json();
    if (res.ok) setBoard(data.board || {});
  }, [jwt, authHeaders]);

  const loadFlt = useCallback(async (id) => {
    if (!id) return;
    setBusy(true);
    try {
      const res = await fetch(`${BACKEND_URL}/api/flight-enquiries/${id}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || 'Load failed');
      setFlt(data.enquiry);
      setFltId(id);
      setFltSearch(data.enquiry?.searchNotes || '');
      if (data.enquiry?.quotationAmount != null) {
        setFltQuote({
          amount: String(data.enquiry.quotationAmount),
          currency: data.enquiry.quotationCurrency || 'USD',
          details: data.enquiry.quotationDetails || '',
        });
      }
      if (data.enquiry?.assignedAgent) setFltAgent(data.enquiry.assignedAgent);
    } catch (e) {
      notify(e.message, true);
    } finally {
      setBusy(false);
    }
  }, []);

  const loadEnquiry = useCallback(async (id) => {
    if (!id || !jwt) return;
    setBusy(true);
    try {
      const res = await fetch(`${BACKEND_URL}/api/tams/enquiries/${id}`, { headers: authHeaders });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || 'Load failed');
      setEnquiry(data.enquiry);
      setSelectedId(id);
      setResearchNotes(data.enquiry?.researchNotes || '');
      if (data.enquiry?.assignedAgent) {
        setProfileForm((p) => ({ ...p, assignedAgent: data.enquiry.assignedAgent }));
      }
      if (data.enquiry?.booking?.id) {
        const br = await fetch(`${BACKEND_URL}/api/tams/bookings/${data.enquiry.booking.id}`, { headers: authHeaders });
        const bd = await br.json();
        if (br.ok) setBooking(bd.booking);
      } else {
        setBooking(null);
      }
    } catch (e) {
      notify(e.message, true);
    } finally {
      setBusy(false);
    }
  }, [jwt, authHeaders]);

  useEffect(() => { refreshFlights(); }, [refreshFlights]);
  useEffect(() => { refreshBoard(); }, [refreshBoard]);

  const post = async (path, body) => {
    const res = await fetch(`${BACKEND_URL}${path}`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify(body || {}),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error?.message || data?.message || 'Request failed');
    return data;
  };

  const patch = async (path, body) => {
    const res = await fetch(`${BACKEND_URL}${path}`, {
      method: 'PATCH',
      headers: authHeaders,
      body: JSON.stringify(body || {}),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error?.message || 'Request failed');
    return data;
  };

  const run = async (label, fn) => {
    setBusy(true);
    notify('');
    try {
      await fn();
      notify(label);
      await refreshFlights();
      await refreshBoard();
      if (fltId) await loadFlt(fltId);
      if (selectedId) await loadEnquiry(selectedId);
    } catch (e) {
      notify(e.message || String(e), true);
    } finally {
      setBusy(false);
    }
  };

  const tamsRows = useMemo(() => {
    const rows = [];
    Object.entries(board || {}).forEach(([status, list]) => {
      (list || []).forEach((e) => rows.push({ ...e, status: e.status || status }));
    });
    rows.sort((a, b) => String(b.enquiryRef || '').localeCompare(String(a.enquiryRef || '')));
    return rows;
  }, [board]);

  const filteredFlights = useMemo(() => {
    return (fltRows || []).filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      return matchesRef(r, q);
    });
  }, [fltRows, statusFilter, q]);

  const filteredTams = useMemo(() => {
    return tamsRows.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      return matchesRef(r, q);
    });
  }, [tamsRows, statusFilter, q]);

  const fltKpis = useMemo(() => {
    const counts = Object.fromEntries(FLT_KPI.map((s) => [s, (fltBoard[s] || []).length]));
    counts.All = fltRows.length;
    return counts;
  }, [fltBoard, fltRows]);

  const tamsKpis = useMemo(() => {
    const counts = Object.fromEntries(TAMS_KPI.map((s) => [s, (board[s] || []).length]));
    counts.All = tamsRows.length;
    return counts;
  }, [board, tamsRows]);

  const closeDrawer = () => {
    setFlt(null); setFltId(null);
    setEnquiry(null); setSelectedId(null); setBooking(null);
  };

  if (!isLoggedIn) {
    return (
      <main className="ad">
        <DeskOpsBar />
        <section className="ad-login">
          <p className="ad-kicker">Sisonke Travels ops</p>
          <h1>Agent desk</h1>
          <p>Sign in to manage live flight enquiries and the TAMS pipeline. No demo placeholders — data comes from Strapi.</p>
          <form onSubmit={async (e) => {
            e.preventDefault();
            const r = await login(loginForm.email, loginForm.password);
            if (!r.ok) notify(r.error || 'Sign-in failed', true);
          }}>
            <input
              placeholder="Email"
              type="email"
              autoComplete="username"
              value={loginForm.email}
              onChange={(e) => setLoginForm({ ...loginForm, email: e.target.value })}
              required
            />
            <input
              type="password"
              placeholder="Password"
              autoComplete="current-password"
              value={loginForm.password}
              onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
              required
            />
            <button type="submit">Sign in</button>
          </form>
          {msg && <p className={`ad-msg ${msgErr ? 'ad-msg--error' : ''}`}>{msg}</p>}
          <p style={{ marginTop: '1rem' }}><Link to="/">← Back to site</Link></p>
        </section>
      </main>
    );
  }

  const activeStatuses = tab === 'flights' ? FLT_STATUSES : TAMS_STAGES;
  const drawerOpen = tab === 'flights' ? !!flt : !!enquiry;

  return (
    <main className="ad">
      <DeskOpsBar
        email={user?.email}
        busy={busy}
        onRefresh={() => run('Refreshed', async () => { await refreshFlights(); await refreshBoard(); })}
        extra={jwt ? <LiveChatBell jwt={jwt} /> : null}
      />
      <div className="ad-shell">
        <header className="ad-top">
          <div className="ad-top__titleblock">
            <p className="ad-kicker">Harare ops console</p>
            <h1>Queues &amp; pipeline</h1>
            <p className="ad-top__sub">
              Live Strapi APIs · Flight Option A + TAMS · No demo data
            </p>
          </div>
          <div className="ad-top__actions">
            <div className="ad-tabs" role="tablist" aria-label="Desk queues">
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'flights'}
                className={tab === 'flights' ? 'is-active' : ''}
                onClick={() => { setTab('flights'); setStatusFilter('all'); setQ(''); closeDrawer(); }}
              >
                Flight enquiries ({fltRows.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'tams'}
                className={tab === 'tams' ? 'is-active' : ''}
                onClick={() => { setTab('tams'); setStatusFilter('all'); setQ(''); closeDrawer(); }}
              >
                TAMS pipeline ({tamsRows.length})
              </button>
            </div>
          </div>
        </header>

        {msg && <p className={`ad-msg ${msgErr ? 'ad-msg--error' : ''}`} role="status">{msg}</p>}

        {/* KPI strip */}
        <div className="ad-kpi" aria-label="Queue KPIs">
          <div className={`ad-kpi__card ${statusFilter === 'all' ? 'is-active' : ''}`}>
            <button type="button" onClick={() => setStatusFilter('all')}>
              <span className="ad-kpi__val">{tab === 'flights' ? fltKpis.All : tamsKpis.All}</span>
              <span className="ad-kpi__label">All open</span>
            </button>
          </div>
          {(tab === 'flights' ? FLT_KPI : TAMS_KPI).map((key) => (
            <div key={key} className={`ad-kpi__card ${statusFilter === key ? 'is-active' : ''}`}>
              <button type="button" onClick={() => setStatusFilter(key)}>
                <span className="ad-kpi__val">
                  {tab === 'flights' ? (fltKpis[key] || 0) : (tamsKpis[key] || 0)}
                </span>
                <span className="ad-kpi__label">{String(key).replace(/_/g, ' ')}</span>
              </button>
            </div>
          ))}
        </div>

        {/* Filters */}
        <div className="ad-toolbar">
          <div className="ad-search">
            <label className="visually-hidden" htmlFor="ad-q">Search by reference</label>
            <input
              id="ad-q"
              type="search"
              placeholder="Search by FLT-/ENQ- ref, route, customer, agent…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <div className="ad-filter">
            <label className="visually-hidden" htmlFor="ad-status">Status filter</label>
            <select className={formSelect} id="ad-status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="all">All statuses</option>
              {activeStatuses.map((s) => (
                <option key={s} value={s}>{String(s).replace(/_/g, ' ')}</option>
              ))}
            </select>
          </div>
          <div className="ad-view-toggle" role="group" aria-label="View mode">
            <button type="button" className={view === 'table' ? 'is-active' : ''} onClick={() => setView('table')}>Table</button>
            <button type="button" className={view === 'board' ? 'is-active' : ''} onClick={() => setView('board')}>Board</button>
          </div>
        </div>

        <div className={`ad-work ${drawerOpen ? '' : 'ad-work--full'}`}>
          <section className="ad-panel" aria-label={tab === 'flights' ? 'Flight queue' : 'TAMS queue'}>
            {view === 'table' ? (
              <div className="ad-table-wrap">
                {tab === 'flights' ? (
                  filteredFlights.length === 0 ? (
                    <div className="ad-empty">No flight enquiries match this filter.</div>
                  ) : (
                    <table className="ad-table">
                      <thead>
                        <tr>
                          <th>Ref</th>
                          <th>Route</th>
                          <th>Dates</th>
                          <th>Pax</th>
                          <th>Customer</th>
                          <th>Status</th>
                          <th>Agent</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredFlights.map((r) => (
                          <tr
                            key={r.id}
                            className={fltId === r.id ? 'is-active' : ''}
                            onClick={() => loadFlt(r.id)}
                            onKeyDown={(e) => { if (e.key === 'Enter') loadFlt(r.id); }}
                            tabIndex={0}
                          >
                            <td className="ad-ref">{r.enquiryRef || `ID-${r.id}`}</td>
                            <td>{r.DepartureAirport || '?'} → {r.ArrivalAirport || '?'}</td>
                            <td>{fmtDate(r.DepartureDate)}{r.ReturnDate ? ` → ${fmtDate(r.ReturnDate)}` : ''}</td>
                            <td>{r.Adults || 0}A {r.Children || 0}C {r.Infants || 0}I</td>
                            <td>{r.FirstName} {r.LastName}<div style={{ color: '#5b6b75', fontSize: '0.85rem' }}>{r.Email}</div></td>
                            <td><span className={chipClass(r.status)}>{r.status}</span></td>
                            <td>{r.assignedAgent || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )
                ) : (
                  filteredTams.length === 0 ? (
                    <div className="ad-empty">No TAMS cases match this filter.</div>
                  ) : (
                    <table className="ad-table">
                      <thead>
                        <tr>
                          <th>Ref</th>
                          <th>Destination</th>
                          <th>Customer</th>
                          <th>Travellers</th>
                          <th>Status</th>
                          <th>Agent</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredTams.map((r) => (
                          <tr
                            key={r.id}
                            className={selectedId === r.id ? 'is-active' : ''}
                            onClick={() => loadEnquiry(r.id)}
                            onKeyDown={(e) => { if (e.key === 'Enter') loadEnquiry(r.id); }}
                            tabIndex={0}
                          >
                            <td className="ad-ref">{r.enquiryRef}</td>
                            <td>{r.destination || '—'}</td>
                            <td>{r.customer?.fullName || '—'}<div style={{ color: '#5b6b75', fontSize: '0.85rem' }}>{r.customer?.email || ''}</div></td>
                            <td>{r.travellers || 1}</td>
                            <td><span className={chipClass(r.status)}>{String(r.status).replace(/_/g, ' ')}</span></td>
                            <td>{r.assignedAgent || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )
                )}
              </div>
            ) : (
              <div className="ad-board">
                {(tab === 'flights' ? FLT_STATUSES : TAMS_STAGES)
                  .filter((s) => statusFilter === 'all' || statusFilter === s)
                  .map((stage) => {
                    const list = tab === 'flights'
                      ? (fltBoard[stage] || []).filter((r) => matchesRef(r, q))
                      : (board[stage] || []).filter((r) => matchesRef(r, q));
                    return (
                      <div key={stage} className="ad-col">
                        <h3>{String(stage).replace(/_/g, ' ')} <span className="ad-col__count">({list.length})</span></h3>
                        {list.map((e) => (
                          <button
                            key={e.id}
                            type="button"
                            className={`ad-card ${(tab === 'flights' ? fltId : selectedId) === e.id ? 'is-active' : ''}`}
                            onClick={() => (tab === 'flights' ? loadFlt(e.id) : loadEnquiry(e.id))}
                          >
                            <strong>{e.enquiryRef || `ID ${e.id}`}</strong>
                            <span>
                              {tab === 'flights'
                                ? `${e.DepartureAirport || '?'} → ${e.ArrivalAirport || '?'}`
                                : (e.destination || '—')}
                            </span>
                            <em>
                              {tab === 'flights'
                                ? `${e.FirstName || ''} ${e.LastName || ''}`.trim()
                                : (e.customer?.fullName || '—')}
                            </em>
                          </button>
                        ))}
                      </div>
                    );
                  })}
              </div>
            )}
          </section>

          {drawerOpen && (
            <aside className="ad-drawer" aria-label="Case detail">
              {tab === 'flights' && flt ? (
                <>
                  <div className="ad-drawer__head">
                    <div>
                      <h2>{flt.enquiryRef}</h2>
                      <p className="ad-drawer__meta">
                        {flt.FirstName} {flt.LastName} · {flt.Email}
                        {' · '}<span className={chipClass(flt.status)}>{flt.status}</span>
                      </p>
                    </div>
                    <button type="button" className="ad-drawer__close" aria-label="Close detail" onClick={closeDrawer}>×</button>
                  </div>

                  <div className="ad-route">
                    <strong>{flt.TripType}</strong> · {flt.FlightClass}<br />
                    {flt.DepartureAirport} → {flt.ArrivalAirport}<br />
                    Depart {fmtDate(flt.DepartureDate)}
                    {flt.ReturnDate ? ` · Return ${fmtDate(flt.ReturnDate)}` : ''}<br />
                    {flt.Adults || 0} adults · {flt.Children || 0} children · {flt.Infants || 0} infants
                    {flt.Message ? <><br /><em>{flt.Message}</em></> : null}
                  </div>

                  <div className="ad-fields" style={{ marginBottom: '0.85rem' }}>
                    <div className="ad-field">
                      <label htmlFor="flt-agent">Assigned agent</label>
                      <input type="text" className={formInput} id="flt-agent" value={fltAgent} onChange={(e) => setFltAgent(e.target.value)} />
                    </div>
                    <div className="ad-field">
                      <label htmlFor="flt-status">Pipeline status</label>
                      <select className={formSelect}
                        id="flt-status"
                        value={flt.status || 'New'}
                        onChange={(e) => run(`Status → ${e.target.value}`, () =>
                          patch(`/api/flight-enquiries/${flt.id}/status`, { status: e.target.value, by: fltAgent })
                        )}
                      >
                        {FLT_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </div>
                    <div className="ad-field">
                      <label htmlFor="flt-search">Internal search notes</label>
                      <textarea className={formTextarea} id="flt-search" value={fltSearch} onChange={(e) => setFltSearch(e.target.value)} placeholder="Airlines checked, fare options…" />
                    </div>
                  </div>

                  <div className="ad-actions">
                    <button type="button" className="ad-btn ad-btn--primary" disabled={busy}
                      onClick={() => run('Assigned', () => post(`/api/flight-enquiries/${flt.id}/assign`, { assignedAgent: fltAgent }))}>
                      Assign
                    </button>
                    <button type="button" className="ad-btn ad-btn--ghost" disabled={busy}
                      onClick={() => run('Search notes saved', () => post(`/api/flight-enquiries/${flt.id}/search-notes`, { searchNotes: fltSearch, markSearching: true }))}>
                      Save search notes
                    </button>
                  </div>

                  {/* ── Review & respond ── */}
                  <section className="ad-rr" aria-labelledby="ad-rr-heading">
                    <h3 id="ad-rr-heading">Review &amp; respond</h3>
                    <p className="ad-rr__hint">
                      Thread notes marked customer-visible are emailed to <strong>{flt.Email || 'the customer'}</strong> when SMTP works (otherwise stubbed in logs).
                    </p>

                    <div className="ad-thread" role="log" aria-label="Case thread">
                      {(Array.isArray(flt.changeLog) ? flt.changeLog : [])
                        .filter((c) => c && (
                          c.customerVisible
                          || /reply|contact|quotation|assign|status/i.test(String(c.action || ''))
                        ))
                        .slice()
                        .reverse()
                        .map((c, i) => (
                          <article
                            key={`${c.at || i}-${c.action}`}
                            className={`ad-thread__item${c.customerVisible ? ' ad-thread__item--customer' : ''}`}
                          >
                            <header>
                              <strong>{String(c.action || 'note').replace(/_/g, ' ')}</strong>
                              {c.customerVisible ? <span className="ad-thread__badge">Customer path</span> : null}
                              {c.to ? <span className="ad-thread__to">→ {c.to}</span> : null}
                            </header>
                            <p>{c.note || '—'}</p>
                            <footer>
                              {c.channel ? `${c.channel} · ` : ''}
                              {c.emailDelivery ? `email ${c.emailDelivery} · ` : ''}
                              {c.at ? new Date(c.at).toLocaleString() : ''}
                            </footer>
                          </article>
                        ))}
                      {!(flt.changeLog || []).length && (
                        <p className="ad-rr__empty">No thread yet — reply or send a quotation to start.</p>
                      )}
                    </div>

                    <div className="ad-fields">
                      <div className="ad-field">
                        <label htmlFor="flt-reply">Reply to customer</label>
                        <textarea className={formTextarea}
                          id="flt-reply"
                          value={fltReply}
                          onChange={(e) => setFltReply(e.target.value)}
                          placeholder="We found two options on Emirates… Please confirm cabin preference."
                        />
                      </div>
                    </div>
                    <div className="ad-actions">
                      <button
                        type="button"
                        className="ad-btn ad-btn--primary"
                        disabled={busy || !fltReply.trim()}
                        onClick={() => run('Reply sent to customer path', async () => {
                          await post(`/api/flight-enquiries/${flt.id}/reply`, {
                            note: fltReply.trim(),
                            channel: 'email',
                          });
                          setFltReply('');
                        })}
                      >
                        Send reply
                      </button>
                      <button
                        type="button"
                        className="ad-btn ad-btn--ghost"
                        disabled={busy || !(fltContact || fltReply).trim()}
                        onClick={() => run('Internal contact logged', async () => {
                          await post(`/api/flight-enquiries/${flt.id}/contact-note`, {
                            note: (fltContact || fltReply).trim() || 'Called customer',
                            channel: 'phone',
                            visibleToCustomer: false,
                          });
                          setFltContact('');
                        })}
                      >
                        Log internal note
                      </button>
                    </div>
                    <div className="ad-fields" style={{ marginTop: '0.35rem' }}>
                      <div className="ad-field">
                        <label htmlFor="flt-contact">Internal contact note (optional)</label>
                        <input
                          id="flt-contact"
                          value={fltContact}
                          onChange={(e) => setFltContact(e.target.value)}
                          placeholder="Spoke with customer on WhatsApp…"
                        />
                      </div>
                    </div>

                    <div className="ad-rr__quote">
                      <h4>Send quotation</h4>
                      <div className="ad-fields">
                        <div className="ad-quote-amt">
                          <div className="ad-field">
                            <label htmlFor="flt-amt">Amount</label>
                            <input
                              id="flt-amt"
                              inputMode="decimal"
                              value={fltQuote.amount}
                              onChange={(e) => setFltQuote({ ...fltQuote, amount: e.target.value })}
                            />
                          </div>
                          <div className="ad-field">
                            <label htmlFor="flt-cur">Currency</label>
                            <select className={formSelect}
                              id="flt-cur"
                              value={fltQuote.currency || 'USD'}
                              onChange={(e) => setFltQuote({ ...fltQuote, currency: e.target.value })}
                            >
                              {['USD', 'ZAR', 'EUR', 'GBP'].map((c) => <option key={c} value={c}>{c}</option>)}
                            </select>
                          </div>
                        </div>
                        <div className="ad-field">
                          <label htmlFor="flt-qdet">Quotation details</label>
                          <textarea className={formTextarea}
                            id="flt-qdet"
                            value={fltQuote.details}
                            onChange={(e) => setFltQuote({ ...fltQuote, details: e.target.value })}
                            placeholder="Airline, itinerary, baggage, fare rules…"
                          />
                        </div>
                        <div className="ad-field">
                          <label htmlFor="flt-attach">Attach quote text / PDF stub</label>
                          <input
                            id="flt-attach"
                            type="file"
                            accept=".txt,.pdf,.csv,text/plain,application/pdf"
                            onChange={(e) => {
                              const file = e.target.files && e.target.files[0];
                              if (!file) {
                                setFltAttachName('');
                                setFltAttachText('');
                                return;
                              }
                              setFltAttachName(file.name);
                              const reader = new FileReader();
                              reader.onload = () => {
                                const raw = String(reader.result || '');
                                /* PDF binary → stub note; text files kept as body */
                                if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) {
                                  setFltAttachText(
                                    `[PDF stub] ${file.name} (${file.size} bytes) — binary not stored; customer email includes this attachment label.`
                                  );
                                } else {
                                  setFltAttachText(raw.slice(0, 12000));
                                }
                              };
                              if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) {
                                setFltAttachText(
                                  `[PDF stub] ${file.name} (${file.size} bytes) — binary not stored; customer email includes this attachment label.`
                                );
                              } else {
                                reader.readAsText(file);
                              }
                            }}
                          />
                          {fltAttachName ? (
                            <p className="ad-rr__attach-meta">
                              Attached: <strong>{fltAttachName}</strong>
                              {' · '}
                              <button
                                type="button"
                                className="ad-linkish"
                                onClick={() => { setFltAttachName(''); setFltAttachText(''); }}
                              >
                                Clear
                              </button>
                            </p>
                          ) : (
                            <p className="ad-rr__attach-meta">Optional .txt quote body or .pdf stub label (no binary upload).</p>
                          )}
                        </div>
                      </div>

                      {flt.quotationAmount != null && (
                        <p className="ad-drawer__meta" style={{ marginTop: '0.5rem' }}>
                          Last quote on file: <strong>{flt.quotationCurrency} {flt.quotationAmount}</strong>
                          {flt.quotationSentAt ? ` · ${fmtDate(flt.quotationSentAt)}` : ''}
                        </p>
                      )}

                      <div className="ad-actions" style={{ marginTop: '0.65rem' }}>
                        <button
                          type="button"
                          className="ad-btn ad-btn--primary"
                          disabled={busy || !fltQuote.amount || Number.isNaN(parseFloat(fltQuote.amount))}
                          onClick={() => run('Quotation sent · status Quotation Sent', () =>
                            post(`/api/flight-enquiries/${flt.id}/quotation`, {
                              amount: parseFloat(fltQuote.amount),
                              currency: fltQuote.currency || 'USD',
                              details: fltQuote.details,
                              send: true,
                              markAwaitingResponse: false,
                              attachmentName: fltAttachName || undefined,
                              attachmentText: fltAttachText || undefined,
                            })
                          )}
                        >
                          Send quotation
                        </button>
                        <button
                          type="button"
                          className="ad-btn ad-btn--ghost"
                          disabled={busy}
                          onClick={() => run('Marked Quotation Sent', () =>
                            patch(`/api/flight-enquiries/${flt.id}/status`, {
                              status: 'Quotation Sent',
                              by: fltAgent,
                            })
                          )}
                        >
                          Mark Quotation Sent
                        </button>
                        <button
                          type="button"
                          className="ad-btn ad-btn--ghost"
                          disabled={busy || !fltQuote.amount || Number.isNaN(parseFloat(fltQuote.amount))}
                          onClick={() => run('Quote prepared (not emailed)', () =>
                            post(`/api/flight-enquiries/${flt.id}/quotation`, {
                              amount: parseFloat(fltQuote.amount),
                              currency: fltQuote.currency || 'USD',
                              details: fltQuote.details,
                              send: false,
                              markAwaitingResponse: false,
                              attachmentName: fltAttachName || undefined,
                              attachmentText: fltAttachText || undefined,
                            })
                          )}
                        >
                          Save draft quote
                        </button>
                        <button
                          type="button"
                          className="ad-btn ad-btn--primary"
                          disabled={busy || flt.quotationAmount == null || !!flt.tamsEnquiryRef}
                          onClick={() => run('Converted to payable booking', () =>
                            post(`/api/flight-enquiries/${flt.id}/convert-to-booking`, { by: fltAgent })
                          )}
                        >
                          Convert to booking
                        </button>
                      </div>
                      {flt.tamsEnquiryRef ? (
                        <p className="ad-drawer__meta">Linked TAMS {flt.tamsEnquiryRef} — customer pays on dashboard.</p>
                      ) : null}
                      <div className="ad-fields" style={{ marginTop: '0.75rem' }}>
                        <div className="ad-field">
                          <label>PNR (locator)</label>
                          <input type="text" className={formInput} value={fltTicket.pnr} onChange={(e) => setFltTicket({ ...fltTicket, pnr: e.target.value })} />
                        </div>
                        <div className="ad-field">
                          <label>E-ticket (≠ PNR)</label>
                          <input type="text" className={formInput} value={fltTicket.eTicket} onChange={(e) => setFltTicket({ ...fltTicket, eTicket: e.target.value })} />
                        </div>
                        <button
                          type="button"
                          className="ad-btn ad-btn--ghost"
                          disabled={busy || !fltTicket.pnr || !fltTicket.eTicket}
                          onClick={() => run('Ticket issued (PNR ≠ e-ticket)', () =>
                            post(`/api/flight-enquiries/${flt.id}/ticket`, {
                              pnr: fltTicket.pnr,
                              eTicket: fltTicket.eTicket,
                              by: fltAgent,
                            })
                          )}
                        >
                          Issue ticket
                        </button>
                      </div>
                    </div>
                  </section>

                  <div className="ad-log">
                    <h3>Full change log</h3>
                    <ul>
                      {(Array.isArray(flt.changeLog) ? flt.changeLog : []).slice().reverse().map((c, i) => (
                        <li key={i}>
                          <strong>{c.action}</strong> {c.to || ''} — {c.note || ''}{' '}
                          <em>{c.at ? new Date(c.at).toLocaleString() : ''}</em>
                        </li>
                      ))}
                    </ul>
                  </div>
                </>
              ) : null}

              {tab === 'tams' && enquiry ? (
                <>
                  <div className="ad-drawer__head">
                    <div>
                      <h2>{enquiry.enquiryRef}</h2>
                      <p className="ad-drawer__meta">
                        {enquiry.customer?.fullName} · {enquiry.destination}
                        {' · '}<span className={chipClass(enquiry.status)}>{String(enquiry.status).replace(/_/g, ' ')}</span>
                      </p>
                    </div>
                    <button type="button" className="ad-drawer__close" aria-label="Close detail" onClick={closeDrawer}>×</button>
                  </div>

                  <div className="ad-route">
                    {enquiry.origin || 'Harare'} → {enquiry.destination}<br />
                    Travellers: {enquiry.travellers || 1}
                    {enquiry.summary ? <><br /><em>{enquiry.summary}</em></> : null}
                  </div>

                  <div className="ad-actions">
                    <button type="button" className="ad-btn ad-btn--ghost" disabled={busy}
                      onClick={() => run('Profile saved', () => patch(`/api/tams/enquiries/${enquiry.id}/profile`, profileForm))}>
                      1. Profile
                    </button>
                    <button type="button" className="ad-btn ad-btn--ghost" disabled={busy}
                      onClick={() => run('Requirements set', () => {
                        const items = reqText.split('\n').filter(Boolean).map((line) => {
                          const [category, ...rest] = line.split('|');
                          return { category: category.trim(), description: rest.join('|').trim() || category, priority: 'must' };
                        });
                        return post(`/api/tams/enquiries/${enquiry.id}/requirements`, { items });
                      })}>
                      2. Requirements
                    </button>
                    <button type="button" className="ad-btn ad-btn--ghost" disabled={busy}
                      onClick={() => run('Research saved', () => post(`/api/tams/enquiries/${enquiry.id}/research`, { researchNotes, availability: 'mock OK' }))}>
                      3. Research
                    </button>
                    <button type="button" className="ad-btn ad-btn--primary" disabled={busy}
                      onClick={() => run('Quote sent', () => post(`/api/tams/enquiries/${enquiry.id}/quotations`, {
                        title: `${enquiry.destination} — ${enquiry.customer?.fullName}`,
                        send: true,
                        lineItems: quoteLines,
                        taxes: 0,
                      }))}>
                      4. Send quote
                    </button>
                    <button type="button" className="ad-btn ad-btn--primary" disabled={busy}
                      onClick={() => run('Booking created', async () => {
                        const approved = (enquiry.quotations || []).find((qq) => qq.status === 'approved');
                        if (!approved) throw new Error('Customer must approve a quote first');
                        const data = await post(`/api/tams/enquiries/${enquiry.id}/book`, {
                          passengers: [{ name: enquiry.customer?.fullName, type: 'adult' }],
                        });
                        setBooking(data.booking);
                      })}>
                      5. Book
                    </button>
                  </div>

                  <div className="ad-fields">
                    <div className="ad-field">
                      <label>Nationality</label>
                      <input type="text" className={formInput} value={profileForm.nationality} onChange={(e) => setProfileForm({ ...profileForm, nationality: e.target.value })} />
                    </div>
                    <div className="ad-field">
                      <label>Passport</label>
                      <input type="text" className={formInput} value={profileForm.passportNumber} onChange={(e) => setProfileForm({ ...profileForm, passportNumber: e.target.value })} />
                    </div>
                    <div className="ad-field">
                      <label>Assigned agent</label>
                      <input type="text" className={formInput} value={profileForm.assignedAgent} onChange={(e) => setProfileForm({ ...profileForm, assignedAgent: e.target.value })} />
                    </div>
                    <div className="ad-field">
                      <label>Requirements (category|description)</label>
                      <textarea className={formTextarea} rows={3} value={reqText} onChange={(e) => setReqText(e.target.value)} />
                    </div>
                    <div className="ad-field">
                      <label>Research notes</label>
                      <textarea className={formTextarea} rows={3} value={researchNotes} onChange={(e) => setResearchNotes(e.target.value)} />
                    </div>
                  </div>

                  <div className="ad-log">
                    <h3>Quote lines</h3>
                    {quoteLines.map((line, i) => (
                      <div key={i} className="ad-quote-row">
                        <select className={formSelect} value={line.type} onChange={(e) => {
                          const next = [...quoteLines]; next[i] = { ...line, type: e.target.value }; setQuoteLines(next);
                        }}>
                          {['flight', 'hotel', 'transfer', 'insurance', 'visa', 'tour', 'other'].map((t) => (
                            <option key={t} value={t}>{t}</option>
                          ))}
                        </select>
                        <input type="text" className={formInput} value={line.description} onChange={(e) => {
                          const next = [...quoteLines]; next[i] = { ...line, description: e.target.value }; setQuoteLines(next);
                        }} />
                        <input className={formInput} type="number" value={line.amount} onChange={(e) => {
                          const next = [...quoteLines]; next[i] = { ...line, amount: parseFloat(e.target.value) || 0 }; setQuoteLines(next);
                        }} />
                        <input type="text" className={formInput} placeholder="Supplier" value={line.supplier} onChange={(e) => {
                          const next = [...quoteLines]; next[i] = { ...line, supplier: e.target.value }; setQuoteLines(next);
                        }} />
                      </div>
                    ))}
                    <button
                      type="button"
                      className="ad-btn ad-btn--ghost"
                      onClick={() => setQuoteLines([...quoteLines, { type: 'other', description: '', amount: 0, supplier: '' }])}
                    >
                      Add line
                    </button>
                  </div>

                  {booking && (
                    <div className="ad-route" style={{ marginTop: '0.85rem' }}>
                      <strong>Booking {booking.bookingRef}</strong><br />
                      Status <span className={chipClass(booking.status)}>{booking.status}</span>
                      {' · '}Pipeline <span className={chipClass(booking.pipelineStage)}>{booking.pipelineStage}</span>
                      <br />Paid ${booking.amountPaid} / ${booking.totalCost}
                      <div className="ad-fields" style={{ marginTop: '0.75rem' }}>
                        <div className="ad-field">
                          <label>Record payment amount</label>
                          <input type="number" className={formInput} value={tamsPay.amount} onChange={(e) => setTamsPay({ ...tamsPay, amount: e.target.value })} />
                        </div>
                        <div className="ad-field">
                          <label>Method</label>
                          <input type="text" className={formInput} value={tamsPay.method} onChange={(e) => setTamsPay({ ...tamsPay, method: e.target.value })} />
                        </div>
                        <div className="ad-field">
                          <label>Reference</label>
                          <input type="text" className={formInput} value={tamsPay.reference} onChange={(e) => setTamsPay({ ...tamsPay, reference: e.target.value })} />
                        </div>
                        <button
                          type="button"
                          className="ad-btn ad-btn--primary"
                          disabled={busy || !tamsPay.amount}
                          onClick={() => run('Payment recorded', async () => {
                            const data = await post(`/api/tams/bookings/${booking.id}/payments`, {
                              amount: parseFloat(tamsPay.amount),
                              method: tamsPay.method,
                              reference: tamsPay.reference,
                              paymentKind: 'customer',
                            });
                            if (data.booking) setBooking(data.booking);
                          })}
                        >
                          6. Record payment
                        </button>
                        <div className="ad-field">
                          <label>Reservation id (ticket)</label>
                          <input type="text" className={formInput} value={tamsTicket.reservationId} onChange={(e) => setTamsTicket({ ...tamsTicket, reservationId: e.target.value })} placeholder={(booking.reservations || [])[0]?.id || 'id'} />
                        </div>
                        <div className="ad-field">
                          <label>PNR / confirmation</label>
                          <input type="text" className={formInput} value={tamsTicket.pnr} onChange={(e) => setTamsTicket({ ...tamsTicket, pnr: e.target.value })} />
                        </div>
                        <div className="ad-field">
                          <label>E-ticket / voucher</label>
                          <input type="text" className={formInput} value={tamsTicket.eTicket} onChange={(e) => setTamsTicket({ ...tamsTicket, eTicket: e.target.value })} />
                        </div>
                        <button
                          type="button"
                          className="ad-btn ad-btn--ghost"
                          disabled={busy || !tamsTicket.pnr || !tamsTicket.eTicket}
                          onClick={() => run('Ticket/voucher recorded', async () => {
                            const rid = Number(tamsTicket.reservationId) || (booking.reservations || [])[0]?.id;
                            const data = await post(`/api/tams/bookings/${booking.id}/ticket`, {
                              items: [{
                                id: rid,
                                confirmationNo: tamsTicket.pnr,
                                ticketOrVoucher: tamsTicket.eTicket,
                                status: 'ticketed',
                              }],
                            });
                            if (data.booking) setBooking(data.booking);
                          })}
                        >
                          7. Ticket / voucher
                        </button>
                        <div className="ad-field">
                          <label>Visa country</label>
                          <input type="text" className={formInput} value={tamsVisa.country} onChange={(e) => setTamsVisa({ ...tamsVisa, country: e.target.value })} />
                        </div>
                        <div className="ad-field">
                          <label>Visa type</label>
                          <input type="text" className={formInput} value={tamsVisa.visaType} onChange={(e) => setTamsVisa({ ...tamsVisa, visaType: e.target.value })} />
                        </div>
                        <div className="ad-field">
                          <label>Applicant</label>
                          <input type="text" className={formInput} value={tamsVisa.applicantName} onChange={(e) => setTamsVisa({ ...tamsVisa, applicantName: e.target.value })} />
                        </div>
                        <button
                          type="button"
                          className="ad-btn ad-btn--ghost"
                          disabled={busy || !tamsVisa.country}
                          onClick={() => run('Visa case upserted', () =>
                            post(`/api/tams/bookings/${booking.id}/visa`, {
                              country: tamsVisa.country,
                              visaType: tamsVisa.visaType,
                              applicantName: tamsVisa.applicantName || enquiry.customer?.fullName,
                              passportNumber: tamsVisa.passportNumber || undefined,
                              status: 'in_process',
                            })
                          )}
                        >
                          8. Visa case
                        </button>
                        <button
                          type="button"
                          className="ad-btn ad-btn--ghost"
                          disabled={busy}
                          onClick={() => run('Pre-departure seeded', () =>
                            post(`/api/tams/bookings/${booking.id}/pre-departure`, {
                              items: [
                                { title: 'Check passport validity', dueDate: null },
                                { title: 'Confirm transfer / insurance docs', dueDate: null },
                              ],
                            })
                          )}
                        >
                          9. Pre-departure
                        </button>
                        <button
                          type="button"
                          className="ad-btn ad-btn--ghost"
                          disabled={busy}
                          onClick={() => run('File closed', async () => {
                            const data = await post(`/api/tams/bookings/${booking.id}/close`, { notes: 'Closed from agent desk' });
                            if (data.booking) setBooking(data.booking);
                          })}
                        >
                          10. Close file
                        </button>
                      </div>
                      {(booking.reservations || []).length > 0 && (
                        <p className="ad-drawer__meta" style={{ marginTop: 8 }}>
                          Reservations: {(booking.reservations || []).map((r) => `${r.id}:${r.type}`).join(', ')}
                        </p>
                      )}
                    </div>
                  )}
                </>
              ) : null}
            </aside>
          )}
        </div>
      </div>

      <style>{`.visually-hidden{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);border:0;}`}</style>
    </main>
  );
}
