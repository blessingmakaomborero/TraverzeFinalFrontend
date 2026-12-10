import React, { useEffect, useState } from 'react';
import { BACKEND_URL } from '../../customHooks/helper';
import { formInput } from '../forms/formClasses';
import './dischub-pay.css';

const PAY_METHODS = [
  { id: 'ecocash', label: 'EcoCash', hint: 'Approve the prompt' },
  { id: 'innbucks', label: 'InnBucks', hint: 'Scan the QR' },
  { id: 'omari', label: "O'mari", hint: 'Confirm with the OTP' },
  { id: 'zimswitch', label: 'Zimswitch', hint: 'Card form' },
];

function normalizeMethod(value) {
  const text = String(value || '').toLowerCase().replace(/[^a-z]/g, '');
  if (text.includes('ecocash')) return 'ecocash';
  if (text.includes('innbuck')) return 'innbucks';
  if (text.includes('omari')) return 'omari';
  if (text.includes('zim') || text.includes('card')) return 'zimswitch';
  return '';
}

/**
 * Dischub checkout for a booking balance.
 * Non-redirect stays on this page. Redirect sends the customer to Dischub and back.
 */
export default function DischubPay({
  booking,
  authFetch,
  onSuccess,
  onCancel,
  defaultPhone = '',
  fixedAmount,
  preferredMethod,
  lead,
}) {
  const balanceMax = parseFloat(booking.balance) || 0;
  const locked = fixedAmount != null && Number.isFinite(parseFloat(fixedAmount));
  const max = locked ? parseFloat(fixedAmount) : balanceMax;
  const currency = booking.currency || 'USD';
  const [methods, setMethods] = useState(PAY_METHODS);
  const [businessName, setBusinessName] = useState('Eliways Solutions');
  const [method, setMethod] = useState(normalizeMethod(preferredMethod) || 'ecocash');
  const [form, setForm] = useState({
    amount: max > 0 ? String(max) : '',
    sender: defaultPhone,
    ecocashNumber: defaultPhone,
    omariNumber: '',
    otp: '',
  });
  const [phase, setPhase] = useState('form');
  const [order, setOrder] = useState(null);
  const [msg, setMsg] = useState('');
  const [tone, setTone] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!preferredMethod) return;
    const next = normalizeMethod(preferredMethod);
    if (next) setMethod(next);
  }, [preferredMethod]);

  useEffect(() => {
    if (!locked) return;
    setForm((prev) => ({ ...prev, amount: String(max) }));
  }, [locked, max]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await authFetch(`${BACKEND_URL}/api/payment/dischub/config`);
        const data = await res.json();
        if (!res.ok || cancelled) return;
        if (Array.isArray(data.methods) && data.methods.length) {
          const allowed = new Set(PAY_METHODS.map((item) => item.id));
          const listed = PAY_METHODS.filter((item) => data.methods.some((remote) => remote.id === item.id && allowed.has(remote.id)));
          if (listed.length) setMethods(listed);
        }
        if (data.businessName) setBusinessName(data.businessName);
      } catch {
        /* keep fallback methods */
      }
    })();
    return () => { cancelled = true; };
  }, [authFetch]);

  const selected = methods.find((m) => m.id === method) || methods[0];

  const setField = (e) => setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));

  const start = async () => {
    const amount = parseFloat(form.amount);
    if (!amount || amount <= 0) {
      setTone('err'); setMsg('Enter a valid amount.'); return;
    }
    if (!form.sender.trim()) {
      setTone('err'); setMsg('Enter the mobile number paying this booking.'); return;
    }
    setBusy(true); setMsg(''); setTone('');
    try {
      const res = await authFetch(`${BACKEND_URL}/api/payment/dischub/order`, {
        method: 'POST',
        body: JSON.stringify({
          bookingId: booking.id,
          bookingRef: booking.bookingRef,
          amount,
          currency,
          method,
          sender: form.sender.trim(),
          ecocashNumber: (form.ecocashNumber || form.sender).trim(),
          omariNumber: (form.omariNumber || form.sender).trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || 'Could not start the payment');
      setOrder(data);
      setPhase(data.method || method);
      setTone('wait');
      if (data.method === 'redirect' && data.redirectUrl) {
        window.location.assign(data.redirectUrl);
        return;
      }
      if (data.method === 'zimswitch' && data.widgetUrl) {
        window.open(data.widgetUrl, '_blank', 'noopener,noreferrer');
      }
      if (data.method === 'ecocash') {
        setMsg(data.ecocashStatus
          ? `EcoCash status: ${data.ecocashStatus}. Approve the prompt on the phone now. It expires in about a minute.`
          : 'Approve the EcoCash prompt on the phone now. It expires in about a minute.');
      } else if (data.method === 'innbucks') {
        setMsg(data.code ? `InnBucks code ${data.code}. Scan the QR or enter the code in the InnBucks app.` : 'Scan the InnBucks QR to pay.');
      } else if (data.method === 'omari') {
        setMsg(`O'mari sent an OTP${data.omariOtpReference ? ` (reference ${data.omariOtpReference})` : ''}. Enter it below.`);
      } else if (data.method === 'zimswitch') {
        setMsg('Enter the card in the secure Zimswitch form. Card numbers stay inside that form.');
      }
    } catch (err) {
      setTone('err'); setMsg(err.message);
    } finally {
      setBusy(false);
    }
  };

  const checkStatus = async (omariOtp) => {
    if (!order?.orderId) return null;
    const res = await authFetch(`${BACKEND_URL}/api/payment/dischub/status`, {
      method: 'POST',
      body: JSON.stringify({
        orderId: order.orderId,
        omariOtp: omariOtp || undefined,
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error?.message || 'Could not check payment status');
    return data;
  };

  const applyResult = (data) => {
    if (data.gatewayStatus === 'success') {
      setPhase('done');
      setTone('ok');
      setMsg(`Payment confirmed for ${booking.bookingRef}.`);
      if (onSuccess) onSuccess(data);
      return true;
    }
    if (data.gatewayStatus === 'failed') {
      setPhase('form');
      setTone('err');
      setMsg(data.statusReason || 'Payment failed. You can try again.');
      return true;
    }
    setTone('wait');
    setMsg(data.statusReason && !/waiting for the customer/i.test(data.statusReason)
      ? data.statusReason
      : 'No approval yet. If the EcoCash prompt is not on the phone, send it again.');
    return false;
  };

  useEffect(() => {
    if (!order?.orderId) return undefined;
    if (!['ecocash', 'innbucks', 'zimswitch'].includes(phase)) return undefined;
    let stopped = false;
    let tries = 0;
    const timer = setInterval(async () => {
      tries += 1;
      if (stopped || tries > 40) {
        clearInterval(timer);
        return;
      }
      try {
        const data = await checkStatus();
        if (stopped || !data) return;
        if (applyResult(data)) clearInterval(timer);
      } catch (err) {
        if (!stopped) {
          setTone('err');
          setMsg(err.message);
        }
      }
    }, 4000);
    return () => { stopped = true; clearInterval(timer); };
    // checkStatus closes over order; restart only when the order or phase changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order?.orderId, phase]);

  const submitOtp = async (e) => {
    e.preventDefault();
    if (!form.otp.trim()) {
      setTone('err'); setMsg("Enter the O'mari OTP."); return;
    }
    setBusy(true);
    try {
      const data = await checkStatus(form.otp.trim());
      applyResult(data);
    } catch (err) {
      setTone('err'); setMsg(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="dh-pay">
      <h3 className="dh-pay__title">Pay {booking.bookingRef} · {businessName}</h3>
      <p className="dh-pay__lead">
        {lead || 'Pay with EcoCash, InnBucks, O\'mari, or Zimswitch. The booking updates when the payment is confirmed.'}
      </p>

      {phase === 'form' && (
        <>
          <div className="dh-methods" role="radiogroup" aria-label="Payment method">
            {methods.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`dh-method${method === item.id ? ' dh-method--on' : ''}`}
                onClick={() => setMethod(item.id)}
                role="radio"
                aria-checked={method === item.id}
              >
                <strong>{item.label}</strong>
                <span>{item.hint}</span>
              </button>
            ))}
          </div>
          <div className="dh-grid">
            <div>
              <label htmlFor="dh-amount">Amount ({currency})</label>
              <input id="dh-amount" name="amount" type="number" min="0.01" max={max || undefined} step="0.01"
                className={formInput} value={form.amount} onChange={setField}
                readOnly={locked} aria-readonly={locked ? 'true' : undefined} />
              {locked && (
                <p className="dh-pay__lead" style={{ marginTop: 6 }}>
                  Commitment fee locked at {currency} {Number(max).toFixed(2)} (20–35% of package total).
                </p>
              )}
            </div>
            <div>
              <label htmlFor="dh-sender">Your mobile number</label>
              <input id="dh-sender" name="sender" type="tel" className={formInput}
                placeholder="0771234567" value={form.sender} onChange={setField} />
            </div>
            {method === 'ecocash' && (
              <div>
                <label htmlFor="dh-eco">EcoCash number</label>
                <input id="dh-eco" name="ecocashNumber" type="tel" className={formInput}
                  placeholder="Same as mobile, or another EcoCash line" value={form.ecocashNumber} onChange={setField} />
              </div>
            )}
            {method === 'omari' && (
              <div>
                <label htmlFor="dh-omari">O&apos;mari number</label>
                <input id="dh-omari" name="omariNumber" type="tel" className={formInput}
                  placeholder="263771234567" value={form.omariNumber} onChange={setField} />
              </div>
            )}
          </div>
          <div className="dh-actions">
            <button type="button" className="dh-btn" disabled={busy} onClick={start}>
              {busy ? 'Starting payment…' : `Pay with ${selected?.label || 'EcoCash'}`}
            </button>
            {onCancel && (
              <button type="button" className="dh-btn dh-btn--ghost" onClick={onCancel}>Cancel</button>
            )}
          </div>
        </>
      )}

      {phase === 'ecocash' && (
        <div>
          <p className="dh-pay__lead">The EcoCash prompt goes to {form.ecocashNumber || form.sender}. Keep that phone unlocked. If nothing arrives within a minute, send the prompt again.</p>
          <div className="dh-actions">
            <button type="button" className="dh-btn" disabled={busy} onClick={start}>
              {busy ? 'Sending prompt…' : 'Send the prompt again'}
            </button>
          </div>
        </div>
      )}

      {phase === 'innbucks' && order && (
        <div>
          {order.code && <div className="dh-code">{order.code}</div>}
          {order.qrcode && <img className="dh-qr" alt="InnBucks QR code" src={order.qrcode} />}
        </div>
      )}

      {phase === 'omari' && (
        <form onSubmit={submitOtp} className="dh-grid">
          <div>
            <label htmlFor="dh-otp">O&apos;mari OTP</label>
            <input id="dh-otp" name="otp" className={formInput} value={form.otp} onChange={setField} inputMode="numeric" />
          </div>
          <div className="dh-actions">
            <button className="dh-btn" type="submit" disabled={busy}>{busy ? 'Checking…' : 'Confirm OTP'}</button>
          </div>
        </form>
      )}

      {phase === 'zimswitch' && order?.widgetUrl && (
        <div>
          <p className="dh-pay__lead">
            The card form opens in a new tab so you can enter the Zimswitch details there.
            This page keeps checking until the payment is confirmed. Card numbers are not stored here.
          </p>
          <div className="dh-actions">
            <a className="dh-btn" href={order.widgetUrl} target="_blank" rel="noreferrer">Open Zimswitch card form</a>
          </div>
          <iframe className="dh-frame" title="Zimswitch payment" src={order.widgetUrl} />
        </div>
      )}

      {phase === 'done' && (
        <p className="dh-pay__lead">This payment is on the booking. You can close this panel.</p>
      )}

      {msg && <div className={`dh-alert dh-alert--${tone === 'ok' ? 'ok' : tone === 'err' ? 'err' : 'wait'}`}>{msg}</div>}
    </div>
  );
}
