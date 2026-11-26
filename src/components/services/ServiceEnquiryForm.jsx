import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BACKEND_URL } from '../../customHooks/helper';
import { useAuth } from '../../context/AuthContext';
import { formInput, formSelect, formTextarea, formCheckbox } from '../forms/formClasses';
import { useInsurancePlanOptions, planSummaryText } from './InsuranceCmsPlans';
import {
  RETURN_BEFORE_DEPART_MSG,
  endBeforeStartMessage,
  endDateMin,
  isEndBeforeStart,
  syncEndWithStart,
} from '../../utils/dateRange';

/** Resolve product pack from service title/slug */
export function resolveServiceKind(title = '', slug = '') {
  const s = `${title} ${slug}`.toLowerCase();
  if (/visa/.test(s)) return 'visa';
  if (/insurance/.test(s)) return 'insurance';
  if (/transfer|airport/.test(s)) return 'transfer';
  if (/holiday|package|tour|safari/.test(s)) return 'holiday';
  if (/flight/.test(s)) return 'flight';
  return 'other';
}

const CATEGORY_BY_KIND = {
  visa: 'visa',
  insurance: 'insurance',
  transfer: 'transfer',
  holiday: 'tour',
  flight: 'flight',
  other: 'other',
};

const BLANK = {
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  message: '',
  // visa
  nationality: '',
  destinationCountry: '',
  visaType: 'tourist',
  travelStart: '',
  travelEnd: '',
  applicants: '1',
  // insurance proposal field schema (coverage options from CMS)
  destination: '',
  tripStart: '',
  tripEnd: '',
  travellers: '1',
  coverType: '',
  dateOfBirth: '',
  occupation: '',
  physicalAddress: '',
  phoneHome: '',
  passportNumber: '',
  passportExpiry: '',
  citizenship: '',
  countryOfResidence: 'Zimbabwe',
  durationOfVisit: '',
  childrenUnder18: 'no',
  childrenDetails: '',
  winterSports: 'no',
  winterSportsDetails: '',
  insuranceDeclaration: false,
  // transfer
  pickup: '',
  dropoff: '',
  transferDate: '',
  transferTime: '',
  flightNo: '',
  passengers: '1',
  vehiclePreference: 'sedan',
  // holiday
  holidayDestination: '',
  travelDate: '',
  holidayTravellers: '2',
  roomPref: '',
};

function blankForUser(user, isLoggedIn) {
  if (!isLoggedIn || !user) return { ...BLANK };
  const uname = String(user.username || '').split('_')[0] || '';
  return {
    ...BLANK,
    email: user.email || '',
    firstName: user.firstName || uname || '',
    lastName: user.lastName || '',
  };
}

