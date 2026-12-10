import React, { useEffect, useState } from 'react';
import { useParams, useSearchParams, Link, Navigate } from 'react-router-dom';
import { useQuery } from '@apollo/client';
import ReactMarkdown from 'react-markdown';
import { PropagateLoader } from 'react-spinners';
import { css } from '@emotion/react';
import Navbar from '../../../navbar/Navbar copy';
import Footer from '../../Home/Sections/Footer';
import { navlinks } from '../../../../data/travigodata';
import { BACKEND_URL } from '../../../../customHooks/helper';
import { PACKAGE, PACKAGE_BY_SLUG, ALL_PACKAGES } from '../../../../utils/Queries';
import Card from '../../../card/Card';
import { isNumericId } from '../../../../utils/slugParam';
import BookingWizard from '../../../forms/enquiry';
import './package-detail.css';

import {
  FaMapMarkerAlt, FaClock, FaUsers, FaPlane, FaUtensils,
  FaCheckCircle, FaChevronRight, FaChevronLeft,
  FaTimes, FaExpand, FaShieldAlt, FaPhoneAlt,
  FaCalendarAlt, FaTag,
} from 'react-icons/fa';
import { MdHotel, MdOutlineExplore } from 'react-icons/md';

const loaderCss = css`display:block;margin:0 auto;`;
const CONSULTANT_PHONE = '+263 719 239 230';

const isBlank = (value) => {
  const text = String(value || '').trim();
  return !text || /^n\/?a$/i.test(text);
};

/** Keep "2 People Sharing" as written. Only add "people" when the value is a bare count. */
const groupLabel = (value) => {
  const text = String(value || '').trim();
  if (isBlank(text)) return '';
  if (/people|person|traveller|per\b|group|sharing/i.test(text)) return text;
  return `${text} people`;
};

/* ── static tab config ── */
const cityOf = (pkg) => pkg?.attributes?.location?.data?.attributes?.City || '';
const categoriesOf = (pkg) =>
  (pkg?.attributes?.categories?.data || []).map((c) => c.attributes?.Category).filter(Boolean);

/** Same destination first, then the same holiday type. Insurance stays with insurance. */
function pickRelated(all, current) {
  const currentCats = new Set(categoriesOf(current));
  const insurancePage = currentCats.has('Travel Insurance');
  const city = cityOf(current);
  const slug = current?.attributes?.Slug || '';

  return (all || [])
    .filter((pkg) => String(pkg.id) !== String(current.id) && pkg.attributes?.Slug !== slug)
    .map((pkg) => {
      const cats = categoriesOf(pkg);
      if (!insurancePage && cats.includes('Travel Insurance')) return null;
      if (insurancePage && !cats.includes('Travel Insurance')) return null;
      let score = 0;
      if (city && cityOf(pkg) === city) score += 4;
      if (cats.some((name) => currentCats.has(name))) score += 2;
      return { pkg, score };
    })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score || (Number(a.pkg.attributes.cost) || 0) - (Number(b.pkg.attributes.cost) || 0))
    .slice(0, 4)
    .map((item) => item.pkg);
}

function relatedLead(city, related) {
  const place = (city || '').split(',')[0].trim();
  const sameCity = related.filter((pkg) => city && cityOf(pkg) === city).length;
  if (place && sameCity === related.length) return `More trips in ${place}.`;
  if (place && sameCity) return `More trips in ${place}, and other holidays from the catalogue.`;
  return 'More holidays from the catalogue.';
}

const TABS = [
  { key: 'activities', label: 'Activities',  icon: <MdOutlineExplore /> },
  { key: 'itinerary',  label: 'Itinerary',   icon: <FaCalendarAlt />   },
  { key: 'includes',   label: "What's Included", icon: <FaCheckCircle /> },
  { key: 'excludes',   label: 'Exclusions',  icon: <FaTimes />         },
];

