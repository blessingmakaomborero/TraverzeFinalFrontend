import React, { useState, useCallback, useMemo } from 'react';
import { BACKEND_URL } from '../../customHooks/helper';
import { useAuth } from '../../context/AuthContext';
import DischubPay from '../payments/DischubPay';
import '../Pages/Holiday_Packages/hotel/package-detail.css';

import {
  FaUser, FaCalendarAlt, FaCreditCard, FaCheckCircle,
  FaArrowLeft, FaArrowRight, FaSpinner, FaTimesCircle,
  FaTimes, FaLock, FaMobileAlt, FaUniversity,
  FaMoneyBillWave, FaInfoCircle,
  FaEye, FaEyeSlash, FaShieldAlt, FaEnvelopeOpenText, FaSuitcase,
} from 'react-icons/fa';
import { MdHotel } from 'react-icons/md';
import { formCheckbox, formInput, formSelect, formTextarea, withErr } from './formClasses';
import { endBeforeStartMessage, endDateMin } from '../../utils/dateRange';

/* ─────────────────────────────────────────────────────────────
   DURATION PARSER
   Handles: "8 Days / 7 Nights", "7 Days / 6 Nights", "5 nights", "5 days" etc.
   Returns number of NIGHTS (what we add to check-in date).
───────────────────────────────────────────────────────────── */
function parseNights(duration = '') {
  // prefer "N Nights" pattern
  const nightsMatch = duration.match(/(\d+)\s*nights?/i);
  if (nightsMatch) return parseInt(nightsMatch[1], 10);
  // fall back to "N Days" - 1
  const daysMatch = duration.match(/(\d+)\s*days?/i);
  if (daysMatch) return Math.max(1, parseInt(daysMatch[1], 10) - 1);
  return null;
}

/* Add N calendar days to a YYYY-MM-DD string */
function addDays(dateStr, days) {
  if (!dateStr || !days) return '';
  const d = new Date(dateStr);
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
}

/* Format YYYY-MM-DD → "12 Jul 2026" */
function fmtDate(dateStr) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric',
  });
}

/* ─────────────────────────────────────────────────────────────
   PRICING ENGINE
   Adults pay full price. Children (0-17) pay 50%.
   Infants (<2) would be free — not collected here.
───────────────────────────────────────────────────────────── */
function calcTotal(cost, adults, children) {
  const c = Number(cost)   || 0;
  const a = Number(adults) || 1;
  const k = Number(children) || 0;
  return (c * a) + (c * 0.5 * k);
}

function fmtMoney(amount) {
  return amount.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
}

/* ─────────────────────────────────────────────────────────────
   CONSTANTS
───────────────────────────────────────────────────────────── */
const PAX = ['1','2','3','4','5','6','7','8','9','10'];

const ROOMS = [
  { value:'single',  label:'Single Room',  desc:'1 bed · 1 guest'           },
  { value:'double',  label:'Double Room',  desc:'1 king bed · 2 guests'     },
  { value:'twin',    label:'Twin Room',    desc:'2 beds · 2 guests'         },
  { value:'suite',   label:'Suite',        desc:'Luxury suite · 2–4 guests' },
  { value:'family',  label:'Family Room',  desc:'Multiple beds · 3–5 guests'},
];

const PAYMENT_METHODS = [
  { id:'ecocash',       icon:<FaMobileAlt />,     name:'EcoCash',            desc:'Approve the prompt on your EcoCash line.' },
  { id:'innbucks',      icon:<FaMobileAlt />,     name:'InnBucks',           desc:'Scan the InnBucks QR on your dashboard.' },
  { id:'omari',         icon:<FaMobileAlt />,     name:"O'mari",             desc:"Enter the O'mari OTP to confirm." },
  { id:'zimswitch',     icon:<FaCreditCard />,    name:'Zimswitch',          desc:'Card payment in the secure on-page form.' },
  { id:'dischub',       icon:<FaLock />,          name:'Dischub checkout',   desc:'EcoCash, InnBucks, O\'mari, or card on Dischub.' },
  { id:'bank_transfer', icon:<FaUniversity />,    name:'Bank Transfer',      desc:'Recorded offline and confirmed by a consultant.' },
  { id:'cash',          icon:<FaMoneyBillWave />, name:'Cash / Office',      desc:'Pay in person. Recorded on your booking.' },
];

const COMMIT_MIN_PCT = 0.20;
const COMMIT_MAX_PCT = 0.35;

function roundMoney(n) {
  return Math.round(Number(n) * 100) / 100;
}

function commitmentBounds(total) {
  const t = roundMoney(total) || 0;
  return {
    total: t,
    min: roundMoney(t * COMMIT_MIN_PCT),
    max: roundMoney(t * COMMIT_MAX_PCT),
    suggested: roundMoney(t * 0.25),
  };
}

function stepsForIntent(intent) {
  if (intent === 'enquiry') {
    return [
      { id: 1, label: 'Your Details', icon: <FaUser /> },
      { id: 2, label: 'Travel Dates', icon: <FaCalendarAlt /> },
      { id: 3, label: 'Confirm', icon: <FaCheckCircle /> },
    ];
  }
  return [
    { id: 1, label: 'Your Details', icon: <FaUser /> },
    { id: 2, label: 'Travel Dates', icon: <FaCalendarAlt /> },
    { id: 3, label: 'Payment', icon: <FaCreditCard /> },
    { id: 4, label: 'Confirm', icon: <FaCheckCircle /> },
  ];
}

const OFFLINE_PAY_IDS = new Set(['bank_transfer', 'cash']);

const BLANK = {
  intent: '',
  firstName:'', lastName:'', email:'', mobile:'', message:'',
  adults:'1', children:'0', roomType:'double',
  travelDate:'', returnDate:'',
  paymentMethod:'', commitmentAmount:'',
  terms:false,
  password:'', confirmPassword:'',
};

