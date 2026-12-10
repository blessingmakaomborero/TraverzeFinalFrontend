import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery, gql } from '@apollo/client';
import { BACKEND_URL } from '../../../../customHooks/helper';
import './section3.css';
import fallbackImg from '../../../../assets/destinations/victoria-falls.jpg';

const PACKAGES_QUERY = gql`
  query GetFeaturedPackages {
    packages(pagination: { pageSize: 50 }) {
      data {
        id
        attributes {
          title
          description
          cost
          duration
          meals
          flights
          Slug
          location {
            data { attributes { City } }
          }
          categories {
            data { attributes { Category } }
          }
          preview_image {
            data { attributes { url } }
          }
        }
      }
    }
  }
`;

const PackageCard = ({ pkg }) => {
  const attr = pkg.attributes;
  const imgUrl = attr?.preview_image?.data?.attributes?.url
    ? `${BACKEND_URL}${attr.preview_image.data.attributes.url}`
    : fallbackImg;
  const city = attr?.location?.data?.attributes?.City || 'Africa';
  const cats = attr?.categories?.data?.map(c => c.attributes.Category).join(' · ') || '';

  return (
    <Link to={`/hotels/${attr?.Slug || pkg.id}`} className="pkg-card">
      <div className="pkg-card__img-wrap">
        <img src={imgUrl} alt={attr?.title} onError={e => { e.target.src = fallbackImg; }} />
        <div className="pkg-card__overlay" />
        {cats && <span className="pkg-card__tag">{cats.split(' · ')[0]}</span>}
        <div className="pkg-card__price">
          <span className="pkg-card__price-from">from</span>
          <span className="pkg-card__price-val">${Number(attr?.cost || 0).toLocaleString()}</span>
        </div>
      </div>
      <div className="pkg-card__body">
        <div className="pkg-card__location">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#C9A84C" strokeWidth="2.5">
            <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>
          </svg>
          {city}
        </div>
        <h3 className="pkg-card__title">{attr?.title}</h3>
        <div className="pkg-card__meta">
          {attr?.duration && <span>{attr.duration}</span>}
          {attr?.meals && <span>{attr.meals}</span>}
        </div>
        <div className="pkg-card__footer">
          <span className="pkg-card__cta">View package →</span>
        </div>
      </div>
    </Link>
  );
};

const Section3 = () => {
  const { loading, data, error } = useQuery(PACKAGES_QUERY);
  const packages = (data?.packages?.data || [])
    .filter((pkg) => {
      const cats = pkg.attributes?.categories?.data?.map((c) => c.attributes?.Category) || [];
      return !cats.includes('Travel Insurance');
    })
    .slice(0, 8);

  return (
    <section className="s3" id="featured-packages">
      <div className="s3__inner">
        {/* Header ON TOP — full width, then cards below */}
        <header className="s3__header">
          <div className="s3__header-copy">
            <span className="s3__eyebrow">Featured Experiences</span>
            <h2 className="s3__title">Recommended Holiday Packages</h2>
            <p className="s3__lede">Handpicked journeys from Harare — safaris, islands, and city escapes.</p>
          </div>
          <Link to="/Holiday_Packages" className="s3__see-all">View all</Link>
        </header>

        {loading ? (
          <div className="s3__grid">
            {Array(4).fill(0).map((_, i) => (
              <div key={i} className="s3__skeleton">
                <div className="s3__skeleton-img" />
                <div className="s3__skeleton-body">
                  <div className="s3__skeleton-line s3__skeleton-line--sm" />
                  <div className="s3__skeleton-line" />
                  <div className="s3__skeleton-line s3__skeleton-line--lg" />
                </div>
              </div>
            ))}
          </div>
        ) : error || packages.length === 0 ? (
          <div className="s3__empty">
            <p>No packages available at the moment. Please check back soon.</p>
            <Link to="/enquiry" className="s3__empty-cta">Contact us for a custom package</Link>
          </div>
        ) : (
          <div className="s3__grid">
            {packages.map(pkg => (
              <PackageCard key={pkg.id} pkg={pkg} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
};

export default Section3;
