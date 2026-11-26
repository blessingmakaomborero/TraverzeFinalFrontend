import React, { useState, useCallback } from 'react';
import { BACKEND_URL } from '../../customHooks/helper';
import { useAuth } from '../../context/AuthContext';
import '../Pages/Holiday_Packages/hotel/package-detail.css';

import {
  FaUser, FaCalendarAlt, FaCreditCard, FaCheckCircle,
  FaArrowLeft, FaArrowRight, FaSpinner, FaTimesCircle,
  FaTimes, FaLock, FaMobileAlt, FaUniversity,
  FaMoneyBillWave, FaWhatsapp, FaInfoCircle,
  FaEye, FaEyeSlash, FaShieldAlt,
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
  { id:'bank_transfer', icon:<FaUniversity />,   name:'Bank Transfer',      desc:'Direct EFT. Invoice sent within 2 hrs.' },
  { id:'ecocash',       icon:<FaMobileAlt />,     name:'EcoCash',            desc:'Mobile money. Instant confirmation.'     },
  { id:'whatsapp_pay',  icon:<FaWhatsapp />,      name:'WhatsApp Payment',   desc:'Pay details sent via WhatsApp.'         },
  { id:'cash',          icon:<FaMoneyBillWave />, name:'Cash / Office',      desc:'Pay in person at our Harare office.'    },
  { id:'card',          icon:<FaCreditCard />,    name:'Credit / Debit Card',desc:'Secure payment link emailed to you.'    },
  { id:'partial',       icon:<FaLock />,          name:'30 % Deposit',       desc:'Pay 30% now, balance 14 days before.'   },
];

const STEPS = [
  { id:1, label:'Your Details', icon:<FaUser />        },
  { id:2, label:'Travel Dates', icon:<FaCalendarAlt /> },
  { id:3, label:'Payment',      icon:<FaCreditCard />  },
  { id:4, label:'Confirm',      icon:<FaCheckCircle /> },
];

const BLANK = {
  firstName:'', lastName:'', email:'', mobile:'', message:'',
  adults:'1', children:'0', roomType:'double',
  travelDate:'', returnDate:'',
  paymentMethod:'', terms:false,
  password:'', confirmPassword:'',
};

