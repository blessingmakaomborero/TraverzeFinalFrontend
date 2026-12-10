import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@apollo/client';
import { PropagateLoader } from 'react-spinners';
import Navbar from '../../navbar/Navbar copy';
import Footer from '../Home/Sections/Footer';
import Year from '../Home/Sections/year';
import PlaneTicketCard from './flightscard';
import FlightEnquiryForm from '../../forms/FlightEnquiryForm';
import { FLIGHTS } from '../../../utils/Queries';
import { BACKEND_URL } from '../../../customHooks/helper';
import { navlinks } from '../../../data/travigodata';
import './flights-page.css';

/* ── icons (react-icons, already in package.json) ── */
import { FaPlaneDeparture, FaMapMarkerAlt,
         FaShieldAlt, FaHeadset, FaStar, FaCheckCircle,
         FaAward, FaGlobe, FaUsers, FaArrowDown } from 'react-icons/fa';
import { MdFlightTakeoff, MdSupportAgent, MdVerifiedUser } from 'react-icons/md';

/* ── static data ─────────────────────────────────────────────── */
const WHY_ITEMS = [
  { icon: <FaShieldAlt />,   title: 'Fully Bonded & Insured',   text: 'Every booking is protected. Travel with complete peace of mind knowing your investment is secure.' },
  { icon: <FaHeadset />,     title: '24 / 7 Expert Support',    text: 'Our travel specialists are reachable around the clock — before, during, and after your journey.' },
  { icon: <FaAward />,       title: '20 Years of Excellence',   text: 'Two decades crafting seamless journeys for thousands of satisfied travellers across the globe.' },
  { icon: <FaGlobe />,       title: 'Global Airline Network',   text: 'Access to hundreds of airlines and exclusive negotiated fares unavailable on public booking sites.' },
  { icon: <MdVerifiedUser />,title: 'Best Price Guarantee',     text: 'We match or beat any comparable quote — and if we can\'t, we\'ll tell you honestly.' },
];

const TESTIMONIALS = [
  { name: 'Sarah M.',   loc: 'Harare, Zimbabwe',   rating: 5, text: '"Sisonke Travels booked our entire family trip to Dubai flawlessly. The attention to detail and speed of response was outstanding."' },
  { name: 'James K.',   loc: 'Johannesburg, SA',   rating: 5, text: '"I\'ve used many travel agents over the years — none come close to the personalised service I received here."' },
  { name: 'Priya N.',   loc: 'Nairobi, Kenya',     rating: 5, text: '"Got a business-class deal to London that was $300 cheaper than anything online. Exceptional team, highly recommended."' },
  { name: 'Thomas B.',  loc: 'Cape Town, SA',       rating: 5, text: '"Booked a last-minute Maldives honeymoon. They sorted everything within 24 hours. Absolute professionals."' },
];

const STATS = [
  { icon: <FaUsers />,       num: '15,000+', label: 'Happy Travellers'   },
  { icon: <MdFlightTakeoff />,num: '200+',   label: 'Airlines Worldwide' },
  { icon: <FaMapMarkerAlt />,num: '90+',     label: 'Destinations'       },
  { icon: <FaStar />,        num: '20 yrs',  label: 'Industry Experience'},
];

/* ═══════════════════════════════════════════════════════════════ */
const routeText = (flight) => {
  const a = flight?.attributes || {};
  return [a.cityA, a.cityB, a.From, a.To].filter(Boolean).join(' ').toLowerCase();
};

const matchesRoute = (flight, from, to) => {
  const hay = routeText(flight);
  const origin = (from || '').trim().toLowerCase();
  const dest = (to || '').trim().toLowerCase();
  const originOk = !origin || hay.includes(origin);
  const destOk = !dest || hay.includes(dest);
  return originOk && destOk;
};

