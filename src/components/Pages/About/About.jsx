import React from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../../navbar/Navbar copy';
import Footer from '../Home/Sections/Footer';
import Year from '../Home/Sections/year';
import { navlinks } from '../../../data/travigodata';
import './about-luxury.css';
import storyImg from '../../../assets/destinations/masai-mara.jpg';

import {
  FaAward, FaUsers, FaGlobe, FaStar, FaShieldAlt,
  FaHeadset, FaHandshake, FaLeaf, FaRegLightbulb,
  FaChevronRight, FaPhoneAlt, FaEnvelope,
} from 'react-icons/fa';
import { MdFlightTakeoff, MdVerifiedUser, MdGroups } from 'react-icons/md';

/* ── static data ── */
const STATS = [
  { icon: <FaUsers />,        num: '15,000+', label: 'Happy Travellers'    },
  { icon: <MdFlightTakeoff />,num: '200+',    label: 'Airlines Worldwide'  },
  { icon: <FaGlobe />,        num: '90+',     label: 'Destinations'        },
  { icon: <FaAward />,        num: '20 yrs',  label: 'Industry Experience' },
];

const VALUES = [
  { icon: '🤝', title: 'Reliable',       text: 'You can count on us to deliver exactly what we promise, every single time.'              },
  { icon: '🎓', title: 'Professional',   text: 'Every consultant is trained, certified and passionate about exceptional travel.'        },
  { icon: '⚡', title: 'Responsive',     text: 'We respond within 60 minutes — because your time and plans matter to us.'              },
  { icon: '🔄', title: 'Flexible',       text: 'Travel plans change. We adapt, reschedule and find solutions without stress.'          },
  { icon: '💎', title: 'Excellence',     text: 'We hold every supplier and partner to the same high standard we hold ourselves.'       },
  { icon: '🌍', title: 'Pan-African',    text: 'Proudly African — connecting our continent to the world with pride and expertise.'    },
];

const WHY_ITEMS = [
  { icon: <FaShieldAlt />,    title: 'Fully Bonded & Insured',  text: 'Every booking is fully protected. Travel with complete financial security.'        },
  { icon: <FaHeadset />,      title: '24 / 7 Expert Support',   text: 'Our team is reachable around the clock — before, during, and after your journey.' },
  { icon: <MdVerifiedUser />, title: 'Best Price Guarantee',    text: 'We match or beat any comparable quote — and tell you honestly when we can\'t.'   },
  { icon: <FaHandshake />,    title: 'No Hidden Fees',          text: 'Transparent pricing always. What you see is exactly what you pay.'                 },
  { icon: <MdGroups />,       title: 'Group Specialists',       text: 'From family holidays to corporate retreats — we manage every logistic.'           },
  { icon: <FaRegLightbulb />, title: 'Tailor-Made Itineraries', text: 'No cookie-cutter tours. Every journey is designed around you.'                    },
];

const MILESTONES = [
  { year: '2003', title: 'Founded in Harare',              text: 'Sisonke Travels opens its doors with a vision to redefine African travel.' },
  { year: '2007', title: 'Expanded to Zambia',             text: 'Opened our Lusaka office, bringing our service to a second country.'            },
  { year: '2010', title: 'IATA Accreditation',             text: 'Received full IATA accreditation — a mark of global industry trust.'            },
  { year: '2015', title: '5,000 Clients Served',           text: 'Milestone reached — 5,000 satisfied travellers and growing.'                    },
  { year: '2018', title: 'Best Travel Agency Award',       text: 'Recognised as Zimbabwe\'s best travel management company.'                      },
  { year: '2023', title: '20 Years of Excellence',         text: 'Celebrated two decades of connecting Africa to the world.'                      },
];

