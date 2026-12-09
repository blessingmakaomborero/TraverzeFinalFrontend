import { BACKEND_URL } from '../../../../customHooks/helper';

export const AGENT_JWT_KEY = 'sisonke_agent_jwt';
export const AGENT_USER_KEY = 'sisonke_agent_user';
const CUSTOMER_CHAT_KEY = 'sisonke_live_chat';

async function request(url, options = {}) {
  const res = await fetch(url, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data?.error?.message || data?.message || 'Request failed');
    err.status = res.status;
    throw err;
  }
  return data;
}

function jsonHeaders(jwt) {
  return {
    'Content-Type': 'application/json',
    ...(jwt ? { Authorization: `Bearer ${jwt}` } : {}),
  };
}

export function loadCustomerSession() {
  try {
    const raw = JSON.parse(localStorage.getItem(CUSTOMER_CHAT_KEY) || 'null');
    if (!raw?.publicId || !raw?.token) return null;
    return raw;
  } catch {
    return null;
  }
}

export function saveCustomerSession(session) {
  localStorage.setItem(CUSTOMER_CHAT_KEY, JSON.stringify({
    publicId: session.publicId,
    token: session.token,
    email: session.email || '',
  }));
}

export function clearCustomerSession() {
  localStorage.removeItem(CUSTOMER_CHAT_KEY);
}

export function loadAgentSession() {
  const jwt = localStorage.getItem(AGENT_JWT_KEY) || '';
  let user = null;
  try { user = JSON.parse(localStorage.getItem(AGENT_USER_KEY) || 'null'); } catch { user = null; }
  return jwt ? { jwt, user } : null;
}

export function saveAgentSession(jwt, user) {
  localStorage.setItem(AGENT_JWT_KEY, jwt);
  localStorage.setItem(AGENT_USER_KEY, JSON.stringify({
    id: user?.id,
    email: user?.email || '',
    username: user?.username || '',
  }));
}

export function clearAgentSession() {
  localStorage.removeItem(AGENT_JWT_KEY);
  localStorage.removeItem(AGENT_USER_KEY);
}

export function startLiveChat({ email, name, transcript, jwt }) {
  return request(`${BACKEND_URL}/api/live-chat/start`, {
    method: 'POST',
    headers: jsonHeaders(jwt),
    body: JSON.stringify({ email, name, transcript }),
  });
}

export function getLiveSession({ publicId, token, after }) {
  const query = new URLSearchParams({ token });
  if (after) query.set('after', String(after));
  return request(`${BACKEND_URL}/api/live-chat/session/${encodeURIComponent(publicId)}?${query}`);
}

export function sendCustomerMessage({ publicId, token, text }) {
  return request(`${BACKEND_URL}/api/live-chat/session/${encodeURIComponent(publicId)}/messages`, {
    method: 'POST',
    headers: jsonHeaders(),
    body: JSON.stringify({ token, text }),
  });
}

export function shareLiveEmail({ publicId, token, email }) {
  return request(`${BACKEND_URL}/api/live-chat/session/${encodeURIComponent(publicId)}/contact`, {
    method: 'POST',
    headers: jsonHeaders(),
    body: JSON.stringify({ token, email }),
  });
}

export function endLiveChat({ publicId, token }) {
  return request(`${BACKEND_URL}/api/live-chat/session/${encodeURIComponent(publicId)}/end`, {
    method: 'POST',
    headers: jsonHeaders(),
    body: JSON.stringify({ token }),
  });
}

export function markCustomerRead({ publicId, token }) {
  return request(`${BACKEND_URL}/api/live-chat/session/${encodeURIComponent(publicId)}/read`, {
    method: 'POST',
    headers: jsonHeaders(),
    body: JSON.stringify({ token }),
  });
}

export function getInbox(jwt) {
  return request(`${BACKEND_URL}/api/live-chat/inbox`, { headers: jsonHeaders(jwt) });
}

export function getAgentThread(jwt, publicId, after) {
  const query = after ? `?after=${encodeURIComponent(after)}` : '';
  return request(`${BACKEND_URL}/api/live-chat/inbox/${encodeURIComponent(publicId)}${query}`, {
    headers: jsonHeaders(jwt),
  });
}

export function sendAgentMessage(jwt, publicId, text) {
  return request(`${BACKEND_URL}/api/live-chat/inbox/${encodeURIComponent(publicId)}/messages`, {
    method: 'POST',
    headers: jsonHeaders(jwt),
    body: JSON.stringify({ text }),
  });
}

export function markAgentRead(jwt, publicId) {
  return request(`${BACKEND_URL}/api/live-chat/inbox/${encodeURIComponent(publicId)}/read`, {
    method: 'POST',
    headers: jsonHeaders(jwt),
    body: JSON.stringify({}),
  });
}

export function closeAgentChat(jwt, publicId) {
  return request(`${BACKEND_URL}/api/live-chat/inbox/${encodeURIComponent(publicId)}/close`, {
    method: 'POST',
    headers: jsonHeaders(jwt),
    body: JSON.stringify({}),
  });
}