const Flights_booking = () => {
  const [searchParams] = useSearchParams();
  const fromQuery = searchParams.get('from') || '';
  const toQuery = searchParams.get('to') || '';
  const formRef  = useRef(null);
  const cardsRef = useRef(null);
  const [enquiryPrefill, setEnquiryPrefill] = useState(null);

  const scrollToForm  = () => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const scrollToCards = () => cardsRef.current?.scrollIntoView({ behavior: 'smooth' });

  /** Hero / empty CTA — scroll only. Cards pass route/airline/price for prefill. */
  const handleEnquire = useCallback((payload) => {
    if (payload && typeof payload === 'object') {
      setEnquiryPrefill({
        key: `${Date.now()}-${payload.meta?.flightId || payload.destination || 'x'}`,
        origin: payload.origin,
        destination: payload.destination,
        cabinClass: payload.cabinClass || 'Economy',
        notes: payload.notes || '',
      });
    }
    // Defer scroll so React can paint the form with new values
    requestAnimationFrame(() => {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setTimeout(() => {
        document.getElementById('fe-destination')?.focus?.();
      }, 450);
    });
  }, []);

  const { loading, data, error } = useQuery(FLIGHTS);

  useEffect(() => {
    if (!fromQuery && !toQuery) return;
    setEnquiryPrefill({
      key: `search-${fromQuery}-${toQuery}`,
      origin: fromQuery,
      destination: toQuery,
      cabinClass: 'Economy',
      notes: '',
    });
  }, [fromQuery, toQuery]);

  /* ── loading ── */
  if (loading) return (
    <div className="fp-page">
      <Navbar navlinks={navlinks} />
      <div className="fp-loader">
        <PropagateLoader color="#C9A84C" size={16} />
        <p>Loading flight schedules…</p>
      </div>
      <Footer /><Year />
    </div>
  );

  if (error) console.error('FLIGHTS query error:', error);

  const allFlights = data?.flights?.data ?? [];
  const routeActive = Boolean(fromQuery.trim() || toQuery.trim());
  const flights = routeActive
    ? allFlights.filter((flight) => matchesRoute(flight, fromQuery, toQuery))
    : allFlights;
  const routeLabel = [fromQuery, toQuery].filter(Boolean).join(' to ');

  return (
    <div className="fp-page">
      <Navbar navlinks={navlinks} />

      {/* ── HERO ── */}
      <HeroSection onEnquire={handleEnquire} onViewFlights={scrollToCards} />

      {/* ── STATS BAR ── */}
      <StatsBar />

      {/* ── WHY CHOOSE US ── */}
      <WhySection />

      {/* ── FLIGHT CARDS ── */}
      <div ref={cardsRef}>
        <FlightsSection
          flights={flights}
          loadError={Boolean(error)}
          onEnquire={handleEnquire}
          routeLabel={routeActive ? routeLabel : ''}
        />
      </div>

      {/* ── ENQUIRY FORM ── */}
      <div ref={formRef} id="flight-enquiry-anchor">
        <EnquirySection prefill={enquiryPrefill} />
      </div>

      {/* ── TESTIMONIALS ── */}
      <TestimonialsSection />

      <Footer /><Year />
    </div>
  );
};

/* ── SUB-COMPONENTS ─────────────────────────────────────────── */

function HeroSection({ onEnquire, onViewFlights }) {
  return (
    <section className="fp-hero">
      <div className="fp-hero__bg" />
      <div className="fp-hero__overlay" />
      <div className="fp-hero__content">
        <div className="fp-hero__eyebrow">
          <FaPlaneDeparture /> Est. 2004 &nbsp;·&nbsp; 20 Years of Excellence
        </div>
        <h1 className="fp-hero__title">
          Fly Further.<br /><span>Pay Less.</span><br />Live More.
        </h1>
        <p className="fp-hero__subtitle">
          From Harare to Hong Kong, business class to budget — our specialists
          source exclusive fares, manage every detail, and ensure every flight
          exceeds your expectations.
        </p>
        <div className="fp-hero__cta-group">
          <button className="fp-hero__cta-primary" onClick={onEnquire}>
            <MdFlightTakeoff /> Request a Quote
          </button>
          <button className="fp-hero__cta-secondary" onClick={onViewFlights}>
            <FaArrowDown /> View Weekly Estimates
          </button>
        </div>
      </div>
    </section>
  );
}

