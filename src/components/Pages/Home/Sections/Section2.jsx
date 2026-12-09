import React from 'react';
import { Link } from 'react-router-dom';
import './section2.css';
import img from '../../../../assets/destinations/cape-town.jpg';

const PILLARS = [
  {
    icon: '✈',
    title: 'Corporate Travel',
    desc: 'Seamless business travel — premium bookings, event logistics, and VIP lounges.',
    link: '/enquiry',
  },
  {
    icon: '◆',
    title: 'Conference Management',
    desc: 'Delegate flights, hotel blocks, transfers, and on-site coordination.',
    link: '/enquiry',
  },
  {
    icon: '◎',
    title: 'Luxury Cruises',
    desc: 'World-class coastlines with curated, all-inclusive cruise packages.',
    link: '/Holiday_Packages',
  },
];

const Section2 = () => (
  <section className="s2" id="why-sisonke">
    <div className="s2__inner">
      {/* 1. Image + badge */}
      <div className="s2__media">
        <img src={img} alt="Table Mountain above the Cape Town waterfront" className="s2__img" />
        <div className="s2__badge" aria-hidden="true">
          <span className="s2__badge-num">20+</span>
          <span className="s2__badge-text">Years of<br />Excellence</span>
        </div>
      </div>

      {/* 2. Heading / copy */}
      <header className="s2__header">
        <span className="s2__eyebrow">Why Sisonke Travels</span>
        <h2 className="s2__title">
          Travel to Any Corner of the World — We Handle Everything
        </h2>
        <p className="s2__intro">
          With over two decades spanning Zimbabwe, Zambia, and beyond, Sisonke Travels
          delivers a white-glove experience that turns every journey into a story.
        </p>
      </header>

      {/* 3. Service cards — full width */}
      <div className="s2__pillars">
        {PILLARS.map((p) => (
          <article key={p.title} className="s2__pillar">
            <div className="s2__pillar-icon" aria-hidden="true">{p.icon}</div>
            <h3 className="s2__pillar-title">{p.title}</h3>
            <p className="s2__pillar-desc">{p.desc}</p>
            <Link to={p.link} className="s2__pillar-link">
              Enquire now →
            </Link>
          </article>
        ))}
      </div>
    </div>
  </section>
);

export default Section2;
