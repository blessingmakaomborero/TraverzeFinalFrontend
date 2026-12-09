import React, { useEffect, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { useQuery } from '@apollo/client';
import Navbar from '../navbar/Navbar copy';
import { navlinks } from '../../data/travigodata';
import Footer from '../Pages/Home/Sections/Footer';
import Year from '../Pages/Home/Sections/year';
import { BACKEND_URL } from '../../customHooks/helper';
import { SERVICE, SERVICE_BY_SLUG } from '../../utils/Queries';
import { isNumericId } from '../../utils/slugParam';
import ServiceEnquiryForm from './ServiceEnquiryForm';
import FlightEnquiryForm from '../forms/FlightEnquiryForm';
import InsuranceCmsPlans from './InsuranceCmsPlans';
import './servicesingle.css';
import fallbackImg from '../../assets/destinations/maldives.jpg';

const isFlightService = (title = '') => /flight/i.test(title);
const isHolidayService = (title = '', slug = '') => /holiday|package/i.test(`${title} ${slug}`);
const isInsuranceService = (title = '', slug = '') => /insurance/i.test(`${title} ${slug}`);

function hashWantsEnquire() {
  if (typeof window === 'undefined') return false;
  return window.location.hash === '#ss-enquire';
}

const RELATED = [
  { to: '/Holiday_Packages', label: 'Holiday Packages' },
  { to: '/flights', label: 'Flight Estimates' },
  { to: '/enquiry', label: 'General Enquiry' },
  { to: '/About', label: 'About Sisonke Travels' },
];

const SingleService = () => {
  const { slug: param } = useParams();
  const asId = isNumericId(param);
  const byId = useQuery(SERVICE, { variables: { id: param }, skip: !asId });
  const bySlug = useQuery(SERVICE_BY_SLUG, { variables: { slug: param }, skip: asId || !param });

  const [showCustomEnquire, setShowCustomEnquire] = useState(hashWantsEnquire);

  const loading = asId ? byId.loading : bySlug.loading;
  const error = asId ? byId.error : bySlug.error;
  const idNode = byId.data?.service?.data;
  const slugNode = bySlug.data?.services?.data?.[0];
  const node = asId ? idNode : slugNode;

  const attrs = node?.attributes || {};
  const title = attrs.title || 'Sisonke Travels Service';
  const holiday = isHolidayService(title, attrs.Slug);

  useEffect(() => {
    if (!holiday) return undefined;
    const onHash = () => {
      if (hashWantsEnquire()) setShowCustomEnquire(true);
    };
    onHash();
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [holiday]);

  if (loading) {
    return (
      <main className="ss-page">
        <Navbar navlinks={navlinks} />
        <div className="ss-state">Loading service…</div>
        <Footer />
        <Year />
      </main>
    );
  }

  if (asId && node?.attributes?.Slug) {
    return <Navigate to={`/servicesingle/${node.attributes.Slug}`} replace />;
  }

  if (error || !node?.attributes) {
    return (
      <main className="ss-page">
        <Navbar navlinks={navlinks} />
        <div className="ss-state">
          <p>Unable to load this service.</p>
          <Link to="/enquiry" className="ss-btn ss-btn--primary">Contact Sisonke Travels</Link>
        </div>
        <Footer />
        <Year />
      </main>
    );
  }

  const subTitle = attrs.subTitle || '';
  const info = attrs.info || '';
  const imageUrl =
    attrs.image?.data?.attributes?.url ||
    attrs.Icon?.data?.attributes?.url ||
    null;
  const heroSrc = imageUrl ? `${BACKEND_URL}${imageUrl}` : fallbackImg;
  const insurance = isInsuranceService(title, attrs.Slug);

  const openCustomEnquire = () => {
    setShowCustomEnquire(true);
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}#ss-enquire`);
    }
    requestAnimationFrame(() => {
      document.getElementById('ss-enquire')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  return (
    <main className="ss-page">
      <Navbar navlinks={navlinks} />

      <section className="ss-hero" aria-labelledby="ss-title">
        <div className="ss-hero__inner">
          <Link to="/" className="ss-back">← Back to home</Link>
          <span className="ss-eyebrow">Our Services</span>
          <h1 id="ss-title" className="ss-title">{title}</h1>
          {subTitle ? <p className="ss-lede">{subTitle}</p> : null}
          <div className="ss-hero__actions">
            {holiday ? (
              <>
                <Link to="/Holiday_Packages" className="ss-btn ss-btn--primary">
                  Browse packages
                </Link>
                <button type="button" className="ss-btn ss-btn--ghost" onClick={openCustomEnquire}>
                  Custom / tailor-made
                </button>
              </>
            ) : (
              <>
                <a href="#ss-enquire" className="ss-btn ss-btn--primary">
                  {insurance ? 'Start proposal' : 'Enquire'}
                </a>
                {insurance ? (
                  <a href="#ss-ins-plans" className="ss-btn ss-btn--ghost">
                    View plans
                  </a>
                ) : isFlightService(title) ? (
                  <Link to="/flights" className="ss-btn ss-btn--ghost">
                    Flight estimates
                  </Link>
                ) : (
                  <Link to="/enquiry" className="ss-btn ss-btn--ghost">
                    General enquiry
                  </Link>
                )}
              </>
            )}
          </div>
        </div>
      </section>

      <section className="ss-body">
        <div className="ss-body__inner">
          <div className="ss-main">
            <div className="ss-media">
              <img
                src={heroSrc}
                alt={title}
                onError={(e) => { e.currentTarget.src = fallbackImg; }}
              />
            </div>

            {info ? (
              <div className="ss-copy">
                <h2 className="ss-copy__heading">About this service</h2>
                <p>{info}</p>
              </div>
            ) : null}

            {insurance ? <InsuranceCmsPlans /> : null}

            <div id="ss-enquire" className="ss-enquire-anchor">
              {holiday && !showCustomEnquire ? (
                <div className="ss-custom-teaser">
                  <h2 className="ss-copy__heading">Custom / tailor-made</h2>
                  <p>
                    Ready-made packages with book &amp; pay live in the catalog.
                    Use a custom request only when you need something outside those itineraries.
                  </p>
                  <div className="ss-custom-teaser__actions">
                    <Link to="/Holiday_Packages" className="ss-btn ss-btn--primary">
                      Browse packages
                    </Link>
                    <button type="button" className="ss-btn ss-btn--ghost" onClick={openCustomEnquire}>
                      Request custom package
                    </button>
                  </div>
                </div>
              ) : isFlightService(title) ? (
                <FlightEnquiryForm defaultDestination="" />
              ) : (
                <ServiceEnquiryForm
                  serviceId={node.id}
                  serviceTitle={title}
                  serviceSlug={attrs.Slug || param}
                />
              )}
            </div>
          </div>

          <aside className="ss-aside">
            <div className="ss-aside__card">
              <h3 className="ss-aside__title">Need help now?</h3>
              <p className="ss-aside__text">
                Speak with a Sisonke consultant in Harare for quotes, visas, and bookings.
              </p>
              <a href="tel:+2634799792" className="ss-btn ss-btn--primary ss-btn--block">
                Call +263 4 799 792
              </a>
              <Link to="/enquiry" className="ss-btn ss-btn--ghost ss-btn--block">
                Contact form
              </Link>
            </div>
            <div className="ss-aside__card">
              <h3 className="ss-aside__title">Explore more</h3>
              <ul className="ss-aside__links">
                {RELATED.map((r) => (
                  <li key={r.to}>
                    <Link to={r.to}>{r.label}</Link>
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        </div>
      </section>

      <Footer />
      <Year />
    </main>
  );
};

export default SingleService;