function StatsBar() {
  return (
    <div className="fp-stats">
      <div className="fp-stats__inner">
        {STATS.map(s => (
          <div className="fp-stats__item" key={s.label}>
            <div className="fp-stats__icon">{s.icon}</div>
            <div>
              <div className="fp-stats__num">{s.num}</div>
              <div className="fp-stats__label">{s.label}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function WhySection() {
  return (
    <div className="fp-why">
      <div className="fp-why__inner">
        {WHY_ITEMS.map(w => (
          <div className="fp-why__card" key={w.title}>
            <div className="fp-why__icon-wrap">{w.icon}</div>
            <div className="fp-why__title">{w.title}</div>
            <p className="fp-why__text">{w.text}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function FlightsSection({ flights, loadError, onEnquire, routeLabel = '' }) {
  return (
    <section className="fp-section">
      <div className="fp-section-title">Weekly <span>Flight Estimates</span></div>
      <p className="fp-section-sub">
        {routeLabel
          ? <>Showing estimates for {routeLabel}. <Link to="/flights">See all routes</Link></>
          : 'Indicative fares updated weekly from our preferred airline partners. Contact us for today\'s best available price — we almost always beat what you see here.'}
      </p>

      <div className="fp-cards-grid">
        {loadError ? (
          <div className="fp-empty-state">
            <FaPlaneDeparture style={{ fontSize: '2.5rem', color: '#C9A84C', marginBottom: 16 }} />
            <p className="fp-empty-state__title">Unable to load flight estimates</p>
            <p style={{ maxWidth: 420, margin: '0 auto 24px' }}>
              The weekly fares did not load. Send an enquiry and a specialist will quote the route.
            </p>
            <button className="fp-hero__cta-primary" onClick={onEnquire}>
              <MdSupportAgent /> Contact Our Team
            </button>
          </div>
        ) : flights.length === 0 ? (
          <div className="fp-empty-state">
            <FaPlaneDeparture style={{ fontSize: '2.5rem', color: '#C9A84C', marginBottom: 16 }} />
            <p style={{ fontSize: '1.05rem', fontWeight: 600, color: '#0A1628', marginBottom: 8 }}>
              {routeLabel ? `No posted estimate for ${routeLabel}` : 'No estimates posted this week'}
            </p>
            <p style={{ maxWidth: 380, margin: '0 auto 24px' }}>
              {routeLabel
                ? 'Ask the desk for this route. The other weekly estimates are still listed from the flights page.'
                : 'Our fares change daily. Submit an enquiry and a specialist will send you a personalised quote within the hour.'}
            </p>
            {routeLabel && (
              <p style={{ marginBottom: 16 }}>
                <Link to="/flights">See all estimates</Link>
              </p>
            )}
            <button className="fp-hero__cta-primary" onClick={onEnquire}>
              <MdSupportAgent /> Get a Custom Quote
            </button>
          </div>
        ) : (
          flights.map(flight => {
            const a = flight.attributes;
            const imgUrl = a.planeImg?.data?.attributes?.url
              ? `${BACKEND_URL}${a.planeImg.data.attributes.url}`
              : null;
            return (
              <PlaneTicketCard
                key={flight.id}
                flight={{
                  id:        flight.id,
                  From:      a.From      ?? '',
                  To:        a.To        ?? '',
                  cityA:     a.cityA     ?? '',
                  cityB:     a.cityB     ?? '',
                  planename: a.planename ?? '',
                  price:     a.price     ?? '',
                  planeimg:  imgUrl,
                }}
                onEnquire={onEnquire}
              />
            );
          })
        )}
      </div>
    </section>
  );
}

function EnquirySection({ prefill }) {
  return (
    <div className="fp-enquiry-section">
      <div className="fp-enquiry-inner">
        {/* left copy */}
        <div className="fp-enquiry-left">
          <div className="fp-enquiry-eyebrow">
            <MdSupportAgent /> Speak to a Specialist
          </div>
          <h2 className="fp-enquiry-title">
            Your Perfect Flight,<br /><span>Curated for You</span>
          </h2>
          <p className="fp-enquiry-text">
            Share your journey details and a Sisonke Travels flight consultant will
            search fares and send a quotation. Enquiry is not a ticket — no
            payment is taken until you accept a quote.
          </p>
          <ul className="fp-enquiry-promises">
            <li><FaCheckCircle /> Unique FLT reference on submit</li>
            <li><FaCheckCircle /> Enquire ≠ ticket · no immediate payment</li>
            <li><FaCheckCircle /> Agent-managed search &amp; quotation</li>
            <li><FaCheckCircle /> One-way, round-trip, or multi-city</li>
            <li><FaCheckCircle /> Dedicated Harare consultant</li>
          </ul>
        </div>
        <div>
          <FlightEnquiryForm prefill={prefill} />
        </div>
      </div>
    </div>
  );
}

function TestimonialsSection() {
  return (
    <section className="fp-testimonials" aria-labelledby="fp-stories-title">
      <div className="fp-testimonials__inner">
        <div className="fp-section-title" id="fp-stories-title">What Our <span>Clients Say</span></div>
        <p className="fp-section-sub">
          Short stories from people who booked flights with Sisonke Travels.
        </p>
        <p className="a11y-note" style={{ margin: '0 auto 1.25rem', textAlign: 'center' }}>
          Lived-experience note: these quotes are client stories about travel support.
          They are not medical or disability advice. Your trip may be different.
        </p>
        <div className="fp-testimonials__grid">
          {TESTIMONIALS.slice(0, 3).map(t => (
            <article className="fp-testimonial-card" key={t.name}>
              <div className="fp-testimonial-stars" aria-label={`${t.rating} out of 5 stars`}>
                {Array.from({ length: t.rating }).map((_, i) => <FaStar key={i} aria-hidden="true" />)}
              </div>
              <p className="fp-testimonial-text">{t.text}</p>
              <div className="fp-testimonial-author">
                <div className="fp-testimonial-avatar" aria-hidden="true">{t.name[0]}</div>
                <div>
                  <div className="fp-testimonial-name">{t.name}</div>
                  <div className="fp-testimonial-loc">{t.loc}</div>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

export default Flights_booking;
