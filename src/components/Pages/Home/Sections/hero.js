import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@apollo/client';
import { HERO } from '../../../../utils/Queries';
import { BACKEND_URL } from '../../../../customHooks/helper';
import heroVideoFile from '../../../../assets/about1.mp4';
import heroBg from '../../../../assets/destinations/victoria-falls.jpg';
import './hero.css';

const isVideoUrl = (url = '') => /\.(mp4|webm|ogg|mov|m4v)(\?|$)/i.test(url);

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
  const [failedSrc, setFailedSrc] = useState('');
  const [tab, setTab] = useState(initialTab);
  const [form, setForm] = useState({
    from: 'Harare',
    to: params.get('to') || '',
    depart: '',
    travellers: 2,
  });
  const [dateError, setDateError] = useState('');

  let cmsVideo = '';
  let posterSrc = heroBg;

  if (data?.herovideos?.data?.length > 0) {
    const hv = data.herovideos.data[0].attributes;
    const rawUrl = hv.hero?.data?.attributes?.url || '';
    const mediaUrl = rawUrl
      ? (rawUrl.startsWith('http') ? rawUrl : `${BACKEND_URL}${rawUrl}`)
      : '';

    if (mediaUrl && isVideoUrl(mediaUrl)) {
      cmsVideo = mediaUrl;
    } else if (mediaUrl) {
      posterSrc = mediaUrl;
    }
  }

  // Strapi upload wins. The bundled clip plays until one is published.
  let videoSrc = '';
  if (cmsVideo && failedSrc !== cmsVideo) videoSrc = cmsVideo;
  else if (failedSrc !== heroVideoFile) videoSrc = heroVideoFile;
  const useImageOnly = !videoSrc;

  const destLabel =
    tab === 'flights' ? 'Flying to' :
    tab === 'enquire' ? 'Destination' :
    'Destination / interest';

  const destPlaceholder =
    tab === 'flights' ? 'Dubai, Cape Town…' :
    tab === 'enquire' ? 'Dubai, Zanzibar, Victoria Falls…' :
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
    const place = (form.to || '').trim();
    if (tab === 'flights') {
      const flightQuery = new URLSearchParams();
      if (form.from.trim()) flightQuery.set('from', form.from.trim());
      if (place) flightQuery.set('to', place);
      if (iso) flightQuery.set('depart', iso);
      navigate(`/flights?${flightQuery.toString()}`);
      return;
    }
    if (tab === 'enquire') {
      const enquiryQuery = new URLSearchParams();
      if (place) enquiryQuery.set('destination', place);
      if (form.from.trim()) enquiryQuery.set('origin', form.from.trim());
      if (form.travellers) enquiryQuery.set('travellers', String(form.travellers));
      if (iso) enquiryQuery.set('depart', iso);
      navigate(`/enquiry?${enquiryQuery.toString()}`);
      return;
    }
    const packageQuery = new URLSearchParams();
    if (place) packageQuery.set('destination', place);
    if (form.travellers) packageQuery.set('travellers', String(form.travellers));
    if (iso) packageQuery.set('depart', iso);
    navigate(`/Holiday_Packages${packageQuery.toString() ? `?${packageQuery.toString()}` : ''}`);
  };

  return (
    <section className="hero" lang="en-GB">
      <div className="hero__bg">
        {useImageOnly ? (
          <img
            className="hero__video"
            src={posterSrc}
            alt="Victoria Falls, seen from the air"
          />
        ) : (
          <video
            className="hero__video"
            autoPlay
            muted
            loop
            playsInline
            src={videoSrc}
            onError={(e) => setFailedSrc(e.currentTarget.currentSrc || videoSrc)}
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
