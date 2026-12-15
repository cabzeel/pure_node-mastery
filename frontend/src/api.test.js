import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api, ApiError } from './api.js';

describe('API client', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
  it('adds the current bearer token without persisting credentials', async () => {
    sessionStorage.setItem('zfa_token', 'session-token');
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200, headers: { get: () => 'application/json' }, json: async () => ({ success: true }) });
    vi.stubGlobal('fetch', fetchMock);
    await api('/workouts');
    expect(fetchMock.mock.calls[0][1].headers.get('Authorization')).toBe('Bearer session-token');
    expect(sessionStorage.getItem('password')).toBeNull();
  });
  it('turns server errors into typed API errors', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 403, headers: { get: () => 'application/json' }, json: async () => ({ success: false, message: 'Forbidden' }) }));
    await expect(api('/workouts')).rejects.toBeInstanceOf(ApiError);
  });
  it('clears the authenticated application through the expiry event on 401', async () => {
    const expired = vi.fn();
    window.addEventListener('zfa:session-expired', expired);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 401, headers: { get: () => 'application/json' }, json: async () => ({ success: false, message: 'Expired' }) }));
    await expect(api('/posts')).rejects.toBeInstanceOf(ApiError);
    expect(expired).toHaveBeenCalledTimes(1);
    window.removeEventListener('zfa:session-expired', expired);
  });
  it('reports network failures with a useful message', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    await expect(api('/posts')).rejects.toThrow(/connection/i);
  });
});
