// Emulator Android: 10.0.2.2 | HP asli: ganti dengan IP laptop, mis. http://192.168.1.5:8000/api
export const API_URL = 'http://10.0.2.2:8000/api';
let token = '';
export const setToken = (t) => { token = t; };

export async function api(path, method = 'GET', body) {
  const res = await fetch(API_URL + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(typeof json.detail === 'string' ? json.detail : 'Terjadi kesalahan');
  return json;
}