export default function Holiday_package() {
  const { slug: param } = useParams();
  const [searchParams] = useSearchParams();
  const asId = isNumericId(param);
  const byId = useQuery(PACKAGE, { variables: { id: param }, skip: !asId, errorPolicy: 'all' });
  const bySlug = useQuery(PACKAGE_BY_SLUG, { variables: { slug: param }, skip: asId || !param, errorPolicy: 'all' });
  const catalogue = useQuery(ALL_PACKAGES, { errorPolicy: 'all' });

  const loading = asId ? byId.loading : bySlug.loading;
  const error = asId ? byId.error : bySlug.error;
  const idNode = byId.data?.package?.data;
  const slugNode = bySlug.data?.packages?.data?.[0];
  const node = asId ? idNode : slugNode;

  const [lightboxIdx,  setLightboxIdx]  = useState(null);
  const [activeTab,    setActiveTab]    = useState('activities');
  const [showBooking,  setShowBooking]  = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
    setLightboxIdx(null);
    setActiveTab('activities');
    setShowBooking(false);
  }, [param]);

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

  const travellerCount = Number(searchParams.get('travellers'));
  const depart = searchParams.get('depart') || '';
  const initialTrip = {
    adults: travellerCount >= 1 && travellerCount <= 10 ? String(travellerCount) : '',
    travelDate: /^\d{4}-\d{2}-\d{2}$/.test(depart) ? depart : '',
  };
  const group = groupLabel(PeopleSharing);
  const route = isBlank(flights) ? '' : flights;
  const board = isBlank(meals) ? '' : meals;

  const images     = preview_images?.data ?? [];
  const city       = location?.data?.attributes?.City ?? '';
  const related    = pickRelated(catalogue.data?.packages?.data, node);
  const tripQuery = new URLSearchParams();
  if (initialTrip.adults) tripQuery.set('travellers', initialTrip.adults);
  if (initialTrip.travelDate) tripQuery.set('depart', initialTrip.travelDate);
  const tripSearch = tripQuery.toString();
  const singlePreview = pkg.preview_image?.data?.attributes?.url ?? null;
  const heroImg    = images[0]?.attributes?.url ?? singlePreview ?? null;
  const displayImages = images.length
    ? images.slice(0, 5)
    : (singlePreview ? [{ attributes: { url: singlePreview } }] : []);
  const extraCount    = Math.max(0, images.length - 5);

  /**
   * Strapi rich text often arrives as one item per line (or with • / <br>).
   * Markdown collapses a single newline into a space, so a list must be
   * real "- item" lines before it reaches ReactMarkdown.
   */
  const toMarkdown = (text = '', { asList = false } = {}) => {
    const raw = String(text || '')
      .replace(/\r\n/g, '\n')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/p>\s*<p[^>]*>/gi, '\n')
      .replace(/<\/?p[^>]*>/gi, '')
      .replace(/<\/li>\s*<li[^>]*>/gi, '\n')
      .replace(/<\/?(ul|ol|li)[^>]*>/gi, '')
      .trim();
    if (!raw) return '';

    const lines = raw.split('\n').map((line) => line.trim()).filter(Boolean);
    const stripMarker = (line) =>
      line.replace(/^(?:[-*+]|\d+[.)]|[•·–—])\s+/, '').replace(/^[•·–—]\s*/, '');
    const marked = lines.filter((line) => /^(?:[-*+]|\d+[.)]|[•·–—])\s+/.test(line)).length;
    const listLike = asList || marked > 0 || (lines.length > 1 && lines.every((line) => line.length <= 160));

    if (lines.length > 1 && listLike) {
      return lines.map((line) => `- ${stripMarker(line)}`).join('\n');
    }
    return lines.join('\n\n');
  };

  const tabContent = {
    activities: toMarkdown(activities, { asList: true }),
    itinerary:  toMarkdown(itinerary, { asList: true }),
    includes:   toMarkdown(includes, { asList: true }),
    excludes:   toMarkdown(excludes, { asList: true }),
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
            {board     && <span className="pd-hero__tag"><FaUtensils style={{ marginRight: 4 }} />{board}</span>}
          </div>

          <h1 className="pd-hero__title">{title}</h1>

          <div className="pd-hero__meta">
            {group && (
              <span className="pd-hero__meta-item"><FaUsers />{group}</span>
            )}
            {route && (
              <span className="pd-hero__meta-item"><FaPlane />Flights {route}</span>
            )}
            {city && (
              <span className="pd-hero__meta-item"><FaMapMarkerAlt />{city}</span>
            )}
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
            {board        && <HighlightChip icon={<FaUtensils />}   value={board}         label="Meals"       />}
            {group        && <HighlightChip icon={<FaUsers />}      value={group}         label="Group Size"  />}
            {route        && <HighlightChip icon={<FaPlane />}      value={route}         label="Flights"     />}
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
                {board        && <li><FaCheckCircle />{board}</li>}
                {route        && <li><FaCheckCircle />Flights {route}</li>}
                {group        && <li><FaCheckCircle />{group}</li>}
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
                  <span>Call us: {CONSULTANT_PHONE}</span>
                </div>
              </div>
            </div>
          </div>
        </aside>
      </div>

      {related.length > 0 && (
        <section className="pd-related" aria-labelledby="related-packages-title">
          <h2 className="pd-section__title" id="related-packages-title">
            <MdOutlineExplore /> Related packages
          </h2>
          <p className="pd-related__lead">{relatedLead(city, related)}</p>
          <div className="pd-related__grid">
            {related.map((item) => {
              const a = item.attributes || {};
              const imageUrl = a.preview_image?.data?.attributes?.url
                || a.preview_images?.data?.[0]?.attributes?.url;
              return (
                <Card
                  key={item.id}
                  search={tripSearch}
                  info={{
                    id: item.id,
                    slug: a.Slug || '',
                    title: a.title || '',
                    Category: categoriesOf(item)[0] || '',
                    imageSource: imageUrl ? `${BACKEND_URL}${imageUrl}` : undefined,
                    City: cityOf(item) || 'Africa',
                    meals: a.meals || '',
                    flights: a.flights || '',
                    PeopleSharing: a.PeopleSharing || '',
                    duration: a.duration || '',
                    cost: a.cost ?? 0,
                  }}
                  showInfo={{ cost: true }}
                />
              );
            })}
          </div>
        </section>
      )}

      {/* ── BOOKING MODAL ── */}
      {showBooking && (
        <BookingWizard
          packageTitle={title}
          packageCost={cost}
          packageDuration={duration}
          packageId={node.id}
          onClose={() => setShowBooking(false)}
          initialTrip={initialTrip}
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
