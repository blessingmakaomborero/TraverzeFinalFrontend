import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../../navbar/Navbar copy';
import Footer from '../Home/Sections/Footer';
import Year from '../Home/Sections/year';
import { navlinks } from '../../../data/travigodata';
import { useAuth } from '../../../context/AuthContext';
import { BACKEND_URL } from '../../../customHooks/helper';
import { formTextarea } from '../../forms/formClasses';
import './my-trips.css';

const ENQ_STATUS = {
  new: { label: 'Received', next: 'A consultant will open your file shortly.' },
  profiling: { label: 'Profiling', next: 'We are confirming traveller details.' },
  requirements: { label: 'Gathering details', next: 'Share any missing trip details if we ask.' },
  research: { label: 'Researching options', next: 'Your agent is comparing fares and covers.' },
  quotation: { label: 'Quote in progress', next: 'A quotation is being prepared for you.' },
  awaiting_approval: { label: 'Quote ready', next: 'Review the quote and approve or request changes.' },
  approved: { label: 'Quote approved', next: 'We will convert this into a payable booking.' },
  booking: { label: 'Booking', next: 'Reservations are being confirmed.' },
  in_progress: { label: 'Trip in progress', next: 'Track payments and documents on your dashboard.' },
  closed: { label: 'Completed', next: 'This file is closed. Start a new enquiry anytime.' },
  cancelled: { label: 'Cancelled', next: 'This enquiry was cancelled.' },
};

const QUOTE_STATUS = {
  draft: { label: 'Draft', tone: 'muted' },
  sent: { label: 'Awaiting your decision', tone: 'action' },
  viewed: { label: 'Awaiting your decision', tone: 'action' },
  approved: { label: 'Approved by you', tone: 'ok' },
  rejected: { label: 'Changes requested', tone: 'warn' },
  expired: { label: 'Expired', tone: 'muted' },
  superseded: { label: 'Replaced by a newer quote', tone: 'muted' },
};

function plainEnq(status) {
  return ENQ_STATUS[status] || { label: String(status || 'Unknown').replace(/_/g, ' '), next: '' };
}

function plainQuote(status) {
  return QUOTE_STATUS[status] || { label: String(status || 'Unknown').replace(/_/g, ' '), tone: 'muted' };
}

function money(amount, currency = 'USD') {
  if (amount == null || Number.isNaN(Number(amount))) return '—';
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency: currency || 'USD', maximumFractionDigits: 0 }).format(Number(amount));
  } catch {
    return `${currency} ${Number(amount).toLocaleString()}`;
  }
}

function fmtDate(d) {
  if (!d) return '—';
  try {
    return new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  } catch {
    return String(d);
  }
}

function enquiryTitle(e) {
  const dest = e.destination || 'Trip';
  const purpose = e.purpose ? ` · ${e.purpose}` : '';
  return `${dest}${purpose}`;
}

