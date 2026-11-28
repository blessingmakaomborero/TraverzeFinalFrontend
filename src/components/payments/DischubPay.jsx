import React, { useEffect, useState } from 'react';
import { BACKEND_URL } from '../../customHooks/helper';
import { formInput, formSelect } from '../forms/formClasses';
import './dischub-pay.css';

const FALLBACK_METHODS = [
  { id: 'ecocash', label: 'EcoCash', flow: 'prompt', liveOnly: true },
  { id: 'innbucks', label: 'InnBucks', flow: 'qr', liveOnly: true },
  { id: 'omari', label: "O'mari", flow: 'otp', liveOnly: true },
  { id: 'zimswitch', label: 'Zimswitch', flow: 'widget', liveOnly: true },
  { id: 'redirect', label: 'All methods on Dischub', flow: 'redirect', liveOnly: false, mode: 'test' },
];

const OFFLINE = ['Bank Transfer', 'Cash / Office'];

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
  offlineOnly = false,
}) {
  const balanceMax = parseFloat(booking.balance) || 0;
  const locked = fixedAmount != null && Number.isFinite(parseFloat(fixedAmount));
  const max = locked ? parseFloat(fixedAmount) : balanceMax;
  const currency = booking.currency || 'USD';
  const [methods, setMethods] = useState(FALLBACK_METHODS);
  const [businessName, setBusinessName] = useState('Eliways Solutions');
  const [method, setMethod] = useState(preferredMethod || 'ecocash');
  const [form, setForm] = useState({
    amount: max > 0 ? String(max) : '',
    sender: defaultPhone,
    ecocashNumber: defaultPhone,
    omariNumber: '',
    otp: '',
    offlineMethod: preferredMethod === 'cash' || preferredMethod === 'Cash / Office'
      ? 'Cash / Office'
      : OFFLINE[0],
    reference: '',
    notes: '',
  });
  const [phase, setPhase] = useState(offlineOnly ? 'form' : 'form');
  const [order, setOrder] = useState(null);
  const [msg, setMsg] = useState('');
  const [tone, setTone] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!preferredMethod) return;
    const map = {
      ecocash: 'ecocash',
      innbucks: 'innbucks',
      omari: 'omari',
      zimswitch: 'zimswitch',
      dischub: 'redirect',
      redirect: 'redirect',
    };
    if (map[preferredMethod]) setMethod(map[preferredMethod]);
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
        if (Array.isArray(data.methods) && data.methods.length) setMethods(data.methods);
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
        setMsg(data.ecocashStatus || 'Approve the EcoCash prompt on the registered phone.');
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
    setMsg(data.statusReason || 'Still waiting for payment approval.');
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

  const logOffline = async (e) => {
    e.preventDefault();
    const amount = parseFloat(form.amount);
    if (!amount || amount <= 0) {
      setTone('err'); setMsg('Enter a valid amount.'); return;
    }
    setBusy(true);
    try {
      const res = await authFetch(`${BACKEND_URL}/api/payment/record`, {
        method: 'POST',
        body: JSON.stringify({
          bookingId: booking.id,
          amount,
          method: form.offlineMethod,
          reference: form.reference,
          notes: form.notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || 'Failed to record payment');
      setTone('ok');
      setMsg('Offline payment logged as pending. A consultant confirms it before the balance changes.');
      setTimeout(() => onSuccess && onSuccess(data), 1200);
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
        {lead || (
          <>
            Pay the balance with EcoCash, InnBucks, O&apos;mari, or Zimswitch on this page.
            {' '}All methods on Dischub opens their checkout
            {selected?.mode === 'test' && method === 'redirect' ? ' in test mode' : ''}.
            The booking updates only after Dischub reports success.
          </>
        )}
      </p>

      {phase === 'form' && !offlineOnly && (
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
                <span>{item.liveOnly ? 'On this page' : (item.mode === 'test' ? 'Test checkout' : 'Dischub page')}</span>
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
              {busy ? 'Starting payment…' : `Pay with ${selected?.label || 'Dischub'}`}
            </button>
            {onCancel && (
              <button type="button" className="dh-btn dh-btn--ghost" onClick={onCancel}>Cancel</button>
            )}
          </div>
        </>
      )}

      {phase === 'ecocash' && (
        <p className="dh-pay__lead">Check the EcoCash prompt on {form.ecocashNumber || form.sender}. This page keeps checking until Dischub confirms it.</p>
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
            This page keeps checking until Dischub confirms the payment. Card numbers are not stored here.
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

      {phase === 'form' && (
        <form className="dh-offline" onSubmit={logOffline}>
          <p className="dh-pay__lead">Bank transfer and cash are recorded here and confirmed by a consultant. They do not go through Dischub.</p>
          <div className="dh-grid">
            <div>
              <label htmlFor="dh-off">Offline method</label>
              <select id="dh-off" name="offlineMethod" className={formSelect} value={form.offlineMethod} onChange={setField}>
                {OFFLINE.map((item) => <option key={item}>{item}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="dh-ref">Reference</label>
              <input id="dh-ref" name="reference" className={formInput} value={form.reference} onChange={setField} />
            </div>
          </div>
          <div className="dh-actions">
            <button type="submit" className="dh-btn dh-btn--ghost" disabled={busy}>Log offline payment</button>
          </div>
        </form>
      )}
    </div>
  );
}
