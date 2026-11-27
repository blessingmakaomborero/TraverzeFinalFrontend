import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@apollo/client';
import { SERVICES } from '../../utils/Queries';
import { BACKEND_URL } from '../../customHooks/helper';
import './allservices.css';

import flightIcon from '../../assets/flights.png';
import holidayIcon from '../../assets/holiday.png';
import visaIcon from '../../assets/visa-assistance.png';
import insuranceIcon from '../../assets/travel-insurance.png';
import transferIcon from '../../assets/passport.png';
import conferenceIcon from '../../assets/conference.png';
import cruiseIcon from '../../assets/cruise.png';

const FALLBACK_ICONS = [flightIcon, holidayIcon, visaIcon, insuranceIcon, transferIcon, conferenceIcon, cruiseIcon];

const ServiceCard = ({ service, index }) => {
  const iconUrl = service.attributes?.Icon?.data?.attributes?.url
    ? `${BACKEND_URL}${service.attributes.Icon.data.attributes.url}`
    : FALLBACK_ICONS[index % FALLBACK_ICONS.length];

  const subTitle = service.attributes?.subTitle || '';
  const preview = typeof subTitle === 'string'
    ? subTitle.replace(/[#*[\]]/g, '').substring(0, 90)
    : 'Premium travel service';
  return (
    <Link to={`/servicesingle/${service.attributes?.Slug || service.id}`} className="svc-card">
      <span className="svc-card__num">{String(index + 1).padStart(2, '0')}</span>
      <div className="svc-card__icon-wrap">
        <img src={iconUrl} alt={service.attributes?.title} className="svc-card__icon" />
      </div>
      <h3 className="svc-card__title">{service.attributes?.title}</h3>
      <p className="svc-card__desc">{preview}…</p>
      <span className="svc-card__link">
        Learn more
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
          <path d="M5 12h14M12 5l7 7-7 7"/>
        </svg>
      </span>
    </Link>
  );
};

const SkeletonCard = () => (
  <div className="svc-card svc-card--skeleton">
    <div className="svc-skeleton__icon" />
    <div className="svc-skeleton__line svc-skeleton__line--title" />
    <div className="svc-skeleton__line" />
    <div className="svc-skeleton__line svc-skeleton__line--short" />
  </div>
);

const Allservices = () => {
  const { loading, data, error } = useQuery(SERVICES);
  const services = data?.services?.data || [];

  return (
    <section className="services-section" id="what-we-offer">
      <div className="services-section__inner">
        {/* Header ON TOP */}
        <header className="services-section__header">
          <span className="services-section__eyebrow">What We Offer</span>
          <h2 className="services-section__title">
            World-Class <em>Travel Services</em>
          </h2>
          <p className="services-section__intro">
            For over <strong>20 years</strong>, Sisonke Travels has been the trusted partner
            of travellers across Africa and beyond — visas, safaris, and every detail handled.
          </p>
          <div className="services-section__trust">
            {[
              { icon: '✈', label: '200+ Airlines' },
              { icon: '◎', label: '90+ Destinations' },
              { icon: '★', label: '20 Yrs Experience' },
              { icon: '◆', label: '15,000+ Clients' },
            ].map((t) => (
              <div className="svc-trust-chip" key={t.label}>
                <span className="svc-trust-chip__icon" aria-hidden>{t.icon}</span>
                <span className="svc-trust-chip__label">{t.label}</span>
              </div>
            ))}
          </div>
        </header>

        {/* Cards BELOW — full-width grid */}
        <div className="svc-grid">
          {loading || error
            ? Array(6).fill(0).map((_, i) => <SkeletonCard key={i} />)
            : services.map((service, i) => (
                <ServiceCard key={service.id} service={service} index={i} />
              ))}
        </div>
      </div>
    </section>
  );
};

export default Allservices;
