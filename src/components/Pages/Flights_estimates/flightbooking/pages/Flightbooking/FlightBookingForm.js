import React, { useState, useCallback } from 'react';
import { BACKEND_URL } from '../../../../../../customHooks/helper';
import '../../../flights-page.css';

import { FaUser, FaPlane, FaCheckCircle, FaArrowLeft,
         FaArrowRight, FaSpinner, FaTimesCircle,
         FaPlaneDeparture } from 'react-icons/fa';
import { MdFlightTakeoff, MdFlightLand } from 'react-icons/md';

/* ─────────────────────────────────────────────────────────────
   CONSTANTS
───────────────────────────────────────────────────────────── */
const TRIP_TYPES = ['One Way', 'Two Way', 'Multicity'];

const FLIGHT_CLASSES = [
  { value: 'Economy',        label: 'Economy'         },
  { value: 'PremiumEconomy', label: 'Premium Economy' },
  { value: 'Business',       label: 'Business Class'  },
  { value: 'FirstClass',     label: 'First Class'     },
];

const PAX_OPTS = ['1','2','3','4','5','6','7','8','9'];

const STEPS = [
  { id: 1, label: 'Your Details',  icon: <FaUser />    },
  { id: 2, label: 'Trip Details',  icon: <FaPlane />   },
  { id: 3, label: 'Confirm',       icon: <FaCheckCircle /> },
];

/* ─────────────────────────────────────────────────────────────
   INITIAL STATE
───────────────────────────────────────────────────────────── */
const BLANK = {
  firstName: '', lastName: '', email: '', mobile: '',
  adults: '1', children: '0', message: '',
  tripType: 'One Way',
  departure: '', arrival: '', departureDate: '',
  returnDate: '', flightclass: 'Economy',
  seconddeparture: '', secondarrival: '',
  secondDepartureDate: '', secondflightclass: 'Economy',
  othercities: '',
  termsconditions: false,
};

/* ─────────────────────────────────────────────────────────────
   VALIDATION
───────────────────────────────────────────────────────────── */
function validateStep(step, values) {
  const errs = {};
  if (step === 1) {
    if (!values.firstName.trim())  errs.firstName = 'First name is required.';
    if (!values.lastName.trim())   errs.lastName  = 'Last name is required.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email))
      errs.email = 'Please enter a valid email address.';
    const digits = values.mobile.replace(/\D/g, '');
    if (digits.length < 9)        errs.mobile = 'Enter at least 9 digits.';
  }
  if (step === 2) {
    if (!values.departure.trim())  errs.departure  = 'Departure city / airport is required.';
    if (!values.arrival.trim())    errs.arrival    = 'Arrival city / airport is required.';
    if (!values.departureDate)     errs.departureDate = 'Please select a departure date.';
    if (values.tripType === 'Two Way') {
      if (!values.returnDate) errs.returnDate = 'Please select a return date.';
      else if (values.departureDate && values.returnDate < values.departureDate) {
        errs.returnDate = 'Return date must be on or after the departure date.';
      }
    } else if (values.returnDate && values.departureDate && values.returnDate < values.departureDate) {
      errs.returnDate = 'Return date must be on or after the departure date.';
    }
    if (!values.flightclass)       errs.flightclass = 'Please choose a flight class.';
  }
  if (step === 3) {
    if (!values.termsconditions)   errs.termsconditions = 'You must accept the terms to continue.';
  }
  return errs;
}

