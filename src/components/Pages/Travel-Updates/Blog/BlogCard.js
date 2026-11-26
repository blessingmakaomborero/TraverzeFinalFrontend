import React from 'react';
import { Link } from 'react-router-dom';
import { FaCalendarAlt, FaStar, FaRegStar, FaArrowRight } from 'react-icons/fa';
import placeholderImg from '../2.jpg';

/* ── render N gold stars ── */
function Stars({ rating }) {
  const n = Math.min(5, Math.max(0, Math.round(Number(rating) || 0)));
  return (
    <div className="bl-card__stars" aria-label={`${n} out of 5 stars`}>
      {Array.from({ length: 5 }).map((_, i) =>
        i < n
          ? <FaStar key={i} />
          : <FaRegStar key={i} style={{ opacity: 0.35 }} />
      )}
    </div>
  );
}

/* ── format ISO date ── */
function fmtDate(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleDateString('en-GB', {
      day: 'numeric', month: 'short', year: 'numeric',
    });
  } catch { return iso; }
}

const BlogCard = ({ blog = {} }) => {
  const { id, slug, cover, title, para, rating, date, category } = blog;
  const pathKey = slug || id;

  return (
    <Link to={pathKey ? `/singlepage/${pathKey}` : '#'} className="bl-card">
      {/* image */}
      <div className="bl-card__img">
        {cover
          ? <img src={cover} alt={title} loading="lazy"
              onError={e => { e.currentTarget.src = placeholderImg; }} />
          : <div className="bl-card__no-img">✈️</div>
        }
        {category && (
          <span className="bl-card__cat-badge">{category}</span>
        )}
      </div>

      {/* body */}
      <div className="bl-card__body">
        <div className="bl-card__meta">
          <span className="bl-card__date">
            <FaCalendarAlt />
            {fmtDate(date)}
          </span>
          <Stars rating={rating} />
        </div>

        <h3 className="bl-card__title">{title || 'Untitled Article'}</h3>
        <p className="bl-card__para">{para}</p>

        <div className="bl-card__footer">
          <span className="bl-card__read">
            Read Article <FaArrowRight style={{ fontSize: '.7rem' }} />
          </span>
          {rating > 0 && (
            <span style={{ fontSize: '.72rem', color: '#9CA3AF' }}>
              {rating}/10
            </span>
          )}
        </div>
      </div>
    </Link>
  );
};

BlogCard.defaultProps = {
  blog: {
    id: undefined, cover: undefined, title: 'Travel Article',
    para: '', rating: 0, date: '', category: 'Travel',
  },
};

export default BlogCard;
