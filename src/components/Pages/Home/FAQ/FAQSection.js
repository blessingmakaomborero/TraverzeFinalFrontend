import React, { useState } from 'react';
import questions from './questions';
import './faq-luxury.css';

const FAQItem = ({ title, description, isOpen, onToggle }) => (
  <div className={`faq-item ${isOpen ? 'faq-item--open' : ''}`}>
    <button className="faq-item__trigger" onClick={onToggle} aria-expanded={isOpen}>
      <span className="faq-item__question">{title}</span>
      <span className="faq-item__icon">
        {isOpen
          ? <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M5 12h14"/></svg>
          : <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M12 5v14M5 12h14"/></svg>
        }
      </span>
    </button>
    <div className="faq-item__answer">
      <p>{description}</p>
    </div>
  </div>
);

const FAQSection = () => {
  const [openId, setOpenId] = useState(1);
  const toggle = (id) => setOpenId(openId === id ? null : id);

  return (
    <section className="faq-section">
      <div className="container">
        <div className="faq-section__inner">
          <div className="faq-section__header">
            <span className="section-label">Got Questions?</span>
            <h2 className="section-title" style={{ color: '#0A1628' }}>
              Frequently Asked Questions
            </h2>
            <hr className="section-divider" />
            <p style={{ color: '#4A4A6A', fontFamily: 'Lato, sans-serif', lineHeight: 1.8, maxWidth: '420px' }}>
              Everything you need to know about booking your perfect journey with Sisonke Travels.
            </p>
          </div>

          <div className="faq-section__list">
            {questions.map((q) => (
              <FAQItem
                key={q.id}
                {...q}
                isOpen={openId === q.id}
                onToggle={() => toggle(q.id)}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default FAQSection;
