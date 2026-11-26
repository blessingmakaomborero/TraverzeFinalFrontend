import React from 'react';
import Navbar from '../../navbar/Navbar copy';
import Footer from '../Home/Sections/Footer';
import Year from '../Home/Sections/year';
import AllBlog from './Blog/AllBlog';
import { navlinks } from '../../../data/travigodata';
import './Blog/blog-luxury.css';

import { FaNewspaper } from 'react-icons/fa';

const Travel_updates = () => {
  return (
    <div className="bl-page">
      <Navbar navlinks={navlinks} />

      {/* ── HERO ── */}
      <section className="bl-hero">
        <div className="bl-hero__overlay" />
        <div className="bl-hero__content">
          <div className="bl-hero__eyebrow">
            <FaNewspaper /> Travel Insights &amp; Updates
          </div>
          <h1 className="bl-hero__title">
            The World Is Waiting.<br />
            <span>Stay Inspired.</span>
          </h1>
          <p className="bl-hero__sub">
            Destination guides, travel tips, honeymoon inspiration, safari insights
            and luxury travel news — curated by the Sisonke Travels team.
          </p>
        </div>
      </section>

      {/* ── ARTICLES ── */}
      <AllBlog />

      <Footer />
      <Year />
    </div>
  );
};

export default Travel_updates;
