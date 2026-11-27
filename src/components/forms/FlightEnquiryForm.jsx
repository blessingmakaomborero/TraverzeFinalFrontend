import React, { useEffect, useMemo, useState } from 'react';
import { BACKEND_URL } from '../../customHooks/helper';
import { formCheckbox, formInput, formSelect, formTextarea, withErr } from './formClasses';
import './flight-enquiry-form.css';

const BLANK = {
  journeyType: 'round-trip',
  origin: 'Harare (HRE)',
  destination: '',
  departDate: '', // ISO yyyy-mm-dd (native type=date value)
  returnDate: '',
  multiCityLegs: '',
  adults: 1,
  children: 0,
  infants: 0,
  cabinClass: 'Economy',
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  preferredContact: 'email',
  notes: '',
  terms: false,
};

function isoToDmy(iso) {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Option A — rich flight enquiry (not a ticket; no payment).
 * Native type=date (ISO value); lang=en-GB for ZW-friendly dd/mm display where supported.
 * `prefill` from estimate cards: { key, origin, destination, cabinClass, notes }.
 */
export default function FlightEnquiryForm({
  compact = false,
  defaultDestination = '',
  prefill = null,
}) {
  const [values, setValues] = useState({ ...BLANK, destination: defaultDestination || '' });
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState('');
  const [fieldErr, setFieldErr] = useState({});
  const [result, setResult] = useState(null);

  const showReturn = values.journeyType === 'round-trip';
  const showMulti = values.journeyType === 'multi-city';
  const minDate = useMemo(() => todayISO(), []);

  /* Apply card prefill — user may still edit before submit */
  useEffect(() => {
    if (!prefill || !prefill.key) return;
    setStatus('idle');
    setResult(null);
    setError('');
    setFieldErr({});
    setValues((p) => ({
      ...p,
      origin: prefill.origin != null && prefill.origin !== '' ? prefill.origin : p.origin,
      destination: prefill.destination != null ? prefill.destination : p.destination,
      cabinClass: prefill.cabinClass || p.cabinClass || 'Economy',
      notes: prefill.notes != null ? prefill.notes : p.notes,
    }));
  }, [prefill]);

  const onChange = (e) => {
    const { name, value, type, checked } = e.target;
    const nextVal = type === 'checkbox' ? checked : value;
    setValues((p) => {
      const next = { ...p, [name]: nextVal };
      if (name === 'departDate' && p.returnDate && value && p.returnDate < value) {
        next.returnDate = '';
      }
      return next;
    });
    setFieldErr((p) => {
      const next = { ...p, [name]: undefined };
      if (name === 'departDate' && values.returnDate && value && values.returnDate < value) {
        next.returnDate = 'Return date must be on or after the departure date.';
      }
      if (name === 'returnDate' && values.departDate && value && value < values.departDate) {
        next.returnDate = 'Return date must be on or after the departure date.';
      }
      return next;
    });
  };


  const validate = () => {
    const e = {};
    if (!values.firstName.trim()) e.firstName = 'First name is required.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) e.email = 'Enter a valid email.';
    if (values.phone && values.phone.replace(/\D/g, '').length < 9) {
      e.phone = 'Enter at least 9 digits, or leave blank.';
    }
    if (!values.origin.trim()) e.origin = 'Origin is required.';
    if (!values.destination.trim()) e.destination = 'Destination is required.';

    const departIso = values.departDate;
    if (!departIso) e.departDate = 'Departure date is required.';
    else if (departIso < minDate) e.departDate = 'Departure must be today or later.';

    const returnIso = values.returnDate;
    if (showReturn) {
      if (!returnIso) e.returnDate = 'Return date is required.';
      else if (departIso && returnIso < departIso) {
        e.returnDate = 'Return date must be on or after the departure date.';
      }
    }

    if (!values.terms) e.terms = 'Confirm this is an enquiry only (not a ticket).';

    setFieldErr(e);
    return { ok: Object.keys(e).length === 0, departIso, returnIso };
  };

  const onSubmit = async (ev) => {
    ev.preventDefault();
    setError('');
    const { ok, departIso, returnIso } = validate();
    if (!ok) {
      setError('Please fix the highlighted fields.');
      document.getElementById('fe-contact')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      return;
    }

    setStatus('submitting');
    try {
      const res = await fetch(
        `${BACKEND_URL}/api/enquiries-about-flight/enquiries-about-flight`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            FirstName: values.firstName,
            LastName: values.lastName,
            Email: values.email,
            PhoneNumber: values.phone,
            Message: values.notes,
            Adults: Number(values.adults) || 1,
            Children: Number(values.children) || 0,
            Infants: Number(values.infants) || 0,
            TripType: values.journeyType,
            FlightClass: values.cabinClass,
            DepartureAirport: values.origin,
            ArrivalAirport: values.destination,
            DepartureDate: departIso,
            ReturnDate: showReturn ? returnIso : null,
            OtherCities: showMulti ? values.multiCityLegs : null,
            Terms_Conditions: true,
            contactPreference: values.preferredContact,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || data?.message || 'Submission failed');
      setResult(data);
      setStatus('success');
      setValues({ ...BLANK, destination: defaultDestination || '' });
      setFieldErr({});
    } catch (err) {
      setStatus('error');
      setError(err.message || 'Something went wrong');
    }
  };

  if (status === 'success' && result) {
    return (
      <div className={`fe-form fe-form--ok ${compact ? 'fe-form--compact' : ''}`} id="flight-enquiry">
        <h3>Enquiry received</h3>
        <p className="fe-form__ref">
          Your reference: <strong>{result.enquiryRef}</strong>
        </p>
        <p>
          This is an <strong>enquiry only</strong> — not a ticket, and no payment is due.
          A Sisonke Travels agent will search fares and send a quotation for your approval.
        </p>
        <p className="fe-form__ack">
          Acknowledgement: {result.acknowledgement === 'email_sent' ? 'email sent' : 'logged (email stub OK)'}.
        </p>
        <button type="button" className="fe-form__btn" onClick={() => { setStatus('idle'); setResult(null); }}>
          Submit another enquiry
        </button>
      </div>
    );
  }

  return (
    <form
      className={`fe-form ${compact ? 'fe-form--compact' : ''}`}
      id="flight-enquiry"
      lang="en-GB"
      onSubmit={onSubmit}
      noValidate
    >
      <header className="fe-form__head">
        <span className="fe-form__eyebrow">Flight enquiry</span>
        <h3>Tell us where you want to fly</h3>
        <p className="fe-form__notice">
          Easy read: this is an enquiry only. It is <strong>not</strong> a ticket and there is
          {' '}<strong>no payment</strong> now. Pick dates with the calendar
          {' '}(<span className="fe-form__hint">ZW: shown as dd/mm/yyyy when your browser supports it</span>).
          {' '}An agent will search fares and send a quote.
        </p>
      </header>

      <fieldset className="fe-form__fieldset">
        <legend>Journey</legend>
        <div className="trv-seg fe-form__seg" role="radiogroup" aria-label="Journey type">
          {[
            { id: 'one-way', label: 'One-way' },
            { id: 'round-trip', label: 'Round-trip' },
            { id: 'multi-city', label: 'Multi-city' },
          ].map((t) => (
            <label
              key={t.id}
              className={`trv-seg-item fe-form__seg-item${values.journeyType === t.id ? ' is-active' : ''}`}
            >
              <input
                type="radio"
                name="journeyType"
                value={t.id}
                checked={values.journeyType === t.id}
                onChange={onChange}
              />
              <span className="fe-form__seg-label">{t.label}</span>
            </label>
          ))}
        </div>

        <div className="fe-form__grid">
          <label>
            From (city / airport) *
            <input type="text" name="origin" className={withErr(formInput, fieldErr.origin)} value={values.origin} onChange={onChange} required placeholder="e.g. Harare (HRE)" aria-invalid={!!fieldErr.origin} />
            {fieldErr.origin && <span className="fe-form__field-err">{fieldErr.origin}</span>}
          </label>
          <label>
            To (city / airport) *
            <input id="fe-destination" type="text" name="destination" className={withErr(formInput, fieldErr.destination)} value={values.destination} onChange={onChange} required placeholder="e.g. Dubai (DXB)" aria-invalid={!!fieldErr.destination} />
            {fieldErr.destination && <span className="fe-form__field-err">{fieldErr.destination}</span>}
          </label>
          <label>
            Depart *{' '}
            <span className="fe-form__hint">
              {values.departDate ? `(${isoToDmy(values.departDate)})` : '(calendar)'}
            </span>
            <input
              type="date"
              name="departDate"
              className={withErr(formInput, fieldErr.departDate)}
              lang="en-GB"
              min={minDate}
              value={values.departDate}
              onChange={onChange}
              aria-invalid={!!fieldErr.departDate}
              required
            />
            {fieldErr.departDate && <span className="fe-form__field-err">{fieldErr.departDate}</span>}
          </label>
          {showReturn ? (
            <label>
              Return *{' '}
              <span className="fe-form__hint">
                {values.returnDate ? `(${isoToDmy(values.returnDate)})` : '(calendar)'}
              </span>
              <input
                type="date"
                name="returnDate"
                className={withErr(formInput, fieldErr.returnDate)}
                lang="en-GB"
                min={values.departDate || minDate}
                value={values.returnDate}
                onChange={onChange}
                aria-invalid={!!fieldErr.returnDate}
                required
              />
              {fieldErr.returnDate && <span className="fe-form__field-err">{fieldErr.returnDate}</span>}
            </label>
          ) : (
            <label>
              Cabin class
              <select name="cabinClass" className={formSelect} value={values.cabinClass} onChange={onChange}>
                {['Economy', 'Premium Economy', 'Business', 'First'].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </label>
          )}
        </div>

        {showReturn && (
          <label>
            Cabin class
            <select name="cabinClass" className={formSelect} value={values.cabinClass} onChange={onChange}>
              {['Economy', 'Premium Economy', 'Business', 'First'].map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </label>
        )}

        {showMulti && (
          <label>
            Additional legs (city pairs &amp; dates)
            <textarea
              name="multiCityLegs"
              className={formTextarea}
              rows={3}
              value={values.multiCityLegs}
              onChange={onChange}
              placeholder="e.g. DXB→CMB 12/06/2027; CMB→HRE 20/06/2027"
            />
          </label>
        )}
      </fieldset>

      <fieldset className="fe-form__fieldset">
        <legend>Passengers</legend>
        <div className="fe-form__grid fe-form__grid--3">
          <label>
            Adults *
            <input type="number" min="1" max="9" name="adults" className={formInput} value={values.adults} onChange={onChange} />
          </label>
          <label>
            Children
            <input type="number" min="0" max="9" name="children" className={formInput} value={values.children} onChange={onChange} />
          </label>
          <label>
            Infants
            <input type="number" min="0" max="9" name="infants" className={formInput} value={values.infants} onChange={onChange} />
          </label>
        </div>
      </fieldset>

      <fieldset className="fe-form__fieldset fe-form__contact" id="fe-contact">
        <legend>Your contact details</legend>
        <p className="fe-form__contact-lead">
          We use these details to send your FLT reference and quotation. Required fields are marked *.
        </p>
        <div className="fe-form__grid">
          <label>
            First name *
            <input type="text" name="firstName" className={withErr(formInput, fieldErr.firstName)} value={values.firstName} onChange={onChange} required aria-invalid={!!fieldErr.firstName} />
            {fieldErr.firstName && <span className="fe-form__field-err">{fieldErr.firstName}</span>}
          </label>
          <label>
            Last name
            <input type="text" name="lastName" className={formInput} value={values.lastName} onChange={onChange} />
          </label>
          <label>
            Email *
            <input type="email" name="email" className={withErr(formInput, fieldErr.email)} value={values.email} onChange={onChange} required aria-invalid={!!fieldErr.email} />
            {fieldErr.email && <span className="fe-form__field-err">{fieldErr.email}</span>}
          </label>
          <label>
            Phone / WhatsApp
            <input type="tel" name="phone" className={withErr(formInput, fieldErr.phone)} value={values.phone} onChange={onChange} placeholder="+263 77…" aria-invalid={!!fieldErr.phone} />
            {fieldErr.phone && <span className="fe-form__field-err">{fieldErr.phone}</span>}
          </label>
        </div>
        <label>
          Preferred contact
          <select name="preferredContact" className={formSelect} value={values.preferredContact} onChange={onChange}>
            <option value="email">Email</option>
            <option value="phone">Phone</option>
            <option value="whatsapp">WhatsApp</option>
          </select>
        </label>
        <label>
          Notes for the agent
          <textarea name="notes" className={formTextarea} rows={3} value={values.notes} onChange={onChange} placeholder="Preferred airlines, baggage, flexibility…" />
        </label>
      </fieldset>

      <label className="fe-form__terms">
        <span className="fe-form__check">
          <input type="checkbox" name="terms" className={formCheckbox} checked={values.terms} onChange={onChange} aria-invalid={!!fieldErr.terms} />
        </span>
        <span>
          I understand this is a flight enquiry only — not a confirmed ticket and not a payment request.
        </span>
      </label>
      {fieldErr.terms && <p className="fe-form__field-err">{fieldErr.terms}</p>}

      {error && <p className="fe-form__error" role="alert">{error}</p>}

      <button type="submit" className="fe-form__btn" disabled={status === 'submitting'}>
        {status === 'submitting' ? 'Sending…' : 'Submit flight enquiry'}
      </button>
    </form>
  );
}
