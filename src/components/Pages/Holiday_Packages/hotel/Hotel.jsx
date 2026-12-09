import React, { useState } from 'react';
import { useParams, Link, Navigate } from 'react-router-dom';
import { useQuery } from '@apollo/client';
import ReactMarkdown from 'react-markdown';
import { PropagateLoader } from 'react-spinners';
import { css } from '@emotion/react';
import Navbar from '../../../navbar/Navbar copy';
import Footer from '../../Home/Sections/Footer';
import { navlinks } from '../../../../data/travigodata';
import { BACKEND_URL } from '../../../../customHooks/helper';
import { PACKAGE, PACKAGE_BY_SLUG } from '../../../../utils/Queries';
import { isNumericId } from '../../../../utils/slugParam';
import BookingWizard from '../../../forms/enquiry';
import './package-detail.css';

import {
  FaMapMarkerAlt, FaClock, FaUsers, FaPlane, FaUtensils,
  FaCheckCircle, FaChevronRight, FaChevronLeft,
  FaTimes, FaExpand, FaShieldAlt, FaPhoneAlt, FaStar,
  FaCalendarAlt, FaTag,
} from 'react-icons/fa';
import { MdHotel, MdOutlineExplore } from 'react-icons/md';

const loaderCss = css`display:block;margin:0 auto;`;

/* ── static tab config ── */
const TABS = [
  { key: 'activities', label: 'Activities',  icon: <MdOutlineExplore /> },
  { key: 'itinerary',  label: 'Itinerary',   icon: <FaCalendarAlt />   },
  { key: 'includes',   label: "What's Included", icon: <FaCheckCircle /> },
  { key: 'excludes',   label: 'Exclusions',  icon: <FaTimes />         },
];

