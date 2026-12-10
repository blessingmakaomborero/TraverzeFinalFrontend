import React from 'react';
import { Link } from 'react-router-dom';
import './TrustStrip.css';

const ITEMS = [
  { label: 'Harare agency', detail: 'Kenny Close, Avondale' },
  { label: 'Since 2003', detail: 'Leisure & business travel' },
  { label: 'WhatsApp desk', detail: '+263 719 239 230' },
  { label: 'End-to-end file', detail: 'Enquire → quote → ticket → close' },
];

export default function TrustStrip() {
  return (
    <section className="trust-strip" aria-label="Why Sisonke Travels">
      <div className="trust-strip__inner">
        {ITEMS.map((item) => (
          <div key={item.label} className="trust-strip__item">
            <strong>{item.label}</strong>
            <span>{item.detail}</span>
          </div>
        ))}
        <Link className="trust-strip__cta" to="/enquiry">Talk to a consultant</Link>
      </div>
    </section>
  );
}