/* ─────────────────────────────────────────────────────────────
   SMALL FIELD COMPONENT
───────────────────────────────────────────────────────────── */
function Field({ label, error, children }) {
  return (
    <div className="fp-field">
      {label && <label>{label}</label>}
      {children}
      {error && <span className="fp-field__error">{error}</span>}
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   STEP 1 — Personal Details
───────────────────────────────────────────────────────────── */
function StepPersonal({ values, errors, onChange }) {
  return (
    <div className="fp-field-group">
      <div className="fp-section-label">Personal Information</div>

      <div className="fp-field-row">
        <Field label="First Name *" error={errors.firstName}>
          <input
            name="firstName" value={values.firstName}
            placeholder="e.g. Jane"
            className={errors.firstName ? 'fp-error' : ''}
            onChange={onChange}
          />
        </Field>
        <Field label="Last Name *" error={errors.lastName}>
          <input
            name="lastName" value={values.lastName}
            placeholder="e.g. Smith"
            className={errors.lastName ? 'fp-error' : ''}
            onChange={onChange}
          />
        </Field>
      </div>

      <Field label="Email Address *" error={errors.email}>
        <input
          name="email" type="email" value={values.email}
          placeholder="jane.smith@email.com"
          className={errors.email ? 'fp-error' : ''}
          onChange={onChange}
        />
      </Field>

      <Field label="Phone Number *" error={errors.mobile}>
        <input
          name="mobile" type="tel" value={values.mobile}
          placeholder="+263 719 239 230"
          className={errors.mobile ? 'fp-error' : ''}
          onChange={onChange}
        />
      </Field>

      <div className="fp-field-row">
        <Field label="Adults (18+)">
          <select name="adults" value={values.adults} onChange={onChange}>
            {PAX_OPTS.map(n => <option key={n} value={n}>{n} Adult{n !== '1' ? 's' : ''}</option>)}
          </select>
        </Field>
        <Field label="Children (0–17)">
          <select name="children" value={values.children} onChange={onChange}>
            {['0',...PAX_OPTS].map(n => <option key={n} value={n}>{n} Child{n !== '1' ? 'ren' : ''}</option>)}
          </select>
        </Field>
      </div>

      <Field label="Additional Notes">
        <textarea
          name="message" value={values.message}
          placeholder="Special meal requirements, accessibility needs, preferred airlines…"
          onChange={onChange}
        />
      </Field>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   STEP 2 — Trip Details
───────────────────────────────────────────────────────────── */
function StepTrip({ values, errors, onChange }) {
  const { tripType } = values;

  return (
    <div className="fp-field-group">
      <div className="fp-section-label">Trip Information</div>

      {/* trip type tabs */}
      <div className="fp-trip-tabs" role="group" aria-label="Trip type">
        {TRIP_TYPES.map(t => (
          <button
            key={t} type="button"
            className={`fp-trip-tab${values.tripType === t ? ' fp-trip-tab--active' : ''}`}
            onClick={() => onChange({ target: { name: 'tripType', value: t } })}
          >
            {t}
          </button>
        ))}
      </div>

      {/* ── Flight 1 ── */}
      <div className="fp-flight-leg-label">
        <FaPlaneDeparture /> {tripType === 'Multicity' ? 'Flight 1' : 'Your Flight'}
      </div>

      <div className="fp-field-row">
        <Field label="Flying From *" error={errors.departure}>
          <input
            name="departure" value={values.departure}
            placeholder="City or airport code"
            className={errors.departure ? 'fp-error' : ''}
            onChange={onChange}
          />
        </Field>
        <Field label="Flying To *" error={errors.arrival}>
          <input
            name="arrival" value={values.arrival}
            placeholder="City or airport code"
            className={errors.arrival ? 'fp-error' : ''}
            onChange={onChange}
          />
        </Field>
      </div>

      <div className="fp-field-row">
        <Field label="Departure Date *" error={errors.departureDate}>
          <input
            type="date" name="departureDate" value={values.departureDate}
            min={new Date().toISOString().split('T')[0]}
            className={errors.departureDate ? 'fp-error' : ''}
            onChange={onChange}
          />
        </Field>
        {tripType === 'Two Way' && (
          <Field label="Return Date *" error={errors.returnDate}>
            <input
              type="date" name="returnDate" value={values.returnDate}
              min={values.departureDate || new Date().toISOString().split('T')[0]}
              className={errors.returnDate ? 'fp-error' : ''}
              onChange={onChange}
            />
          </Field>
        )}
        {tripType === 'One Way' && (
          <Field label="Flight Class *" error={errors.flightclass}>
            <select name="flightclass" value={values.flightclass} onChange={onChange}
              className={errors.flightclass ? 'fp-error' : ''}>
              {FLIGHT_CLASSES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
            </select>
          </Field>
        )}
      </div>

      {tripType === 'Two Way' && (
        <Field label="Flight Class *" error={errors.flightclass}>
          <select name="flightclass" value={values.flightclass} onChange={onChange}
            className={errors.flightclass ? 'fp-error' : ''}>
            {FLIGHT_CLASSES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
        </Field>
      )}

      {/* ── Flight 2 (Multicity) ── */}
      {tripType === 'Multicity' && (
        <>
          <div className="fp-flight-leg-label" style={{ marginTop: 16 }}>
            <MdFlightLand /> Flight 2
          </div>
          <div className="fp-field-row">
            <Field label="Flying From">
              <input name="seconddeparture" value={values.seconddeparture}
                placeholder="City or airport code" onChange={onChange} />
            </Field>
            <Field label="Flying To">
              <input name="secondarrival" value={values.secondarrival}
                placeholder="City or airport code" onChange={onChange} />
            </Field>
          </div>
          <div className="fp-field-row">
            <Field label="Departure Date">
              <input type="date" name="secondDepartureDate" value={values.secondDepartureDate}
                min={values.departureDate || new Date().toISOString().split('T')[0]}
                onChange={onChange} />
            </Field>
            <Field label="Return Date">
              <input type="date" name="returnDate" value={values.returnDate}
                min={values.secondDepartureDate || new Date().toISOString().split('T')[0]}
                onChange={onChange} />
            </Field>
          </div>
          <div className="fp-field-row">
            <Field label="Flight 1 Class" error={errors.flightclass}>
              <select name="flightclass" value={values.flightclass} onChange={onChange}
                className={errors.flightclass ? 'fp-error' : ''}>
                {FLIGHT_CLASSES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
              </select>
            </Field>
            <Field label="Flight 2 Class">
              <select name="secondflightclass" value={values.secondflightclass} onChange={onChange}>
                {FLIGHT_CLASSES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
              </select>
            </Field>
          </div>
          <Field label="Additional Cities / Connections">
            <textarea name="othercities" value={values.othercities}
              placeholder="List any other cities you need to stop through…"
              onChange={onChange} />
          </Field>
        </>
      )}
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   STEP 3 — Confirm & Submit
───────────────────────────────────────────────────────────── */
function StepConfirm({ values, errors, onChange }) {
  const fmt = d => d ? new Date(d).toLocaleDateString('en-GB', { day:'numeric', month:'short', year:'numeric' }) : '—';

  const rows = [
    { label: 'Full Name',      value: `${values.firstName} ${values.lastName}` },
    { label: 'Email',          value: values.email },
    { label: 'Phone',          value: values.mobile },
    { label: 'Passengers',     value: `${values.adults} adult${values.adults !== '1' ? 's' : ''}, ${values.children} child${values.children !== '1' ? 'ren' : ''}` },
    { label: 'Trip Type',      value: values.tripType },
    { label: 'Route',          value: `${values.departure} → ${values.arrival}` },
    { label: 'Departure',      value: fmt(values.departureDate) },
    values.returnDate ? { label: 'Return', value: fmt(values.returnDate) } : null,
    { label: 'Class',          value: FLIGHT_CLASSES.find(c => c.value === values.flightclass)?.label || values.flightclass },
    values.message ? { label: 'Notes', value: values.message } : null,
  ].filter(Boolean);

  return (
    <div className="fp-field-group">
      <div className="fp-section-label">Review Your Enquiry</div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {rows.map(r => (
          <div key={r.label} style={{
            display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start',
            padding: '10px 14px', background: 'var(--fp-off-white)',
            borderRadius: 10, gap: 16,
          }}>
            <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--fp-muted)',
              textTransform: 'uppercase', letterSpacing: '0.06em', flexShrink: 0 }}>
              {r.label}
            </span>
            <span style={{ fontSize: '0.88rem', color: 'var(--fp-navy)', fontWeight: 600,
              textAlign: 'right' }}>
              {r.value}
            </span>
          </div>
        ))}
      </div>

      <div className="fp-terms-row" style={{ marginTop: 8 }}>
        <input
          type="checkbox" id="terms"
          name="termsconditions"
          checked={values.termsconditions}
          onChange={e => onChange({ target: { name: 'termsconditions', value: e.target.checked } })}
        />
        <label htmlFor="terms">
          I agree to the{' '}
          <a href="/terms" target="_blank" rel="noreferrer">Terms & Conditions</a>
          {' '}and authorise Sisonke Travels to contact me regarding this enquiry.
        </label>
      </div>
      {errors.termsconditions && (
        <span className="fp-field__error">{errors.termsconditions}</span>
      )}
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   STEPPER UI
───────────────────────────────────────────────────────────── */
function Stepper({ current }) {
  return (
    <div className="fp-stepper" role="list">
      {STEPS.map(s => {
        const done   = s.id < current;
        const active = s.id === current;
        return (
          <div
            key={s.id}
            className={`fp-step${active ? ' fp-step--active' : ''}${done ? ' fp-step--done' : ''}`}
            role="listitem"
            aria-current={active ? 'step' : undefined}
          >
            <div className="fp-step__circle">
              {done ? <FaCheckCircle /> : s.id}
            </div>
            <span className="fp-step__label">{s.label}</span>
          </div>
        );
      })}
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   MAIN FORM COMPONENT
───────────────────────────────────────────────────────────── */
export default function FlightBookingForm() {
  const [step,   setStep]   = useState(1);
  const [values, setValues] = useState(BLANK);
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState('idle'); // idle | submitting | success | error
  const [apiMsg, setApiMsg] = useState('');

  /* generic field handler — works for inputs, selects, textareas */
  const handleChange = useCallback(e => {
    const { name, value } = e.target;
    setValues(prev => ({ ...prev, [name]: value }));
    /* clear error on change */
    setErrors(prev => ({ ...prev, [name]: undefined }));
  }, []);

  /* advance stepper after validation */
  const handleNext = () => {
    const errs = validateStep(step, values);
    if (Object.keys(errs).length) { setErrors(errs); return; }
    setErrors({});
    setStep(s => Math.min(s + 1, STEPS.length));
  };

  const handlePrev = () => {
    setErrors({});
    setStep(s => Math.max(s - 1, 1));
  };

  /* submit */
  const handleSubmit = async () => {
    const errs = validateStep(3, values);
    if (Object.keys(errs).length) { setErrors(errs); return; }

    setStatus('submitting');
    setApiMsg('');

    const toDate = d => d ? new Date(d).toISOString().split('T')[0] : null;

    try {
      const res = await fetch(
        `${BACKEND_URL}/api/enquiries-about-flight/enquiries-about-flight`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            FirstName:              values.firstName,
            LastName:               values.lastName,
            Email:                  values.email,
            PhoneNumber:            values.mobile,
            Message:                values.message,
            Adults:                 Number(values.adults),
            Children:               Number(values.children),
            TripType:               values.tripType,
            FlightClass:            values.flightclass,
            SecondFilghtClass:      values.secondflightclass,
            DepartureAirport:       values.departure,
            ArrivalAirport:         values.arrival,
            SecondDepartureAirport: values.seconddeparture,
            SecondArrival:          values.secondarrival,
            DepartureDate:          toDate(values.departureDate),
            ReturnDate:             toDate(values.returnDate),
            SecondDepartureDate:    toDate(values.secondDepartureDate),
            OtherCities:            values.othercities,
            Terms_Conditions:       values.termsconditions,
          }),
        }
      );

      const body = await res.json();
      if (!res.ok) throw new Error(body?.error?.message || 'Submission failed.');

      setStatus('success');
    } catch (err) {
      console.error('Flight enquiry error:', err);
      setApiMsg(err.message || 'Something went wrong. Please try again.');
      setStatus('error');
    }
  };

  const handleReset = () => {
    setValues(BLANK);
    setErrors({});
    setStep(1);
    setStatus('idle');
    setApiMsg('');
  };

  /* ── SUCCESS OVERLAY ── */
  if (status === 'success') {
    return (
      <div className="fp-form-card" style={{ position: 'relative', minHeight: 420 }}>
        <div className="fp-success-overlay">
          <div className="fp-success-icon"><FaCheckCircle /></div>
          <h3 className="fp-success-title">Enquiry Received!</h3>
          <p className="fp-success-text">
            Thank you, <strong>{values.firstName}</strong>. A senior flight consultant
            will review your request and reach out to <strong>{values.email}</strong> within
            60 minutes with the best available options.
          </p>
          <button className="fp-success-new-btn" onClick={handleReset}>
            <MdFlightTakeoff /> Submit Another Enquiry
          </button>
        </div>
      </div>
    );
  }

  /* ── FORM CARD ── */
  return (
    <div className="fp-form-card">

      {/* header */}
      <div className="fp-form-card__header">
        <span className="fp-form-card__header-icon"><MdFlightTakeoff /></span>
        <div>
          <div className="fp-form-card__header-title">Request a Flight Quote</div>
          <div className="fp-form-card__header-sub">Free · No obligation · Response within 60 minutes</div>
        </div>
      </div>

      {/* stepper */}
      <Stepper current={step} />

      {/* step content */}
      <div className="fp-form-body">
        {step === 1 && <StepPersonal values={values} errors={errors} onChange={handleChange} />}
        {step === 2 && <StepTrip     values={values} errors={errors} onChange={handleChange} />}
        {step === 3 && <StepConfirm  values={values} errors={errors} onChange={handleChange} />}
      </div>

      {/* api error banner */}
      {status === 'error' && (
        <div className="fp-alert fp-alert--error">
          <FaTimesCircle />
          <span>{apiMsg || 'Something went wrong. Please try again or call us directly.'}</span>
        </div>
      )}

      {/* nav buttons */}
      <div className="fp-form-footer">
        {step > 1 ? (
          <button className="fp-btn-prev" type="button" onClick={handlePrev}
            disabled={status === 'submitting'}>
            <FaArrowLeft /> Back
          </button>
        ) : <span />}

        {step < STEPS.length ? (
          <button className="fp-btn-next" type="button" onClick={handleNext}>
            Continue <FaArrowRight />
          </button>
        ) : (
          <button
            className="fp-btn-submit" type="button"
            onClick={handleSubmit}
            disabled={status === 'submitting'}
          >
            {status === 'submitting'
              ? <><FaSpinner className="fp-spin" /> Sending…</>
              : <><MdFlightTakeoff /> Submit Enquiry</>}
          </button>
        )}
      </div>

    </div>
  );
}
