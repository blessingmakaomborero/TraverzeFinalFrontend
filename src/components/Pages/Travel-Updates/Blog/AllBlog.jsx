import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@apollo/client';
import { PropagateLoader } from 'react-spinners';
import { BACKEND_URL } from '../../../../customHooks/helper';
import { BLOGS } from '../../../../utils/Queries';
import BlogCard from './BlogCard';
import './blog-luxury.css';

import { IoSearchOutline, IoClose } from 'react-icons/io5';
import { FaStar, FaRegStar, FaArrowRight, FaCalendarAlt, FaNewspaper } from 'react-icons/fa';

function categoryOf(blog) {
  return blog?.attributes?.news_update?.data?.attributes?.Newscategory || 'Travel';
}

function fmtDate(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleDateString('en-GB', { day:'numeric', month:'short', year:'numeric' });
  } catch { return iso; }
}

function Stars({ n }) {
  const count = Math.min(5, Math.max(0, Math.round(Number(n) / 2 || 0)));
  return (
    <div className="bl-featured__stars">
      {Array.from({ length: 5 }).map((_, i) =>
        i < count ? <FaStar key={i} /> : <FaRegStar key={i} style={{ opacity:.35 }} />
      )}
    </div>
  );
}

const AllBlog = () => {
  const { loading, data, error } = useQuery(BLOGS);
  const [search,  setSearch]  = useState('');
  const [activeCat, setCat]   = useState('All');

  const blogs = useMemo(() => data?.blogs?.data ?? [], [data]);
  const categories = useMemo(() => {
    const names = blogs.map(categoryOf).filter(Boolean);
    return ['All', ...Array.from(new Set(names))];
  }, [blogs]);

  /* featured = highest rating */
  const featured = useMemo(() => {
    if (!blogs.length) return null;
    return [...blogs].sort((a, b) =>
      (b.attributes.rating || 0) - (a.attributes.rating || 0)
    )[0];
  }, [blogs]);

  /* filtered list (exclude featured from grid) */
  const filtered = useMemo(() => {
    let list = blogs.filter(b => b.id !== featured?.id);

    if (activeCat !== 'All') {
      list = list.filter((b) => categoryOf(b) === activeCat);
    }

    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(b =>
        b.attributes.title?.toLowerCase().includes(q) ||
        b.attributes.paragraph?.toLowerCase().includes(q)
      );
    }

    return list;
  }, [blogs, featured, activeCat, search]);

  /* ── loading ── */
  if (loading) return (
    <div style={{ display:'flex', justifyContent:'center', padding:'80px 0' }}>
      <PropagateLoader color="#C9A84C" size={16} />
    </div>
  );

  if (error) {
    console.error(error);
    return (
      <div className="bl-empty" style={{ padding:'80px 24px', textAlign:'center' }}>
        <div className="bl-empty__icon"><FaNewspaper /></div>
        <h3>Unable to load articles</h3>
        <p>Please try again later.</p>
      </div>
    );
  }

  /* ── featured article data ── */
  const fa = featured?.attributes;
  const faCover = fa?.Cover?.data?.attributes?.url
    ? `${BACKEND_URL}${fa.Cover.data.attributes.url}`
    : null;

  return (
    <>
      {/* ── TOOLBAR ── */}
      <div className="bl-toolbar">
        <div className="bl-toolbar__inner">
          <div className="bl-cats" role="group" aria-label="Filter by category">
            {categories.map(cat => (
              <button
                key={cat}
                className={`bl-cat${activeCat === cat ? ' bl-cat--active' : ''}`}
                onClick={() => setCat(cat)}
              >
                {cat}
              </button>
            ))}
          </div>
          <div className="bl-search">
            <IoSearchOutline className="bl-search__icon" />
            <input
              type="text"
              placeholder="Search articles…"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
            {search && (
              <button
                onClick={() => setSearch('')}
                style={{ position:'absolute', right:10, background:'none', border:'none', color:'#9CA3AF', cursor:'pointer', fontSize:'.9rem', display:'flex', alignItems:'center' }}
                aria-label="Clear search"
              >
                <IoClose />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ── BODY ── */}
      <div className="bl-body">

        {/* ── FEATURED POST ── */}
        {featured && !search && activeCat === 'All' && (
          <Link to={`/singlepage/${fa?.Slug || featured.id}`} className="bl-featured" style={{ textDecoration:'none' }}>
            <div className="bl-featured__img">
              {faCover
                ? <img src={faCover} alt={fa.title} />
                : <div style={{ width:'100%', height:'100%', background:'linear-gradient(135deg,#0A1628,#1E3460)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:'3rem' }}>✈️</div>
              }
              <span className="bl-featured__badge">✨ Featured</span>
            </div>
            <div className="bl-featured__body">
              <div className="bl-featured__meta">
                <span className="bl-featured__cat">{categoryOf(featured)}</span>
                <span className="bl-featured__date">
                  <FaCalendarAlt style={{ marginRight:4, color:'#C9A84C' }} />
                  {fmtDate(fa?.createdAt)}
                </span>
              </div>
              <h2 className="bl-featured__title">{fa?.title}</h2>
              <Stars n={fa?.rating} />
              <p className="bl-featured__para">{fa?.paragraph}</p>
              <span className="bl-featured__link">
                Read Full Article <FaArrowRight style={{ fontSize:'.75rem' }} />
              </span>
            </div>
          </Link>
        )}

        {/* results count */}
        <p className="bl-count">
          Showing <strong>{filtered.length}</strong> article{filtered.length !== 1 ? 's' : ''}
          {activeCat !== 'All' && <> in <strong>{activeCat}</strong></>}
          {search && <> matching <strong>"{search}"</strong></>}
        </p>

        {/* ── GRID ── */}
        {filtered.length === 0 ? (
          <div className="bl-empty">
            <div className="bl-empty__icon"><FaNewspaper /></div>
            <h3>No articles found</h3>
            <p>Try a different category or clear the search.</p>
          </div>
        ) : (
          <div className="bl-grid">
            {filtered.map(blog => (
              <BlogCard
                key={blog.id}
                blog={{
                  id:       blog.id,
                  slug:     blog.attributes.Slug,
                  title:    blog.attributes.title,
                  para:     blog.attributes.paragraph,
                  cover:    blog.attributes.Cover?.data?.attributes?.url
                              ? `${BACKEND_URL}${blog.attributes.Cover.data.attributes.url}`
                              : undefined,
                  rating:   blog.attributes.rating,
                  date:     blog.attributes.createdAt,
                  category: categoryOf(blog),
                }}
              />
            ))}
          </div>
        )}
      </div>
    </>
  );
};

export default AllBlog;
