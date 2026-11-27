import React from 'react';
import { useLocation } from 'react-router-dom';
import './HeadTitle.css';

const PAGE_META = {
  '/flights':          { label: 'Flight Services', title: 'Flights & Enquiries' },
  '/Holiday_Packages': { label: 'Travel Experiences', title: 'Holiday Packages' },
  '/Travel_updates':   { label: 'Latest News', title: 'Travel Updates' },
  '/About':            { label: 'Our Story', title: 'About Sisonke Travels' },
  '/about':            { label: 'Our Story', title: 'About Sisonke Travels' },
  '/enquiry':          { label: 'Get In Touch', title: 'Contact Us' },
};

const HeadTitle = () => {
  const { pathname } = useLocation();
  const base = '/' + pathname.split('/')[1];
  const meta = PAGE_META[base] || PAGE_META[pathname] || { label: 'Sisonke Travels', title: 'Page' };

  return (
    <section className="page-banner">
      <div className="page-banner__overlay" />
      <div className="page-banner__content">
        <span className="page-banner__label">{meta.label}</span>
        <h1 className="page-banner__title">{meta.title}</h1>
        <div className="page-banner__divider" />
      </div>
    </section>
  );
};

export default HeadTitle;
