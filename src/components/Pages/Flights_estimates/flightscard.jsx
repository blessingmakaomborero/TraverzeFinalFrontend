import React from 'react';
import { FaPlaneDeparture, FaPlaneArrival, FaClock,
         FaWifi, FaSuitcase, FaChair } from 'react-icons/fa';
import { MdFlightTakeoff } from 'react-icons/md';
import defaultCover from './ashutosh.png';
import './flights-page.css';

/* ── helpers ─────────────────────────────────────────────────── */

/** Extract a 3-letter IATA-style code from a full airport string.
 *  "OR Tambo Intl (JNB)"  →  "JNB"
 *  "Harare"               →  "HRE"  (first 3 letters uppercased)
 */
function iataCode(str = '') {
  const match = str.match(/\(([A-Z]{3})\)/);
  if (match) return match[1];
  return str.replace(/[^a-zA-Z]/g, '').slice(0, 3).toUpperCase() || '---';
}

/** Very rough flight-duration lookup based on common routes in seed data. */
const DURATION_MAP = {
  'HRE-JNB': '1h 50m', 'JNB-HRE': '1h 50m',
  'HRE-DXB': '7h 10m', 'DXB-HRE': '7h 10m',
  'HRE-NBO': '2h 40m', 'NBO-HRE': '2h 40m',
  'JNB-CPT': '2h 10m', 'CPT-JNB': '2h 10m',
  'HRE-VFA': '1h 10m', 'VFA-HRE': '1h 10m',
  'HRE-ZNZ': '3h 30m', 'ZNZ-HRE': '3h 30m',
  'JNB-MRU': '4h 20m', 'MRU-JNB': '4h 20m',
  'NBO-MLE': '5h 45m', 'MLE-NBO': '5h 45m',
};

function duration(fromStr, toStr) {
  const f = iataCode(fromStr);
  const t = iataCode(toStr);
  return DURATION_MAP[`${f}-${t}`] || DURATION_MAP[`${t}-${f}`] || 'On Request';
}

/* ── component ───────────────────────────────────────────────── */
export default function PlaneTicketCard({ flight = {}, onEnquire }) {
  const {
    From      = '',
    To        = '',
    cityA     = '',
    cityB     = '',
    planename = '',
    price     = '',
    planeimg  = null,
  } = flight;

  const fromCode = iataCode(From);
  const toCode   = iataCode(To);
  const dur      = duration(From, To);
  const hasImg   = Boolean(planeimg);

  /* cheapest-fare badge threshold */
  const numPrice = Number(price);
  const isBudget = numPrice > 0 && numPrice < 300;
  const isPopular = numPrice >= 300 && numPrice < 700;

  const handleEnquire = () => {
    if (typeof onEnquire !== 'function') return;
    const formatPlace = (city, code, raw) => {
      if (city && code && code !== '---') return `${city} (${code})`;
      if (raw && /\([A-Z]{3}\)/.test(raw)) return raw;
      if (city) return city;
      if (raw) return raw;
      return code || '';
    };
    const originLabel = formatPlace(cityA, fromCode, From);
    const destLabel = formatPlace(cityB, toCode, To);
    const priceLabel = numPrice > 0 ? `$${numPrice.toLocaleString()} USD` : 'POA';
    onEnquire({
      origin: originLabel,
      destination: destLabel,
      cabinClass: 'Economy',
      notes: [
        `Estimate card request:`,
        `Airline: ${planename || 'TBC'}`,
        `Route: ${fromCode} → ${toCode}${cityA || cityB ? ` (${cityA || '?'} → ${cityB || '?'})` : ''}`,
        `Duration: ${dur}`,
        `Indicative from: ${priceLabel} per person`,
        `Cabin: Economy · Direct`,
      ].join('\n'),
      meta: { planename, fromCode, toCode, dur, price: numPrice, flightId: flight.id },
    });
  };

  return (
    <article className="fpc-wrap" role="article" aria-label={`Flight from ${cityA} to ${cityB}`}>

      {/* ── AIRLINE HEADER ── */}
      <div className="fpc-header">
        <div className="fpc-airline">
          {hasImg ? (
            <img
              className="fpc-airline-logo"
              src={planeimg}
              alt={planename}
              onError={e => { e.currentTarget.src = defaultCover; }}
            />
          ) : (
            <div className="fpc-airline-logo--placeholder" aria-hidden="true">
              <MdFlightTakeoff />
            </div>
          )}
          <div>
            <div className="fpc-airline-name">{planename || 'Airline TBC'}</div>
            <div className="fpc-airline-iata">{fromCode} → {toCode}</div>
          </div>
        </div>

        {isBudget  && <span className="fpc-badge">Best Value</span>}
        {isPopular && <span className="fpc-badge">Popular</span>}
      </div>

      {/* ── ROUTE ── */}
      <div className="fpc-route">
        <div className="fpc-city">
          <div className="fpc-airport-code">{fromCode}</div>
          <div className="fpc-city-name">
            <FaPlaneDeparture style={{ marginRight: 4, color: '#C9A84C', fontSize: '0.7rem' }} />
            {cityA || From}
          </div>
        </div>

        <div className="fpc-route-mid">
          <div className="fpc-route-line">
            <div className="fpc-route-dot" />
            <div className="fpc-route-dashes" />
            <MdFlightTakeoff className="fpc-plane-icon" aria-hidden="true" />
            <div className="fpc-route-dashes" />
            <div className="fpc-route-dot" />
          </div>
          <span className="fpc-direct-label">Direct</span>
        </div>

        <div className="fpc-city fpc-city--right">
          <div className="fpc-airport-code">{toCode}</div>
          <div className="fpc-city-name">
            {cityB || To}
            <FaPlaneArrival style={{ marginLeft: 4, color: '#C9A84C', fontSize: '0.7rem' }} />
          </div>
        </div>
      </div>

      {/* ── DETAIL CHIPS ── */}
      <div className="fpc-details">
        <span className="fpc-detail-chip">
          <FaClock /> {dur}
        </span>
        <span className="fpc-detail-chip">
          <FaSuitcase /> 23 kg included
        </span>
        <span className="fpc-detail-chip">
          <FaChair /> Economy
        </span>
        <span className="fpc-detail-chip">
          <FaWifi /> In-flight Wi-Fi
        </span>
      </div>

      {/* ── PERFORATED DIVIDER ── */}
      <div className="fpc-divider" aria-hidden="true" />

      {/* ── FOOTER: PRICE + CTA ── */}
      <div className="fpc-footer">
        <div>
          <div className="fpc-price-label">From (per person)</div>
          <div className="fpc-price">
            <sup>$</sup>
            {numPrice > 0 ? numPrice.toLocaleString() : 'POA'}
          </div>
          <div className="fpc-price-note">USD · Taxes may apply</div>
        </div>

        <button
          className="fpc-book-btn"
          onClick={handleEnquire}
          aria-label={`Request a quote for ${cityA} to ${cityB}`}
        >
          <MdFlightTakeoff /> Request Quote
        </button>
      </div>

    </article>
  );
}