/* ─────────────────────────────────────────────────────────────
   VALIDATION
───────────────────────────────────────────────────────────── */
function validateStep(step, v, isExistingUser, isLoggedIn = false) {
  const e = {};
  if (step === 1) {
    if (!v.firstName.trim()) e.firstName = 'First name is required.';
    if (!v.lastName.trim())  e.lastName  = 'Last name is required.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email))
      e.email = 'Enter a valid email address.';
    if (v.mobile.replace(/\D/g,'').length < 9)
      e.mobile = 'Enter at least 9 digits.';
    /* password — only required for new (guest) accounts */
    if (!isExistingUser && !isLoggedIn) {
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
  if (step === 3) {
    if (!v.paymentMethod) e.paymentMethod = 'Please choose a payment method.';
  }
  if (step === 4) {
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

function Stepper({ current }) {
  return (
    <div className="pd-stepper">
      {STEPS.map(s => {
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
  const skipAccount = !!(isLoggedIn || isExistingUser);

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
  const deposit  = total * 0.3;
  const selected = PAYMENT_METHODS.find(m => m.id === v.paymentMethod);

  return (
    <div className="pd-field-group">
      <div className="pd-section-label">Choose How You'd Like to Pay</div>

      {/* total reminder */}
      <div style={{
        display:'flex', justifyContent:'space-between', alignItems:'center',
        background:'#FAF7F2', borderRadius:10, padding:'12px 16px',
        border:'1px solid rgba(10,22,40,0.07)', marginBottom:4,
      }}>
        <span style={{ fontSize:'0.82rem', color:'#6B7280' }}>
          Total for {v.adults} adult{v.adults!=='1'?'s':''}
          {Number(v.children)>0 && ` + ${v.children} child${v.children!=='1'?'ren':''}`}
        </span>
        <span style={{ fontFamily:"'Inter',serif", fontWeight:700, color:'#C9A84C', fontSize:'1.2rem' }}>
          ${fmtMoney(total)} USD
        </span>
      </div>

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
            <div className="pd-payment-card__desc">
              {m.id === 'partial'
                ? <>30% deposit = <strong>${fmtMoney(deposit)}</strong> · balance ${fmtMoney(total - deposit)} due 14 days before travel</>
                : m.desc}
            </div>
          </div>
        ))}
      </div>
      {e.paymentMethod && <span className="pd-field__err">{e.paymentMethod}</span>}

      {selected && (
        <div className="pd-payment-note">
          <strong>Next steps for {selected.name}:</strong>&nbsp;
          {selected.id==='bank_transfer' && <>Invoice and banking details emailed within 2 hours.</>}
          {selected.id==='ecocash'       && <>EcoCash payment request sent to <strong>{v.mobile||'your number'}</strong> on confirmation.</>}
          {selected.id==='whatsapp_pay'  && <>Payment link WhatsApped to <strong>{v.mobile||'your number'}</strong> within 1 hour.</>}
          {selected.id==='cash'          && <>Visit 123 Travel Way, Harare CBD. Mon–Fri 08:00–17:00, Sat 09:00–13:00.</>}
          {selected.id==='card'          && <>Secure payment link emailed to <strong>{v.email||'you'}</strong> within 2 hours.</>}
          {selected.id==='partial'       && <>Pay <strong>${fmtMoney(deposit)}</strong> deposit now to confirm. Balance of <strong>${fmtMoney(total-deposit)}</strong> due 14 days before travel.</>}
        </div>
      )}

      <div className="pd-payment-note" style={{ marginTop:0 }}>
        <FaLock style={{ color:'#C9A84C', marginRight:6 }} />
        <strong>100% secure.</strong> Payment is handled by our qualified consultants — we never store card numbers.
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   STEP 4 — Review & Confirm
───────────────────────────────────────────────────────────── */
function StepConfirm({ v, e, onChange, packageTitle, cost, packageDuration }) {
  const total     = calcTotal(cost, v.adults, v.children);
  const deposit   = total * 0.3;
  const payLabel  = PAYMENT_METHODS.find(m => m.id===v.paymentMethod)?.name ?? v.paymentMethod;
  const roomLabel = ROOMS.find(r => r.value===v.roomType)?.label ?? v.roomType;
  const adults    = Number(v.adults);
  const children  = Number(v.children);

  const rows = [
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
    { label:'Payment',        value: payLabel },
    v.message ? { label:'Notes', value: v.message } : null,
  ].filter(Boolean);

  return (
    <div className="pd-field-group">
      <div className="pd-section-label">Review Your Booking</div>

      <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
        {rows.map(r => (
          <div className="pd-review-row" key={r.label}>
            <span className="pd-review-row__label">{r.label}</span>
            <span className="pd-review-row__value">{r.value}</span>
          </div>
        ))}
      </div>

      {/* total breakdown */}
      <div className="pd-review-total">
        <div>
          <div className="pd-review-total__label">
            Total ({adults} adult{adults!==1?'s':''}{children>0?` + ${children} child${children!==1?'ren':''}`:''})
          </div>
          {v.paymentMethod==='partial' && (
            <div style={{ fontSize:'0.75rem', color:'rgba(255,255,255,0.60)', marginTop:3 }}>
              Deposit due now: ${fmtMoney(deposit)} · Balance: ${fmtMoney(total-deposit)}
            </div>
          )}
        </div>
        <div className="pd-review-total__amount">${fmtMoney(total)} <span style={{ fontSize:'1rem' }}>USD</span></div>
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
          I understand this booking is subject to availability and consultant confirmation.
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
    setValues(prev => ({ ...prev, [name]: value }));
    setErrors(prev => ({ ...prev, [name]: undefined }));
    /* re-check email existence when email field changes */
    if (name === 'email') setIsExisting(false);
  }, [isLoggedIn]);

  const handleEmailBlur = useCallback(() => {
    if (!isLoggedIn && values.email) checkEmail(values.email);
  }, [values.email, checkEmail, isLoggedIn]);

  const handleNext = () => {
    const errs = validateStep(step, values, isExistingUser || isLoggedIn, isLoggedIn);
    if (Object.keys(errs).length) { setErrors(errs); return; }
    setErrors({});
    setStep(s => Math.min(s + 1, STEPS.length));
  };

  const handlePrev = () => { setErrors({}); setStep(s => Math.max(s - 1, 1)); };

  const handleSubmit = async () => {
    const errs = validateStep(4, values, isExistingUser || isLoggedIn, isLoggedIn);
    if (Object.keys(errs).length) { setErrors(errs); return; }
    setStatus('submitting'); setApiMsg('');

    const payLabel  = PAYMENT_METHODS.find(m => m.id === values.paymentMethod)?.name ?? values.paymentMethod;
    const roomLabel = ROOMS.find(r => r.value === values.roomType)?.label ?? values.roomType;
    const total     = calcTotal(packageCost, values.adults, values.children);
    const skipPassword = isExistingUser || isLoggedIn;

    try {
      const res = await fetch(`${BACKEND_URL}/api/booking/create`, {
        method:  'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(jwt ? { Authorization: `Bearer ${jwt}` } : {}),
        },
        body: JSON.stringify({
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
          paymentMethod:   payLabel,
          notes:           values.message ||
            `Room: ${roomLabel} | Duration: ${packageDuration} | Payment: ${payLabel} | Total: $${fmtMoney(total)}`,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || 'Submission failed.');

      if (data.user?.jwt) {
        loginFromBooking(data.user.jwt, {
          id:       data.user.id,
          email:    data.user.email,
          username: data.user.username,
        });
      }

      setRef(data.booking.bookingRef);
      setNewUser(data.user.isNewUser);
      setStatus('success');
      /* Prefer dedicated confirmation page when we have a ref */
      if (data.booking?.bookingRef) {
        setTimeout(() => {
          window.location.assign(`/booking/confirmed/${encodeURIComponent(data.booking.bookingRef)}`);
        }, 1200);
      }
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
    const h = e => { if (e.key==='Escape') onClose(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);

  const total    = calcTotal(packageCost, values.adults, values.children);
  const payLabel = PAYMENT_METHODS.find(m => m.id===values.paymentMethod)?.name ?? '';

  /* ── SUCCESS ── */
  if (status === 'success') {
    return (
      <div className="pd-modal-overlay" onClick={onClose}>
        <div className="pd-modal" onClick={e => e.stopPropagation()} role="dialog" aria-modal="true">
          <div className="pd-modal__header">
            <div className="pd-modal__header-left">
              <span className="pd-modal__header-icon"><MdHotel /></span>
              <div>
                <div className="pd-modal__title">Booking Confirmed</div>
                <div className="pd-modal__subtitle">Sisonke Travels · {packageTitle}</div>
              </div>
            </div>
            <button type="button" className="pd-modal__close" onClick={onClose} aria-label="Close">
              <svg
                className="pd-modal__close-x"
                xmlns="http://www.w3.org/2000/svg"
                width="18"
                height="18"
                viewBox="0 0 24 24"
                preserveAspectRatio="xMidYMid meet"
                fill="none"
                aria-hidden="true"
                focusable="false"
              >
                <path
                  d="M6 6 L18 18 M18 6 L6 18"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
            </button>
          </div>
          <div className="pd-success">
            <div className="pd-success__icon"><FaCheckCircle /></div>
            <h3 className="pd-success__title">You're All Set!</h3>
            <p className="pd-success__text">
              Thank you, <strong>{values.firstName}</strong>! A senior consultant will contact you
              at <strong>{values.email}</strong> within 60 minutes to confirm availability
              and send your <strong>{payLabel}</strong> payment details.
            </p>
            <div className="pd-success__ref">Booking Reference: {ref}</div>
            {newUser && (
              <div style={{
                background:'rgba(201,168,76,0.10)', border:'1px solid rgba(201,168,76,0.30)',
                borderRadius:12, padding:'16px 20px', maxWidth:400, textAlign:'left',
                fontSize:'0.85rem', color:'#0A1628', lineHeight:1.7, width:'100%',
              }}>
                <div style={{ fontWeight:700, fontSize:'0.9rem', marginBottom:6 }}>
                  🎉 Your customer account is ready!
                </div>
                <div style={{ marginBottom:4 }}>Login at <strong>/dashboard</strong> using:</div>
                <div>📧 <strong>Email:</strong> {values.email}</div>
                <div>🔑 <strong>Password:</strong> the one you just created</div>
                <div style={{ fontSize:'0.78rem', color:'#6B7280', marginTop:8 }}>
                  Your password has also been sent to your email for safekeeping.
                </div>
              </div>
            )}
            <p style={{ fontSize:'0.8rem', color:'#6B7280', maxWidth:340, textAlign:'center', lineHeight:1.6 }}>
              Track payments, view booking history and manage your trip from your dashboard.
            </p>
            <div style={{ display:'flex', gap:10, flexWrap:'wrap', justifyContent:'center' }}>
              <a href="/dashboard" style={{
                padding:'12px 24px', borderRadius:50,
                background:'linear-gradient(135deg,#C9A84C,#E8C97A)',
                color:'#0A1628', fontWeight:700, fontSize:'0.9rem',
                textDecoration:'none', display:'inline-block',
              }}>
                View My Dashboard →
              </a>
              <button style={{
                padding:'12px 24px', borderRadius:50, border:'1px solid rgba(10,22,40,0.2)',
                background:'transparent', color:'#0A1628',
                fontWeight:600, cursor:'pointer', fontFamily:'inherit', fontSize:'0.9rem',
              }} onClick={onClose}>
                Close
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* ── WIZARD ── */
  return (
    <div className="pd-modal-overlay" onClick={onClose}>
      <div className="pd-modal" onClick={e=>e.stopPropagation()}
        role="dialog" aria-modal="true" aria-label="Book this package">

        <div className="pd-modal__header">
          <div className="pd-modal__header-left">
            <span className="pd-modal__header-icon"><MdHotel /></span>
            <div>
              <div className="pd-modal__title">Book: {packageTitle}</div>
              <div className="pd-modal__subtitle">
                {packageDuration}&nbsp;·&nbsp;from ${fmtMoney(Number(packageCost))} pp&nbsp;·&nbsp;No booking fee
              </div>
            </div>
          </div>
          <button type="button" className="pd-modal__close" onClick={onClose} aria-label="Close">
            <svg
              className="pd-modal__close-x"
              xmlns="http://www.w3.org/2000/svg"
              width="18"
              height="18"
              viewBox="0 0 24 24"
              preserveAspectRatio="xMidYMid meet"
              fill="none"
              aria-hidden="true"
              focusable="false"
            >
              <path
                d="M6 6 L18 18 M18 6 L6 18"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
          </button>
        </div>

        <Stepper current={step} />

        <div className="pd-form-body">
          {step===1 && <StepDetails  v={values} e={errors} onChange={handleChange}
                          cost={packageCost} isExistingUser={isExistingUser || isLoggedIn}
                          checkingEmail={checkingEmail}
                          onEmailBlur={handleEmailBlur}
                          isLoggedIn={isLoggedIn} />}
          {step===2 && <StepDates    v={values} e={errors} onChange={handleChange} packageDuration={packageDuration} />}
          {step===3 && <StepPayment  v={values} e={errors} onChange={handleChange} cost={packageCost} />}
          {step===4 && <StepConfirm  v={values} e={errors} onChange={handleChange}
                          packageTitle={packageTitle} cost={packageCost} packageDuration={packageDuration} />}
        </div>

        {status==='error' && (
          <div className="pd-alert pd-alert--error">
            <FaTimesCircle />
            <span>{apiMsg || 'Something went wrong. Please try again or call us directly.'}</span>
          </div>
        )}

        {/* live total footer strip */}
        <div style={{
          display:'flex', justifyContent:'space-between', alignItems:'center',
          padding:'10px 28px', background:'#FAF7F2',
          borderTop:'1px solid rgba(10,22,40,0.07)', fontSize:'0.82rem',
        }}>
          <span style={{ color:'#6B7280' }}>
            {values.adults} adult{values.adults!=='1'?'s':''}
            {Number(values.children)>0 && ` + ${values.children} child${values.children!=='1'?'ren':''}`}
          </span>
          <span style={{ fontFamily:"'Inter',serif", fontWeight:700, color:'#C9A84C', fontSize:'1.1rem' }}>
            ${fmtMoney(total)} USD
          </span>
        </div>

        <div className="pd-form-footer">
          {step > 1
            ? <button className="pd-btn-prev" onClick={handlePrev} disabled={status==='submitting'}>
                <FaArrowLeft /> Back
              </button>
            : <span />}

          {step < STEPS.length
            ? <button className="pd-btn-next" onClick={handleNext}>Continue <FaArrowRight /></button>
            : <button className="pd-btn-submit" onClick={handleSubmit} disabled={status==='submitting'}>
                {status==='submitting'
                  ? <><FaSpinner className="pd-spin" /> Confirming…</>
                  : <><FaCheckCircle /> Confirm Booking</>}
              </button>}
        </div>
      </div>
    </div>
  );
}
