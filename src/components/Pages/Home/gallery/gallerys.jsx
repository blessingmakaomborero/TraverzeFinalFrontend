import React from 'react';
import { Link } from 'react-router-dom';
import './gallery-luxury.css';

// Use available local assets as destination showcase
import img1 from '../../../../assets/building1.jpg';
import img2 from '../../../../assets/building2.jpg';
import img3 from '../../../../assets/building3.jpg';
import img4 from '../../../../assets/building5.jpg';
import img5 from '../../../../assets/building6.jpg';
import img6 from '../../../../assets/building7.jpg';
import img7 from '../../../../assets/dest-1.jpg';
import img8 from '../../../../assets/s.jpg';

const DESTINATIONS = [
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
  <div className={`gallery-item gallery-item--${span}`}>
    <img src={img} alt={label} loading="lazy" />
    <div className="gallery-item__overlay">
      <span className="gallery-item__label">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
          <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>
        </svg>
        {label}
      </span>
    </div>
  </div>
);

const Gallery = () => (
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
        {DESTINATIONS.map((d, i) => (
          <GalleryItem key={i} {...d} />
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

export default Gallery;
