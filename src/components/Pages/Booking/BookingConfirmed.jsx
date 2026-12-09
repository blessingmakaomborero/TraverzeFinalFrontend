import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Navbar from '../../navbar/Navbar copy';
import Footer from '../Home/Sections/Footer';
import { navlinks } from '../../../data/travigodata';
import { BACKEND_URL } from '../../../customHooks/helper';
import { useAuth } from '../../../context/AuthContext';
import DischubPay from '../../payments/DischubPay';
import './booking-confirmed.css';
import {
  FaCheckCircle, FaSpinner, FaSuitcase, FaMoneyBillWave,
  FaCalendarCheck, FaArrowRight, FaLock,
} from 'react-icons/fa';

const fmtMoney = (n) =>
  Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 0 });

const fmtDate = (d) =>
  d
    ? new Date(d).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : '—';

const statusLabel = (s) =>
  String(s || 'unknown')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());

export default function BookingConfirmed() {
  const { ref } = useParams();
  const { isLoggedIn, authFetch } = useAuth();
  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(!!isLoggedIn);
  const [confirming, setConfirming] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isLoggedIn || !ref) {
      setLoading(false);
      setBooking(null);
      return;
    }
    let cancelled = false;

    (async () => {
      setLoading(true);
      setError('');
      try {
        const res = await authFetch(
          `${BACKEND_URL}/api/booking/by-ref/${encodeURIComponent(ref)}`
        );
        const data = await res.json();
        if (!res.ok) throw new Error(data?.error?.message || 'Booking not found');
        if (cancelled) return;

        let b = data.booking;
        if (b.status === 'pending') {
          setConfirming(true);
          const cRes = await authFetch(
            `${BACKEND_URL}/api/booking/${b.id}/confirm`,
            { method: 'POST', body: JSON.stringify({}) }
          );
          const cData = await cRes.json();
          if (cRes.ok && cData.booking) {
            b = cData.booking;
            setMsg(cData.message || 'Booking confirmed');
          } else if (!cRes.ok) {
            setMsg(cData?.error?.message || 'Could not auto-confirm — open dashboard to retry.');
          }
          setConfirming(false);
        } else {
          setMsg('Your booking is ready.');
        }
        setBooking(b);
      } catch (e) {
        if (!cancelled) setError(e.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [authFetch, isLoggedIn, ref]);

  const displayRef = booking?.bookingRef || ref || '—';

  return (
    <div className="bc-page">
      <Navbar navlinks={navlinks} />

      <section className="bc-hero" aria-labelledby="bc-heading">
        <div className="bc-hero__inner">
          <div className="bc-hero__icon" aria-hidden="true"><FaCheckCircle /></div>
          <h1 id="bc-heading">Booking confirmation</h1>
          <p className="bc-hero__ref">
            Reference{' '}
            <strong className="bc-ref-code">{displayRef}</strong>
          </p>
          <p className="bc-hero__note">
            Keep this reference for Sisonke Travels. Payment and tickets are separate steps from your dashboard.
          </p>
        </div>
      </section>

      <div className="bc-body">
        {!isLoggedIn ? (
          <div className="bc-card bc-card--gate" role="region" aria-label="Sign in required">
            <div className="bc-gate__icon" aria-hidden="true"><FaLock /></div>
            <h2>Sign in to view this booking</h2>
            <p className="bc-muted">
              Reference <strong>{displayRef}</strong> is saved. Sign in with the account used at booking
              to see status, dates, and totals.
            </p>
            <div className="bc-actions">
              <Link
                className="bc-btn bc-btn--primary"
                to="/account"
                state={{ from: `/booking/confirmed/${ref}` }}
              >
                Sign in <FaArrowRight aria-hidden="true" />
              </Link>
              <Link className="bc-btn bc-btn--ghost" to="/dashboard">
                Go to dashboard
              </Link>
            </div>
          </div>
        ) : loading || confirming ? (
          <div className="bc-loading" role="status" aria-live="polite">
            <FaSpinner className="bc-spin" aria-hidden="true" />
            <p>{confirming ? 'We are confirming your booking…' : 'Loading your confirmation…'}</p>
          </div>
        ) : error ? (
          <div className="bc-alert bc-alert--error" role="alert">
            <p>{error}</p>
            <p className="bc-muted" style={{ marginTop: 8 }}>
              If this is your booking, confirm you are signed in as the same email used when you booked.
            </p>
            <div className="bc-actions" style={{ marginTop: 16 }}>
              <Link className="bc-btn bc-btn--primary" to="/dashboard">
                Go to dashboard <FaArrowRight aria-hidden="true" />
              </Link>
            </div>
          </div>
        ) : booking ? (
          <>
            {msg && (
              <div className="bc-alert bc-alert--ok" role="status">{msg}</div>
            )}

            <div className="bc-card" aria-labelledby="bc-package-title">
              <div className="bc-card__meta">
                <span className="bc-card__ref-label">Booking ref</span>
                <code className="bc-ref-code bc-ref-code--dark">{booking.bookingRef}</code>
              </div>

              <div className="bc-card__status">
                Status{' '}
                <span data-status={booking.status}>{statusLabel(booking.status)}</span>
              </div>

              <h2 id="bc-package-title">{booking.packageTitle}</h2>
              <p className="bc-muted">
                {booking.bookingType === 'service' ? 'Service booking' : 'Holiday package'}
                {booking.packageDuration ? ` · ${booking.packageDuration}` : ''}
              </p>

              <dl className="bc-grid">
                <div>
                  <dt className="bc-label">Check-in</dt>
                  <dd><strong>{fmtDate(booking.checkIn)}</strong></dd>
                </div>
                <div>
                  <dt className="bc-label">Check-out</dt>
                  <dd><strong>{fmtDate(booking.checkOut)}</strong></dd>
                </div>
                <div>
                  <dt className="bc-label">Travellers</dt>
                  <dd>
                    <strong>
                      {booking.adults} adult{booking.adults === 1 ? '' : 's'}
                      {booking.children > 0 ? `, ${booking.children} children` : ''}
                    </strong>
                  </dd>
                </div>
                <div>
                  <dt className="bc-label">Room / type</dt>
                  <dd><strong>{booking.roomType || '—'}</strong></dd>
                </div>
                <div>
                  <dt className="bc-label">Payment method</dt>
                  <dd><strong>{booking.paymentMethod || '—'}</strong></dd>
                </div>
                <div>
                  <dt className="bc-label">Total</dt>
                  <dd>
                    <strong>
                      ${fmtMoney(booking.totalCost)} {booking.currency || 'USD'}
                    </strong>
                  </dd>
                </div>
                <div>
                  <dt className="bc-label">Amount paid</dt>
                  <dd>
                    <strong>
                      ${fmtMoney(booking.amountPaid)} {booking.currency || 'USD'}
                    </strong>
                  </dd>
                </div>
                <div>
                  <dt className="bc-label">Balance</dt>
                  <dd>
                    <strong>
                      ${fmtMoney(booking.balance)} {booking.currency || 'USD'}
                    </strong>
                  </dd>
                </div>
              </dl>

              {booking.confirmedAt && (
                <p className="bc-muted bc-confirmed-at">
                  Confirmed {new Date(booking.confirmedAt).toLocaleString('en-GB', {
                    day: 'numeric', month: 'short', year: 'numeric',
                    hour: '2-digit', minute: '2-digit',
                  })}
                </p>
              )}
            </div>

            {parseFloat(booking.balance) > 0 && !['cancelled', 'checked_in', 'completed', 'closed'].includes(booking.status) && (
              <DischubPay
                booking={booking}
                authFetch={authFetch}
                onSuccess={(data) => {
                  if (data?.booking) setBooking((prev) => ({ ...prev, ...data.booking }));
                  setMsg(data?.gatewayStatus === 'success' ? 'Payment confirmed.' : 'Payment updated.');
                }}
              />
            )}

            <div className="bc-next">
              <h3>What to do next</h3>
              <ol>
                <li>
                  <FaMoneyBillWave aria-hidden="true" /> Pay with EcoCash, InnBucks, O&apos;mari, or Zimswitch above. The balance updates when the payment is confirmed.
                </li>
                <li>
                  <FaCalendarCheck aria-hidden="true" /> On travel day, tap <strong>Check in</strong> on your booking card.
                </li>
                <li>
                  <FaSuitcase aria-hidden="true" /> Keep reference <strong>{booking.bookingRef}</strong> when you call Sisonke Travels.
                </li>
              </ol>
              <div className="bc-actions">
                <Link className="bc-btn bc-btn--primary" to="/dashboard">
                  Go to dashboard <FaArrowRight aria-hidden="true" />
                </Link>
                <Link className="bc-btn bc-btn--ghost" to="/Holiday_Packages">
                  Browse more packages
                </Link>
              </div>
            </div>
          </>
        ) : null}
      </div>
      <Footer />
    </div>
  );
}
