import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { apiRequest } from '../api';

describe('apiRequest', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('sends the saved login token as a Bearer header', async () => {
    localStorage.setItem('token', 'abc123');
    fetch.mockResolvedValue({ ok: true, status: 200, json: async () => ({ labs: [] }) });

    await apiRequest('/api/labs');

    expect(fetch).toHaveBeenCalledWith(
      'http://localhost:5001/api/labs',
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: 'Bearer abc123' }),
      })
    );
  });

  it('sends no Authorization header when logged out', async () => {
    fetch.mockResolvedValue({ ok: true, status: 200, json: async () => ({ labs: [] }) });

    await apiRequest('/api/labs');

    const headers = fetch.mock.calls[0][1].headers;
    expect(headers.Authorization).toBeUndefined();
  });

  it('throws the server error message when the response is not ok', async () => {
    fetch.mockResolvedValue({
      ok: false,
      status: 422,
      json: async () => ({ error: 'Bad value' }),
    });

    await expect(apiRequest('/api/labs')).rejects.toThrow('Bad value');
  });

  it('returns null for a 204 response with no body', async () => {
    fetch.mockResolvedValue({
      ok: true,
      status: 204,
      json: async () => {
        throw new Error('no body');
      },
    });

    await expect(apiRequest('/api/labs/1', { method: 'DELETE' })).resolves.toBeNull();
  });
});