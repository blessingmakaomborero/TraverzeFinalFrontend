import React, { useState, useMemo, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import Navbar from '../../navbar/Navbar copy';
import HeadTitle from '../../navbar/HeadTitle/HeadTitle';
import Footer from '../Home/Sections/Footer';
import Year from '../Home/Sections/year';
import Card from '../../card/Card';
import { navlinks } from '../../../data/travigodata';
import { useQuery } from '@apollo/client';
import { ALL_PACKAGES } from '../../../utils/Queries';
import { BACKEND_URL } from '../../../customHooks/helper';
import { PropagateLoader } from 'react-spinners';
import { IoSearchOutline, IoClose } from 'react-icons/io5';
import { FaSortAmountDown, FaMapMarkerAlt, FaFilter, FaDollarSign } from 'react-icons/fa';
import styles from './Holiday_packages.module.scss';
import './packages.css';

/* ── constants ───────────────────────────────────────────────── */
const TABS = [
  { key: 'All',                   label: 'All Packages'          },
  { key: 'Holiday Package',       label: 'Holiday Package'       },
  { key: 'Weekend Break',         label: 'Weekend Break'         },
  { key: 'Group Tour',            label: 'Group Tour'            },
  { key: 'Long Term Slow Travel', label: 'Long Term Slow Travel' },
];

const SORT_OPTIONS = [
  { value: 'default',    label: 'Featured'         },
  { value: 'price_asc',  label: 'Price: Low → High' },
  { value: 'price_desc', label: 'Price: High → Low' },
  { value: 'az',         label: 'A → Z'             },
];

const PRICE_MIN = 0;
const PRICE_MAX = 5000;

/* ── helper ──────────────────────────────────────────────────── */
/** Match a gallery label to a package city, including "Masai Mara, Kenya" → "Nairobi, Kenya". */
function pickCity(cities, requested) {
  const list = cities.filter((city) => city && city !== 'All');
  const query = (requested || '').trim().toLowerCase();
  if (!query) return null;
  const exact = list.find((city) => city.toLowerCase() === query);
  if (exact) return exact;
  const place = query.split(',')[0].trim();
  const byPlace = list.find((city) => {
    const name = city.toLowerCase();
    return name.split(',')[0].trim() === place || name.includes(place);
  });
  if (byPlace) return byPlace;
  const country = query.includes(',') ? query.split(',').slice(1).join(',').trim() : '';
  if (!country) return null;
  const byCountry = list.filter((city) => city.toLowerCase().includes(country));
  return byCountry.length === 1 ? byCountry[0] : null;
}

function pkgCategory(pkg) {
  return pkg.attributes.categories?.data?.[0]?.attributes?.Category ?? '';
}

/** Return true if the search query matches a package's price.
 *  Supports: "1200", "$1200", "under 2000", "over 1000",
 *            "1000-2000", "1000 to 2000", "free" (cost === 0) */
function matchesPrice(cost, q) {
  const n = Number(cost) || 0;
  if (!q) return true;

  // "under N" / "below N" / "less than N"
  const under = q.match(/(?:under|below|less\s*than)\s*\$?\s*(\d+)/i);
  if (under) return n <= Number(under[1]);

  // "over N" / "above N" / "more than N"
  const over = q.match(/(?:over|above|more\s*than)\s*\$?\s*(\d+)/i);
  if (over) return n >= Number(over[1]);

  // "N-M" or "N to M"
  const range = q.match(/\$?\s*(\d+)\s*(?:-|to)\s*\$?\s*(\d+)/i);
  if (range) return n >= Number(range[1]) && n <= Number(range[2]);

  // plain number — match if price contains that number string
  const plain = q.replace(/\$/g, '').trim();
  if (/^\d+$/.test(plain)) return String(n).includes(plain);

  return false;
}

export default function Holiday_Packages() {
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get('destination') || searchParams.get('q') || '';
  const { loading, data, error } = useQuery(ALL_PACKAGES);

  const [activeTab,   setActiveTab]   = useState('All');
  const [search,      setSearch]      = useState('');
  const [sort,        setSort]        = useState('default');
  const [destination, setDestination] = useState('All');
  const [showFilters, setShowFilters] = useState(false);
  const [priceMin,    setPriceMin]    = useState(PRICE_MIN);
  const [priceMax,    setPriceMax]    = useState(PRICE_MAX);

  const allPackages = useMemo(
    () => data?.packages?.data ?? [],
    [data]
  );

  /* unique destinations */
  const destinations = useMemo(() => {
    const cities = allPackages
      .map(p => p.attributes.location?.data?.attributes?.City)
      .filter(Boolean);
    return ['All', ...Array.from(new Set(cities)).sort()];
  }, [allPackages]);

  /* actual min/max from data — used to label the slider */
  const dataMin = useMemo(() =>
    allPackages.length ? Math.floor(Math.min(...allPackages.map(p => p.attributes.cost ?? 0))) : PRICE_MIN,
  [allPackages]);
  const dataMax = useMemo(() =>
    allPackages.length ? Math.ceil(Math.max(...allPackages.map(p => p.attributes.cost ?? 0))) : PRICE_MAX,
  [allPackages]);

  /* count per tab (before price/search filter — keeps counts stable) */
  const countFor = key =>
    key === 'All'
      ? allPackages.length
      : allPackages.filter(p => pkgCategory(p).includes(key)).length;

  /* ── main filter + sort ── */
  const filtered = useMemo(() => {
    let list = [...allPackages];

    if (activeTab !== 'All')
      list = list.filter(p => pkgCategory(p).includes(activeTab));

    if (destination !== 'All')
      list = list.filter(p =>
        p.attributes.location?.data?.attributes?.City === destination
      );

    /* price range slider */
    if (priceMin > PRICE_MIN || priceMax < PRICE_MAX)
      list = list.filter(p => {
        const c = Number(p.attributes.cost) || 0;
        return c >= priceMin && c <= priceMax;
      });

    /* text search — title, city, duration, AND price */
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(p =>
        p.attributes.title?.toLowerCase().includes(q) ||
        p.attributes.location?.data?.attributes?.City?.toLowerCase().includes(q) ||
        p.attributes.duration?.toLowerCase().includes(q) ||
        matchesPrice(p.attributes.cost, q)
      );
    }

    if (sort === 'price_asc')  list.sort((a, b) => (a.attributes.cost ?? 0) - (b.attributes.cost ?? 0));
    if (sort === 'price_desc') list.sort((a, b) => (b.attributes.cost ?? 0) - (a.attributes.cost ?? 0));
    if (sort === 'az')         list.sort((a, b) => (a.attributes.title ?? '').localeCompare(b.attributes.title ?? ''));

    return list;
  }, [allPackages, activeTab, destination, search, sort, priceMin, priceMax]);

  useEffect(() => {
    if (!requested || !allPackages.length) return;
    const match = pickCity(destinations, requested);
    if (match) {
      setDestination(match);
      setSearch('');
    } else {
      setDestination('All');
      setSearch(requested.split(',')[0].trim());
    }
    setShowFilters(true);
    const frame = requestAnimationFrame(() => {
      document.getElementById('pkg-results')?.scrollIntoView({ block: 'start' });
    });
    return () => cancelAnimationFrame(frame);
  }, [requested, allPackages, destinations]);

  const hasPriceFilter = priceMin > PRICE_MIN || priceMax < PRICE_MAX;
  const hasActiveFilters = search || destination !== 'All' || sort !== 'default' || hasPriceFilter;

  const chooseDestination = (value) => {
    setDestination(value);
    const next = new URLSearchParams(searchParams);
    if (!value || value === 'All') next.delete('destination');
    else next.set('destination', value);
    setSearchParams(next, { replace: true });
  };

  const clearFilters = () => {
    setSearch('');
    setDestination('All');
    setSort('default');
    setPriceMin(PRICE_MIN);
    setPriceMax(PRICE_MAX);
    const next = new URLSearchParams(searchParams);
    next.delete('destination');
    next.delete('q');
    setSearchParams(next, { replace: true });
  };

  return (
    <main style={{ background: '#FAF7F2', minHeight: '100vh' }}>
      <Navbar navlinks={navlinks} />
      <HeadTitle />

      {/* ── FILTER BAR ── */}
      <div className="pkg-filter-bar">
        <div className="pkg-filter-bar__inner">

          {/* TABS */}
          <div className="pkg-tabs" role="tablist">
            {TABS.map(t => (
              <button
                key={t.key}
                role="tab"
                aria-selected={activeTab === t.key}
                className={`pkg-tab${activeTab === t.key ? ' pkg-tab--active' : ''}`}
                onClick={() => setActiveTab(t.key)}
              >
                {t.label}
                <span className="pkg-tab__count">{countFor(t.key)}</span>
              </button>
            ))}
          </div>

          {/* RIGHT CONTROLS */}
          <div className="pkg-controls">
            {/* search */}
            <div style={{ display:'flex', flexDirection:'column', gap:3 }}>
              <div className="pkg-search">
                <IoSearchOutline className="pkg-search__icon" />
                <input
                  type="text"
                  placeholder='Search by name, city, price…'
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                />
                {search && (
                  <button className="pkg-search__clear" onClick={() => setSearch('')} aria-label="Clear search">
                    <IoClose />
                  </button>
                )}
              </div>
              {search && (
                <span className="pkg-search-hint">
                  Try: "under 2000" · "1000-3000" · "Dubai" · "$1500"
                </span>
              )}
            </div>

            {/* filter toggle (mobile) */}
            <button
              className={`pkg-filter-toggle${showFilters ? ' pkg-filter-toggle--active' : ''}`}
              onClick={() => setShowFilters(p => !p)}
              aria-label="Toggle filters"
            >
              <FaFilter />
              {hasActiveFilters && <span className="pkg-filter-toggle__dot" />}
            </button>
          </div>
        </div>

        {/* EXPANDABLE FILTER ROW */}
        {showFilters && (
          <div className="pkg-filter-row">
            <div className="pkg-filter-row__inner">

              <div className="pkg-filter-field">
                <label><FaMapMarkerAlt /> Destination</label>
                <select value={destination} onChange={e => chooseDestination(e.target.value)}>
                  {destinations.map(d => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>

              <div className="pkg-filter-field">
                <label><FaSortAmountDown /> Sort By</label>
                <select value={sort} onChange={e => setSort(e.target.value)}>
                  {SORT_OPTIONS.map(o => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </div>

              <div className="pkg-filter-field pkg-filter-field--price">
                <label><FaDollarSign /> Price Range</label>
                <div className="pkg-price-range">
                  <div className="pkg-price-range__labels">
                    <span>${priceMin.toLocaleString()}</span>
                    <span>${priceMax === PRICE_MAX ? priceMax.toLocaleString() + '+' : priceMax.toLocaleString()}</span>
                  </div>
                  <div className="pkg-price-range__sliders">
                    <input
                      type="range"
                      min={PRICE_MIN} max={PRICE_MAX} step={50}
                      value={priceMin}
                      onChange={e => {
                        const v = Number(e.target.value);
                        if (v < priceMax) setPriceMin(v);
                      }}
                      className="pkg-slider pkg-slider--min"
                    />
                    <input
                      type="range"
                      min={PRICE_MIN} max={PRICE_MAX} step={50}
                      value={priceMax}
                      onChange={e => {
                        const v = Number(e.target.value);
                        if (v > priceMin) setPriceMax(v);
                      }}
                      className="pkg-slider pkg-slider--max"
                    />
                  </div>
                  <div className="pkg-price-range__hint">
                    Packages: ${dataMin.toLocaleString()} – ${dataMax.toLocaleString()}
                  </div>
                </div>
              </div>

              {hasActiveFilters && (
                <button className="pkg-clear-btn" onClick={clearFilters}>
                  <IoClose /> Clear Filters
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* ── RESULTS ── */}
      <div id="pkg-results" style={{ background: '#FAF7F2', paddingBottom: '4rem' }}>

        {/* results header */}
        {!loading && !error && (
          <div className="pkg-results-header">
            <span className="pkg-results-count">
              {filtered.length} package{filtered.length !== 1 ? 's' : ''}
              {activeTab !== 'All' && <> in <strong>{activeTab}</strong></>}
              {destination !== 'All' && <> · <FaMapMarkerAlt style={{ color:'#C9A84C', marginRight:3 }} />{destination}</>}
            </span>
            {hasActiveFilters && (
              <button className="pkg-clear-inline" onClick={clearFilters}>
                <IoClose /> Clear all
              </button>
            )}
          </div>
        )}

        {/* loading */}
        {loading && (
          <div style={{ display:'flex', justifyContent:'center', padding:'80px 0' }}>
            <PropagateLoader color="#C9A84C" size={16} />
          </div>
        )}

        {/* error */}
        {error && (
          <div style={{ textAlign:'center', padding:'60px 24px', color:'#6B7280' }}>
            <p>Unable to load packages. Please try again later.</p>
          </div>
        )}

        {/* no results */}
        {!loading && !error && filtered.length === 0 && (
          <div className="pkg-empty">
            <div className="pkg-empty__icon">🔍</div>
            <h3>No packages found</h3>
            <p>Try adjusting your search or clearing the filters.</p>
            <button className="pkg-clear-btn" onClick={clearFilters}>
              <IoClose /> Clear Filters
            </button>
          </div>
        )}

        {/* cards */}
        {!loading && !error && filtered.length > 0 && (
          <div className={styles.cards}>
            {filtered.map(pkg => {
              const tripQuery = new URLSearchParams();
              const travellers = searchParams.get('travellers');
              const depart = searchParams.get('depart');
              if (travellers) tripQuery.set('travellers', travellers);
              if (depart) tripQuery.set('depart', depart);
              const tripSearch = tripQuery.toString();
              const a = pkg.attributes;
              const cat = pkgCategory(pkg);
              return (
                <Card
                  key={pkg.id}
                  info={{
                    id:           pkg.id,
                    slug:         a.Slug         ?? '',
                    title:        a.title        ?? '',
                    Category:     cat            ?? '',
                    imageSource:  a.preview_image?.data?.attributes?.url
                                    ? `${BACKEND_URL}${a.preview_image.data.attributes.url}`
                                    : undefined,
                    City:         a.location?.data?.attributes?.City ?? 'Africa',
                    meals:        a.meals        ?? '',
                    flights:      a.flights      ?? '',
                    PeopleSharing: a.PeopleSharing ?? '',
                    duration:     a.duration     ?? '',
                    cost:         a.cost         ?? 0,
                  }}
                  search={tripSearch}
                  showInfo={{ cost: true }}
                />
              );
            })}
          </div>
        )}
      </div>

      <Footer />
      <Year />
    </main>
  );
}