export default function Holiday_package() {
  const { slug: param } = useParams();
  const asId = isNumericId(param);
  const byId = useQuery(PACKAGE, { variables: { id: param }, skip: !asId, errorPolicy: 'all' });
  const bySlug = useQuery(PACKAGE_BY_SLUG, { variables: { slug: param }, skip: asId || !param, errorPolicy: 'all' });

  const loading = asId ? byId.loading : bySlug.loading;
  const error = asId ? byId.error : bySlug.error;
  const idNode = byId.data?.package?.data;
  const slugNode = bySlug.data?.packages?.data?.[0];
  const node = asId ? idNode : slugNode;

  const [lightboxIdx,  setLightboxIdx]  = useState(null);
  const [activeTab,    setActiveTab]    = useState('activities');
  const [showBooking,  setShowBooking]  = useState(false);

  /* ── loading ── */
  if (loading) return (
    <div className="pd-page">
      <Navbar navlinks={navlinks} />
      <div className="pd-loader">
        <PropagateLoader color="#C9A84C" css={loaderCss} size={16} />
        <p>Loading package details…</p>
      </div>
      <Footer />
    </div>
  );

  if (asId && node?.attributes?.Slug) {
    return <Navigate to={`/hotels/${node.attributes.Slug}`} replace />;
  }

  if (!node?.attributes) {
    if (error) console.error(error);
    return (
      <div className="pd-page">
        <Navbar navlinks={navlinks} />
        <div className="pd-loader">
          <p>Unable to load this package. Please try again later.</p>
          <Link to="/Holiday_Packages" style={{ marginTop: 12, display: 'inline-flex' }}>Back to packages</Link>
        </div>
        <Footer />
      </div>
    );
  }

  const pkg = node.attributes ?? {};
  const {
    title = '', description = '', includes = '', excludes = '',
    itinerary = '', activities = '', duration = '', cost = 0,
    meals = '', flights = '', PeopleSharing = '',
    preview_images, location,
  } = pkg;

  const images     = preview_images?.data ?? [];
  const city       = location?.data?.attributes?.City ?? '';
  const singlePreview = pkg.preview_image?.data?.attributes?.url ?? null;
  const heroImg    = images[0]?.attributes?.url ?? singlePreview ?? null;
  const displayImages = images.length
    ? images.slice(0, 5)
    : (singlePreview ? [{ attributes: { url: singlePreview } }] : []);
  const extraCount    = Math.max(0, images.length - 5);

  /**
   * Strapi stores richtext as plain text using • bullet chars.
   * ReactMarkdown needs proper markdown list syntax (- item).
   * This converts every line starting with • into a markdown list item,
   * preserving headings, blank lines, and any lines already in md format.
   */
  const toMarkdown = (text = '') =>
    String(text || '')
      .split('\n')
      .map(line => {
        const trimmed = line.trim();
        // already a markdown list item — leave alone
        if (/^[-*+]\s/.test(trimmed)) return line;
        // bullet char variants: •, ·, –, —
        if (/^[•·–—]\s*/.test(trimmed)) return `- ${trimmed.replace(/^[•·–—]\s*/, '')}`;
        return line;
      })
      .join('\n');

  const tabContent = {
    activities: toMarkdown(activities),
    itinerary:  toMarkdown(itinerary),
    includes:   toMarkdown(includes),
    excludes:   toMarkdown(excludes),
  };

  /* ── lightbox helpers ── */
  const openLight  = i  => setLightboxIdx(i);
  const closeLight = () => setLightboxIdx(null);
  const prevImg = () => setLightboxIdx(i => (i === 0 ? images.length - 1 : i - 1));
  const nextImg = () => setLightboxIdx(i => (i === images.length - 1 ? 0 : i + 1));

  return (
    <div className="pd-page">
      <Navbar navlinks={navlinks} />

      {/* ── HERO ── */}
      <section className="pd-hero">
        {heroImg && (
          <div
            className="pd-hero__img"
            style={{ backgroundImage: `url(${BACKEND_URL}${heroImg})` }}
          />
        )}
        <div className="pd-hero__overlay" />
        <div className="pd-hero__content">
          <nav className="pd-hero__breadcrumb" aria-label="breadcrumb">
            <Link to="/">Home</Link>
            <span><FaChevronRight style={{ fontSize: '0.6rem' }} /></span>
            <Link to="/Holiday_Packages">Packages</Link>
            <span><FaChevronRight style={{ fontSize: '0.6rem' }} /></span>
            <span style={{ color: 'rgba(255,255,255,0.75)' }}>{title}</span>
          </nav>

          <div className="pd-hero__tags">
            {duration  && <span className="pd-hero__tag"><FaClock style={{ marginRight: 4 }} />{duration}</span>}
            {city      && <span className="pd-hero__tag"><FaMapMarkerAlt style={{ marginRight: 4 }} />{city}</span>}
            {meals     && <span className="pd-hero__tag"><FaUtensils style={{ marginRight: 4 }} />{meals}</span>}
          </div>

          <h1 className="pd-hero__title">{title}</h1>

          <div className="pd-hero__meta">
            {PeopleSharing && (
              <span className="pd-hero__meta-item"><FaUsers />{PeopleSharing} people</span>
            )}
            {flights && (
              <span className="pd-hero__meta-item"><FaPlane />{flights}</span>
            )}
            {city && (
              <span className="pd-hero__meta-item"><FaMapMarkerAlt />{city}</span>
            )}
            <span className="pd-hero__meta-item">
              <FaStar style={{ color: '#C9A84C' }} />
              <FaStar style={{ color: '#C9A84C' }} />
              <FaStar style={{ color: '#C9A84C' }} />
              <FaStar style={{ color: '#C9A84C' }} />
              <FaStar style={{ color: '#C9A84C' }} />
              &nbsp;5-Star Package
            </span>
          </div>
        </div>
      </section>

      {/* ── BODY ── */}
      <div className="pd-body">
        <div className="pd-main">

          {/* GALLERY */}
          {images.length > 0 && (
            <div className="pd-gallery">
              <div className="pd-gallery__grid">
                {displayImages.map(({ attributes }, idx) => {
                  const isLast = idx === 4 && extraCount > 0;
                  return (
                    <div
                      key={idx}
                      className={`pd-gallery__item${isLast ? ' pd-gallery__item--more' : ''}`}
                      onClick={() => openLight(idx)}
                      role="button"
                      tabIndex={0}
                      aria-label={`View image ${idx + 1}`}
                      onKeyDown={e => e.key === 'Enter' && openLight(idx)}
                    >
                      <img src={`${BACKEND_URL}${attributes.url}`} alt={`${title} ${idx + 1}`} />
                      {isLast && (
                        <div className="pd-gallery__more-overlay">
                          <FaExpand />
                          <span>+{extraCount} more</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* QUICK HIGHLIGHTS */}
          <div className="pd-highlights">
            {duration     && <HighlightChip icon={<FaClock />}     value={duration}      label="Duration"    />}
            {city         && <HighlightChip icon={<FaMapMarkerAlt />} value={city}        label="Destination" />}
            {meals        && <HighlightChip icon={<FaUtensils />}   value={meals}         label="Meals"       />}
            {PeopleSharing&& <HighlightChip icon={<FaUsers />}      value={PeopleSharing} label="Group Size"  />}
            {flights      && <HighlightChip icon={<FaPlane />}      value={flights}       label="Flights"     />}
            <HighlightChip   icon={<FaTag />}                       value={`$${Number(cost).toLocaleString()}`} label="From (pp)" />
          </div>

          {/* DESCRIPTION */}
          {description && (
            <div className="pd-section">
              <h2 className="pd-section__title"><MdOutlineExplore /> About This Package</h2>
              <div className="pd-tab-content">
                <ReactMarkdown>{toMarkdown(description)}</ReactMarkdown>
              </div>
            </div>
          )}

          {/* TABS */}
          <div className="pd-section">
            <div className="pd-tabs" role="tablist">
              {TABS.map(t => (
                <button
                  key={t.key}
                  role="tab"
                  aria-selected={activeTab === t.key}
                  className={`pd-tab${activeTab === t.key ? ' pd-tab--active' : ''}`}
                  onClick={() => setActiveTab(t.key)}
                >
                  {t.icon}&nbsp;&nbsp;{t.label}
                </button>
              ))}
            </div>
            <div className="pd-tab-content" role="tabpanel">
              <ReactMarkdown>{tabContent[activeTab] || '_No information available._'}</ReactMarkdown>
            </div>
          </div>

        </div>

        {/* ── SIDEBAR ── */}
        <aside className="pd-sidebar">
          <div className="pd-price-card">
            <div className="pd-price-card__header">
              <div className="pd-price-card__from">Price from (per person)</div>
              <div className="pd-price-card__amount">
                <sup>$</sup>{Number(cost).toLocaleString()}
              </div>
              <div className="pd-price-card__per">USD · All taxes included</div>
            </div>
            <div className="pd-price-card__body">
              <ul className="pd-price-card__perks">
                {duration     && <li><FaCheckCircle />{duration} package</li>}
                {meals        && <li><FaCheckCircle />{meals}</li>}
                {flights      && <li><FaCheckCircle />{flights}</li>}
                {PeopleSharing&& <li><FaCheckCircle />Up to {PeopleSharing} people</li>}
                <li><FaShieldAlt />Fully bonded & protected</li>
                <li><FaCheckCircle />No hidden fees</li>
              </ul>

              <button className="pd-book-btn" onClick={() => setShowBooking(true)}>
                <MdHotel /> Book This Package
              </button>

              <div className="pd-price-card__trust">
                <FaShieldAlt /> Secure booking &nbsp;·&nbsp; Free cancellation enquiry
              </div>

              <hr className="pd-price-card__divider" />

              <div className="pd-contact-strip">
                <FaPhoneAlt />
                <div>
                  <strong>Need help choosing?</strong><br />
                  <span>Call us: +263 77 123 4567</span>
                </div>
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* ── BOOKING MODAL ── */}
      {showBooking && (
        <BookingWizard
          packageTitle={title}
          packageCost={cost}
          packageDuration={duration}
          packageId={node.id}
          onClose={() => setShowBooking(false)}
        />
      )}

      {/* ── LIGHTBOX ── */}
      {lightboxIdx !== null && images.length > 0 && (
        <div
          className="pd-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label="Image lightbox"
          onClick={closeLight}
        >
          <button className="pd-lightbox__close" aria-label="Close" onClick={closeLight}>
            <FaTimes />
          </button>
          <button className="pd-lightbox__prev" aria-label="Previous" onClick={e => { e.stopPropagation(); prevImg(); }}>
            <FaChevronLeft />
          </button>
          <img
            className="pd-lightbox__img"
            src={`${BACKEND_URL}${images[lightboxIdx]?.attributes?.url}`}
            alt={`${title} gallery ${lightboxIdx + 1}`}
            onClick={e => e.stopPropagation()}
          />
          <button className="pd-lightbox__next" aria-label="Next" onClick={e => { e.stopPropagation(); nextImg(); }}>
            <FaChevronRight />
          </button>
          <div className="pd-lightbox__counter">{lightboxIdx + 1} / {images.length}</div>
        </div>
      )}

      <Footer />
    </div>
  );
}

/* ── helper ── */
function HighlightChip({ icon, value, label }) {
  return (
    <div className="pd-highlight-chip">
      <div className="pd-highlight-chip__icon">{icon}</div>
      <div className="pd-highlight-chip__value">{value}</div>
      <div className="pd-highlight-chip__label">{label}</div>
    </div>
  );
}