/* ─────────────────────────────────────────────────────────────
   VALIDATION
───────────────────────────────────────────────────────────── */
function validateStep(step, v, isExistingUser, isLoggedIn = false, packageCost = 0) {
  const e = {};
  const isEnquiry = v.intent === 'enquiry';
  if (step === 1) {
    if (!v.firstName.trim()) e.firstName = 'First name is required.';
    if (!v.lastName.trim())  e.lastName  = 'Last name is required.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email))
      e.email = 'Enter a valid email address.';
    if (v.mobile.replace(/\D/g,'').length < 9)
      e.mobile = 'Enter at least 9 digits.';
    /* password — booking only, and only for new (guest) accounts */
    if (!isEnquiry && !isExistingUser && !isLoggedIn) {
      if (!v.password || v.password.length < 8)
        e.password = 'Password must be at least 8 characters.';
      if (v.password !== v.confirmPassword)
        e.confirmPassword = 'Passwords do not match.';
    }
  }
  if (step === 2) {
    if (!v.travelDate) e.travelDate = 'Please select a check-in date.';
    if (!v.returnDate) e.returnDate = 'Please select a check-out date.';
    else {
      const dateErr = endBeforeStartMessage(v.travelDate, v.returnDate, { checkout: true });
      if (dateErr) e.returnDate = dateErr;
    }
    if (!v.roomType)   e.roomType   = 'Please select a room type.';
  }
  if (!isEnquiry && step === 3) {
    if (!v.paymentMethod) e.paymentMethod = 'Please choose a payment method.';
    const total = calcTotal(packageCost, v.adults, v.children);
    const bounds = commitmentBounds(total);
    const amt = roundMoney(v.commitmentAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      e.commitmentAmount = `Enter a commitment fee between $${fmtMoney(bounds.min)} and $${fmtMoney(bounds.max)}.`;
    } else if (amt + 0.01 < bounds.min || amt - 0.01 > bounds.max) {
      e.commitmentAmount = `Commitment must be 20–35% of total ($${fmtMoney(bounds.min)}–$${fmtMoney(bounds.max)}).`;
    }
  }
  const confirmStep = isEnquiry ? 3 : 4;
  if (step === confirmStep) {
    if (!v.terms) e.terms = 'You must accept the terms to confirm.';
  }
  return e;
}

/* ─────────────────────────────────────────────────────────────
   SMALL HELPERS
───────────────────────────────────────────────────────────── */
function Field({ label, error, children, full, hint }) {
  return (
    <div className="pd-field" style={full ? { gridColumn:'1/-1' } : {}}>
      {label && <label>{label}</label>}
      {children}
      {hint  && !error && <span style={{ fontSize:'0.71rem', color:'#9CA3AF', marginTop:3 }}>{hint}</span>}
      {error && <span className="pd-field__err">{error}</span>}
    </div>
  );
}