export default function ServiceEnquiryForm({ serviceId, serviceTitle, serviceSlug }) {
  const { user, isLoggedIn } = useAuth();
  const kind = useMemo(
    () => resolveServiceKind(serviceTitle, serviceSlug),
    [serviceTitle, serviceSlug]
  );
  const [values, setValues] = useState(() => blankForUser(user, isLoggedIn));
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState('');
  const [enquiryRef, setEnquiryRef] = useState('');
  const { options: insurancePlans, loading: insurancePlansLoading } = useInsurancePlanOptions();
  const selectedPlan = useMemo(
    () => insurancePlans.find((o) => o.value === values.coverType) || null,
    [insurancePlans, values.coverType]
  );

  const applyCmsPlan = (slug, { forceMessage = false } = {}) => {
    const plan = insurancePlans.find((o) => o.value === slug);
    if (!plan) return;
    setValues((p) => {
      const summary = planSummaryText(plan);
      const nextMessage =
        forceMessage || !p.message.trim() || p.message.startsWith('Selected cover:')
          ? summary
          : p.message;
      return {
        ...p,
        coverType: plan.value,
        durationOfVisit: plan.duration || p.durationOfVisit,
        /* Prefill destination from coverage area when empty or still a prior CMS area */
        destination:
          !p.destination.trim() ||
          insurancePlans.some((o) => o.coverageArea && o.coverageArea === p.destination)
            ? (plan.coverageArea || p.destination)
            : p.destination,
        message: nextMessage,
      };
    });
  };

  useEffect(() => {
    if (kind !== 'insurance' || !insurancePlans.length) return;
    setValues((p) => {
      if (p.coverType) return p;
      const first = insurancePlans[0];
      return {
        ...p,
        coverType: first.value,
        durationOfVisit: p.durationOfVisit || first.duration || '',
        destination: p.destination || first.coverageArea || '',
        message: p.message.trim() ? p.message : planSummaryText(first),
      };
    });
  }, [kind, insurancePlans]);

  useEffect(() => {
    if (kind !== 'insurance') return undefined;
    const onPick = (e) => {
      const slug = e?.detail?.slug;
      if (!slug) return;
      applyCmsPlan(slug, { forceMessage: true });
      document.getElementById('ss-enquire')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
    window.addEventListener('ss-insurance-plan', onPick);
    return () => window.removeEventListener('ss-insurance-plan', onPick);
  }, [kind, insurancePlans]);

  useEffect(() => {
    setValues((p) => ({
      ...blankForUser(user, isLoggedIn),
      ...Object.fromEntries(
        Object.keys(BLANK).map((k) => [k, p[k] ?? BLANK[k]])
      ),
      ...(isLoggedIn && user
        ? {
            email: user.email || p.email,
            firstName: p.firstName || user.firstName || String(user.username || '').split('_')[0] || '',
            lastName: p.lastName || user.lastName || '',
          }
        : {}),
    }));
  }, [isLoggedIn, user]);

  const onChange = (e) => {
    const { name, value, type, checked } = e.target;
    if (isLoggedIn && name === 'email') return;
    if (name === 'coverType' && kind === 'insurance') {
      applyCmsPlan(value, { forceMessage: false });
      return;
    }
    setValues((p) => {
      const next = { ...p, [name]: type === 'checkbox' ? checked : value };
      if (name === 'tripStart') {
        const synced = syncEndWithStart(value, p.tripEnd);
        next.tripEnd = synced.end;
        if (synced.cleared) setError(RETURN_BEFORE_DEPART_MSG);
      }
      if (name === 'travelStart') {
        const synced = syncEndWithStart(value, p.travelEnd);
        next.travelEnd = synced.end;
        if (synced.cleared) setError(RETURN_BEFORE_DEPART_MSG);
      }
      if ((name === 'tripEnd' || name === 'travelEnd') && value) {
        const start = name === 'tripEnd' ? next.tripStart : next.travelStart;
        if (isEndBeforeStart(start, value)) {
          setError(RETURN_BEFORE_DEPART_MSG);
        } else if (error === RETURN_BEFORE_DEPART_MSG) {
          setError('');
        }
      }
      return next;
    });
  };

  const validate = () => {
    if (!values.firstName.trim() || !values.email.trim()) {
      return 'Please fill name and email.';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) {
      return 'Enter a valid email.';
    }
    if (values.phone && values.phone.replace(/\D/g, '').length < 9) {
      return 'Phone needs at least 9 digits when provided.';
    }
    if (kind === 'visa') {
      if (!values.destinationCountry.trim()) return 'Destination country is required.';
      if (!values.visaType) return 'Visa type is required.';
      if (!values.travelStart) return 'Travel start date is required.';
      if (values.travelEnd) {
        const dateErr = endBeforeStartMessage(values.travelStart, values.travelEnd);
        if (dateErr) return dateErr;
      }
      if (!values.nationality.trim()) return 'Nationality is required.';
      if (!values.applicants || Number(values.applicants) < 1) return 'Applicants required.';
    }
    if (kind === 'insurance') {
      if (!values.dateOfBirth) return 'Date of birth is required.';
      if (!values.occupation.trim()) return 'Occupation is required.';
      if (!values.physicalAddress.trim()) return 'Physical address is required.';
      if (!values.phone || values.phone.replace(/\D/g, '').length < 9) {
        return 'Cell / home telephone (at least 9 digits) is required.';
      }
      if (!values.passportNumber.trim()) return 'Passport number is required.';
      if (!values.passportExpiry) return 'Passport expiry is required.';
      if (!values.citizenship.trim()) return 'Citizenship is required.';
      if (!values.countryOfResidence.trim()) return 'Country of residence is required.';
      if (!values.destination.trim()) return 'Destination country is required.';
      if (!values.tripStart || !values.tripEnd) return 'Departure and return dates are required.';
      {
        const dateErr = endBeforeStartMessage(values.tripStart, values.tripEnd);
        if (dateErr) return dateErr;
      }
      if (!values.coverType) return 'Coverage / plan is required.';
      if (!values.travellers || Number(values.travellers) < 1) return 'Travellers required.';
      if (values.childrenUnder18 === 'yes' && !values.childrenDetails.trim()) {
        return 'List children under 18 (names and passport numbers).';
      }
      if (values.winterSports === 'yes' && !values.winterSportsDetails.trim()) {
        return 'Describe winter sports activities.';
      }
      if (!values.insuranceDeclaration) {
        return 'Please confirm the proposal declaration.';
      }
    }
    if (kind === 'transfer') {
      if (!values.pickup.trim() || !values.dropoff.trim()) return 'Pickup and drop-off are required.';
      if (!values.transferDate) return 'Transfer date is required.';
      if (!values.passengers || Number(values.passengers) < 1) return 'Passengers required.';
    }
    if (kind === 'holiday') {
      if (!values.holidayDestination.trim()) return 'Destination or package interest is required.';
      if (!values.travelDate) return 'Travel date is required.';
      if (!values.holidayTravellers || Number(values.holidayTravellers) < 1) {
        return 'Travellers required.';
      }
    }
    if (kind !== 'insurance' && !values.message.trim()) {
      return 'Add a short message or special requests.';
    }
    return '';
  };

  const buildPayload = () => {
    const category = CATEGORY_BY_KIND[kind] || 'other';
    let destination = values.destination || values.destinationCountry || values.holidayDestination || serviceTitle;
    let travelDates = null;
    let travellers = 1;
    let details = { serviceId, serviceTitle, serviceSlug, kind };
    let description = `${serviceTitle} enquiry`;

    if (kind === 'visa') {
      destination = values.destinationCountry;
      travelDates = { depart: values.travelStart, return: values.travelEnd || null };
      travellers = parseInt(values.applicants, 10) || 1;
      details = {
        ...details,
        nationality: values.nationality,
        visaType: values.visaType,
        applicants: travellers,
        travelStart: values.travelStart,
        travelEnd: values.travelEnd || null,
      };
      description = `Visa ${values.visaType} — ${values.destinationCountry} (${travellers} applicant${travellers > 1 ? 's' : ''})`;
    } else if (kind === 'insurance') {
      destination = values.destination;
      travelDates = { depart: values.tripStart, return: values.tripEnd };
      travellers = parseInt(values.travellers, 10) || 1;
      const planMeta = insurancePlans.find((o) => o.value === values.coverType);
      details = {
        ...details,
        planId: values.coverType,
        planLabel: planMeta?.title || planMeta?.label || values.coverType,
        planPackageId: planMeta?.id || null,
        cmsIndicativeCost: planMeta?.cost ?? null,
        coverType: values.coverType,
        dateOfBirth: values.dateOfBirth,
        occupation: values.occupation,
        physicalAddress: values.physicalAddress,
        phoneHome: values.phoneHome || null,
        phoneCell: values.phone,
        passportNumber: values.passportNumber,
        passportExpiry: values.passportExpiry,
        citizenship: values.citizenship,
        countryOfResidence: values.countryOfResidence,
        destinationCountry: values.destination,
        durationOfVisit: values.durationOfVisit || null,
        tripStart: values.tripStart,
        tripEnd: values.tripEnd,
        travellers,
        childrenUnder18: values.childrenUnder18 === 'yes',
        childrenDetails: values.childrenUnder18 === 'yes' ? values.childrenDetails : null,
        winterSports: values.winterSports === 'yes',
        winterSportsDetails: values.winterSports === 'yes' ? values.winterSportsDetails : null,
        declarationAccepted: !!values.insuranceDeclaration,
        note: 'Enquiry / underwriter application only — not a policy until issued.',
      };
      description = `Travel insurance ${planMeta?.title || values.coverType} — ${values.destination}`;
    } else if (kind === 'transfer') {
      destination = values.dropoff || values.pickup;
      travelDates = {
        depart: values.transferDate,
        time: values.transferTime || null,
      };
      travellers = parseInt(values.passengers, 10) || 1;
      details = {
        ...details,
        pickup: values.pickup,
        dropoff: values.dropoff,
        transferDate: values.transferDate,
        transferTime: values.transferTime || null,
        flightNo: values.flightNo || null,
        vehiclePreference: values.vehiclePreference,
      };
      description = `Airport transfer ${values.pickup} → ${values.dropoff}${values.flightNo ? ` · ${values.flightNo}` : ''}`;
    } else if (kind === 'holiday') {
      destination = values.holidayDestination;
      travelDates = { depart: values.travelDate };
      travellers = parseInt(values.holidayTravellers, 10) || 1;
      details = {
        ...details,
        roomPref: values.roomPref || null,
        travelDate: values.travelDate,
      };
      description = `Holiday package interest — ${values.holidayDestination}`;
    }

    const purpose = kind === 'holiday' ? 'Holiday Package' : serviceTitle;
    const summary = [
      `[${serviceTitle}]`,
      values.message.trim() || null,
      kind === 'visa' ? `Nationality: ${values.nationality}` : null,
      kind === 'insurance'
        ? `Plan: ${values.coverType}; passport …${String(values.passportNumber).slice(-4)}; DOB ${values.dateOfBirth}`
        : null,
      kind === 'transfer' && values.transferTime ? `Time: ${values.transferTime}` : null,
    ]
      .filter(Boolean)
      .join('\n');

    return {
      fullName: `${values.firstName} ${values.lastName}`.trim(),
      firstName: values.firstName,
      lastName: values.lastName,
      email: values.email,
      phone: values.phone || null,
      nationality: values.nationality || values.citizenship || null,
      destination,
      origin: 'Harare',
      travelDates,
      travellers,
      purpose: kind === 'insurance' ? 'Travel Insurance' : purpose,
      summary,
      source: `service:${serviceSlug || kind}`,
      requirements: [
        {
          category,
          description,
          priority: 'must',
          details,
        },
      ],
    };
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const vErr = validate();
    if (vErr) {
      setError(vErr);
      return;
    }
    setStatus('submitting');
    try {
      const res = await fetch(`${BACKEND_URL}/api/tams/enquiries`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildPayload()),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body?.error?.message || 'Submission failed');
      setEnquiryRef(body?.enquiry?.enquiryRef || '');
      setStatus('success');
      setValues(blankForUser(user, isLoggedIn));
    } catch (err) {
      setStatus('error');
      setError(err.message || 'Something went wrong');
    }
  };

  if (status === 'success') {
    return (
      <div className="svc-enq svc-enq--ok" style={{ marginTop: '1.5rem', padding: '1rem', background: '#f0faf4', borderRadius: 8 }}>
        <p style={{ margin: 0 }}>
          Thanks — your <strong>{serviceTitle}</strong> enquiry was logged
          {enquiryRef ? (
            <>
              {' '}as <strong>{enquiryRef}</strong>
            </>
          ) : null}
          . This is an enquiry only — not a booking, ticket, policy, or voucher
          {kind === 'insurance' ? ' (underwriter application — cover starts only when a policy is issued)' : ''}
          . A Harare consultant will quote and fulfil via the agent desk.
        </p>
        {enquiryRef ? (
          <p style={{ margin: '0.75rem 0 0', fontSize: '0.9rem' }}>
            Track progress in your <Link to="/dashboard">customer dashboard</Link> (sign in with this email).
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <form className="svc-enq" onSubmit={onSubmit} style={{ marginTop: '1.5rem', padding: '1.25rem', background: '#FAF7F2', borderRadius: 8 }}>
      <h3 style={{ marginTop: 0, color: '#0A1628' }}>
        {kind === 'insurance'
          ? 'Travel insurance proposal'
          : `Enquire about ${serviceTitle || 'this service'}`}
      </h3>
      <p style={{ marginTop: 0, fontSize: '0.85rem', color: '#4B5563', lineHeight: 1.5 }}>
        {kind === 'insurance' ? (
          <>
            Complete this underwriter application / proposal. Choose a cover plan below — details autofill from the selected product.
            Submitting is an enquiry only — not a policy.
          </>
        ) : (
          <>
            Option A agency fulfilment: we collect the details below, an agent quotes, you approve, then pay / receive documents.
            No live inventory — this form does <strong>not</strong> issue tickets, visas, policies, or transfer vouchers.
          </>
        )}
      </p>

      {kind === 'holiday' && (
        <p style={{ fontSize: '0.9rem', marginBottom: '0.75rem' }}>
          Ready-made packages with online book &amp; pay:{' '}
          <Link to="/Holiday_Packages">Browse holiday packages →</Link>
        </p>
      )}

      {kind === 'insurance' && selectedPlan && (
        <div className="svc-enq__plan-summary" aria-live="polite">
          <strong>{selectedPlan.title}</strong>
          {selectedPlan.cost != null && !Number.isNaN(Number(selectedPlan.cost)) ? (
            <span> · from USD {Number(selectedPlan.cost).toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
          ) : null}
          {selectedPlan.coverageArea ? <span> · {selectedPlan.coverageArea}</span> : null}
          {selectedPlan.duration ? <span> · {selectedPlan.duration}</span> : null}
        </div>
      )}

      <div className="svc-enq__grid" style={{ display: 'grid', gap: '0.75rem', gridTemplateColumns: '1fr 1fr' }}>
        <div className="svc-enq__field">
          <label className="svc-enq__label" htmlFor="svc-firstName">First name <span className="svc-enq__req">*</span></label>
          <input id="svc-firstName" type="text" name="firstName" className={formInput} placeholder="First name" value={values.firstName} onChange={onChange} required />
        </div>
        <div className="svc-enq__field">
          <label className="svc-enq__label" htmlFor="svc-lastName">Last name</label>
          <input id="svc-lastName" type="text" name="lastName" className={formInput} placeholder="Last name" value={values.lastName} onChange={onChange} />
        </div>
        <div className="svc-enq__field">
          <label className="svc-enq__label" htmlFor="svc-email">Email <span className="svc-enq__req">*</span></label>
          <input
            id="svc-email"
            name="email"
            type="email"
            className={formInput}
            placeholder="Email"
            value={values.email}
            onChange={onChange}
            required
            readOnly={!!isLoggedIn}
            aria-readonly={isLoggedIn ? 'true' : undefined}
          />
        </div>
        <div className="svc-enq__field">
          <label className="svc-enq__label" htmlFor="svc-phone">
            Phone / WhatsApp {kind === 'insurance' ? <span className="svc-enq__req">*</span> : null}
          </label>
          <input id="svc-phone" type="tel" name="phone" className={formInput} placeholder="Phone / WhatsApp" value={values.phone} onChange={onChange} required={kind === 'insurance'} />
        </div>

        {kind === 'visa' && (
          <>
            <input type="text" name="nationality" className={formInput} placeholder="Nationality *" value={values.nationality} onChange={onChange} required />
            <input type="text" name="destinationCountry" className={formInput} placeholder="Destination country *" value={values.destinationCountry} onChange={onChange} required />
            <select name="visaType" className={formSelect} value={values.visaType} onChange={onChange} required>
              <option value="tourist">Tourist</option>
              <option value="business">Business</option>
              <option value="transit">Transit</option>
              <option value="student">Student</option>
              <option value="other">Other</option>
            </select>
            <input type="number" name="applicants" min="1" max="20" className={formInput} placeholder="Applicants *" value={values.applicants} onChange={onChange} required />
            <input type="date" name="travelStart" className={formInput} value={values.travelStart} onChange={onChange} required aria-label="Travel start / departure" />
            <input
              type="date"
              name="travelEnd"
              className={formInput}
              value={values.travelEnd}
              onChange={onChange}
              min={endDateMin(values.travelStart)}
              aria-label="Travel end / return"
              aria-invalid={isEndBeforeStart(values.travelStart, values.travelEnd) ? 'true' : undefined}
            />
            {isEndBeforeStart(values.travelStart, values.travelEnd) ? (
              <p className="svc-enq__date-err" role="alert" style={{ gridColumn: '1 / -1' }}>{RETURN_BEFORE_DEPART_MSG}</p>
            ) : null}
          </>
        )}

        {kind === 'insurance' && (
          <>
            <div className="svc-enq__field">
              <label className="svc-enq__label" htmlFor="svc-dob">Date of birth <span className="svc-enq__req">*</span></label>
              <input id="svc-dob" type="date" name="dateOfBirth" className={formInput} value={values.dateOfBirth} onChange={onChange} required />
            </div>
            <div className="svc-enq__field">
              <label className="svc-enq__label" htmlFor="svc-occupation">Occupation <span className="svc-enq__req">*</span></label>
              <input id="svc-occupation" type="text" name="occupation" className={formInput} placeholder="Occupation" value={values.occupation} onChange={onChange} required />
            </div>
            <div className="svc-enq__field svc-enq__field--full">
              <label className="svc-enq__label" htmlFor="svc-address">Physical address <span className="svc-enq__req">*</span></label>
              <input id="svc-address" type="text" name="physicalAddress" className={formInput} placeholder="Physical address" value={values.physicalAddress} onChange={onChange} required />
            </div>
            <div className="svc-enq__field">
              <label className="svc-enq__label" htmlFor="svc-phoneHome">Telephone home</label>
              <input id="svc-phoneHome" type="tel" name="phoneHome" className={formInput} placeholder="Optional" value={values.phoneHome} onChange={onChange} />
            </div>
            <div className="svc-enq__field">
              <label className="svc-enq__label" htmlFor="svc-passport">Passport number <span className="svc-enq__req">*</span></label>
              <input id="svc-passport" type="text" name="passportNumber" className={formInput} placeholder="Passport number" value={values.passportNumber} onChange={onChange} required autoComplete="off" />
            </div>
            <div className="svc-enq__field">
              <label className="svc-enq__label" htmlFor="svc-passportExpiry">Passport expiry <span className="svc-enq__req">*</span></label>
              <input id="svc-passportExpiry" type="date" name="passportExpiry" className={formInput} value={values.passportExpiry} onChange={onChange} required />
            </div>
            <div className="svc-enq__field">
              <label className="svc-enq__label" htmlFor="svc-citizenship">Citizenship <span className="svc-enq__req">*</span></label>
              <input id="svc-citizenship" type="text" name="citizenship" className={formInput} placeholder="Citizenship" value={values.citizenship} onChange={onChange} required />
            </div>
            <div className="svc-enq__field">
              <label className="svc-enq__label" htmlFor="svc-residence">Country of residence <span className="svc-enq__req">*</span></label>
              <input id="svc-residence" type="text" name="countryOfResidence" className={formInput} placeholder="Country of residence" value={values.countryOfResidence} onChange={onChange} required />
            </div>
            <div className="svc-enq__field">
              <label className="svc-enq__label" htmlFor="svc-destination">Destination country <span className="svc-enq__req">*</span></label>
              <input id="svc-destination" type="text" name="destination" className={formInput} placeholder="Destination country" value={values.destination} onChange={onChange} required />
            </div>
            <div className="svc-enq__field">
              <label className="svc-enq__label" htmlFor="svc-duration">Duration of visit</label>
              <input id="svc-duration" type="text" name="durationOfVisit" className={formInput} placeholder="e.g. 14 days" value={values.durationOfVisit} onChange={onChange} />
            </div>
            <div className="svc-enq__field">
              <label className="svc-enq__label" htmlFor="svc-tripStart">Departure date <span className="svc-enq__req">*</span></label>
              <input id="svc-tripStart" type="date" name="tripStart" className={formInput} value={values.tripStart} onChange={onChange} required />
            </div>
            <div className="svc-enq__field">
              <label className="svc-enq__label" htmlFor="svc-tripEnd">Return date <span className="svc-enq__req">*</span></label>
              <input
                id="svc-tripEnd"
                type="date"
                name="tripEnd"
                className={formInput}
                value={values.tripEnd}
                onChange={onChange}
                min={endDateMin(values.tripStart)}
                required
                aria-invalid={isEndBeforeStart(values.tripStart, values.tripEnd) ? 'true' : undefined}
                aria-describedby={isEndBeforeStart(values.tripStart, values.tripEnd) ? 'svc-date-err' : undefined}
              />
              {isEndBeforeStart(values.tripStart, values.tripEnd) ? (
                <p id="svc-date-err" className="svc-enq__date-err" role="alert">{RETURN_BEFORE_DEPART_MSG}</p>
              ) : null}
            </div>
            <div className="svc-enq__field">
              <label className="svc-enq__label" htmlFor="svc-travellers">Travellers <span className="svc-enq__req">*</span></label>
              <input id="svc-travellers" type="number" name="travellers" min="1" max="30" className={formInput} value={values.travellers} onChange={onChange} required />
            </div>
            <div className="svc-enq__field">
              <label className="svc-enq__label" htmlFor="svc-cover">Coverage / plan <span className="svc-enq__req">*</span></label>
              <select id="svc-cover" name="coverType" className={formSelect} value={values.coverType} onChange={onChange} required>
                {insurancePlansLoading && !insurancePlans.length ? (
                  <option value="">Loading plans…</option>
                ) : null}
                {!insurancePlansLoading && !insurancePlans.length ? (
                  <option value="">No plans available yet</option>
                ) : null}
                {insurancePlans.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>
            <div className="svc-enq__field">
              <label className="svc-enq__label" htmlFor="svc-children">Children under 18</label>
              <select id="svc-children" name="childrenUnder18" className={formSelect} value={values.childrenUnder18} onChange={onChange}>
                <option value="no">No</option>
                <option value="yes">Yes</option>
              </select>
            </div>
            <div className="svc-enq__field">
              <label className="svc-enq__label" htmlFor="svc-winter">Winter sports</label>
              <select id="svc-winter" name="winterSports" className={formSelect} value={values.winterSports} onChange={onChange}>
                <option value="no">No</option>
                <option value="yes">Yes</option>
              </select>
            </div>
            {values.childrenUnder18 === 'yes' && (
              <div className="svc-enq__field svc-enq__field--full">
                <label className="svc-enq__label" htmlFor="svc-childrenDetails">Children — names &amp; passport numbers <span className="svc-enq__req">*</span></label>
                <textarea
                  id="svc-childrenDetails"
                  name="childrenDetails"
                  className={formTextarea}
                  placeholder="Full names and passport numbers"
                  value={values.childrenDetails}
                  onChange={onChange}
                  rows={3}
                  required
                />
              </div>
            )}
            {values.winterSports === 'yes' && (
              <div className="svc-enq__field svc-enq__field--full">
                <label className="svc-enq__label" htmlFor="svc-winterDetails">Winter sports details <span className="svc-enq__req">*</span></label>
                <textarea
                  id="svc-winterDetails"
                  name="winterSportsDetails"
                  className={formTextarea}
                  placeholder="Describe activities"
                  value={values.winterSportsDetails}
                  onChange={onChange}
                  rows={2}
                  required
                />
              </div>
            )}
          </>
        )}

        {kind === 'transfer' && (
          <>
            <input type="text" name="pickup" className={formInput} placeholder="Pickup (airport / hotel) *" value={values.pickup} onChange={onChange} required />
            <input type="text" name="dropoff" className={formInput} placeholder="Drop-off *" value={values.dropoff} onChange={onChange} required />
            <input type="date" name="transferDate" className={formInput} value={values.transferDate} onChange={onChange} required aria-label="Transfer date" />
            <input type="time" name="transferTime" className={formInput} value={values.transferTime} onChange={onChange} aria-label="Transfer time" />
            <input type="text" name="flightNo" className={formInput} placeholder="Flight number (meet & greet)" value={values.flightNo} onChange={onChange} />
            <input type="number" name="passengers" min="1" max="20" className={formInput} placeholder="Passengers *" value={values.passengers} onChange={onChange} required />
            <select name="vehiclePreference" className={formSelect} value={values.vehiclePreference} onChange={onChange}>
              <option value="sedan">Sedan</option>
              <option value="suv">SUV</option>
              <option value="van">Van / minibus</option>
              <option value="luxury">Luxury</option>
            </select>
          </>
        )}

        {kind === 'holiday' && (
          <>
            <input type="text" name="holidayDestination" className={formInput} placeholder="Destination / package interest *" value={values.holidayDestination} onChange={onChange} required />
            <input type="date" name="travelDate" className={formInput} value={values.travelDate} onChange={onChange} required aria-label="Travel date" />
            <input type="number" name="holidayTravellers" min="1" max="30" className={formInput} placeholder="Travellers *" value={values.holidayTravellers} onChange={onChange} required />
            <input type="text" name="roomPref" className={formInput} placeholder="Room preference (optional)" value={values.roomPref} onChange={onChange} />
          </>
        )}
      </div>

      <div className="svc-enq__field svc-enq__field--full" style={{ marginTop: '0.85rem' }}>
        <label className="svc-enq__label" htmlFor="svc-message">
          {kind === 'insurance' ? 'Additional notes (optional)' : <>Message <span className="svc-enq__req">*</span></>}
        </label>
        <textarea
          id="svc-message"
          name="message"
          className={formTextarea}
          placeholder={
            kind === 'insurance'
              ? 'Anything else for the agent / underwriter'
              : 'Special requests, prior refusals, luggage, cover notes…'
          }
          value={values.message}
          onChange={onChange}
          rows={4}
          required={kind !== 'insurance'}
        />
      </div>

      {kind === 'insurance' && (
        <div className="svc-enq__declare" role="group" aria-labelledby="svc-declare-heading">
          <input
            id="svc-declare"
            type="checkbox"
            name="insuranceDeclaration"
            className={`${formCheckbox} svc-enq__declare-check`}
            checked={!!values.insuranceDeclaration}
            onChange={onChange}
            required
          />
          <div>
            <p id="svc-declare-heading" className="svc-enq__label" style={{ marginBottom: 4 }}>
              Declaration <span className="svc-enq__req">*</span>
            </p>
            <label htmlFor="svc-declare" className="svc-enq__declare-text">
              I declare that I have not had any insurance refused, cancelled or withdrawn and that I have not withheld any material information.
              I consent to Sisonke Travels submitting this underwriter application / proposal. This submission is an enquiry only — not a policy.
            </label>
          </div>
        </div>
      )}
      {error && <p style={{ color: '#b00020' }}>{error}</p>}
      <button
        type="submit"
        disabled={status === 'submitting'}
        style={{ marginTop: '0.75rem', background: '#C9A84C', color: '#0A1628', border: 0, padding: '0.65rem 1.25rem', borderRadius: 4, fontWeight: 600, cursor: 'pointer', minHeight: 48 }}
      >
        {status === 'submitting' ? 'Sending…' : kind === 'insurance' ? 'Submit proposal enquiry' : 'Send enquiry'}
      </button>
    </form>
  );
}
