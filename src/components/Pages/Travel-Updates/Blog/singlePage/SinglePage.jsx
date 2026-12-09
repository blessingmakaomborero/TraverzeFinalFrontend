import React from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { useQuery } from '@apollo/client';
import Navbar from '../../../../navbar/Navbar copy';
import { navlinks } from '../../../../../data/travigodata';
import Footer from '../../../Home/Sections/Footer';
import Year from '../../../Home/Sections/year';
import { BACKEND_URL } from '../../../../../customHooks/helper';
import { BLOG, BLOG_BY_SLUG } from '../../../../../utils/Queries';
import { isNumericId } from '../../../../../utils/slugParam';
import fallbackImg from '../../../../../assets/destinations/mauritius.jpg';
import './singlepage.css';

function fmtDate(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleDateString('en-GB', {
      day: 'numeric', month: 'long', year: 'numeric',
    });
  } catch {
    return iso;
  }
}

const SinglePage = () => {
  const { slug: param } = useParams();
  const asId = isNumericId(param);

  const byId = useQuery(BLOG, {
    variables: { id: param },
    skip: !asId,
  });
  const bySlug = useQuery(BLOG_BY_SLUG, {
    variables: { slug: param },
    skip: asId || !param,
  });

  const loading = asId ? byId.loading : bySlug.loading;
  const error = asId ? byId.error : bySlug.error;
  const idNode = byId.data?.blog?.data;
  const slugNode = bySlug.data?.blogs?.data?.[0];
  const node = asId ? idNode : slugNode;
  const attrs = node?.attributes;

  if (loading) {
    return (
      <main className="sp-page">
        <Navbar navlinks={navlinks} />
        <div className="sp-state">Loading article…</div>
        <Footer />
        <Year />
      </main>
    );
  }

  /* Legacy /singlepage/:id → /singlepage/:slug */
  if (asId && attrs?.Slug) {
    return <Navigate to={`/singlepage/${attrs.Slug}`} replace />;
  }

  if (error || !attrs) {
    return (
      <main className="sp-page">
        <Navbar navlinks={navlinks} />
        <div className="sp-state">
          <p>We couldn&apos;t find this travel update.</p>
          <Link to="/Travel_updates" className="sp-btn sp-btn--primary">Back to Travel Updates</Link>
        </div>
        <Footer />
        <Year />
      </main>
    );
  }

  const {
    title,
    subTitle,
    Description,
    paragraph,
    para1,
    para2,
    para3,
    quote,
    createdAt,
    Cover,
    news_update: newsUpdate,
  } = attrs;

  const coverUrl = Cover?.data?.attributes?.url
    ? `${BACKEND_URL}${Cover.data.attributes.url}`
    : fallbackImg;
  const category = newsUpdate?.data?.attributes?.Newscategory || 'Travel Insight';

  return (
    <main className="sp-page">
      <Navbar navlinks={navlinks} />

      <section className="sp-hero" aria-labelledby="sp-title">
        <div className="sp-hero__media" aria-hidden="true">
          <img src={coverUrl} alt="" onError={(e) => { e.currentTarget.src = fallbackImg; }} />
          <div className="sp-hero__shade" />
        </div>
        <div className="sp-hero__inner">
          <Link to="/Travel_updates" className="sp-back">← Travel Updates</Link>
          <span className="sp-eyebrow">{category}</span>
          <h1 id="sp-title" className="sp-title">{title}</h1>
          {subTitle ? <p className="sp-lede">{subTitle}</p> : null}
          <p className="sp-meta">
            <span>Sisonke Travels</span>
            {createdAt ? <span aria-hidden="true"> · </span> : null}
            {createdAt ? <time dateTime={createdAt}>{fmtDate(createdAt)}</time> : null}
          </p>
        </div>
      </section>

      <div className="sp-body">
        <article className="sp-article">
          {(Description || paragraph) && (
            <div className="sp-prose">
              {Description ? <p>{Description}</p> : null}
              {paragraph ? <p>{paragraph}</p> : null}
            </div>
          )}

          <figure className="sp-figure">
            <img
              src={coverUrl}
              alt={title || 'Article cover'}
              onError={(e) => { e.currentTarget.src = fallbackImg; }}
            />
          </figure>

          {(para1 || subTitle) && (
            <div className="sp-prose">
              {subTitle ? <h2>{subTitle}</h2> : null}
              {para1 ? <p>{para1}</p> : null}
            </div>
          )}

          {quote ? (
            <blockquote className="sp-quote">
              <p>{quote}</p>
            </blockquote>
          ) : null}

          {(para2 || para3) && (
            <div className="sp-prose">
              {para2 ? <p>{para2}</p> : null}
              {para3 ? <p>{para3}</p> : null}
            </div>
          )}

          <div className="sp-cta-row">
            <Link to="/enquiry" className="sp-btn sp-btn--primary">Plan this trip</Link>
            <Link to="/Travel_updates" className="sp-btn sp-btn--ghost">More updates</Link>
          </div>
        </article>

        <aside className="sp-aside" aria-label="Helpful links">
          <h2 className="sp-aside__title">Continue exploring</h2>
          <ul className="sp-aside__list">
            <li><Link to="/Holiday_Packages">Holiday Packages</Link></li>
            <li><Link to="/flights">Flight Estimates</Link></li>
            <li><Link to="/enquiry">Send an Enquiry</Link></li>
            <li><Link to="/About">About Sisonke Travels</Link></li>
          </ul>
          <a
            href="https://wa.me/263771234567"
            target="_blank"
            rel="noreferrer"
            className="sp-btn sp-btn--primary sp-aside__wa"
          >
            WhatsApp us
          </a>
        </aside>
      </div>

      <Footer />
      <Year />
    </main>
  );
};

export default SinglePage;
