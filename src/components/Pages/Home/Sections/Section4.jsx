import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import img from '../../../../assets/destinations/dubai.jpg';
import './section4.css';

const STATS = [
  { value: 20, suffix: '+', label: 'Years Experience' },
  { value: 12257, suffix: '+', label: 'Happy Clients' },
  { value: 50, suffix: '+', label: 'Destinations' },
  { value: 2157, suffix: '+', label: 'Luxury Trips Arranged' },
];

const AWARDS = [
  'IATA Accredited',
  'ZATA Member',
  'Best Travel Agency Zimbabwe 2023',
  'SATSA Certified',
];

const Counter = ({ value, suffix }) => {
  const [count, setCount] = useState(0);
  const ref = useRef(null);
  const started = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || !value) return undefined;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const finish = () => setCount(value);

    const run = () => {
      if (started.current) return;
      started.current = true;
      if (prefersReduced) {
        finish();
        return;
      }
      const duration = 1000;
      const start = performance.now();
      const tick = (now) => {
        const t = Math.min(1, (now - start) / duration);
        setCount(t >= 1 ? value : Math.floor(value * t));
        if (t < 1) requestAnimationFrame(tick);
        else finish();
      };
      requestAnimationFrame(tick);
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) run();
      },
      { threshold: 0.05 },
    );
    observer.observe(el);

    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight && rect.bottom > 0) run();

    /* Guarantee real totals even if IntersectionObserver never fires */
    const failsafe = window.setTimeout(() => {
      started.current = true;
      finish();
    }, 1200);

    return () => {
      observer.disconnect();
      window.clearTimeout(failsafe);
    };
  }, [value]);

  return (
    <span ref={ref} className="s4__stat-num" data-stat-value={value}>
      {count.toLocaleString()}{suffix}
    </span>
  );
};

const Section4 = () => (
  <section className="s4">
    {/* Top gold bar */}
    <div className="s4__gold-bar" />

    <div className="s4__inner container">
      {/* Top stack: heading → copy → badges → CTA */}
      <div className="s4__text-col">
        <span className="section-label">Our Track Record</span>
        <h2 className="section-title section-title--white">
          Africa&apos;s Most Trusted Travel Partner
        </h2>
        <hr className="section-divider" />
        <p className="s4__desc">
          Since 2003, Sisonke Travels has been crafting extraordinary journeys for leisure
          travellers, corporate clients, and groups across Zimbabwe, Zambia, and beyond.
          Our commitment to excellence has earned us the trust of thousands of travellers.
        </p>

        <div className="s4__awards">
          {AWARDS.map((a) => (
            <span key={a} className="s4__award-badge">{a}</span>
          ))}
        </div>

        <Link to="/about" className="btn-outline-gold">
          Our Story →
        </Link>
      </div>

      {/* Below: balanced image + stats */}
      <div className="s4__stats-col">
        <div className="s4__img-wrap">
          <img src={img} alt="The Burj Khalifa and Dubai waterfront" />
          <div className="s4__img-overlay" />
        </div>
        <div className="s4__stats-grid">
          {STATS.map((s) => (
            <div key={s.label} className="s4__stat">
              <Counter value={s.value} suffix={s.suffix} />
              <span className="s4__stat-label">{s.label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  </section>
);

export default Section4;