function Stepper({ current, steps }) {
  return (
    <div className="pd-stepper">
      {steps.map(s => {
        const done = s.id < current; const active = s.id === current;
        return (
          <div key={s.id} className={`pd-step${active?' pd-step--active':''}${done?' pd-step--done':''}`}>
            <div className="pd-step__dot">{done ? <FaCheckCircle /> : s.id}</div>
            <span className="pd-step__label">{s.label}</span>
          </div>
        );
      })}
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   STEP 1 — Traveller Details
───────────────────────────────────────────────────────────── */
function StepDetails({ v, e, onChange, cost, isExistingUser, checkingEmail, onEmailBlur, isLoggedIn }) {
  const total    = calcTotal(cost, v.adults, v.children);
  const adults   = Number(v.adults);
  const children = Number(v.children);
  const [showPwd,  setShowPwd]  = React.useState(false);
  const [showPwd2, setShowPwd2] = React.useState(false);
  const isEnquiry = v.intent === 'enquiry';
  const skipAccount = !!(isEnquiry || isLoggedIn || isExistingUser);

  /* password strength */
  const strength = !v.password ? 0
    : v.password.length < 6 ? 1
    : v.password.length < 8 ? 2
    : /[A-Z]/.test(v.password) && /\d/.test(v.password) ? 4
    : 3;
  const strengthLabel = ['','Weak','Fair','Good','Strong'][strength];
  const strengthColor = ['','#e53e3e','#D97706','#2563EB','#16A34A'][strength];

  const emailHint = isLoggedIn
    ? '✓ Signed in — booking with your account'
    : checkingEmail
      ? '⏳ Checking account…'
      : isExistingUser
        ? '✓ Existing account — no new password needed'
        : '✉️ A new account will be created for you';

  return (
    <div className="pd-field-group">
      <div className="pd-section-label">Traveller Information</div>
      <div className="pd-field-row">
        <Field label="First Name *" error={e.firstName}>
          <input type="text" name="firstName" value={v.firstName} placeholder="Jane"
            className={withErr(formInput, e.firstName)} onChange={onChange} />
        </Field>
        <Field label="Last Name *" error={e.lastName}>
          <input type="text" name="lastName" value={v.lastName} placeholder="Smith"
            className={withErr(formInput, e.lastName)} onChange={onChange} />
        </Field>
      </div>
      <Field label="Email Address *" error={e.email} hint={emailHint}>
        <input name="email" type="email" value={v.email}
          placeholder="jane.smith@email.com"
          className={withErr(formInput, e.email)} onChange={onChange}
          onBlur={isLoggedIn ? undefined : onEmailBlur}
          readOnly={!!isLoggedIn}
          aria-readonly={isLoggedIn ? 'true' : undefined}
        />
      </Field>
      <Field label="Phone / WhatsApp *" error={e.mobile}>
        <input name="mobile" type="tel" value={v.mobile}
          placeholder="+263 77 123 4567"
          className={withErr(formInput, e.mobile)} onChange={onChange} />
      </Field>

      <div className="pd-field-row">
        <Field label="Adults (18+)" hint="Full price per adult">
          <select name="adults" className={formSelect} value={v.adults} onChange={onChange}>
            {PAX.map(n => <option key={n} value={n}>{n} Adult{n!=='1'?'s':''}</option>)}
          </select>
        </Field>
        <Field label="Children (0–17)" hint="50% of adult price">
          <select name="children" className={formSelect} value={v.children} onChange={onChange}>
            {['0',...PAX].map(n => (
              <option key={n} value={n}>{n} Child{n!=='1'?'ren':''}</option>
            ))}
          </select>
        </Field>
      </div>

      {/* live pricing banner */}
      <div style={{
        background:'linear-gradient(135deg,#0A1628,#1E3460)',
        borderRadius:12, padding:'14px 18px',
        display:'flex', justifyContent:'space-between', alignItems:'center', gap:12,
      }}>
        <div style={{ color:'rgba(255,255,255,0.75)', fontSize:'0.82rem', lineHeight:1.5 }}>
          <span style={{ display:'block', fontWeight:700, color:'#fff' }}>Estimated Total</span>
          {adults} adult{adults!==1?'s':''}
          {children > 0 && <> + {children} child{children!==1?'ren':''} (50% rate)</>}
          {' · '}per person price applies
        </div>
        <div style={{ textAlign:'right', flexShrink:0 }}>
          <div style={{ fontFamily:"'Inter',serif", fontSize:'1.6rem', fontWeight:700, color:'#C9A84C', lineHeight:1 }}>
            ${fmtMoney(total)}
          </div>
          <div style={{ fontSize:'0.7rem', color:'rgba(255,255,255,0.55)', marginTop:2 }}>USD · indicative</div>
        </div>
      </div>

      {/* ── PASSWORD SECTION — new guest accounts only ── */}
      {!skipAccount && (
        <div style={{
          background:'rgba(201,168,76,0.07)', border:'1px solid rgba(201,168,76,0.22)',
          borderRadius:12, padding:'16px 18px', display:'flex', flexDirection:'column', gap:12,
        }}>
          <div style={{ display:'flex', alignItems:'center', gap:8, fontSize:'0.82rem', fontWeight:700, color:'#0A1628' }}>
            <FaShieldAlt style={{ color:'#C9A84C' }} />
            Create Your Account Password
            <span style={{ fontWeight:400, color:'#6B7280', fontSize:'0.75rem' }}>— used to log in at /dashboard</span>
          </div>

          <Field label="Password *" error={e.password}>
            <div style={{ position:'relative' }}>
              <input
                name="password"
                type={showPwd ? 'text' : 'password'}
                value={v.password}
                placeholder="Min. 8 characters"
                className={withErr(formInput, e.password)}
                onChange={onChange}
                style={{ paddingRight:40 }}
              />
              <button type="button"
                onClick={() => setShowPwd(p => !p)}
                style={{ position:'absolute', right:12, top:'50%', transform:'translateY(-50%)',
                  background:'none', border:'none', color:'#9CA3AF', cursor:'pointer', fontSize:'0.9rem' }}>
                {showPwd ? <FaEyeSlash /> : <FaEye />}
              </button>
            </div>
            {/* strength bar */}
            {v.password && (
              <div style={{ marginTop:6 }}>
                <div style={{ display:'flex', gap:4, marginBottom:3 }}>
                  {[1,2,3,4].map(i => (
                    <div key={i} style={{
                      flex:1, height:3, borderRadius:2,
                      background: i <= strength ? strengthColor : 'rgba(10,22,40,0.10)',
                      transition:'background 0.25s ease',
                    }} />
                  ))}
                </div>
                <span style={{ fontSize:'0.7rem', color:strengthColor, fontWeight:700 }}>{strengthLabel}</span>
              </div>
            )}
          </Field>

          <Field label="Confirm Password *" error={e.confirmPassword}>
            <div style={{ position:'relative' }}>
              <input
                name="confirmPassword"
                type={showPwd2 ? 'text' : 'password'}
                value={v.confirmPassword}
                placeholder="Re-enter your password"
                className={withErr(formInput, e.confirmPassword)}
                onChange={onChange}
                style={{ paddingRight:40 }}
              />
              <button type="button"
                onClick={() => setShowPwd2(p => !p)}
                style={{ position:'absolute', right:12, top:'50%', transform:'translateY(-50%)',
                  background:'none', border:'none', color:'#9CA3AF', cursor:'pointer', fontSize:'0.9rem' }}>
                {showPwd2 ? <FaEyeSlash /> : <FaEye />}
              </button>
            </div>
            {v.confirmPassword && v.password === v.confirmPassword && (
              <span style={{ fontSize:'0.71rem', color:'#16A34A', marginTop:3 }}>✓ Passwords match</span>
            )}
          </Field>
        </div>
      )}

      <Field label="Special Requirements / Notes" full>
        <textarea name="message" className={formTextarea} value={v.message}
          placeholder="Dietary needs, accessibility requirements, special occasions, preferred room floor…"
          onChange={onChange} />
      </Field>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   STEP 2 — Travel Dates & Room  (SMART CHECKOUT)
───────────────────────────────────────────────────────────── */
function StepDates({ v, e, onChange, packageDuration }) {
  const today  = new Date().toISOString().split('T')[0];
  const nights = parseNights(packageDuration);

  /* When check-in changes, auto-set checkout (always on/after check-in) */
  const handleCheckin = (ev) => {
    const { value } = ev.target;
    onChange({ target: { name: 'travelDate', value } });
    if (value && nights) {
      const auto = addDays(value, nights);
      onChange({ target: { name: 'returnDate', value: auto } });
    } else if (value && v.returnDate && v.returnDate < value) {
      onChange({ target: { name: 'returnDate', value: '' } });
    }
  };

  const checkinFmt  = fmtDate(v.travelDate);
  const checkoutFmt = fmtDate(v.returnDate);

  return (
    <div className="pd-field-group">
      <div className="pd-section-label">Travel Dates</div>

      {/* duration info banner */}
      {packageDuration && (
        <div style={{
          display:'flex', alignItems:'center', gap:10,
          background:'rgba(201,168,76,0.10)', border:'1px solid rgba(201,168,76,0.25)',
          borderRadius:10, padding:'10px 14px',
          fontSize:'0.83rem', color:'#0A1628',
        }}>
          <FaInfoCircle style={{ color:'#C9A84C', flexShrink:0 }} />
          <span>
            This is a <strong>{packageDuration}</strong> package.
            {nights
              ? <> Pick a check-in date and we'll automatically set your check-out to <strong>{nights} night{nights!==1?'s':''}</strong> later.</>
              : ' Select your preferred travel dates below.'}
          </span>
        </div>
      )}

      <div className="pd-field-row">
        <Field label="Check-in Date *" error={e.travelDate}>
          <input
            type="date"
            name="travelDate"
            className={withErr(formInput, e.travelDate)}
            value={v.travelDate}
            min={today}
            onChange={handleCheckin}
            required
          />
        </Field>
        <Field
          label={nights ? `Check-out (auto — ${nights} night${nights!==1?'s':''}) *` : 'Check-out Date *'}
          error={e.returnDate}
          hint={nights && v.travelDate && !e.returnDate ? `Auto-set: ${checkoutFmt}` : undefined}
        >
          <input
            type="date"
            name="returnDate"
            className={withErr(formInput, e.returnDate)}
            value={v.returnDate}
            min={endDateMin(v.travelDate, today)}
            onChange={onChange}
            required
            style={nights && v.returnDate && !e.returnDate ? { background:'rgba(201,168,76,0.07)', borderColor:'rgba(201,168,76,0.4)' } : {}}
          />
        </Field>
      </div>

      {/* visual date summary */}
      {v.travelDate && v.returnDate && (
        <div style={{
          display:'grid', gridTemplateColumns:'1fr auto 1fr',
          alignItems:'center', gap:8,
          background:'#FAF7F2', borderRadius:12, padding:'14px 18px',
          border:'1px solid rgba(10,22,40,0.07)',
        }}>
          <div style={{ textAlign:'center' }}>
            <div style={{ fontSize:'0.68rem', fontWeight:700, color:'#9CA3AF', textTransform:'uppercase', letterSpacing:'0.08em' }}>Check-in</div>
            <div style={{ fontFamily:"'Inter',serif", fontSize:'1.1rem', fontWeight:700, color:'#0A1628', marginTop:2 }}>{checkinFmt}</div>
          </div>
          <div style={{ display:'flex', flexDirection:'column', alignItems:'center', gap:3 }}>
            <div style={{ width:40, borderTop:'2px dashed rgba(201,168,76,0.5)' }} />
            {nights && <span style={{ fontSize:'0.7rem', color:'#C9A84C', fontWeight:700 }}>{nights}N</span>}
            <div style={{ width:40, borderTop:'2px dashed rgba(201,168,76,0.5)' }} />
          </div>
          <div style={{ textAlign:'center' }}>
            <div style={{ fontSize:'0.68rem', fontWeight:700, color:'#9CA3AF', textTransform:'uppercase', letterSpacing:'0.08em' }}>Check-out</div>
            <div style={{ fontFamily:"'Inter',serif", fontSize:'1.1rem', fontWeight:700, color:'#0A1628', marginTop:2 }}>{checkoutFmt}</div>
          </div>
        </div>
      )}

      <div className="pd-section-label" style={{ marginTop:8 }}>Room Preference</div>
      <div className="pd-payment-grid">
        {ROOMS.map(r => (
          <div key={r.value}
            className={`pd-payment-card${v.roomType===r.value?' pd-payment-card--selected':''}`}
            onClick={() => onChange({ target:{ name:'roomType', value:r.value } })}
            role="radio" aria-checked={v.roomType===r.value}
            tabIndex={0}
            onKeyDown={ev => ev.key==='Enter' && onChange({ target:{ name:'roomType', value:r.value } })}>
            <div className="pd-payment-card__check"><FaCheckCircle /></div>
            <div className="pd-payment-card__name">{r.label}</div>
            <div className="pd-payment-card__desc">{r.desc}</div>
          </div>
        ))}
      </div>
      {e.roomType && <span className="pd-field__err">{e.roomType}</span>}
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   STEP 3 — Payment Method
───────────────────────────────────────────────────────────── */
function StepPayment({ v, e, onChange, cost }) {
  const total    = calcTotal(cost, v.adults, v.children);
  const bounds   = commitmentBounds(total);
  const selected = PAYMENT_METHODS.find(m => m.id === v.paymentMethod);
  const commitVal = v.commitmentAmount === '' || v.commitmentAmount == null
    ? ''
    : v.commitmentAmount;

  React.useEffect(() => {
    if (v.commitmentAmount === '' || v.commitmentAmount == null) {
      onChange({ target: { name: 'commitmentAmount', value: String(bounds.suggested) } });
    }
    // seed once when entering payment step
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="pd-field-group">
      <div className="pd-section-label">Commitment fee &amp; payment method</div>

      <div className="pd-commit-box">
        <div className="pd-commit-box__row">
          <span>Package total</span>
          <strong>${fmtMoney(total)} USD</strong>
        </div>
        <div className="pd-commit-box__row pd-commit-box__row--accent">
          <span>Commitment due now (20–35%)</span>
          <strong>${fmtMoney(roundMoney(commitVal || bounds.suggested))} USD</strong>
        </div>
        <p className="pd-commit-box__hint">
          Pay a commitment fee between <strong>${fmtMoney(bounds.min)}</strong> and{' '}
          <strong>${fmtMoney(bounds.max)}</strong> to hold this booking. The remaining balance is paid later.
        </p>
        <Field label="Commitment amount (USD)" error={e.commitmentAmount}
          hint={`Allowed range $${fmtMoney(bounds.min)} – $${fmtMoney(bounds.max)}`}>
          <input
            type="number"
            name="commitmentAmount"
            min={bounds.min}
            max={bounds.max}
            step="0.01"
            className={withErr(formInput, e.commitmentAmount)}
            value={commitVal}
            onChange={onChange}
          />
        </Field>
      </div>

      <div className="pd-section-label">Choose how you&apos;ll pay the commitment</div>
      <div className="pd-payment-grid">
        {PAYMENT_METHODS.map(m => (
          <div key={m.id}
            className={`pd-payment-card${v.paymentMethod===m.id?' pd-payment-card--selected':''}`}
            onClick={() => onChange({ target:{ name:'paymentMethod', value:m.id } })}
            role="radio" aria-checked={v.paymentMethod===m.id}
            tabIndex={0}
            onKeyDown={ev => ev.key==='Enter' && onChange({ target:{ name:'paymentMethod', value:m.id } })}>
            <div className="pd-payment-card__check"><FaCheckCircle /></div>
            <div className="pd-payment-card__icon">{m.icon}</div>
            <div className="pd-payment-card__name">{m.name}</div>
            <div className="pd-payment-card__desc">{m.desc}</div>
          </div>
        ))}
      </div>
      {e.paymentMethod && <span className="pd-field__err">{e.paymentMethod}</span>}

      {selected && (
        <div className="pd-payment-note">
          <FaLock style={{ color:'#C9A84C', marginRight:6 }} />
          <strong>After you confirm:</strong>&nbsp;
          {OFFLINE_PAY_IDS.has(selected.id)
            ? <>Log this {selected.name} payment against the booking. A consultant confirms it before the balance changes.</>
            : <>Complete a live {selected.name} payment for the commitment via Dischub. The booking updates only after the gateway confirms success.</>}
        </div>
      )}
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   STEP 4 — Review & Confirm
───────────────────────────────────────────────────────────── */
function StepConfirm({ v, e, onChange, packageTitle, cost, packageDuration }) {
  const total     = calcTotal(cost, v.adults, v.children);
  const isEnquiry = v.intent === 'enquiry';
  const payLabel  = PAYMENT_METHODS.find(m => m.id===v.paymentMethod)?.name ?? v.paymentMethod;
  const roomLabel = ROOMS.find(r => r.value===v.roomType)?.label ?? v.roomType;
  const adults    = Number(v.adults);
  const children  = Number(v.children);
  const commit    = roundMoney(v.commitmentAmount);

  const rows = [
    { label:'Type',           value: isEnquiry ? 'Enquiry (no payment)' : 'Booking' },
    { label:'Package',        value: packageTitle },
    { label:'Duration',       value: packageDuration || '—' },
    { label:'Lead Traveller', value: `${v.firstName} ${v.lastName}` },
    { label:'Email',          value: v.email },
    { label:'Phone',          value: v.mobile },
    { label:'Adults',         value: `${adults} × $${fmtMoney(Number(cost))} = $${fmtMoney(Number(cost)*adults)}` },
    children > 0
      ? { label:'Children', value: `${children} × $${fmtMoney(Number(cost)*0.5)} = $${fmtMoney(Number(cost)*0.5*children)} (50% rate)` }
      : null,
    { label:'Check-in',       value: fmtDate(v.travelDate) },
    { label:'Check-out',      value: fmtDate(v.returnDate) },
    { label:'Room',           value: roomLabel },
    !isEnquiry ? { label:'Payment method', value: payLabel } : null,
    !isEnquiry ? { label:'Commitment due now', value: `$${fmtMoney(commit)} USD` } : null,
    v.message ? { label:'Notes', value: v.message } : null,
  ].filter(Boolean);

  return (
    <div className="pd-field-group">
      <div className="pd-section-label">{isEnquiry ? 'Review Your Enquiry' : 'Review Your Booking'}</div>

      <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
        {rows.map(r => (
          <div className="pd-review-row" key={r.label}>
            <span className="pd-review-row__label">{r.label}</span>
            <span className="pd-review-row__value">{r.value}</span>
          </div>
        ))}
      </div>

      <div className="pd-review-total">
        <div>
          <div className="pd-review-total__label">
            Package total ({adults} adult{adults!==1?'s':''}{children>0?` + ${children} child${children!==1?'ren':''}`:''})
          </div>
          {!isEnquiry && (
            <div className="pd-review-total__label" style={{ marginTop: 4 }}>
              Commitment due now
            </div>
          )}
        </div>
        <div style={{ textAlign: 'right' }}>
          <div className="pd-review-total__amount">${fmtMoney(total)} <span style={{ fontSize:'1rem' }}>USD</span></div>
          {!isEnquiry && (
            <div className="pd-review-total__amount" style={{ fontSize: '1.15rem', marginTop: 4 }}>
              ${fmtMoney(commit)} <span style={{ fontSize:'0.9rem' }}>USD</span>
            </div>
          )}
        </div>
      </div>

      <div className="pd-terms-row">
        <span className="pd-terms-check">
          <input
            type="checkbox"
            id="pd-terms"
            className={`pd-terms-input ${formCheckbox}`}
            checked={!!v.terms}
            aria-invalid={e.terms ? 'true' : 'false'}
            aria-describedby={e.terms ? 'pd-terms-err' : undefined}
            onChange={(ev) => onChange({ target: { name: 'terms', value: ev.target.checked } })}
          />
        </span>
        <label htmlFor="pd-terms" className="pd-terms-label">
          I confirm the details above are correct and agree to Sisonke Travels&apos;s{' '}
          <a href="/terms" target="_blank" rel="noreferrer">Terms &amp; Conditions</a>
          {' '}and{' '}
          <a href="/privacy" target="_blank" rel="noreferrer">Privacy Policy</a>.
          {isEnquiry
            ? ' I understand this is an enquiry only — no payment is due now.'
            : ' I understand a live commitment payment follows, and the booking is subject to availability.'}
        </label>
      </div>
      {e.terms && (
        <span id="pd-terms-err" className="pd-field__err" role="alert">{e.terms}</span>
      )}
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   MAIN BOOKING WIZARD
───────────────────────────────────────────────────────────── */
export default function BookingWizard({
  packageTitle, packageCost, packageDuration, packageId, onClose,
}) {
  const { loginFromBooking, user, jwt, isLoggedIn } = useAuth();
  const [step,          setStep]         = useState(1);
  const [values,        setValues]       = useState(BLANK);
  const [errors,        setErrors]       = useState({});
  const [status,        setStatus]       = useState('idle');
  const [apiMsg,        setApiMsg]       = useState('');
  const [ref,           setRef]          = useState('');
  const [newUser,       setNewUser]      = useState(false);
  const [isExistingUser,setIsExisting]   = useState(false);
  const [checkingEmail, setCheckingEmail]= useState(false);
  const [dirty,         setDirty]        = useState(false);
  const [createdBooking, setCreatedBooking] = useState(null);
  const [payJwt, setPayJwt] = useState(null);
  const [commitmentPaid, setCommitmentPaid] = useState(null);
  const [payOutcome, setPayOutcome] = useState(null); /* 'paid' | 'offline_pending' */

  const steps = useMemo(() => stepsForIntent(values.intent), [values.intent]);
  const isEnquiry = values.intent === 'enquiry';
  const confirmStep = isEnquiry ? 3 : 4;

  /* Prefill from AuthContext when already signed in */
  React.useEffect(() => {
    if (!isLoggedIn || !user) return;
    setIsExisting(true);
    const uname = String(user.username || '').split('_')[0] || '';
    setValues((prev) => ({
      ...prev,
      email: user.email || prev.email,
      firstName: prev.firstName || user.firstName || uname || '',
      lastName: prev.lastName || user.lastName || '',
      password: '',
      confirmPassword: '',
    }));
    setErrors((prev) => ({ ...prev, password: undefined, confirmPassword: undefined }));
  }, [isLoggedIn, user]);

  /* ── check if email already has an account (debounced on blur) ── */
  const checkEmail = useCallback(async (email) => {
    if (isLoggedIn) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return;
    setCheckingEmail(true);
    try {
      const res  = await fetch(`${BACKEND_URL}/api/booking/check-email?email=${encodeURIComponent(email.toLowerCase().trim())}`);
      const data = await res.json();
      setIsExisting(!!data.exists);
      /* clear password fields if switching to existing */
      if (data.exists) {
        setValues(prev => ({ ...prev, password: '', confirmPassword: '' }));
        setErrors(prev => ({ ...prev, password: undefined, confirmPassword: undefined }));
      }
    } catch {
      setIsExisting(false);
    } finally {
      setCheckingEmail(false);
    }
  }, [isLoggedIn]);

  const handleChange = useCallback(e => {
    const { name, value } = e.target;
    if (isLoggedIn && name === 'email') return; // keep account email
    setDirty(true);
    setValues(prev => ({ ...prev, [name]: value }));
    setErrors(prev => ({ ...prev, [name]: undefined }));
    /* re-check email existence when email field changes */
    if (name === 'email') setIsExisting(false);
  }, [isLoggedIn]);

  /* Guard close so backdrop / Escape / X don't wipe unsaved booking fields */
  const requestClose = useCallback(() => {
    if (status === 'success' || status === 'enquiry_success') {
      onClose();
      return;
    }
    const hasUnsaved = dirty || step > 1 || !!values.intent || status === 'awaiting_payment';
    if (hasUnsaved && !window.confirm('Discard changes? Your booking details will be lost.')) {
      return;
    }
    onClose();
  }, [dirty, step, status, onClose, values.intent]);

  const handleEmailBlur = useCallback(() => {
    if (!isLoggedIn && values.email) checkEmail(values.email);
  }, [values.email, checkEmail, isLoggedIn]);

  const chooseIntent = (intent) => {
    setDirty(true);
    setValues((prev) => ({ ...prev, intent }));
    setStep(1);
    setErrors({});
  };

  const handleNext = () => {
    const errs = validateStep(step, values, isExistingUser || isLoggedIn, isLoggedIn, packageCost);
    if (Object.keys(errs).length) { setErrors(errs); return; }
    setErrors({});
    setStep(s => Math.min(s + 1, steps.length));
  };

  const handlePrev = () => {
    setErrors({});
    if (step === 1) {
      setValues((prev) => ({ ...prev, intent: '' }));
      return;
    }
    setStep(s => Math.max(s - 1, 1));
  };

  const payAuthFetch = useCallback(async (url, options = {}) => {
    const token = payJwt || jwt;
    const res = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
    return res;
  }, [payJwt, jwt]);

  const handleSubmit = async () => {
    const errs = validateStep(confirmStep, values, isExistingUser || isLoggedIn, isLoggedIn, packageCost);
    if (Object.keys(errs).length) { setErrors(errs); return; }
    setStatus('submitting'); setApiMsg('');

    const payLabel  = PAYMENT_METHODS.find(m => m.id === values.paymentMethod)?.name ?? values.paymentMethod;
    const roomLabel = ROOMS.find(r => r.value === values.roomType)?.label ?? values.roomType;
    const total     = calcTotal(packageCost, values.adults, values.children);
    const skipPassword = isEnquiry || isExistingUser || isLoggedIn;
    const commitment = roundMoney(values.commitmentAmount);

    try {
      const res = await fetch(`${BACKEND_URL}/api/booking/create`, {
        method:  'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(jwt ? { Authorization: `Bearer ${jwt}` } : {}),
        },
        body: JSON.stringify({
          intent:          values.intent || 'booking',
          firstName:       values.firstName,
          lastName:        values.lastName,
          email:           values.email,
          mobile:          values.mobile,
          password:        skipPassword ? undefined : values.password,
          packageId,
          packageTitle,
          packageDuration,
          checkIn:         values.travelDate  || null,
          checkOut:        values.returnDate  || null,
          adults:          values.adults,
          children:        values.children,
          roomType:        roomLabel,
          totalCost:       total,
          paymentMethod:   isEnquiry ? undefined : payLabel,
          commitmentAmount: isEnquiry ? undefined : commitment,
          notes:           values.message ||
            (isEnquiry
              ? `Enquiry | Room: ${roomLabel} | Duration: ${packageDuration} | Total estimate: $${fmtMoney(total)}`
              : `Room: ${roomLabel} | Duration: ${packageDuration} | Payment: ${payLabel} | Total: $${fmtMoney(total)} | Commitment: $${fmtMoney(commitment)}`),
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || data?.message || 'Submission failed.');

      if (data.intent === 'enquiry' || isEnquiry) {
        setStatus('enquiry_success');
        return;
      }

      if (data.user?.jwt) {
        setPayJwt(data.user.jwt);
        loginFromBooking(data.user.jwt, {
          id:       data.user.id,
          email:    data.user.email,
          username: data.user.username,
        });
      }

      setRef(data.booking.bookingRef);
      setNewUser(!!data.user?.isNewUser);
      setCreatedBooking(data.booking);
      setCommitmentPaid(data.commitmentAmount ?? commitment);
      setStatus('awaiting_payment');
    } catch (err) {
      console.error('Booking error:', err);
      setApiMsg(err.message || 'Something went wrong. Please try again.');
      setStatus('error');
    }
  };

  /* lock body scroll + Escape key */
  React.useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, []);
  React.useEffect(() => {
    const h = e => { if (e.key==='Escape') requestClose(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [requestClose]);

  const total    = calcTotal(packageCost, values.adults, values.children);
  const payLabel = PAYMENT_METHODS.find(m => m.id===values.paymentMethod)?.name ?? '';
  const offlineOnly = OFFLINE_PAY_IDS.has(values.paymentMethod);

  const modalChrome = (title, subtitle, children) => (
    <div className="pd-modal-overlay" onClick={status === 'success' || status === 'enquiry_success' ? onClose : requestClose}>
      <div className="pd-modal" onClick={e => e.stopPropagation()} role="dialog" aria-modal="true">
        <div className="pd-modal__header">
          <div className="pd-modal__header-left">
            <span className="pd-modal__header-icon"><MdHotel /></span>
            <div>
              <div className="pd-modal__title">{title}</div>
              <div className="pd-modal__subtitle">{subtitle}</div>
            </div>
          </div>
          <button type="button" className="pd-modal__close"
            onClick={status === 'success' || status === 'enquiry_success' ? onClose : requestClose}
            aria-label="Close">
            <svg className="pd-modal__close-x" xmlns="http://www.w3.org/2000/svg" width="18" height="18"
              viewBox="0 0 24 24" preserveAspectRatio="xMidYMid meet" fill="none" aria-hidden="true" focusable="false">
              <path d="M6 6 L18 18 M18 6 L6 18" stroke="currentColor" strokeWidth="2"
                strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            </svg>
          </button>
        </div>
        {children}
      </div>
    </div>
  );

  /* ── ENQUIRY SUCCESS (no payment) ── */
  if (status === 'enquiry_success') {
    return modalChrome('Enquiry sent', `Sisonke Travels · ${packageTitle}`, (
      <div className="pd-success">
        <div className="pd-success__icon"><FaEnvelopeOpenText /></div>
        <h3 className="pd-success__title">Enquiry received</h3>
        <p className="pd-success__text">
          Thank you, <strong>{values.firstName}</strong>. A consultant will contact you at{' '}
          <strong>{values.email}</strong> about <strong>{packageTitle}</strong>.
          No payment has been taken.
        </p>
        <button className="pd-btn-submit" type="button" onClick={onClose}>Close</button>
      </div>
    ));
  }

  /* ── BOOKING SUCCESS after real payment / offline log ── */
  if (status === 'success') {
    return modalChrome('Booking secured', `Sisonke Travels · ${packageTitle}`, (
      <div className="pd-success">
        <div className="pd-success__icon"><FaCheckCircle /></div>
        <h3 className="pd-success__title">Commitment received</h3>
        <p className="pd-success__text">
          Thank you, <strong>{values.firstName}</strong>. Booking <strong>{ref}</strong> is registered.
          {commitmentPaid != null && payOutcome === 'offline_pending' && (
            <> Commitment of <strong>${fmtMoney(commitmentPaid)} USD</strong> was logged as pending via {payLabel}; a consultant confirms it before the balance changes.</>
          )}
          {commitmentPaid != null && payOutcome !== 'offline_pending' && (
            <> Commitment of <strong>${fmtMoney(commitmentPaid)} USD</strong> was confirmed via {payLabel}.</>
          )}
          {' '}A consultant will confirm availability shortly.
        </p>
        <div className="pd-success__ref">Booking Reference: {ref}</div>
        {newUser && (
          <p style={{ fontSize:'0.85rem', color:'#6B7280', maxWidth:400, textAlign:'center' }}>
            Your account is ready — sign in at <strong>/dashboard</strong> with {values.email}.
          </p>
        )}
        <div style={{ display:'flex', gap:10, flexWrap:'wrap', justifyContent:'center' }}>
          <a href={`/booking/confirmed/${encodeURIComponent(ref)}`} className="pd-btn-submit"
            style={{ textDecoration:'none', display:'inline-flex', alignItems:'center' }}>
            View confirmation →
          </a>
          <button type="button" className="pd-btn-prev" onClick={onClose}>Close</button>
        </div>
      </div>
    ));
  }

  /* ── LIVE PAYMENT (Dischub / offline record) ── */
  if (status === 'awaiting_payment' && createdBooking) {
    return modalChrome(
      `Pay commitment · ${ref}`,
      `Due now $${fmtMoney(commitmentPaid)} of $${fmtMoney(total)} total`,
      <div className="pd-form-body" style={{ paddingBottom: 24 }}>
        <DischubPay
          booking={createdBooking}
          authFetch={payAuthFetch}
          defaultPhone={values.mobile}
          fixedAmount={commitmentPaid}
          preferredMethod={values.paymentMethod === 'dischub' ? 'redirect' : values.paymentMethod}
          offlineOnly={offlineOnly}
          lead={`Pay the commitment fee of $${fmtMoney(commitmentPaid)} USD now via Dischub (or log bank/cash for consultant confirmation). Success only after the gateway or pending log confirms — not a simulated paid state.`}
          onSuccess={(data) => {
            if (data?.booking) setCreatedBooking((prev) => ({ ...prev, ...data.booking }));
            const pending = data?.payment?.status === 'pending'
              || (typeof data?.note === 'string' && /pending/i.test(data.note))
              || offlineOnly;
            setPayOutcome(pending ? 'offline_pending' : 'paid');
            setStatus('success');
          }}
          onCancel={requestClose}
        />
      </div>
    );
  }

  /* ── INTENT CHOOSER ── */
  if (!values.intent) {
    return modalChrome(`Book: ${packageTitle}`, `${packageDuration} · from $${fmtMoney(Number(packageCost))} pp`, (
      <div className="pd-form-body" style={{ paddingBottom: 28 }}>
        <div className="pd-section-label">How would you like to proceed?</div>
        <div className="pd-intent-grid">
          <button type="button" className="pd-intent-card" onClick={() => chooseIntent('booking')}>
            <span className="pd-intent-card__icon"><FaSuitcase /></span>
            <strong>Booking</strong>
            <span>Reserve this package and pay a 20–35% commitment fee now via EcoCash, InnBucks, O&apos;mari, Zimswitch, Dischub, bank transfer, or cash.</span>
          </button>
          <button type="button" className="pd-intent-card" onClick={() => chooseIntent('enquiry')}>
            <span className="pd-intent-card__icon"><FaEnvelopeOpenText /></span>
            <strong>Enquiry</strong>
            <span>Ask a consultant about this package. No payment is collected.</span>
          </button>
        </div>
      </div>
    ));
  }

  /* ── WIZARD ── */
  return (
    <div className="pd-modal-overlay" onClick={requestClose}>
      <div className="pd-modal" onClick={e=>e.stopPropagation()}
        role="dialog" aria-modal="true" aria-label={isEnquiry ? 'Package enquiry' : 'Book this package'}>

        <div className="pd-modal__header">
          <div className="pd-modal__header-left">
            <span className="pd-modal__header-icon"><MdHotel /></span>
            <div>
              <div className="pd-modal__title">{isEnquiry ? 'Enquire:' : 'Book:'} {packageTitle}</div>
              <div className="pd-modal__subtitle">
                {isEnquiry ? 'Enquiry · no payment' : 'Booking · commitment fee required'}
                &nbsp;·&nbsp;{packageDuration}&nbsp;·&nbsp;from ${fmtMoney(Number(packageCost))} pp
              </div>
            </div>
          </div>
          <button type="button" className="pd-modal__close" onClick={requestClose} aria-label="Close">
            <svg className="pd-modal__close-x" xmlns="http://www.w3.org/2000/svg" width="18" height="18"
              viewBox="0 0 24 24" preserveAspectRatio="xMidYMid meet" fill="none" aria-hidden="true" focusable="false">
              <path d="M6 6 L18 18 M18 6 L6 18" stroke="currentColor" strokeWidth="2"
                strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            </svg>
          </button>
        </div>

        <Stepper current={step} steps={steps} />

        <div className="pd-form-body">
          {step===1 && <StepDetails  v={values} e={errors} onChange={handleChange}
                          cost={packageCost} isExistingUser={isExistingUser || isLoggedIn}
                          checkingEmail={checkingEmail}
                          onEmailBlur={handleEmailBlur}
                          isLoggedIn={isLoggedIn} />}
          {step===2 && <StepDates    v={values} e={errors} onChange={handleChange} packageDuration={packageDuration} />}
          {step===3 && !isEnquiry && (
            <StepPayment v={values} e={errors} onChange={handleChange} cost={packageCost} />
          )}
          {((isEnquiry && step===3) || (!isEnquiry && step===4)) && (
            <StepConfirm v={values} e={errors} onChange={handleChange}
              packageTitle={packageTitle} cost={packageCost} packageDuration={packageDuration} />
          )}
        </div>

        {status==='error' && (
          <div className="pd-alert pd-alert--error">
            <FaTimesCircle />
            <span>{apiMsg || 'Something went wrong. Please try again or call us directly.'}</span>
          </div>
        )}

        <div style={{
          display:'flex', justifyContent:'space-between', alignItems:'center',
          padding:'10px 28px', background:'#FAF7F2',
          borderTop:'1px solid rgba(10,22,40,0.07)', fontSize:'0.82rem',
        }}>
          <span style={{ color:'#6B7280' }}>
            {values.adults} adult{values.adults!=='1'?'s':''}
            {Number(values.children)>0 && ` + ${values.children} child${values.children!=='1'?'ren':''}`}
            {!isEnquiry && values.commitmentAmount ? ` · commitment $${fmtMoney(roundMoney(values.commitmentAmount))}` : ''}
          </span>
          <span style={{ fontFamily:"'Inter',serif", fontWeight:700, color:'#C9A84C', fontSize:'1.1rem' }}>
            ${fmtMoney(total)} USD
          </span>
        </div>

        <div className="pd-form-footer">
          <button className="pd-btn-prev" onClick={handlePrev} disabled={status==='submitting'}>
            <FaArrowLeft /> Back
          </button>

          {step < steps.length
            ? <button className="pd-btn-next" onClick={handleNext}>Continue <FaArrowRight /></button>
            : <button className="pd-btn-submit" onClick={handleSubmit} disabled={status==='submitting'}>
                {status==='submitting'
                  ? <><FaSpinner className="pd-spin" /> {isEnquiry ? 'Sending…' : 'Creating booking…'}</>
                  : isEnquiry
                    ? <><FaEnvelopeOpenText /> Send Enquiry</>
                    : <><FaCheckCircle /> Confirm &amp; Pay Commitment</>}
              </button>}
        </div>
      </div>
    </div>
  );
}
