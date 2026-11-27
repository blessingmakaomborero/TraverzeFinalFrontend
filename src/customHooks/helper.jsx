const trimSlash = (url) => (url || '').replace(/\/+$/, '');

/** Backend origin — prefer CRA env, fall back to local Strapi. */
export const BACKEND_URL = trimSlash(
  process.env.REACT_APP_API_URI ||
    process.env.REACT_APP_BACKEND_URL ||
    'http://localhost:1337'
);
