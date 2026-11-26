import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@apollo/client';
import { HERO } from '../../../../utils/Queries';
import { BACKEND_URL } from '../../../../customHooks/helper';
import heroVideo from '../../../../assets/about1.mp4';
import heroBg from '../../../../assets/building5.jpg';
import './hero.css';

const isVideoUrl = (url = '') =>
  /\.(mp4|webm|ogg)(\?|$)/i.test(url) ||
  (url.includes('/uploads/') && /\.mp4/i.test(url));

const TABS = [
  { id: 'packages', label: 'Packages' },
  { id: 'flights', label: 'Flights' },
  { id: 'enquire', label: 'Enquire' },
];

/** Parse dd/mm/yyyy → ISO yyyy-mm-dd (or pass through ISO). */
function toIsoDate(value) {
  if (!value) return '';
  const v = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  const m = v.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (!m) return '';
  const dd = m[1].padStart(2, '0');
  const mm = m[2].padStart(2, '0');
  return `${m[3]}-${mm}-${dd}`;
}

const HeroSection = () => {
  const { data } = useQuery(HERO);
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const initialTab = ['packages', 'flights', 'enquire'].includes(params.get('tab'))
    ? params.get('tab')
    : 'packages';
  const [videoError, setVideoError] = useState(false);
  const [tab, setTab] = useState(initialTab);
  const [form, setForm] = useState({
    from: 'Harare',
    to: params.get('to') || '',
    depart: '',
    travellers: 2,
  });
  const [dateError, setDateError] = useState('');

  let videoSrc = heroVideo;
  let posterSrc = heroBg;
  let useImageOnly = false;

  if (data?.herovideos?.data?.length > 0) {
    const hv = data.herovideos.data[0].attributes;
    const mediaUrl = hv.hero?.data?.attributes?.url
      ? `${BACKEND_URL}${hv.hero.data.attributes.url}`
      : null;

    if (mediaUrl && isVideoUrl(mediaUrl) && !videoError) {
      videoSrc = mediaUrl;
    }
  }

  const destLabel =
    tab === 'flights' ? 'Flying to' :
    tab === 'enquire' ? 'Destination' :
    'Destination / interest';

  const destPlaceholder =
    tab === 'flights' ? 'Dubai, Cape Town…' :
    tab === 'enquire' ? 'Dubai, Victoriaanzibar, Victoria Falls…' :
    'Safari, Dubai, Victoria Falls…';

  const ctaLabel =
    tab === 'enquire' ? 'Start enquiry' :
    tab === 'flights' ? 'Search flights' :
    'Find packages';

  const onSearch = (e) => {
    e.preventDefault();
    setDateError('');
    const iso = form.depart ? toIsoDate(form.depart) : '';
    if (form.depart && !iso) {
      setDateError('Use dd/mm/yyyy');
      return;
    }
    const q = encodeURIComponent(form.to || '');
    if (tab === 'flights') {
      navigate(`/flights?from=${encodeURIComponent(form.from)}&to=${q}&depart=${iso}`);
      return;
    }
    if (tab === 'enquire') {
      navigate(
        `/enquiry?destination=${q}&origin=${encodeURIComponent(form.from)}&travellers=${form.travellers}${iso ? `&depart=${iso}` : ''}`
      );
      return;
    }
    navigate(`/Holiday_Packages?q=${q}`);
  };

  return (
    <section className="hero" lang="en-GB">
      <div className="hero__bg">
        {useImageOnly || videoError ? (
          <img
            className="hero__video"
            src={posterSrc}
            alt="Sisonke Travels — journeys from Harare"
          />
        ) : (
          <video
            className="hero__video"
            autoPlay
            muted
            loop
            playsInline
            src={videoSrc}
            onError={() => setVideoError(true)}
            poster={posterSrc}
            aria-describedby="hero-video-summary"
          />
        )}
        <div className="hero__overlay" />
        <p id="hero-video-summary" className="sr-only">
          Background video (no sound): scenes of travel from Harare — city, sky and journeys.
          Sisonke Travels helps with flights, holiday packages and visas.
        </p>
      </div>

      <div className="hero__content">
        <div className="hero__intro">
          <p className="hero__brand">Sisonke Travels</p>
          <h1 className="hero__title">Travel, crafted in Harare</h1>
          <p className="hero__subtitle">
            Search flights and packages here. Your local Sisonke Travels team handles the details.
          </p>
        </div>

        <div className="hero__search" role="search">
          <div className="hero__tabs" role="tablist">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                className={tab === t.id ? 'is-active' : ''}
                onClick={() => { setTab(t.id); setDateError(''); }}
              >
                {t.label}
              </button>
            ))}
          </div>

          <form className="hero__form" onSubmit={onSearch}>
            <label>
              {tab === 'enquire' ? 'Departing from' : 'From'}
              <input
                value={form.from}
                onChange={(e) => setForm({ ...form, from: e.target.value })}
                placeholder="Harare"
                autoComplete="off"
              />
            </label>
            <label>
              {destLabel}
              <input
                value={form.to}
                onChange={(e) => setForm({ ...form, to: e.target.value })}
                placeholder={destPlaceholder}
                required={tab !== 'packages'}
                autoComplete="off"
              />
            </label>
            <label className={dateError ? 'has-error' : ''}>
              {tab === 'enquire' ? 'Preferred depart' : 'Depart'}
              <input
                type="text"
                inputMode="numeric"
                className="hero__date"
                value={form.depart}
                onChange={(e) => {
                  setDateError('');
                  setForm({ ...form, depart: e.target.value });
                }}
                placeholder="dd/mm/yyyy"
                aria-label="Depart date as day month year"
                maxLength={10}
              />
              {dateError && <span className="hero__field-error">{dateError}</span>}
            </label>
            <label>
              Travellers
              <input
                type="number"
                min="1"
                max="20"
                value={form.travellers}
                onChange={(e) => setForm({ ...form, travellers: parseInt(e.target.value, 10) || 1 })}
              />
            </label>
            <button type="submit" className="hero__submit">
              {ctaLabel}
            </button>
          </form>
        </div>
      </div>
    </section>
  );
};

export default HeroSection;