export default function MyTrips() {
  const { jwt, isLoggedIn, authFetch, user } = useAuth();
  const [data, setData] = useState({ enquiries: [], quotations: [], profile: null });
  const [msg, setMsg] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [rejectNotes, setRejectNotes] = useState({});
  const [loading, setLoading] = useState(true);

  const load = async () => {
    if (!jwt) return;
    setLoading(true);
    try {
      const res = await authFetch(`${BACKEND_URL}/api/tams/my`);
      const json = await res.json();
      if (res.ok) setData(json);
      else setMsg(json?.error?.message || 'Could not load trips');
    } catch (e) {
      setMsg(e.message || 'Could not load trips');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [jwt]);

  const enquiries = data.enquiries || [];
  const quotations = data.quotations || [];

  const stats = useMemo(() => {
    const awaiting = quotations.filter((q) => ['sent', 'viewed'].includes(q.status)).length;
    const open = enquiries.filter((e) => !['closed', 'cancelled'].includes(e.status)).length;
    const approved = quotations.filter((q) => q.status === 'approved').length;
    return { awaiting, open, approved };
  }, [enquiries, quotations]);

  const quotesByEnquiry = useMemo(() => {
    const map = {};
    quotations.forEach((q) => {
      const eid = q.enquiry?.id || q.enquiry;
      if (!eid) return;
      if (!map[eid]) map[eid] = [];
      map[eid].push(q);
    });
    return map;
  }, [quotations]);

  const actionableQuotes = quotations.filter((q) => ['sent', 'viewed', 'draft'].includes(q.status));
  const otherQuotes = quotations.filter((q) => !['sent', 'viewed', 'draft'].includes(q.status));

  const approve = async (id) => {
    setBusyId(id);
    setMsg('');
    try {
      const res = await authFetch(`${BACKEND_URL}/api/tams/quotations/${id}/approve`, {
        method: 'POST',
        body: JSON.stringify({}),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message || 'Approve failed');
      setMsg(`Quote ${json.quotation?.quoteRef || ''} approved — we will move to booking next.`);
      await load();
    } catch (e) {
      setMsg(e.message);
    } finally {
      setBusyId(null);
    }
  };

  const reject = async (id) => {
    setBusyId(id);
    setMsg('');
    try {
      const note = (rejectNotes[id] || '').trim();
      const res = await authFetch(`${BACKEND_URL}/api/tams/quotations/${id}/reject`, {
        method: 'POST',
        body: JSON.stringify(note ? { note } : {}),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error?.message || 'Could not request changes');
      setMsg('Changes requested — your agent will revise the quote.');
      setRejectNotes((p) => ({ ...p, [id]: '' }));
      await load();
    } catch (e) {
      setMsg(e.message);
    } finally {
      setBusyId(null);
    }
  };

  if (!isLoggedIn) {
    return (
      <main className="mt">
        <Navbar navlinks={navlinks} solid />
        <section className="mt-shell">
          <p className="mt-kicker">Sisonke account</p>
          <h1>My trips</h1>
          <p className="mt-lead">
            Sign in to follow enquiries, review quotes, and approve or request changes.
          </p>
          <Link to="/account" className="mt-btn mt-btn--primary">Sign in</Link>
        </section>
        <Footer />
        <Year />
      </main>
    );
  }

  const displayName = data.profile?.fullName || user?.username || 'Traveller';

  return (
    <main className="mt">
      <Navbar navlinks={navlinks} solid />
      <section className="mt-shell">
        <header className="mt-hero">
          <div>
            <p className="mt-kicker">Sisonke account</p>
            <h1>My trips</h1>
            <p className="mt-lead">
              Hello {displayName.split(' ')[0]} — follow enquiry → quote → booking with clear status at every step.
            </p>
          </div>
          <div className="mt-hero__actions">
            <Link to="/enquiry" className="mt-btn mt-btn--primary">New enquiry</Link>
            <Link to="/dashboard" className="mt-btn mt-btn--ghost">Bookings dashboard</Link>
          </div>
        </header>

        {msg ? (
          <p className="mt-msg" role="status" aria-live="polite">{msg}</p>
        ) : null}

        <div className="mt-stats" aria-label="Trip summary">
          <div className="mt-stat">
            <span className="mt-stat__n">{stats.open}</span>
            <span className="mt-stat__l">Open enquiries</span>
          </div>
          <div className="mt-stat mt-stat--accent">
            <span className="mt-stat__n">{stats.awaiting}</span>
            <span className="mt-stat__l">Quotes needing your decision</span>
          </div>
          <div className="mt-stat">
            <span className="mt-stat__n">{stats.approved}</span>
            <span className="mt-stat__l">Approved quotes</span>
          </div>
        </div>

        {loading ? (
          <p className="mt-empty">Loading your trips…</p>
        ) : (
          <div className="mt-grid">
            <section className="mt-col" aria-labelledby="mt-enq-h">
              <div className="mt-col__head">
                <h2 id="mt-enq-h">Enquiries</h2>
                <span className="mt-col__count">{enquiries.length}</span>
              </div>
              {enquiries.length === 0 ? (
                <div className="mt-empty-card">
                  <p>No enquiries yet.</p>
                  <p className="mt-muted">Start from holiday packages, flights, or a general enquiry — then track progress here.</p>
                  <div className="mt-empty-card__actions">
                    <Link to="/Holiday_Packages" className="mt-btn mt-btn--primary">Browse packages</Link>
                    <Link to="/flights" className="mt-btn mt-btn--ghost">Flight estimates</Link>
                  </div>
                </div>
              ) : (
                enquiries.map((e) => {
                  const st = plainEnq(e.status);
                  const linked = quotesByEnquiry[e.id] || e.quotations || [];
                  const activeQuote = linked.find((q) => ['sent', 'viewed'].includes(q.status));
                  return (
                    <article key={e.id} className="mt-card">
                      <header className="mt-card__head">
                        <div>
                          <p className="mt-card__ref">{e.enquiryRef}</p>
                          <h3 className="mt-card__title">{enquiryTitle(e)}</h3>
                        </div>
                        <span className={`mt-chip mt-chip--${e.status === 'awaiting_approval' ? 'action' : 'neutral'}`}>
                          {st.label}
                        </span>
                      </header>
                      <p className="mt-card__meta">
                        {(e.origin || 'Origin TBC')} → {(e.destination || 'Destination TBC')}
                        {' · '}
                        {e.travellers || 1} traveller{(e.travellers || 1) === 1 ? '' : 's'}
                        {e.createdAt ? ` · opened ${fmtDate(e.createdAt)}` : ''}
                      </p>
                      {e.summary ? <p className="mt-card__summary">{String(e.summary).slice(0, 220)}</p> : null}
                      {st.next ? <p className="mt-next"><strong>Next:</strong> {st.next}</p> : null}
                      {activeQuote ? (
                        <p className="mt-linkish">
                          Quote {activeQuote.quoteRef} ready — see Quotations to approve or request changes.
                        </p>
                      ) : linked.length > 0 ? (
                        <p className="mt-muted">
                          {linked.length} linked quote{linked.length === 1 ? '' : 's'}
                          {linked[0]?.quoteRef ? ` (latest ${linked[0].quoteRef})` : ''}.
                        </p>
                      ) : (
                        <p className="mt-muted">No quote yet — your agent will send one when options are ready.</p>
                      )}
                    </article>
                  );
                })
              )}
            </section>

            <section className="mt-col" aria-labelledby="mt-q-h">
              <div className="mt-col__head">
                <h2 id="mt-q-h">Quotations</h2>
                <span className="mt-col__count">{quotations.length}</span>
              </div>

              {quotations.length === 0 ? (
                <div className="mt-empty-card">
                  <p>No quotes yet.</p>
                  <p className="mt-muted">
                    When your agent sends a quotation it appears here with Approve and Request changes.
                    {enquiries.length > 0
                      ? ' Your open enquiries are already listed on the left.'
                      : ''}
                  </p>
                </div>
              ) : null}

              {actionableQuotes.length > 0 ? (
                <div className="mt-stack">
                  <h3 className="mt-subh">Needs your decision</h3>
                  {actionableQuotes.map((q) => {
                    const st = plainQuote(q.status);
                    const busy = busyId === q.id;
                    return (
                      <article key={q.id} className="mt-card mt-card--quote">
                        <header className="mt-card__head">
                          <div>
                            <p className="mt-card__ref">{q.quoteRef} · v{q.version || 1}</p>
                            <h3 className="mt-card__title">{q.title || 'Travel quotation'}</h3>
                          </div>
                          <span className={`mt-chip mt-chip--${st.tone}`}>{st.label}</span>
                        </header>
                        <p className="mt-price">{money(q.total, q.currency)}</p>
                        <p className="mt-muted">
                          Valid until {fmtDate(q.validUntil)}
                          {q.enquiry?.enquiryRef ? ` · linked to ${q.enquiry.enquiryRef}` : ''}
                        </p>
                        {(q.lineItems || []).length > 0 ? (
                          <ul className="mt-lines">
                            {(q.lineItems || []).map((li, i) => (
                              <li key={i}>
                                <span>{li.description || li.type || 'Item'}</span>
                                <span>{money(li.amount, q.currency)}</span>
                              </li>
                            ))}
                          </ul>
                        ) : null}
                        {q.notes ? <p className="mt-card__summary">{q.notes}</p> : null}

                        <label className="mt-label" htmlFor={`reject-note-${q.id}`}>
                          Optional note if you request changes
                        </label>
                        <textarea
                          id={`reject-note-${q.id}`}
                          className={formTextarea}
                          rows={2}
                          placeholder="e.g. Prefer later departure, or different cover limit…"
                          value={rejectNotes[q.id] || ''}
                          onChange={(ev) => setRejectNotes((p) => ({ ...p, [q.id]: ev.target.value }))}
                        />

                        <div className="mt-cta">
                          <button
                            type="button"
                            className="mt-btn mt-btn--primary"
                            disabled={!!busyId}
                            onClick={() => approve(q.id)}
                          >
                            {busy ? 'Saving…' : 'Approve quote'}
                          </button>
                          <button
                            type="button"
                            className="mt-btn mt-btn--ghost"
                            disabled={!!busyId}
                            onClick={() => reject(q.id)}
                          >
                            {busy ? 'Saving…' : 'Request changes'}
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : null}

              {otherQuotes.length > 0 ? (
                <div className="mt-stack">
                  <h3 className="mt-subh">Earlier quotes</h3>
                  {otherQuotes.map((q) => {
                    const st = plainQuote(q.status);
                    return (
                      <article key={q.id} className="mt-card mt-card--quiet">
                        <header className="mt-card__head">
                          <div>
                            <p className="mt-card__ref">{q.quoteRef}</p>
                            <h3 className="mt-card__title">{q.title || 'Travel quotation'}</h3>
                          </div>
                          <span className={`mt-chip mt-chip--${st.tone}`}>{st.label}</span>
                        </header>
                        <p className="mt-card__meta">{money(q.total, q.currency)} · valid until {fmtDate(q.validUntil)}</p>
                      </article>
                    );
                  })}
                </div>
              ) : null}
            </section>
          </div>
        )}

        <p className="mt-foot">
          <Link to="/dashboard">Open bookings &amp; payments</Link>
          {' · '}
          <Link to="/enquiry">New enquiry</Link>
          {' · '}
          <Link to="/Holiday_Packages">Browse packages</Link>
        </p>
      </section>
      <Footer />
      <Year />
    </main>
  );
}
