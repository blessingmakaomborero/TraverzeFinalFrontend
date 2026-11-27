/** True when a route param is a numeric Strapi id (for legacy redirects). */
export function isNumericId(param) {
  return typeof param === 'string' && /^\d+$/.test(param.trim());
}

/** Prefer slug for public URLs; fall back to id. */
export function entityPath(base, { slug, id } = {}) {
  const key = (slug && String(slug).trim()) || id;
  if (!key) return '#';
  return `${base}/${key}`;
}
