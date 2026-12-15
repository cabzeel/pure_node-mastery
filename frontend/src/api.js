const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

export class ApiError extends Error {
  constructor(message, status, payload) { super(message); this.name = 'ApiError'; this.status = status; this.payload = payload; }
}

export async function api(path, options = {}) {
  const token = sessionStorage.getItem('zfa_token');
  const headers = new Headers(options.headers || {});
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, { ...options, headers });
  } catch (error) {
    throw new ApiError('Unable to reach ZFA. Check your connection and retry.', 0, null);
  }
  const type = response.headers.get('content-type') || '';
  const payload = type.includes('application/json') ? await response.json().catch(() => ({})) : { message: await response.text().catch(() => '') };
  if (response.status === 401) {
    window.dispatchEvent(new CustomEvent('zfa:session-expired'));
    throw new ApiError(payload.message || 'Your session has expired. Sign in again.', 401, payload);
  }
  if (!response.ok || payload.success === false) throw new ApiError(payload.message || `Request failed (${response.status})`, response.status, payload);
  return payload;
}

export const json = (method, data) => ({ method, body: JSON.stringify(data) });
export const assetUrl = (path) => {
  if (!path) return '';
  if (/^(https?:|data:|blob:)/i.test(path)) return path;
  return `/${String(path).replace(/^\//, '')}`;
};

export function upload(path, formData, onProgress = () => {}, method = 'POST') {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, `${API_BASE}${path}`);
    xhr.timeout = 120000;
    const token = sessionStorage.getItem('zfa_token');
    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    xhr.setRequestHeader('Accept', 'application/json');
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
    };
    xhr.onerror = () => reject(new ApiError('Unable to reach ZFA. Check your connection and retry.', 0, null));
    xhr.ontimeout = () => reject(new ApiError('The upload took too long. Retry with a smaller file.', 0, null));
    xhr.onload = () => {
      let payload;
      try { payload = JSON.parse(xhr.responseText || '{}'); }
      catch { payload = { message: xhr.responseText || '' }; }
      if (xhr.status === 401) {
        window.dispatchEvent(new CustomEvent('zfa:session-expired'));
        reject(new ApiError(payload.message || 'Your session has expired. Sign in again.', 401, payload));
        return;
      }
      if (xhr.status < 200 || xhr.status >= 300 || payload.success === false) {
        reject(new ApiError(payload.message || `Upload failed (${xhr.status})`, xhr.status, payload));
        return;
      }
      onProgress(100);
      resolve(payload);
    };
    xhr.send(formData);
  });
}
