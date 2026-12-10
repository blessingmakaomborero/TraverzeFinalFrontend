import React, { useState, useEffect } from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import logo from '../../assets/sisonke-logo.png';
import { useAuth } from '../../context/AuthContext';
import { FaUserCircle, FaSignOutAlt, FaTachometerAlt } from 'react-icons/fa';
import './luxury-nav.css';

const Navbar = ({ navlinks, solid = false }) => {
  const [scrolled,     setScrolled]     = useState(!!solid);
  const [menuOpen,     setMenuOpen]     = useState(false);
  const [accountOpen,  setAccountOpen]  = useState(false);
  const { isLoggedIn, user, logout }    = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (solid) {
      setScrolled(true);
      return undefined;
    }
    const onScroll = () => setScrolled(window.scrollY > 60);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [solid]);

  const closeMenu = () => { setMenuOpen(false); setAccountOpen(false); };

  const goTop = () => {
    closeMenu();
    window.scrollTo(0, 0);
  };

  const handleLogout = () => {
    logout();
    closeMenu();
    navigate('/');
  };

  /* first name for greeting */
  const firstName = user?.username?.split('_')[0] ?? user?.email?.split('@')[0] ?? 'Account';

  return (
    <>
      <header className={`lux-nav ${scrolled || solid ? 'lux-nav--scrolled' : 'lux-nav--transparent'}${solid ? ' lux-nav--solid' : ''}`}>
        <div className="lux-nav__inner">
          {/* Logo */}
          <Link to="/" className="lux-nav__logo" onClick={goTop}>
            <img src={logo} alt="Sisonke Travels" className="lux-nav__logo-img" />
          </Link>

          {/* Desktop links */}
          <nav className="lux-nav__links">
            {navlinks?.map((item, i) => (
              <NavLink
                key={i}
                to={item.url}
                className={({ isActive }) =>
                  `lux-nav__link ${isActive ? 'lux-nav__link--active' : ''}`
                }
                onClick={goTop}
              >
                {item.path}
              </NavLink>
            ))}
          </nav>

          {/* CTA + account area */}
          <div className="lux-nav__cta">
            {isLoggedIn ? (
              /* ── logged-in account dropdown ── */
              <div className="lux-nav__account" style={{ position: 'relative' }}>
                <button
                  className="lux-nav__account-btn"
                  onClick={() => setAccountOpen(p => !p)}
                  aria-label="Account menu"
                  aria-expanded={accountOpen}
                >
                  <FaUserCircle style={{ fontSize: '1.2rem' }} />
                  <span style={{ maxWidth: 100, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textTransform: 'capitalize' }}>
                    {firstName}
                  </span>
                  <span style={{ fontSize: '0.65rem', opacity: 0.7 }}>▾</span>
                </button>

                {accountOpen && (
                  <div className="lux-nav__account-menu" onClick={e => e.stopPropagation()}>
                    <div className="lux-nav__account-menu-header">
                      <span style={{ fontSize: '0.7rem', color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Signed in as</span>
                      <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#0A1628', wordBreak: 'break-all' }}>{user?.email}</span>
                    </div>
                    <Link to="/dashboard" className="lux-nav__account-menu-item" onClick={goTop}>
                      <FaTachometerAlt /> My Dashboard
                    </Link>
                    <button className="lux-nav__account-menu-item lux-nav__account-menu-item--danger" onClick={handleLogout}>
                      <FaSignOutAlt /> Sign Out
                    </button>
                  </div>
                )}
              </div>
            ) : (
              /* ── guest: sign in + book now ── */
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <Link to="/account" className="lux-nav__signin-btn" onClick={goTop}>
                  <FaUserCircle /> Sign In
                </Link>
                <Link to="/Holiday_Packages" className="lux-nav__cta-btn" onClick={goTop}>
                  Book Now
                </Link>
              </div>
            )}
          </div>

          {/* Hamburger */}
          <button
            className={`lux-nav__hamburger ${menuOpen ? 'lux-nav__hamburger--open' : ''}`}
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label="Toggle menu"
          >
            <span /><span /><span />
          </button>
        </div>

        {/* Gold accent line */}
        <div className="lux-nav__gold-line" />
      </header>

      {/* close account dropdown when clicking outside */}
      {accountOpen && (
        <div
          style={{ position: 'fixed', inset: 0, zIndex: 999 }}
          onClick={() => setAccountOpen(false)}
        />
      )}

      {/* Mobile drawer */}
      <div className={`lux-nav__drawer ${menuOpen ? 'lux-nav__drawer--open' : ''}`}>
        <div className="lux-nav__drawer-inner">
          <Link to="/" onClick={goTop} className="lux-nav__drawer-logo">
            <img src={logo} alt="Sisonke Travels" className="lux-nav__logo-img lux-nav__logo-img--drawer" />
          </Link>
          <nav className="lux-nav__drawer-links">
            {navlinks?.map((item, i) => (
              <NavLink
                key={i}
                to={item.url}
                onClick={goTop}
                className={({ isActive }) =>
                  `lux-nav__drawer-link ${isActive ? 'lux-nav__drawer-link--active' : ''}`
                }
              >
                <span className="lux-nav__drawer-num">0{i + 1}</span>
                {item.path}
              </NavLink>
            ))}
            {isLoggedIn && (
              <NavLink to="/dashboard" onClick={goTop}
                className={({ isActive }) => `lux-nav__drawer-link ${isActive ? 'lux-nav__drawer-link--active' : ''}`}>
                <span className="lux-nav__drawer-num"><FaTachometerAlt /></span>
                My Dashboard
              </NavLink>
            )}
          </nav>
          <div className="lux-nav__drawer-footer">
            {isLoggedIn ? (
              <>
                <div style={{ fontSize: '0.78rem', color: 'rgba(255,255,255,0.50)', textAlign: 'center', marginBottom: 12 }}>
                  Signed in as <strong style={{ color: 'rgba(255,255,255,0.80)' }}>{user?.email}</strong>
                </div>
                <button onClick={handleLogout} className="btn-gold" style={{ justifyContent: 'center', width: '100%', minHeight: 48, background: 'transparent', border: '1px solid rgba(42,167,255,0.45)', color: '#2AA7FF', fontFamily: 'Inter, system-ui, sans-serif', fontWeight: 700 }}>
                  <FaSignOutAlt /> Sign Out
                </button>
              </>
            ) : (
              <>
                <Link to="/account" onClick={goTop} className="btn-gold" style={{ justifyContent: 'center', width: '100%', marginBottom: 10 }}>
                  <FaUserCircle /> Sign In
                </Link>
                <Link to="/Holiday_Packages" onClick={goTop} className="btn-gold" style={{ justifyContent: 'center', width: '100%' }}>
                  Book Your Journey
                </Link>
              </>
            )}
            <p style={{ marginTop: '1.5rem', color: 'rgba(255,255,255,0.4)', fontSize: '0.8rem', textAlign: 'center' }}>
              enquiries@sisonketravels.co.zw
            </p>
          </div>
        </div>
      </div>

      {/* Overlay */}
      {menuOpen && (
        <div className="lux-nav__overlay" onClick={closeMenu} />
      )}
    </>
  );
};

export default Navbar;
