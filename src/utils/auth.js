// Client-side auth helpers
export function getToken() {
  try { return localStorage.getItem('token'); } catch (e) { return null; }
}

export function setToken(token) {
  try { localStorage.setItem('token', token); } catch (e) { }
}

export function clearToken() {
  try { localStorage.removeItem('token'); } catch (e) { }
}

export async function authFetch(input, init = {}) {
  const token = getToken();
  const headers = Object.assign({}, init.headers || {});
  if (token) headers['Authorization'] = 'Bearer ' + token;
  return fetch(input, Object.assign({}, init, { headers }));
}

export default { getToken, setToken, clearToken, authFetch };
