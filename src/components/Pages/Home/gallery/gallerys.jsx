import React from 'react';
import { Link } from 'react-router-dom';
import { gql, useQuery } from '@apollo/client';
import { BACKEND_URL } from '../../../../customHooks/helper';
import './gallery-luxury.css';

// Use available local assets as destination showcase
import img1 from '../../../../assets/destinations/victoria-falls.jpg';
import img2 from '../../../../assets/destinations/cape-town.jpg';
import img3 from '../../../../assets/destinations/zanzibar.jpg';
import img4 from '../../../../assets/destinations/dubai.jpg';
import img5 from '../../../../assets/destinations/masai-mara.jpg';
import img6 from '../../../../assets/destinations/maldives.jpg';
import img7 from '../../../../assets/destinations/mauritius.jpg';
import img8 from '../../../../assets/destinations/bali.jpg';

const DESTINATIONS_QUERY = gql`
  query HomeDestinations {
    destinations(sort: ["order:asc", "id:asc"], pagination: { pageSize: 24 }) {
      data {
        id
        attributes {
          label
          span
          image {
            data {
              attributes { url }
            }
          }
        }
      }
    }
  }
`;

const photoUrl = (url) => {
  if (!url) return '';
  if (url.startsWith('http')) return url;
  return `${BACKEND_URL}${url}`;
};

const fromStrapi = (data) => (data?.destinations?.data || [])
  .map((item) => {
    const attrs = item.attributes || {};
    const url = photoUrl(attrs.image?.data?.attributes?.url);
    if (!url || !attrs.label) return null;
    const span = ['wide', 'tall', 'normal'].includes(attrs.span) ? attrs.span : 'normal';
    return { img: url, label: attrs.label, span };
  })
  .filter(Boolean);

const FALLBACK = [
  { img: img1, label: 'Victoria Falls, Zimbabwe', span: 'wide' },
  { img: img2, label: 'Cape Town, South Africa', span: 'tall' },
  { img: img3, label: 'Zanzibar, Tanzania', span: 'normal' },
  { img: img4, label: 'Dubai, UAE', span: 'normal' },
  { img: img5, label: 'Masai Mara, Kenya', span: 'wide' },
  { img: img6, label: 'Maldives', span: 'normal' },
  { img: img7, label: 'Mauritius', span: 'tall' },
  { img: img8, label: 'Bali, Indonesia', span: 'normal' },
];

const GalleryItem = ({ img, label, span }) => (
  <Link
    className={`gallery-item gallery-item--${span}`}
    to={`/Holiday_Packages?destination=${encodeURIComponent(label)}`}
    aria-label={`Holiday packages for ${label}`}
  >
    <img src={img} alt={label} loading="lazy" />
    <div className="gallery-item__overlay">
      <span className="gallery-item__label">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
          <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>
        </svg>
        {label}
      </span>
    </div>
  </Link>
);

const Gallery = () => {
  const { data } = useQuery(DESTINATIONS_QUERY, { fetchPolicy: 'cache-and-network' });
  const live = fromStrapi(data);
  const tiles = live.length ? live : FALLBACK;

  return (
  <section className="gallery-section">
    <div className="container">
      <div className="gallery-section__header">
        <span className="section-label">Our Destinations</span>
        <h2 className="section-title" style={{ color: '#0A1628' }}>
          Dream Destinations Await
        </h2>
        <hr className="section-divider" />
      </div>

      <div className="gallery-masonry">
        {tiles.map((d, i) => (
          <GalleryItem key={`${d.label}-${i}`} {...d} />
        ))}
      </div>

      <div className="gallery-section__cta">
        <Link to="/Holiday_Packages" className="btn-gold">
          Explore All Destinations
        </Link>
      </div>
    </div>
  </section>
  );
};

export default Gallery;