export default function About() {
  return (
    <div className="ab-page">
      <Navbar navlinks={navlinks} />

      {/* ── HERO ── */}
      <section className="ab-hero">
        <div className="ab-hero__overlay" />
        <div className="ab-hero__content">
          <div className="ab-hero__eyebrow">
            <FaAward /> Est. 2003 &nbsp;·&nbsp; 20 Years of Excellence
          </div>
          <h1 className="ab-hero__title">
            Sisonke Travels
          </h1>
          <p className="ab-hero__sub">
            Sisonke Travels is a shining beacon of exceptional shared travel experiences within
            Zimbabwe, Africa and the world. Our essence is crafting and delivering unique holiday
            packages that immerse our valued clients into the heart of captivating destinations.
          </p>
        </div>
      </section>

      {/* ── STATS BAR ── */}
      <div className="ab-stats">
        <div className="ab-stats__inner">
          {STATS.map(s => (
            <div className="ab-stat" key={s.label}>
              <div className="ab-stat__icon">{s.icon}</div>
              <div>
                <div className="ab-stat__num">{s.num}</div>
                <div className="ab-stat__label">{s.label}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ── OUR STORY ── */}
      <div style={{ background: 'var(--ab-white)' }}>
        <div className="ab-section">
          <div className="ab-eyebrow"><MdFlightTakeoff /> Our essence</div>
          <h2 className="ab-section-title">Shared travel, <span>crafted with care</span></h2>
          <div className="ab-story">
            <div className="ab-story__text">
              <p>
                Sisonke Travels is a shining beacon of exceptional shared travel experiences within
                Zimbabwe, Africa and the world. Our essence is crafting and delivering unique holiday
                packages that immerse our valued clients into the heart of captivating destinations.
              </p>
              <p>
                From Harare we design leisure, luxury and corporate journeys across Africa and beyond —
                with consultants who listen, itineraries that feel personal, and support before,
                during and after you travel.
              </p>
              <p>
                So you can trust that when you travel with us, we won't just be there for your
                first adventure — we'll be there every step of every journey.
              </p>
              <div style={{ display:'flex', gap:14, flexWrap:'wrap', marginTop:24 }}>
                <Link to="/Holiday_Packages" style={{
                  display:'inline-flex', alignItems:'center', gap:7,
                  background:'linear-gradient(135deg,#0A1628,#1E3460)',
                  color:'#fff', fontWeight:700, fontSize:'.9rem',
                  padding:'12px 24px', borderRadius:50, textDecoration:'none',
                  boxShadow:'0 4px 16px rgba(10,22,40,.25)',
                }}>
                  Browse Packages <FaChevronRight style={{ fontSize:'.7rem' }} />
                </Link>
                <Link to="/enquiry" style={{
                  display:'inline-flex', alignItems:'center', gap:7,
                  background:'transparent', color:'#0A1628', fontWeight:600, fontSize:'.9rem',
                  padding:'12px 24px', borderRadius:50, textDecoration:'none',
                  border:'1.5px solid rgba(10,22,40,.18)',
                }}>
                  Contact Us
                </Link>
              </div>
            </div>
            <div className="ab-story__img-wrap">
              <img
                src={storyImg}
                alt="Elephants crossing the bush on a safari"
              />
              <div className="ab-story__badge">
                <div className="ab-story__badge-num">20</div>
                <div className="ab-story__badge-label">Years of<br />Excellence</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── VISION & MISSION ── */}
      <div style={{ background:'var(--ab-off)' }}>
        <div className="ab-section">
          <div className="ab-eyebrow"><FaStar /> Our Foundation</div>
          <h2 className="ab-section-title">Vision &amp; <span>Mission</span></h2>
          <p className="ab-section-sub">
            Everything we do is guided by a clear purpose and an unwavering commitment
            to the travellers who trust us.
          </p>
          <div className="ab-vm-grid">
            <div className="ab-vm-card">
              <div className="ab-vm-card__icon">🎯</div>
              <div className="ab-vm-card__title">Our Vision</div>
              <p className="ab-vm-card__text">
                To be the preferred travel service provider in Africa, with branches across
                the continent — connecting every corner of Africa to the world with
                unmatched expertise, care and integrity.
              </p>
            </div>
            <div className="ab-vm-card">
              <div className="ab-vm-card__icon">🚀</div>
              <div className="ab-vm-card__title">Our Mission</div>
              <p className="ab-vm-card__text">
                To provide unique, tailor-made and quality travel solutions to all stakeholders.
                We ensure that every service provided by our business partners is value for
                money and quality — every time, without exception.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* ── VALUES ── */}
      <div style={{ background:'var(--ab-navy)' }}>
        <div className="ab-section">
          <div className="ab-eyebrow" style={{ background:'rgba(201,168,76,.15)', borderColor:'rgba(201,168,76,.3)' }}>
            <FaLeaf /> Our Values
          </div>
          <h2 className="ab-section-title ab-section-title--white">
            What We <span>Stand For</span>
          </h2>
          <p className="ab-section-sub ab-section-sub--white">
            These aren't slogans on a wall — they are the principles every Sisonke Travels
            team member lives by every single day.
          </p>
          <div className="ab-values-grid">
            {VALUES.map(v => (
              <div className="ab-value-card" key={v.title}>
                <div className="ab-value-card__icon">{v.icon}</div>
                <div className="ab-value-card__title">{v.title}</div>
                <p className="ab-value-card__text">{v.text}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── WHY CHOOSE US ── */}
      <div style={{ background:'var(--ab-white)' }}>
        <div className="ab-section">
          <div className="ab-eyebrow"><FaAward /> Why Sisonke Travels</div>
          <h2 className="ab-section-title">Why Travellers <span>Choose Us</span></h2>
          <p className="ab-section-sub">
            Over 15,000 clients have trusted Sisonke Travels. Here's why they keep coming back.
          </p>
          <div className="ab-why-grid">
            {WHY_ITEMS.map(w => (
              <div className="ab-why-card" key={w.title}>
                <div className="ab-why-card__icon">{w.icon}</div>
                <div className="ab-why-card__title">{w.title}</div>
                <p className="ab-why-card__text">{w.text}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── MILESTONES ── */}
      <div style={{ background:'var(--ab-off)' }}>
        <div className="ab-section">
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:64, alignItems:'start' }}>
            <div>
              <div className="ab-eyebrow"><FaAward /> Our Journey</div>
              <h2 className="ab-section-title">20 Years of <span>Milestones</span></h2>
              <p className="ab-section-sub">
                From a single office in Harare to a continental travel powerhouse —
                every step has been driven by our passion for exceptional travel.
              </p>
            </div>
            <div className="ab-timeline">
              {MILESTONES.map(m => (
                <div className="ab-timeline-item" key={m.year}>
                  <div className="ab-timeline-item__year">{m.year}</div>
                  <div className="ab-timeline-item__title">{m.title}</div>
                  <p className="ab-timeline-item__text">{m.text}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ── CTA ── */}
      <div className="ab-cta">
        <div className="ab-cta__inner">
          <h2 className="ab-cta__title">
            Ready to Start Your <span>Next Adventure?</span>
          </h2>
          <p className="ab-cta__sub">
            Our consultants are standing by. Tell us your dream destination and
            we'll handle everything — flights, accommodation, transfers and more.
          </p>
          <div className="ab-cta__btns">
            <Link to="/Holiday_Packages" className="ab-cta__btn-primary">
              <MdFlightTakeoff /> Browse Packages
            </Link>
            <Link to="/enquiry" className="ab-cta__btn-secondary">
              <FaEnvelope /> Send an Enquiry
            </Link>
          </div>
          <div style={{ marginTop:28, display:'flex', justifyContent:'center', gap:28, flexWrap:'wrap' }}>
            <a href="tel:+263719239230" style={{ display:'flex', alignItems:'center', gap:8, color:'rgba(255,255,255,.60)', fontSize:'.85rem', textDecoration:'none' }}>
              <FaPhoneAlt style={{ color:'#C9A84C' }} /> +263 719 239 230
            </a>
            <a href="mailto:enquiries@sisonketravels.co.zw" style={{ display:'flex', alignItems:'center', gap:8, color:'rgba(255,255,255,.60)', fontSize:'.85rem', textDecoration:'none' }}>
              <FaEnvelope style={{ color:'#C9A84C' }} /> enquiries@sisonketravels.co.zw
            </a>
          </div>
        </div>
      </div>

      <Footer />
      <Year />
    </div>
  );
}
