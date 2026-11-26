import React, { useState, useEffect, useCallback } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import Navbar from '../../navbar/Navbar copy';
import Footer from '../Home/Sections/Footer';
import { navlinks } from '../../../data/travigodata';
import { BACKEND_URL } from '../../../customHooks/helper';
import { useAuth } from '../../../context/AuthContext';
import './dashboard.css';

import { formCheckbox, formInput, formSelect } from '../../forms/formClasses';
import {
  FaSuitcase, FaMoneyBillWave, FaChevronDown,
  FaChevronUp, FaCheckCircle, FaSpinner, FaTimesCircle,
  FaLock, FaSignOutAlt, FaHotel, FaCalendarCheck,
  FaCreditCard, FaPlane, FaUser, FaFileAlt, FaBell, FaComments,
} from 'react-icons/fa';
import {
  UserCircleIcon,
  EnvelopeIcon,
  BellAlertIcon,
  ShieldCheckIcon,
  PhotoIcon,
} from '@heroicons/react/24/solid';

const DASH_NAV = [
  { id: 'bookings', label: 'Bookings', icon: FaSuitcase },
  { id: 'payments', label: 'Payments', icon: FaMoneyBillWave },
  { id: 'enquiries', label: 'Enquiries / Quotes', icon: FaComments },
  { id: 'profile', label: 'Profile', icon: FaUser },
  { id: 'documents', label: 'Documents', icon: FaFileAlt },
  { id: 'notifications', label: 'Notifications', icon: FaBell },
];

/* ── helpers ── */
const fmtMoney = n => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 0 });
const fmtDate  = d => d ? new Date(d).toLocaleDateString('en-GB', { day:'numeric', month:'short', year:'numeric' }) : '—';

function StatusBadge({ status }) {
  const labels = {
    pending:        'Pending',
    confirmed:      'Confirmed',
    partially_paid: 'Partially Paid',
    fully_paid:     'Fully Paid',
    checked_in:     'Checked In',
    cancelled:      'Cancelled',
    completed:      'Completed',
    closed:         'Closed',
  };
  return (
    <span className={`db-status db-status--${status}`}>
      <span className="db-status__dot" />
      {labels[status] ?? status}
    </span>
  );
}

function canCheckIn(booking) {
  if (!['confirmed', 'partially_paid', 'fully_paid'].includes(booking.status)) return false;
  if (!(parseFloat(booking.amountPaid) > 0)) return false;
  if (!booking.checkIn) return true;
  const start = new Date(booking.checkIn);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - 1);
  const end = new Date(booking.checkOut || booking.checkIn);
  end.setHours(23, 59, 59, 999);
  const now = new Date();
  return now >= start && now <= end;
}

/* ── Payment Record Form ── */
const METHODS = ['Bank Transfer','EcoCash','WhatsApp Payment','Cash / Office','Credit / Debit Card'];

