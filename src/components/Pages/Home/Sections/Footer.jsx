import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import logo from '../../../../assets/sisonke-logo.png';
import './footer-luxury.css';

const OFFICES = [
  {
    country: 'Zimbabwe',
    name: 'Head Office — Harare',
    address: '1 Kenny Close, Avondale, Harare',
    tel: '+263 4 799 792 / 704 855',
    cell: '+263 719 239 230',
    email: 'enquiries@sisonketravels.co.zw',
  },
  {
    country: 'Zambia',
    name: 'Lusaka Office',
    address: 'Thabo Mbeki Road, Lusaka',
    tel: '+260 954 292 468',
    cell: '+260 977/966 759 122',
    email: 'enquiries@sisonketravels.com',
  },
  {
    country: 'Airport',
    name: 'RGM International Airport',
    address: 'Sisonke Airport Lounge, Harare',
    tel: '+263 242 457 550 6',
    cell: '',
    email: 'enquiries@sisonketravels.co.zw',
  },
];

const QUICK_LINKS = [
  { label: 'Home', to: '/' },
  { label: 'Holiday Packages', to: '/Holiday_Packages' },
  { label: 'Flight Estimates', to: '/flights' },
  { label: 'Travel Updates', to: '/Travel_updates' },
  { label: 'About Us', to: '/about' },
  { label: 'Contact', to: '/enquiry' },
];

const SERVICES = [
  { label: 'Flight Bookings', to: '/servicesingle/flight-bookings' },
  { label: 'Holiday Packages', to: '/servicesingle/holiday-packages' },
  { label: 'Visa Assistance', to: '/servicesingle/visa-assistance' },
  { label: 'Travel Insurance', to: '/servicesingle/travel-insurance' },
  { label: 'Airport Transfers', to: '/servicesingle/airport-transfers' },
  { label: 'Conference Travel', to: '/enquiry' },
  { label: 'Luxury Cruises', to: '/Holiday_Packages' },
];

const Footer = () => {
  const [email, setEmail] = useState('');
  const [subStatus, setSubStatus] = useState('');

  const handleSub = (e) => {
    e.preventDefault();
    if (email && email.includes('@')) {
      setSubStatus('success');
      setEmail('');
    }
  };

  return (
    <footer className="lux-footer">
      <div className="lux-footer__top-bar" />

      <div className="lux-footer__main">
        <div className="container">
          <div className="lux-footer__grid">
            {/* Brand column */}
            <div className="lux-footer__brand">
              <img src={logo} alt="Sisonke Travels" className="lux-footer__logo" />
              <p className="lux-footer__brand-desc">
                Sisonke Travels crafts exceptional shared travel experiences within Zimbabwe,
                Africa and the world — unique holiday packages that immerse you in captivating destinations.
              </p>
              <div className="lux-footer__socials">
                <a href="https://www.instagram.com/sisonketravels/" target="_blank" rel="noreferrer" aria-label="Instagram" className="lux-footer__social">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <rect x="2" y="2" width="20" height="20" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/>
                  </svg>
                </a>
                <a href="https://www.facebook.com/SisonkeTravels/" target="_blank" rel="noreferrer" aria-label="Facebook" className="lux-footer__social">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/>
                  </svg>
                </a>
                <a href="https://twitter.com/SisonkeTravels/" target="_blank" rel="noreferrer" aria-label="Twitter" className="lux-footer__social">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <path d="M23 3a10.9 10.9 0 0 1-3.14 1.53 4.48 4.48 0 0 0-7.86 3v1A10.66 10.66 0 0 1 3 4s-4 9 5 13a11.64 11.64 0 0 1-7 2c9 5 20 0 20-11.5a4.5 4.5 0 0 0-.08-.83A7.72 7.72 0 0 0 23 3z"/>
                  </svg>
                </a>
                <a href="https://wa.me/263719239230" target="_blank" rel="noreferrer" aria-label="WhatsApp" className="lux-footer__social">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>
                  </svg>
                </a>
              </div>
            </div>

            {/* Quick Links */}
            <div className="lux-footer__col">
              <h4 className="lux-footer__col-title">Quick Links</h4>
              <ul className="lux-footer__list">
                {QUICK_LINKS.map((l, i) => (
                  <li key={i}><Link to={l.to} className="lux-footer__list-link">{l.label}</Link></li>
                ))}
              </ul>
            </div>

            {/* Services */}
            <div className="lux-footer__col">
              <h4 className="lux-footer__col-title">Our Services</h4>
              <ul className="lux-footer__list">
                {SERVICES.map((s) => (
                  <li key={s.to}>
                    <Link to={s.to} className="lux-footer__list-link">→ {s.label}</Link>
                  </li>
                ))}
              </ul>
            </div>

            {/* Newsletter */}
            <div className="lux-footer__col">
              <h4 className="lux-footer__col-title">Stay Inspired</h4>
              <p className="lux-footer__newsletter-desc">
                Subscribe for exclusive travel deals, destination guides, and insider tips.
              </p>
              <form className="lux-footer__newsletter" onSubmit={handleSub}>
                <input
                  type="email"
                  placeholder="Your email address"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  required
                  className="lux-footer__newsletter-input"
                />
                <button type="submit" className="lux-footer__newsletter-btn" aria-label="Subscribe">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>
                  </svg>
                </button>
              </form>
              {subStatus === 'success' && (
                <p className="lux-footer__newsletter-success">Thank you! You're subscribed. ✓</p>
              )}

              {/* Contact highlights */}
              <div className="lux-footer__contact-strip">
                <a href="tel:+2634799792" className="lux-footer__contact-item">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 13 19.79 19.79 0 0 1 1.61 4.37 2 2 0 0 1 3.59 2.18h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l.8-.8a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 21.5 17z"/>
                  </svg>
                  +263 4 799 792
                </a>
                <a href="mailto:enquiries@sisonketravels.co.zw" className="lux-footer__contact-item">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/>
                  </svg>
                  enquiries@sisonketravels.co.zw
                </a>
              </div>
            </div>
          </div>

          {/* Offices */}
          <div className="lux-footer__offices">
            {OFFICES.map((o, i) => (
              <div key={i} className="lux-footer__office">
                <span className="lux-footer__office-country">{o.country}</span>
                <h5 className="lux-footer__office-name">{o.name}</h5>
                <p>{o.address}</p>
                {o.tel && <p>T: {o.tel}</p>}
                {o.cell && <p>M: {o.cell}</p>}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="lux-footer__bottom">
        <div className="container">
          <p>© {new Date().getFullYear()} Sisonke Travels. All rights reserved.</p>
          <p>
            <Link to="/">Privacy Policy</Link>
            <span>·</span>
            <Link to="/">Terms & Conditions</Link>
            <span>·</span>
            <Link to="/">IATA Accredited</Link>
          </p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
