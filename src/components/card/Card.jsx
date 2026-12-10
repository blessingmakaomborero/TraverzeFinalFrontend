import React from 'react';
import { Link } from 'react-router-dom';
import { IoMdAirplane } from 'react-icons/io';
import { IoLocationSharp } from 'react-icons/io5';
import { FaUtensils, FaUsers } from 'react-icons/fa';
import { BsClockFill } from 'react-icons/bs';
import fallbackImg from '../../assets/destinations/victoria-falls.jpg';
import styles from './Card.module.scss';

const Card = ({ info = {}, showInfo = { cost: true }, secondClass, search = '' }) => {
  const {
    id,
    slug,
    title        = 'Holiday Package',
    imageSource  = fallbackImg,
    City         = 'Africa',
    Category     = '',
    meals        = '',
    flights      = '',
    duration     = '',
    cost         = 0,
    PeopleSharing = '',
  } = info;
  const pathKey = slug || id;

  /* guard against "undefinedundefined" strings from broken template literals */
  const safeSrc =
    imageSource &&
    !imageSource.includes('undefined') &&
    imageSource !== 'null'
      ? imageSource
      : fallbackImg;

  const formatCost = (c) => {
    const n = Number(c);
    if (!n || n <= 0) return null;
    if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
    if (n >= 1_000)     return `$${(n / 1_000).toFixed(0)}k`;
    return `$${n.toLocaleString()}`;
  };

  const formattedCost = formatCost(cost);

  return (
    <Link
      to={pathKey ? `/hotels/${pathKey}${search ? `?${search}` : ''}` : '#'}
      className={`${styles.card_container} ${secondClass || ''}`}
      style={{ textDecoration: 'none' }}
      aria-label={`View ${title} package`}
    >
      {/* ── IMAGE ── */}
      <div className={styles.image_container}>
        <img
          src={safeSrc}
          alt={title}
          loading="lazy"
          onError={e => { e.currentTarget.src = fallbackImg; }}
        />

        {/* title overlay at bottom of image */}
        <div className={styles.image_buy_btn}>
          <span>{title}</span>
        </div>

        {/* category badge top-right */}
        {Category && (
          <span style={{
            position: 'absolute', top: '12px', right: '12px', zIndex: 2,
            background: 'rgba(201,168,76,0.92)', color: '#0A1628',
            fontFamily: 'Lato, sans-serif', fontSize: '0.62rem',
            fontWeight: 700, letterSpacing: '0.09em', textTransform: 'uppercase',
            padding: '3px 9px', borderRadius: '4px',
            backdropFilter: 'blur(4px)',
          }}>
            {Category}
          </span>
        )}
      </div>

      {/* ── BODY ── */}
      <div className={styles.card_body}>

        {/* location */}
        <div className={styles.location_row}>
          <IoLocationSharp style={{ color: '#C9A84C', fontSize: '0.85rem', flexShrink: 0 }} />
          <span>{City}</span>
        </div>

        {/* title */}
        <h3>{title}</h3>

        {/* group size */}
        {PeopleSharing && PeopleSharing !== 'undefined' && (
          <p className={styles.people}>
            <FaUsers style={{ color: '#C9A84C', marginRight: 5, fontSize: '0.8rem' }} />
            {PeopleSharing}
          </p>
        )}

        {/* chips */}
        <div className={styles.info}>
          {duration && duration !== 'undefined' && (
            <span className={styles.chip}>
              <BsClockFill />{duration}
            </span>
          )}
          {meals && meals !== 'undefined' && (
            <span className={styles.chip}>
              <FaUtensils />{meals}
            </span>
          )}
          {flights && flights !== 'undefined' && (
            <span className={styles.chip}>
              <IoMdAirplane />
              {flights.length > 28 ? `${flights.substring(0, 28)}…` : flights}
            </span>
          )}
        </div>

        {/* footer: price + CTA */}
        <div className={styles.card_buy}>
          {showInfo.cost && formattedCost ? (
            <div className={styles.price_block}>
              <span className={styles.price_label}>from</span>
              <h2>{formattedCost}</h2>
            </div>
          ) : <span />}

          <div className={styles.card_btn}>
            <span>View →</span>
          </div>
        </div>

      </div>
    </Link>
  );
};

export default Card;