function PaymentForm({ booking, authFetch, onSuccess, onCancel }) {
  const max = parseFloat(booking.balance) || 0;
  const [form,   setForm]   = useState({
    amount: max > 0 ? String(max) : '',
    method: METHODS[0],
    reference: '',
    notes: '',
  });
  const [status, setStatus] = useState('idle');
  const [msg,    setMsg]    = useState('');

  const handleChange = e => setForm(p => ({ ...p, [e.target.name]: e.target.value }));

  const startCheckout = async () => {
    if (!form.amount || parseFloat(form.amount) <= 0) { setMsg('Enter a valid amount.'); setStatus('error'); return; }
    setStatus('submitting'); setMsg('');
    try {
      const res = await authFetch(`${BACKEND_URL}/api/payment/checkout`, {
        method: 'POST',
        body: JSON.stringify({
          bookingId: booking.id,
          bookingRef: booking.bookingRef,
          amount: parseFloat(form.amount),
          currency: booking.currency || 'USD',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || 'Checkout failed');
      if (!data.url) throw new Error('No checkout URL returned');
      window.location.assign(data.url);
    } catch (err) {
      setStatus('error'); setMsg(err.message);
    }
  };

  const handleSubmit = async e => {
    e.preventDefault();
    if (!form.amount || parseFloat(form.amount) <= 0) { setMsg('Enter a valid amount.'); return; }
    setStatus('submitting'); setMsg('');
    try {
      const res  = await authFetch(`${BACKEND_URL}/api/payment/record`, {
        method: 'POST',
        body: JSON.stringify({ bookingId: booking.id, ...form }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || 'Failed to record payment');
      setStatus('success');
      setMsg(`Offline payment of $${fmtMoney(form.amount)} logged as pending. Card payments confirm via Stripe webhook.`);
      setTimeout(() => onSuccess(data), 1800);
    } catch (err) {
      setStatus('error'); setMsg(err.message);
    }
  };

  return (
    <div className="db-pay-form">
      <div className="db-pay-form__title">Pay booking {booking.bookingRef}</div>
      <p style={{ margin: '0 0 12px', fontSize: '0.9rem', color: '#5B6B75', lineHeight: 1.45 }}>
        Card payments redirect to Stripe Checkout (or local mock). Balance updates only after webhook / mock-complete — never from the return URL alone.
      </p>
      <form onSubmit={handleSubmit}>
        <div className="db-pay-form__grid">
          <div>
            <label>Amount (USD) *</label>
            <input name="amount" type="number" min="0.5" max={max || undefined} step="0.01"
              className={formInput} placeholder={`Max $${fmtMoney(max)}`} value={form.amount} onChange={handleChange} required />
          </div>
          <div>
            <label>Offline method (manual notice)</label>
            <select name="method" className={formSelect} value={form.method} onChange={handleChange}>
              {METHODS.map(m => <option key={m}>{m}</option>)}
            </select>
          </div>
          <div>
            <label>Reference / Transaction ID</label>
            <input type="text" name="reference" className={formInput} placeholder="e.g. EcoCash ref #12345" value={form.reference} onChange={handleChange} />
          </div>
          <div>
            <label>Notes (optional)</label>
            <input type="text" name="notes" className={formInput} placeholder="Any additional info" value={form.notes} onChange={handleChange} />
          </div>
        </div>

        {msg && (
          <div className={`db-alert db-alert--${status === 'error' ? 'error' : 'success'}`}>
            {status === 'error' ? <FaTimesCircle /> : <FaCheckCircle />}
            {msg}
          </div>
        )}

        <div className="db-pay-form__actions">
          <button
            type="button"
            className="db-btn-pay"
            disabled={status === 'submitting' || status === 'success'}
            onClick={startCheckout}
          >
            {status === 'submitting'
              ? <><FaSpinner className="db-spin" /> Starting checkout…</>
              : <><FaCreditCard /> Pay securely</>}
          </button>
          <button type="submit" className="db-btn-cancel" disabled={status === 'submitting' || status === 'success'}>
            Log offline payment
          </button>
          <button type="button" className="db-btn-cancel" onClick={onCancel}>Cancel</button>
        </div>
      </form>
    </div>
  );
}

/* ── Single Booking Card ── */
function BookingCard({ booking, authFetch, onRefresh }) {
  const [open,    setOpen]    = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [actionMsg, setActionMsg] = useState('');
  const [busy, setBusy] = useState('');

  const pct     = booking.totalCost > 0 ? Math.min(100, (booking.amountPaid / booking.totalCost) * 100) : 0;
  const canPay  = !['fully_paid','cancelled','completed','checked_in'].includes(booking.status);
  const canConfirm = booking.status === 'pending';
  const showCheckIn = canCheckIn(booking);
  const payments = booking.payments || [];

  const handlePaySuccess = () => {
    setPayOpen(false);
    onRefresh();
  };

  const runAction = async (kind) => {
    setBusy(kind); setActionMsg('');
    try {
      const path = kind === 'confirm'
        ? `${BACKEND_URL}/api/booking/${booking.id}/confirm`
        : `${BACKEND_URL}/api/booking/${booking.id}/check-in`;
      const res = await authFetch(path, { method: 'POST', body: JSON.stringify({}) });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || `${kind} failed`);
      setActionMsg(data.message || 'Done');
      onRefresh();
    } catch (e) {
      setActionMsg(e.message);
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="db-booking-card">
      <div className="db-booking-card__header" onClick={() => setOpen(p => !p)}>
        <div className="db-booking-card__title-group">
          <div className="db-booking-card__title">{booking.packageTitle}</div>
          <div className="db-booking-card__ref">
            Ref: {booking.bookingRef}
            {booking.packageDuration ? ` · ${booking.packageDuration}` : ''}
            {booking.bookingType === 'service' ? ' · Service' : ''}
          </div>
        </div>
        <div className="db-booking-card__meta">
          <StatusBadge status={booking.status} />
          <span style={{ fontSize:'0.82rem', fontFamily:"'Inter',serif", fontWeight:700, color:'#C9A84C' }}>
            ${fmtMoney(booking.totalCost)} USD
          </span>
          {open ? <FaChevronUp style={{ color:'#6B7280' }} /> : <FaChevronDown style={{ color:'#6B7280' }} />}
        </div>
      </div>

      {open && (
        <div className="db-booking-card__body">

          <div className="db-booking-details">
            <div className="db-detail-item">
              <span className="db-detail-item__label">Travel / Check-in</span>
              <span className="db-detail-item__value">{fmtDate(booking.checkIn)}</span>
            </div>
            <div className="db-detail-item">
              <span className="db-detail-item__label">Check-out</span>
              <span className="db-detail-item__value">{fmtDate(booking.checkOut)}</span>
            </div>
            <div className="db-detail-item">
              <span className="db-detail-item__label">Travellers</span>
              <span className="db-detail-item__value">
                {booking.adults} adult{booking.adults !== 1 ? 's' : ''}
                {booking.children > 0 && `, ${booking.children} child${booking.children !== 1 ? 'ren' : ''}`}
              </span>
            </div>
            <div className="db-detail-item">
              <span className="db-detail-item__label">Room</span>
              <span className="db-detail-item__value">{booking.roomType || '—'}</span>
            </div>
            <div className="db-detail-item">
              <span className="db-detail-item__label">Confirmed</span>
              <span className="db-detail-item__value">
                {booking.confirmedAt ? new Date(booking.confirmedAt).toLocaleString() : '—'}
              </span>
            </div>
            <div className="db-detail-item">
              <span className="db-detail-item__label">Checked in</span>
              <span className="db-detail-item__value">
                {booking.checkedInAt ? new Date(booking.checkedInAt).toLocaleString() : '—'}
              </span>
            </div>
            <div className="db-detail-item">
              <span className="db-detail-item__label">Payment Method</span>
              <span className="db-detail-item__value">{booking.paymentMethod || '—'}</span>
            </div>
            <div className="db-detail-item">
              <span className="db-detail-item__label">Balance Remaining</span>
              <span className="db-detail-item__value" style={{ color: booking.balance > 0 ? '#D97706' : '#16A34A' }}>
                ${fmtMoney(booking.balance)} USD
              </span>
            </div>
          </div>

          <div className="db-progress-wrap">
            <div className="db-progress-label">
              <span>Paid: <strong>${fmtMoney(booking.amountPaid)}</strong></span>
              <span>Total: <strong>${fmtMoney(booking.totalCost)}</strong></span>
            </div>
            <div className="db-progress-bar">
              <div className="db-progress-bar__fill" style={{ width: `${pct}%` }} />
            </div>
          </div>

          <div className="db-payments-title">Payment History</div>
          {payments.length === 0 ? (
            <div className="db-no-payments">No payments recorded yet.</div>
          ) : (
            <table className="db-payments-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Amount</th>
                  <th>Method</th>
                  <th>Reference</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {payments.map(p => (
                  <tr key={p.id}>
                    <td>{fmtDate(p.createdAt)}</td>
                    <td><strong>${fmtMoney(p.amount)}</strong></td>
                    <td>{p.method}{p.gatewayProvider && p.gatewayProvider !== 'none' ? ` · ${p.gatewayProvider}` : ''}</td>
                    <td style={{ color:'#6B7280' }}>
                      {p.reference || '—'}
                      {p.gatewaySessionId ? <div style={{ fontSize:'0.75rem' }}>Session {p.gatewaySessionId}</div> : null}
                    </td>
                    <td><span className={`db-pay-status--${p.status}`}>{p.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {actionMsg && (
            <div className="db-alert db-alert--success" style={{ marginTop: 12 }}>
              <FaCheckCircle /> {actionMsg}
            </div>
          )}

          <div style={{ display:'flex', flexWrap:'wrap', gap:10, marginTop:16 }}>
            {canConfirm && (
              <button className="db-btn-pay" disabled={!!busy} onClick={() => runAction('confirm')}>
                {busy === 'confirm'
                  ? <><FaSpinner className="db-spin" /> Confirming…</>
                  : <><FaCheckCircle /> Confirm booking</>}
              </button>
            )}
            {canPay && !payOpen && (
              <button className="db-btn-pay" onClick={() => setPayOpen(true)}>
                <FaCreditCard /> Pay / record payment
              </button>
            )}
            {showCheckIn && (
              <button className="db-btn-pay" disabled={!!busy} onClick={() => runAction('checkin')}
                style={{ background:'linear-gradient(135deg,#0A1628,#16324F)', color:'#E8C97A' }}>
                {busy === 'checkin'
                  ? <><FaSpinner className="db-spin" /> Checking in…</>
                  : <><FaCalendarCheck /> Check in</>}
              </button>
            )}
            <Link to={`/booking/confirmed/${encodeURIComponent(booking.bookingRef)}`}
              style={{ alignSelf:'center', fontWeight:600, color:'#0A1628' }}>
              View confirmation →
            </Link>
          </div>

          {canPay && payOpen && (
            <PaymentForm
              booking={booking}
              authFetch={authFetch}
              onSuccess={handlePaySuccess}
              onCancel={() => setPayOpen(false)}
            />
          )}

        </div>
      )}
    </div>
  );
}

/* Tailwind UI–style stacked section: label col + white card (navy/gold Sisonke Travels) */
function TwStack({ title, description, icon: Icon, children, onCancel, onSave, saveLabel = 'Save', saving }) {
  return (
    <div className="tw-stack grid grid-cols-1 gap-x-8 gap-y-8 border-b border-slate-900/10 pb-10 md:grid-cols-3">
      <div className="px-0 pt-1">
        <h2 className="flex items-center gap-2 text-base font-semibold leading-7 text-slate-900">
          {Icon ? <Icon className="h-5 w-5 text-[#0D47A1]" aria-hidden="true" /> : null}
          {title}
        </h2>
        <p className="mt-1 text-sm leading-6 text-slate-600">{description}</p>
      </div>
      <form
        className="bg-white shadow-sm ring-1 ring-slate-900/5 sm:rounded-xl md:col-span-2"
        onSubmit={(e) => { e.preventDefault(); onSave?.(e); }}
      >
        <div className="px-4 py-6 sm:p-8">{children}</div>
        <div className="flex min-h-[48px] items-center justify-end gap-x-4 border-t border-slate-900/10 px-4 py-4 sm:px-8">
          <button
            type="button"
            className="min-h-[44px] rounded-md px-3 text-sm font-semibold text-slate-900 hover:bg-slate-50"
            onClick={onCancel}
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-[48px] min-w-[44px] items-center justify-center rounded-md bg-[#0D47A1] px-4 text-sm font-semibold text-white shadow-sm hover:bg-[#0A3A70] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2AA7FF] disabled:opacity-60"
          >
            {saving ? 'Saving…' : saveLabel}
          </button>
        </div>
      </form>
    </div>
  );
}

function FieldLabel({ htmlFor, children }) {
  return (
    <label htmlFor={htmlFor} className="block text-sm font-medium leading-6 text-slate-900">
      {children}
    </label>
  );
}

/* ── Change Password (stacked) ── */
function ChangePassword() {
  const [f, setF] = useState({ currentPassword: '', password: '', passwordConfirmation: '' });
  const [st, setSt] = useState('idle');
  const [msg, setMsg] = useState('');
  const { changePassword } = useAuth();

  const reset = () => {
    setF({ currentPassword: '', password: '', passwordConfirmation: '' });
    setMsg('');
    setSt('idle');
  };

  const handleSubmit = async () => {
    if (f.password !== f.passwordConfirmation) {
      setMsg('Passwords do not match.');
      setSt('error');
      return;
    }
    setSt('submitting');
    setMsg('');
    const res = await changePassword(f.currentPassword, f.password, f.passwordConfirmation);
    if (res.ok) {
      setSt('success');
      setMsg('Password changed successfully.');
      setF({ currentPassword: '', password: '', passwordConfirmation: '' });
    } else {
      setSt('error');
      setMsg(res.error || 'Failed to change password.');
    }
  };

  return (
    <TwStack
      title="Security"
      description="Update your password. Use at least 8 characters with a mix of letters and numbers."
      icon={ShieldCheckIcon}
      onCancel={reset}
      onSave={handleSubmit}
      saveLabel="Update password"
      saving={st === 'submitting'}
    >
      <div className="grid max-w-2xl grid-cols-1 gap-x-6 gap-y-6 sm:grid-cols-6">
        {[
          { name: 'currentPassword', label: 'Current password', id: 'db-cur-pwd' },
          { name: 'password', label: 'New password', id: 'db-new-pwd' },
          { name: 'passwordConfirmation', label: 'Confirm password', id: 'db-conf-pwd' },
        ].map(({ name, label, id }) => (
          <div key={name} className="sm:col-span-4">
            <FieldLabel htmlFor={id}>{label}</FieldLabel>
            <div className="mt-2">
              <input
                id={id}
                type="password"
                name={name}
                autoComplete={name === 'currentPassword' ? 'current-password' : 'new-password'}
                className={formInput}
                value={f[name]}
                onChange={(e) => setF((p) => ({ ...p, [e.target.name]: e.target.value }))}
                required
              />
            </div>
          </div>
        ))}
      </div>
      {msg && (
        <div className={`db-alert db-alert--${st === 'error' ? 'error' : 'success'}`} style={{ marginTop: 16 }}>
          {st === 'error' ? <FaTimesCircle /> : <FaCheckCircle />} {msg}
        </div>
      )}
    </TwStack>
  );
}

function ProfileStacked({ user, tamsProfile, logout }) {
  const [profile, setProfile] = useState({
    firstName: tamsProfile?.fullName?.split(' ')[0] || user?.username?.split('_')[0] || '',
    lastName: tamsProfile?.fullName?.split(' ').slice(1).join(' ') || '',
    email: user?.email || '',
    username: user?.username || '',
    nationality: tamsProfile?.nationality || '',
    phone: tamsProfile?.phone || '',
    about: tamsProfile?.notes || '',
  });
  const [savedFlash, setSavedFlash] = useState('');

  useEffect(() => {
    setProfile((p) => ({
      ...p,
      email: user?.email || p.email,
      username: user?.username || p.username,
      nationality: tamsProfile?.nationality || p.nationality,
    }));
  }, [user, tamsProfile]);

  const onChange = (e) => setProfile((p) => ({ ...p, [e.target.name]: e.target.value }));

  return (
    <div className="tw-stacks space-y-10">
      <TwStack
        title="Profile"
        description="This information appears on your Sisonke Travels customer account. Email is managed by your login."
        icon={UserCircleIcon}
        onCancel={() => setProfile({
          firstName: tamsProfile?.fullName?.split(' ')[0] || '',
          lastName: tamsProfile?.fullName?.split(' ').slice(1).join(' ') || '',
          email: user?.email || '',
          username: user?.username || '',
          nationality: tamsProfile?.nationality || '',
          phone: tamsProfile?.phone || '',
          about: tamsProfile?.notes || '',
        })}
        onSave={() => {
          setSavedFlash('Profile preferences saved on this device. Consultant-held fields sync from TAMS.');
          setTimeout(() => setSavedFlash(''), 3200);
        }}
        saveLabel="Save"
      >
        <div className="grid max-w-2xl grid-cols-1 gap-x-6 gap-y-6 sm:grid-cols-6">
          <div className="sm:col-span-3">
            <FieldLabel htmlFor="db-first">First name</FieldLabel>
            <div className="mt-2">
              <input id="db-first" type="text" name="firstName" className={formInput} value={profile.firstName} onChange={onChange} />
            </div>
          </div>
          <div className="sm:col-span-3">
            <FieldLabel htmlFor="db-last">Last name</FieldLabel>
            <div className="mt-2">
              <input id="db-last" type="text" name="lastName" className={formInput} value={profile.lastName} onChange={onChange} />
            </div>
          </div>
          <div className="sm:col-span-4">
            <FieldLabel htmlFor="db-email">Email address</FieldLabel>
            <div className="relative mt-2">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                <EnvelopeIcon className="h-5 w-5 text-slate-400" aria-hidden="true" />
              </div>
              <input
                id="db-email"
                type="email"
                name="email"
                className={`${formInput} pl-10`}
                value={profile.email}
                readOnly
                aria-readonly="true"
              />
            </div>
          </div>
          <div className="sm:col-span-3">
            <FieldLabel htmlFor="db-user">Username</FieldLabel>
            <div className="mt-2">
              <input id="db-user" type="text" name="username" className={formInput} value={profile.username} readOnly aria-readonly="true" />
            </div>
          </div>
          <div className="sm:col-span-3">
            <FieldLabel htmlFor="db-nat">Nationality</FieldLabel>
            <div className="mt-2">
              <input id="db-nat" type="text" name="nationality" className={formInput} value={profile.nationality} onChange={onChange} placeholder="e.g. Zimbabwean" />
            </div>
          </div>
          <div className="col-span-full">
            <FieldLabel htmlFor="db-about">About / travel notes</FieldLabel>
            <div className="mt-2">
              <textarea
                id="db-about"
                name="about"
                rows={3}
                className="form-textarea trv-control"
                value={profile.about}
                onChange={onChange}
                placeholder="Preferred airlines, seating, dietary needs…"
              />
            </div>
            <p className="mt-2 text-sm leading-6 text-slate-500">Visible to your Sisonke consultant when linked to a TAMS case.</p>
          </div>
          <div className="col-span-full">
            <FieldLabel htmlFor="db-photo">Photo</FieldLabel>
            <div className="mt-2 flex items-center gap-x-3">
              <PhotoIcon className="h-12 w-12 text-slate-300" aria-hidden="true" />
              <button
                type="button"
                className="min-h-[44px] rounded-md bg-white px-3 text-sm font-semibold text-slate-900 shadow-sm ring-1 ring-inset ring-slate-300 hover:bg-slate-50"
              >
                Change
              </button>
              <span className="text-sm text-slate-500">Optional — coming soon</span>
            </div>
          </div>
        </div>
        {savedFlash ? (
          <p className="mt-4 text-sm font-medium text-[#0D47A1]" role="status">{savedFlash}</p>
        ) : null}
      </TwStack>

      <ChangePassword />

      <div className="flex justify-end">
        <button type="button" className="db-btn-signout" onClick={logout}>
          <FaSignOutAlt /> Sign out
        </button>
      </div>
    </div>
  );
}

function NotificationsStacked({ notifications }) {
  const [prefs, setPrefs] = useState({
    emailBooking: true,
    emailQuotes: true,
    emailMarketing: false,
    pushBalance: true,
    pushQuotes: true,
  });
  const [flash, setFlash] = useState('');

  const toggle = (key) => setPrefs((p) => ({ ...p, [key]: !p[key] }));

  return (
    <div className="tw-stacks space-y-10">
      <TwStack
        title="Notifications"
        description="Choose how Sisonke Travels reaches you about bookings, quotations, and balances. Navy = on."
        icon={BellAlertIcon}
        onCancel={() => setPrefs({
          emailBooking: true, emailQuotes: true, emailMarketing: false, pushBalance: true, pushQuotes: true,
        })}
        onSave={() => {
          setFlash('Notification preferences saved on this device.');
          setTimeout(() => setFlash(''), 2800);
        }}
        saveLabel="Save"
      >
        <fieldset>
          <legend className="text-sm font-semibold leading-6 text-slate-900">By email</legend>
          <div className="mt-4 space-y-4">
            {[
              { key: 'emailBooking', title: 'Booking updates', desc: 'Confirmations, check-in windows, and payment receipts.' },
              { key: 'emailQuotes', title: 'Flight quotations', desc: 'When an agent sends or revises a FLT quote.' },
              { key: 'emailMarketing', title: 'Offers & inspiration', desc: 'Occasional destination ideas. No spam.' },
            ].map((row) => (
              <div key={row.key} className="relative flex gap-x-3">
                <div className="flex h-6 items-center">
                  <input
                    id={`pref-${row.key}`}
                    type="checkbox"
                    className={formCheckbox}
                    checked={prefs[row.key]}
                    onChange={() => toggle(row.key)}
                  />
                </div>
                <div className="text-sm leading-6">
                  <label htmlFor={`pref-${row.key}`} className="font-medium text-slate-900">{row.title}</label>
                  <p className="text-slate-500">{row.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </fieldset>
        <fieldset className="mt-8">
          <legend className="text-sm font-semibold leading-6 text-slate-900">In dashboard</legend>
          <div className="mt-4 space-y-4">
            {[
              { key: 'pushBalance', title: 'Balance due alerts', desc: 'Show reminders when a booking still has an open balance.' },
              { key: 'pushQuotes', title: 'Quote ready', desc: 'Highlight new flight quotations in the nav badge.' },
            ].map((row) => (
              <div key={row.key} className="relative flex gap-x-3">
                <div className="flex h-6 items-center">
                  <input
                    id={`pref-${row.key}`}
                    type="checkbox"
                    className={formCheckbox}
                    checked={prefs[row.key]}
                    onChange={() => toggle(row.key)}
                  />
                </div>
                <div className="text-sm leading-6">
                  <label htmlFor={`pref-${row.key}`} className="font-medium text-slate-900">{row.title}</label>
                  <p className="text-slate-500">{row.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </fieldset>
        {flash ? <p className="mt-4 text-sm font-medium text-[#0D47A1]" role="status">{flash}</p> : null}
      </TwStack>

      <div className="tw-stack grid grid-cols-1 gap-x-8 gap-y-8 md:grid-cols-3">
        <div>
          <h2 className="text-base font-semibold leading-7 text-slate-900">Active alerts</h2>
          <p className="mt-1 text-sm leading-6 text-slate-600">Live items from your bookings and flight enquiries.</p>
        </div>
        <div className="bg-white shadow-sm ring-1 ring-slate-900/5 sm:rounded-xl md:col-span-2">
          <div className="px-4 py-6 sm:p-8">
            {notifications.length === 0 ? (
              <p className="text-sm text-slate-500">You&apos;re all caught up — no open reminders.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {notifications.map((n) => (
                  <li key={n.id} className="flex gap-3 py-3 text-sm text-slate-800">
                    <BellAlertIcon className={`h-5 w-5 shrink-0 ${n.tone === 'ok' ? 'text-[#85641A]' : 'text-[#0D47A1]'}`} aria-hidden="true" />
                    <span>{n.text}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   MAIN DASHBOARD PAGE
═══════════════════════════════════════════════════════════════ */
export default function Dashboard() {
  const { user, isLoggedIn, authFetch, logout } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [section, setSection] = useState(() => searchParams.get('tab') || 'bookings');
  const [bookings, setBookings] = useState([]);
  const [flightRows, setFlightRows] = useState([]);
  const [tamsCases, setTamsCases] = useState({ enquiries: [], quotations: [], profile: null });
  const [loading,  setLoading]  = useState(true);
  const [error,    setError]    = useState(null);
  const [payReceipt, setPayReceipt] = useState(null);

  const fetchBookings = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const res  = await authFetch(`${BACKEND_URL}/api/booking/my-bookings`);
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || 'Failed to load bookings');
      setBookings(data.bookings || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [authFetch]);

  const fetchSideData = useCallback(async () => {
    try {
      const [fltRes, tamsRes] = await Promise.all([
        authFetch(`${BACKEND_URL}/api/flight-enquiries/mine`),
        authFetch(`${BACKEND_URL}/api/tams/my`),
      ]);
      if (fltRes.ok) {
        const d = await fltRes.json();
        setFlightRows(d.rows || []);
      }
      if (tamsRes.ok) {
        const d = await tamsRes.json();
        setTamsCases({
          enquiries: d.enquiries || [],
          quotations: d.quotations || [],
          profile: d.profile || null,
        });
      }
    } catch {
      /* non-blocking */
    }
  }, [authFetch]);

  useEffect(() => {
    if (!isLoggedIn) return;
    fetchBookings();
    fetchSideData();
  }, [fetchBookings, fetchSideData, isLoggedIn]);

  /* Return URL from Stripe / mock — confirm via API, never trust query alone */
  useEffect(() => {
    if (!isLoggedIn) return;
    const payment = searchParams.get('payment');
    const sessionId = searchParams.get('session_id');
    if (!payment || !sessionId) return;

    let cancelled = false;
    (async () => {
      try {
        if (payment === 'mock') {
          const res = await authFetch(`${BACKEND_URL}/api/payment/mock-complete`, {
            method: 'POST',
            body: JSON.stringify({ sessionId }),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data?.error?.message || 'Mock payment failed');
          if (!cancelled) {
            setPayReceipt({
              ok: true,
              mode: 'mock',
              amount: data.payment?.amount,
              reference: data.payment?.reference || sessionId,
              bookingRef: data.booking?.bookingRef,
              status: data.booking?.status,
            });
            setSection('payments');
          }
        } else if (payment === 'success') {
          const res = await authFetch(
            `${BACKEND_URL}/api/payment/session/${encodeURIComponent(sessionId)}`
          );
          const data = await res.json();
          if (!res.ok) throw new Error(data?.error?.message || 'Could not verify payment');
          if (!cancelled) {
            setPayReceipt({
              ok: data.status === 'paid' || data.payment?.status === 'confirmed',
              mode: data.mode || 'stripe',
              amount: data.payment?.amount,
              reference: data.payment?.reference || sessionId,
              bookingRef: data.booking?.bookingRef || searchParams.get('bookingRef'),
              status: data.booking?.status || data.status,
            });
            setSection('payments');
          }
        } else if (payment === 'cancelled') {
          if (!cancelled) {
            setPayReceipt({
              ok: false,
              mode: 'cancelled',
              reference: sessionId,
              bookingRef: searchParams.get('bookingRef'),
            });
            setSection('payments');
          }
        }
        await fetchBookings();
      } catch (e) {
        if (!cancelled) setPayReceipt({ ok: false, error: e.message, reference: sessionId });
      } finally {
        const next = new URLSearchParams(searchParams);
        next.delete('payment');
        next.delete('session_id');
        next.delete('bookingRef');
        setSearchParams(next, { replace: true });
      }
    })();

    return () => { cancelled = true; };
  }, [isLoggedIn, searchParams, authFetch, fetchBookings, setSearchParams]);

  if (!isLoggedIn) return <Navigate to="/account" replace />;

  const totalSpent  = bookings.reduce((s, b) => s + (parseFloat(b.amountPaid)  || 0), 0);
  const totalOwed   = bookings.reduce((s, b) => s + (parseFloat(b.balance)     || 0), 0);
  const activeCount = bookings.filter(b => !['cancelled','completed','closed'].includes(b.status)).length;
  const allPayments = bookings.flatMap((b) =>
    (b.payments || []).map((p) => ({ ...p, bookingRef: b.bookingRef, packageTitle: b.packageTitle }))
  ).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  const notifications = [];
  bookings.filter((b) => b.status === 'pending').forEach((b) => {
    notifications.push({ id: `c-${b.id}`, text: `Confirm booking ${b.bookingRef}`, tone: 'warn' });
  });
  bookings.filter((b) => parseFloat(b.balance) > 0 && !['cancelled','pending'].includes(b.status)).forEach((b) => {
    notifications.push({ id: `p-${b.id}`, text: `Balance due on ${b.bookingRef}: $${fmtMoney(b.balance)}`, tone: 'warn' });
  });
  flightRows.filter((f) => f.status === 'Quotation Sent' || f.quotationAmount != null).forEach((f) => {
    notifications.push({
      id: `q-${f.id}`,
      text: `Flight quote ready for ${f.enquiryRef}${f.quotationAmount != null ? ` — ${f.quotationCurrency || 'USD'} ${f.quotationAmount}` : ''}`,
      tone: 'ok',
    });
  });

  const firstName = user?.username?.split('_')[0] ?? user?.email?.split('@')[0] ?? 'Traveller';

  const go = (id) => {
    setSection(id);
    const next = new URLSearchParams(searchParams);
    next.set('tab', id);
    setSearchParams(next, { replace: true });
  };

  return (
    <div className="db-page">
      <Navbar navlinks={navlinks} />

      <div className="db-hero">
        <div className="db-hero__inner">
          <div className="db-hero__greeting">Customer dashboard · <Link to="/trips">My trips</Link></div>
          <div className="db-hero__name" style={{ textTransform: 'capitalize' }}>{firstName}</div>
          <div className="db-hero__email">{user?.email}</div>
        </div>
      </div>

      <div className="db-stats">
        <div className="db-stat-card">
          <div className="db-stat-card__icon"><FaSuitcase /></div>
          <div>
            <div className="db-stat-card__num">{bookings.length}</div>
            <div className="db-stat-card__label">Bookings</div>
          </div>
        </div>
        <div className="db-stat-card">
          <div className="db-stat-card__icon"><FaHotel /></div>
          <div>
            <div className="db-stat-card__num">{activeCount}</div>
            <div className="db-stat-card__label">Active</div>
          </div>
        </div>
        <div className="db-stat-card">
          <div className="db-stat-card__icon"><FaPlane /></div>
          <div>
            <div className="db-stat-card__num">{flightRows.length}</div>
            <div className="db-stat-card__label">Flight enquiries</div>
          </div>
        </div>
        <div className="db-stat-card">
          <div className="db-stat-card__icon"><FaMoneyBillWave /></div>
          <div>
            <div className="db-stat-card__num" style={{ color: totalOwed > 0 ? '#B45309' : '#166534' }}>
              ${fmtMoney(totalOwed)}
            </div>
            <div className="db-stat-card__label">Balance due</div>
          </div>
        </div>
      </div>

      <div className="db-shell">
        <nav className="db-nav" aria-label="Dashboard sections">
          {DASH_NAV.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              className={`db-nav__btn${section === id ? ' is-active' : ''}`}
              aria-current={section === id ? 'page' : undefined}
              onClick={() => go(id)}
            >
              <Icon aria-hidden="true" /> {label}
              {id === 'notifications' && notifications.length > 0 ? (
                <span className="db-nav__badge">{notifications.length}</span>
              ) : null}
            </button>
          ))}
        </nav>

        <div className="db-body">
          {payReceipt && (
            <div
              className={`db-alert ${payReceipt.ok ? 'db-alert--success' : 'db-alert--error'}`}
              role="status"
              style={{ marginBottom: 16 }}
            >
              {payReceipt.ok ? <FaCheckCircle /> : <FaTimesCircle />}
              {payReceipt.ok
                ? <>Payment confirmed{payReceipt.amount != null ? ` · $${fmtMoney(payReceipt.amount)}` : ''}
                    {payReceipt.bookingRef ? <> · booking <strong>{payReceipt.bookingRef}</strong></> : null}
                    {payReceipt.reference ? <> · receipt <strong>{payReceipt.reference}</strong></> : null}
                    {payReceipt.mode ? <> · {payReceipt.mode}</> : null}
                  </>
                : <>{payReceipt.error || (payReceipt.mode === 'cancelled' ? 'Checkout cancelled — no charge.' : 'Payment not confirmed yet.')}</>}
            </div>
          )}

          {section === 'bookings' && (
            <>
              <div className="db-section-title">
                <FaSuitcase /> Bookings
                <span className="db-section-title__hint">Pay, confirm, or check in from each card</span>
              </div>
              {loading && (
                <div className="db-loading"><FaSpinner className="db-spin" /><p>Loading bookings…</p></div>
              )}
              {!loading && error && (
                <div className="db-alert db-alert--error"><FaTimesCircle /> {error}</div>
              )}
              {!loading && !error && bookings.length === 0 && (
                <div className="db-empty">
                  <FaSuitcase />
                  <h3>No bookings yet</h3>
                  <p>Browse holiday packages or request a flight quote to get started.</p>
                  <Link to="/Holiday_Packages">Browse packages</Link>
                </div>
              )}
              {!loading && bookings.length > 0 && (
                <div className="db-booking-list">
                  {bookings.map((b) => (
                    <BookingCard key={b.id} booking={b} authFetch={authFetch} onRefresh={fetchBookings} />
                  ))}
                </div>
              )}
            </>
          )}

          {section === 'payments' && (
            <>
              <div className="db-section-title">
                <FaMoneyBillWave /> Payments
                <span className="db-section-title__hint">Gateway receipts + offline notices · paid ${fmtMoney(totalSpent)}</span>
              </div>
              {allPayments.length === 0 ? (
                <div className="db-empty">
                  <FaCreditCard />
                  <h3>No payments yet</h3>
                  <p>Open a booking and use <strong>Pay securely</strong> (Stripe or local mock) when a balance is due.</p>
                  <button type="button" className="db-btn-pay" onClick={() => go('bookings')}>Go to bookings</button>
                </div>
              ) : (
                <div className="db-panel">
                  <table className="db-payments-table">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Booking</th>
                        <th>Amount</th>
                        <th>Method</th>
                        <th>Reference / receipt</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {allPayments.map((p) => (
                        <tr key={`${p.bookingRef}-${p.id}`}>
                          <td>{fmtDate(p.createdAt)}</td>
                          <td>{p.bookingRef}</td>
                          <td><strong>${fmtMoney(p.amount)}</strong></td>
                          <td>{p.method}{p.gatewayProvider && p.gatewayProvider !== 'none' ? ` · ${p.gatewayProvider}` : ''}</td>
                          <td>{p.reference || p.gatewaySessionId || '—'}</td>
                          <td><span className={`db-pay-status--${p.status}`}>{p.status}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}

          {section === 'enquiries' && (
            <>
              <div className="db-section-title">
                <FaPlane /> Flight enquiries
                <span className="db-section-title__hint">Live status from Option A pipeline</span>
              </div>
              {flightRows.length === 0 ? (
                <div className="db-empty">
                  <FaPlane />
                  <h3>No flight enquiries</h3>
                  <p>Submit a flight estimate request — agents will reply and send quotations here.</p>
                  <Link to="/flights">Request a flight quote</Link>
                </div>
              ) : (
                <div className="db-enq-list">
                  {flightRows.map((f) => (
                    <article key={f.id} className="db-enq-card">
                      <header>
                        <strong>{f.enquiryRef}</strong>
                        <StatusBadge status={String(f.status || 'New').toLowerCase().replace(/\s+/g, '_')} />
                      </header>
                      <p>
                        {f.DepartureAirport || '?'} → {f.ArrivalAirport || '?'}
                        {f.DepartureDate ? ` · ${fmtDate(f.DepartureDate)}` : ''}
                        {f.ReturnDate ? ` → ${fmtDate(f.ReturnDate)}` : ''}
                      </p>
                      <p className="db-muted">
                        {f.Adults || 0}A {f.Children || 0}C {f.Infants || 0}I
                        {f.FlightClass ? ` · ${f.FlightClass}` : ''}
                        {f.assignedAgent ? ` · Agent ${f.assignedAgent}` : ''}
                      </p>
                      {f.quotationAmount != null && (
                        <p className="db-enq-quote">
                          Quote: <strong>{f.quotationCurrency || 'USD'} {fmtMoney(f.quotationAmount)}</strong>
                          {f.quotationSentAt ? ` · sent ${fmtDate(f.quotationSentAt)}` : ''}
                        </p>
                      )}
                      {f.quotationDetails ? (
                        <p className="db-muted" style={{ whiteSpace: 'pre-wrap' }}>{String(f.quotationDetails).slice(0, 280)}</p>
                      ) : null}
                      {f.tamsEnquiryRef ? (
                        <p className="db-muted">Linked file {f.tamsEnquiryRef} — pay from Bookings when balance is due.</p>
                      ) : null}
                      {['Quotation Sent', 'Awaiting Response'].includes(f.status) && f.quotationAmount != null && (
                        <button
                          type="button"
                          className="db-btn db-btn--primary"
                          style={{ marginTop: 8 }}
                          onClick={async () => {
                            try {
                              const res = await authFetch(`${BACKEND_URL}/api/flight-enquiries/${f.id}/accept`, {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({ email: user?.email }),
                              });
                              const body = await res.json();
                              if (!res.ok) throw new Error(body?.error?.message || 'Accept failed');
                              await fetchSideData();
                            } catch (err) {
                              window.alert(err.message || 'Could not accept quote');
                            }
                          }}
                        >
                          Accept quote
                        </button>
                      )}
                      {f.status === 'Accepted' && (
                        <p className="db-muted" style={{ marginTop: 8 }}>
                          Quote accepted. Awaiting agent conversion to a payable booking (enquiry ≠ ticket).
                        </p>
                      )}
                    </article>
                  ))}
                </div>
              )}

              <div className="db-section-title" style={{ marginTop: 28 }}>
                <FaComments /> Service / TAMS cases
              </div>
              {(tamsCases.enquiries || []).length === 0 ? (
                <p className="db-muted">No TAMS enquiries linked to your profile yet (visa, insurance, transfers, holidays).</p>
              ) : (
                <div className="db-enq-list">
                  {tamsCases.enquiries.map((e) => (
                    <article key={e.id} className="db-enq-card">
                      <header>
                        <strong>{e.enquiryRef || `ENQ-${e.id}`}</strong>
                        <StatusBadge status={String(e.status || 'new')} />
                      </header>
                      <p>{e.destination || 'Destination TBC'}{e.purpose ? ` · ${e.purpose}` : ''}</p>
                      <p className="db-muted">{e.travellers || 1} travellers · enquire only until quote approved</p>
                      {(e.requirements || []).length > 0 && (
                        <p className="db-muted">
                          {(e.requirements || []).map((r) => r.category).filter(Boolean).join(', ')}
                        </p>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </>
          )}

          {section === 'profile' && (
            <ProfileStacked user={user} tamsProfile={tamsCases.profile} logout={logout} />
          )}

          {section === 'documents' && (
            <>
              <div className="db-section-title"><FaFileAlt /> Documents</div>
              <div className="db-panel">
                <p className="db-muted" style={{ marginTop: 0 }}>
                  Tickets, visas, and vouchers appear here when your consultant marks them ready. Passport numbers stay masked in the customer view.
                </p>
                {bookings.length === 0 ? (
                  <p className="db-muted">No bookings — no travel documents yet.</p>
                ) : (
                  <ul className="db-doc-list">
                    {bookings.map((b) => (
                      <li key={b.id}>
                        <strong>{b.bookingRef}</strong> — {b.packageTitle}
                        <span className="db-muted"> · status {b.status.replace(/_/g, ' ')}</span>
                        {b.docsReady || b.visaReady
                          ? <span className="db-doc-ready"> Docs flagged ready — contact Sisonke Travels to receive files.</span>
                          : <span className="db-muted"> · awaiting ticketing / docs</span>}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          )}

          {section === 'notifications' && (
            <NotificationsStacked notifications={notifications} />
          )}
        </div>
      </div>
      <Footer />
    </div>
  );
}
