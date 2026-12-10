import React, { useState, useCallback, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Navbar from '../../navbar/Navbar copy';
import Footer from '../../Pages/Home/Sections/Footer';
import { navlinks } from '../../../data/travigodata';
import { BACKEND_URL } from '../../../customHooks/helper';
import './contact.css';

import {
  FaMapMarkerAlt, FaPhoneAlt, FaEnvelope, FaWhatsapp,
  FaClock, FaCheckCircle, FaTimesCircle, FaSpinner,
  FaArrowRight, FaPaperPlane, FaRedo,
} from 'react-icons/fa';
import { MdSupportAgent, MdFlightTakeoff } from 'react-icons/md';
import { formInput, formTextarea, withErr } from '../../forms/formClasses';
import {
  RETURN_BEFORE_DEPART_MSG,
  endBeforeStartMessage,
  endDateMin,
  syncEndWithStart,
} from '../../../utils/dateRange';

/* ── contact details ─────────────────────────────────────── */
const INFO_CARDS = [
  {
    icon: <FaMapMarkerAlt />,
    label: 'Visit Us',
    value: '1 Kenny Close, Avondale\nHarare, Zimbabwe',
    href: 'https://maps.google.com/?q=Sisonke Travels+Travel+Harare',
  },
  {
    icon: <FaPhoneAlt />,
    label: 'Call / WhatsApp',
    value: '+263 4 799 792\n+263 719 239 230',
    href: 'tel:+2634799792',
  },
  {
    icon: <FaEnvelope />,
    label: 'Email Us',
    value: 'enquiries@sisonketravels.co.zw',
    href: 'mailto:enquiries@sisonketravels.co.zw',
  },
  {
    icon: <FaClock />,
    label: 'Office Hours',
    value: 'Mon–Fri: 08:00–17:00\nSat: 09:00–13:00',
    href: null,
  },
];

const ENQUIRY_TYPES = [
  'Holiday Package', 'Flight Quote', 'Visa Assistance',
  'Travel Insurance', 'Airport Transfers', 'Group Travel',
  'Corporate Travel', 'Honeymoon', 'General Enquiry',
];

const REQUIREMENT_CATEGORY = {
  'Holiday Package': 'tour',
  'Flight Quote': 'flight',
  'Visa Assistance': 'visa',
  'Travel Insurance': 'insurance',
  'Airport Transfers': 'transfer',
  'Group Travel': 'tour',
  'Corporate Travel': 'other',
  'Honeymoon': 'tour',
  'General Enquiry': 'other',
};

/* ── validation ──────────────────────────────────────────── */
const BLANK = {
  firstName: '', surname: '', email: '',
  phone: '', organisation: '', enquiryType: '',
  message: '', destination: '', travellers: 2,
  preferredDepart: '', preferredReturn: '',
};

function validate(v) {
  const e = {};
  if (!v.firstName.trim())  e.firstName = 'Required.';
  if (!v.surname.trim())    e.surname   = 'Required.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)) e.email = 'Enter a valid email.';
  if (v.phone.replace(/\D/g,'').length < 9) e.phone = 'Enter at least 9 digits.';
  if (!v.message.trim())   e.message   = 'Please write a short message.';
  if (v.preferredReturn && !v.preferredDepart) {
    e.preferredDepart = 'Add a departure date, or clear the return date.';
  }
  const dateErr = endBeforeStartMessage(v.preferredDepart, v.preferredReturn);
  if (dateErr) e.preferredReturn = dateErr;
  return e;
}

/* ═════════════════════════════════════════════════════════
   MAIN COMPONENT
═════════════════════════════════════════════════════════ */
export default function Contact() {
  const [params] = useSearchParams();
  const [values,  setValues]  = useState(BLANK);
  const [errors,  setErrors]  = useState({});
  const [status,  setStatus]  = useState('idle'); // idle | submitting | success | error
  const [apiMsg,  setApiMsg]  = useState('');
  const [enquiryRef, setEnquiryRef] = useState('');

  useEffect(() => {
    const destination = params.get('destination') || '';
    const origin = params.get('origin') || '';
    const depart = params.get('depart') || '';
    const travellers = parseInt(params.get('travellers') || '2', 10);
    if (destination || origin || depart || params.get('travellers')) {
      setValues((p) => ({
        ...p,
        destination,
        travellers: Number.isFinite(travellers) ? travellers : 2,
        preferredDepart: /^\d{4}-\d{2}-\d{2}$/.test(depart) ? depart : p.preferredDepart,
        message: destination
          ? `I'd like help planning travel${origin ? ` from ${origin}` : ''} to ${destination}.`
          : p.message,
      }));
    }
  }, [params]);

  const handleChange = useCallback(e => {
    const { name, value } = e.target;
    setValues((p) => {
      const next = { ...p, [name]: value };
      if (name === 'preferredDepart') {
        const synced = syncEndWithStart(value, p.preferredReturn);
        next.preferredReturn = synced.end;
        if (synced.cleared) {
          setErrors((er) => ({ ...er, preferredDepart: undefined, preferredReturn: RETURN_BEFORE_DEPART_MSG }));
          return next;
        }
      }
      return next;
    });
    setErrors((p) => ({ ...p, [name]: undefined }));
  }, []);

  const handleChip = type =>
    setValues(p => ({ ...p, enquiryType: p.enquiryType === type ? '' : type }));

  const handleReset = () => { setValues(BLANK); setErrors({}); setStatus('idle'); setApiMsg(''); setEnquiryRef(''); };

  const handleSubmit = async e => {
    e.preventDefault();
    const errs = validate(values);
    if (!values.destination.trim()) errs.destination = 'Where do you want to go?';
    if (Object.keys(errs).length) { setErrors(errs); return; }

    setStatus('submitting'); setApiMsg('');

    try {
      const res  = await fetch(`${BACKEND_URL}/api/tams/enquiries`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: `${values.firstName} ${values.surname}`.trim(),
          firstName: values.firstName,
          lastName: values.surname,
          email: values.email,
          phone: values.phone,
          organisation: values.organisation,
          destination: values.destination,
          origin: 'Harare',
          travellers: parseInt(values.travellers, 10) || 1,
          purpose: values.enquiryType || 'leisure',
          summary: values.message,
          travelDates: (values.preferredDepart || values.preferredReturn)
            ? { depart: values.preferredDepart || null, return: values.preferredReturn || null }
            : undefined,
          source: 'website-enquiry',
          requirements: values.enquiryType
            ? [{
                category: REQUIREMENT_CATEGORY[values.enquiryType] || 'other',
                description: `${values.enquiryType} — ${values.destination}`,
                priority: 'must',
                details: { enquiryType: values.enquiryType },
              }]
            : undefined,
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body?.error?.message || 'Submission failed.');
      setEnquiryRef(body?.enquiry?.enquiryRef || '');
      setStatus('success');
    } catch (err) {
      setApiMsg(err.message || 'Something went wrong. Please try again.');
      setStatus('error');
    }
  };

  return (
    <div className="ct-page">
      <Navbar navlinks={navlinks} />

      {/* ── HERO ── */}
      <section className="ct-hero">
        <div className="ct-hero__overlay" />
        <div className="ct-hero__content">
          <div className="ct-hero__eyebrow">
            <MdSupportAgent /> Get In Touch
          </div>
          <h1 className="ct-hero__title">
            Let's Plan Your<br /><span>Perfect Journey</span>
          </h1>
          <p className="ct-hero__sub">
            Our travel consultants are standing by. Reach out via the form below,
            call us, WhatsApp us, or walk into our Harare office.
            We respond within <strong style={{ color:'#E8C97A' }}>60 minutes</strong>.
          </p>
        </div>
      </section>

      {/* ── INFO CARDS ── */}
      <div className="ct-info-row">
        {INFO_CARDS.map(c => (
          <div className="ct-info-card" key={c.label}>
            <div className="ct-info-card__icon">{c.icon}</div>
            <div>
              <div className="ct-info-card__label">{c.label}</div>
              {c.href
                ? <a href={c.href} className="ct-info-card__value" target="_blank" rel="noreferrer"
                    style={{ whiteSpace:'pre-line' }}>{c.value}</a>
                : <div className="ct-info-card__value" style={{ whiteSpace:'pre-line' }}>{c.value}</div>
              }
            </div>
          </div>
        ))}
      </div>

      {/* ── BODY ── */}
      <div className="ct-body">

        {/* ── FORM CARD ── */}
        <div className="ct-form-card">
          <div className="ct-form-card__header">
            <span className="ct-form-card__header-icon"><MdFlightTakeoff /></span>
            <div>
              <div className="ct-form-card__header-title">Send an Enquiry</div>
              <div className="ct-form-card__header-sub">Free · No obligation · Reply within 60 minutes</div>
            </div>
          </div>

          {/* success state */}
          {status === 'success' ? (
            <div style={{ padding:'48px 32px', textAlign:'center', display:'flex', flexDirection:'column', alignItems:'center', gap:16 }}>
              <div style={{ width:68, height:68, borderRadius:'50%', background:'linear-gradient(135deg,#C9A84C,#E8C97A)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:'2rem', color:'#0A1628' }}>
                <FaCheckCircle />
              </div>
              <h3 style={{ fontFamily:"'Inter',serif", fontSize:'1.4rem', fontWeight:700, color:'#0A1628', margin:0 }}>
                Enquiry opened
              </h3>
              <p style={{ fontSize:'.9rem', color:'#6B7280', maxWidth:320, lineHeight:1.7, margin:0 }}>
                {enquiryRef ? <>Reference <strong>{enquiryRef}</strong>. </> : null}
                A Sisonke consultant will continue profiling and quoting for <strong>{values.destination}</strong>.
                Track progress in <Link to="/trips">My trips</Link> after signing in at <strong>{values.email}</strong>.
              </p>
              <button className="ct-btn-reset" onClick={handleReset} style={{ marginTop:8 }}>
                <FaRedo style={{ marginRight:6 }} /> Send Another Message
              </button>
            </div>
          ) : (
            <>
              <form onSubmit={handleSubmit} noValidate>
                <div className="ct-form-body">

                  {/* name row */}
                  <div className="ct-field-row">
                    <Field label="First Name *" error={errors.firstName}>
                      <input type="text" name="firstName" value={values.firstName}
                        placeholder="Jane" className={withErr(formInput, errors.firstName)}
                        onChange={handleChange} />
                    </Field>
                    <Field label="Surname *" error={errors.surname}>
                      <input type="text" name="surname" value={values.surname}
                        placeholder="Smith" className={withErr(formInput, errors.surname)}
                        onChange={handleChange} />
                    </Field>
                  </div>

                  {/* email + phone */}
                  <Field label="Email Address *" error={errors.email}>
                    <input name="email" type="email" value={values.email}
                      placeholder="jane.smith@email.com"
                      className={withErr(formInput, errors.email)}
                      onChange={handleChange} />
                  </Field>
                  <div className="ct-field-row">
                    <Field label="Phone / WhatsApp *" error={errors.phone}>
                      <input name="phone" type="tel" value={values.phone}
                        placeholder="+263 719 239 230"
                        className={withErr(formInput, errors.phone)}
                        onChange={handleChange} />
                    </Field>
                    <Field label="Organisation (optional)">
                      <input type="text" name="organisation" className={formInput} value={values.organisation}
                        placeholder="Company / School / N/A"
                        onChange={handleChange} />
                    </Field>
                  </div>

                  <div className="ct-field-row">
                    <Field label="Destination *" error={errors.destination}>
                      <input type="text" name="destination" value={values.destination}
                        placeholder="Dubai, Cape Town, Victoria Falls…"
                        className={withErr(formInput, errors.destination)}
                        onChange={handleChange} />
                    </Field>
                    <Field label="Travellers">
                      <input name="travellers" type="number" min="1" max="30" className={formInput} value={values.travellers}
                        onChange={handleChange} />
                    </Field>
                  </div>

                  <div className="ct-field-row">
                    <Field label="Preferred departure" error={errors.preferredDepart}>
                      <input
                        type="date"
                        name="preferredDepart"
                        className={withErr(formInput, errors.preferredDepart)}
                        value={values.preferredDepart}
                        onChange={handleChange}
                      />
                    </Field>
                    <Field label="Preferred return" error={errors.preferredReturn}>
                      <input
                        type="date"
                        name="preferredReturn"
                        className={withErr(formInput, errors.preferredReturn)}
                        value={values.preferredReturn}
                        min={endDateMin(values.preferredDepart)}
                        onChange={handleChange}
                      />
                    </Field>
                  </div>

                  {/* enquiry type */}
                  <div className="ct-field">
                    <label>What can we help you with?</label>
                    <div className="ct-enquiry-types">
                      {ENQUIRY_TYPES.map(t => (
                        <button type="button" key={t}
                          className={`ct-eq-chip${values.enquiryType === t ? ' ct-eq-chip--active' : ''}`}
                          onClick={() => handleChip(t)}>
                          {t}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* message */}
                  <Field label="Your Message *" error={errors.message}>
                    <textarea name="message" value={values.message} rows={5}
                      placeholder="Tell us about your travel plans, dates, group size, special requirements…"
                      className={withErr(formTextarea, errors.message)}
                      onChange={handleChange} />
                  </Field>

                </div>

                {/* api error */}
                {status === 'error' && (
                  <div className="ct-alert ct-alert--error">
                    <FaTimesCircle />
                    {apiMsg || 'Something went wrong. Please try again.'}
                  </div>
                )}

                <div className="ct-form-footer">
                  <button type="button" className="ct-btn-reset" onClick={handleReset}>
                    Reset
                  </button>
                  <button type="submit" className="ct-btn-submit" disabled={status === 'submitting'}>
                    {status === 'submitting'
                      ? <><FaSpinner className="ct-spin" /> Sending…</>
                      : <><FaPaperPlane /> Send Enquiry</>}
                  </button>
                </div>
              </form>
            </>
          )}
        </div>

        {/* ── RIGHT COLUMN ── */}
        <div className="ct-right">

          {/* office hours */}
          <div className="ct-hours-card">
            <div className="ct-hours-card__title"><FaClock /> Office Hours</div>
            {[
              { day:'Monday – Friday', time:'08:00 – 17:00' },
              { day:'Saturday',        time:'09:00 – 13:00' },
              { day:'Sunday',          time:'Closed',       closed:true },
              { day:'Public Holidays', time:'Closed',       closed:true },
            ].map(r => (
              <div className="ct-hours-row" key={r.day}>
                <span className="ct-hours-row__day">{r.day}</span>
                <span className={r.closed ? 'ct-hours-row__closed' : 'ct-hours-row__time'}>{r.time}</span>
              </div>
            ))}
            <div style={{ marginTop:14, padding:'12px 14px', background:'rgba(201,168,76,0.10)', borderRadius:9, fontSize:'.8rem', color:'#0A1628', lineHeight:1.6 }}>
              📞 For urgent travel needs outside office hours, WhatsApp us at{' '}
              <a href="tel:+263719239230" style={{ color:'#C9A84C', fontWeight:700 }}>+263 719 239 230</a>
            </div>
          </div>

          {/* quick contact */}
          <div className="ct-hours-card">
            <div className="ct-hours-card__title"><FaWhatsapp style={{ color:'#25D366' }} /> Quick Contact</div>
            <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
              {[
                { icon:<FaPhoneAlt />,  label:'Call us directly', val:'+263 719 239 230', href:'tel:+263719239230' },
                { icon:<FaWhatsapp />,  label:'WhatsApp',         val:'+263 719 239 230', href:'https://wa.me/263719239230' },
                { icon:<FaEnvelope />,  label:'Email',            val:'enquiries@sisonketravels.co.zw', href:'mailto:enquiries@sisonketravels.co.zw' },
              ].map(c => (
                <a key={c.label} href={c.href} target="_blank" rel="noreferrer"
                  style={{ display:'flex', alignItems:'center', gap:12, padding:'11px 14px', borderRadius:10, background:'var(--ct-off)', border:'1px solid rgba(10,22,40,0.07)', textDecoration:'none', transition:'all .22s ease' }}
                  onMouseEnter={e => { e.currentTarget.style.borderColor='#C9A84C'; e.currentTarget.style.background='rgba(201,168,76,0.08)'; }}
                  onMouseLeave={e => { e.currentTarget.style.borderColor='rgba(10,22,40,0.07)'; e.currentTarget.style.background='var(--ct-off)'; }}
                >
                  <div style={{ width:36, height:36, borderRadius:9, background:'linear-gradient(135deg,rgba(201,168,76,.15),rgba(30,52,96,.07))', display:'flex', alignItems:'center', justifyContent:'center', color:'#C9A84C', fontSize:'1rem', flexShrink:0 }}>
                    {c.icon}
                  </div>
                  <div>
                    <div style={{ fontSize:'.7rem', fontWeight:700, color:'#6B7280', textTransform:'uppercase', letterSpacing:'.07em' }}>{c.label}</div>
                    <div style={{ fontSize:'.86rem', fontWeight:600, color:'#0A1628' }}>{c.val}</div>
                  </div>
                  <FaArrowRight style={{ color:'#C9A84C', fontSize:'.7rem', marginLeft:'auto' }} />
                </a>
              ))}
            </div>
          </div>

          {/* map */}
          <div className="ct-map-wrap">
            <iframe
              src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3798.7299965970283!2d31.03448961431497!3d-17.804382287829934!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x1931a50b22518931%3A0x1cf5436b93da8125!2s1%20Kenny%20Close%2C%20Avondale%2C%20Harare!5e0!3m2!1sen!2szw!4v1673270260359!5m2!1sen!2szw"
              title="Sisonke Travels office location"
              allowFullScreen loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          </div>

        </div>
      </div>

      {/* ── BOTTOM STRIP ── */}
      <div className="ct-quick">
        <div className="ct-quick__inner">
          <div className="ct-quick__text">
            Ready to start planning? <span>Let's talk.</span>
          </div>
          <div className="ct-quick__btns">
            <a href="https://wa.me/263719239230" target="_blank" rel="noreferrer" className="ct-quick__btn ct-quick__btn--gold">
              <FaWhatsapp /> WhatsApp Us Now
            </a>
            <a href="tel:+263719239230" className="ct-quick__btn ct-quick__btn--outline">
              <FaPhoneAlt /> +263 719 239 230
            </a>
          </div>
        </div>
      </div>

      <Footer />
    </div>
  );
}

/* ── small helper ── */
function Field({ label, error, children }) {
  return (
    <div className="ct-field">
      {label && <label>{label}</label>}
      {children}
      {error && <span className="ct-field__err">{error}</span>}
    </div>
  );
}
