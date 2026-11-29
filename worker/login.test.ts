import { afterEach, describe, expect, it, vi } from 'vitest';
import { login } from './login';
const env = {
  SUPABASE_URL: 'https://example.supabase.co',
  SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
  SUPABASE_SECRET_KEY: 'sb_secret_test',
};
function request(
  origin = 'https://app.example',
  body: unknown = { username: 'Maria', password: 'password' },
) {
  return new Request('https://app.example/api/auth/login', {
    method: 'POST',
    headers: {
      Origin: origin,
      'Content-Type': 'application/json',
      'CF-Connecting-IP': '192.0.2.1',
    },
    body: JSON.stringify(body),
  });
}
afterEach(() => vi.unstubAllGlobals());
describe('username login boundary', () => {
  it('rejects foreign origins before upstream calls', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    expect((await login(request('https://other.example'), env)).status).toBe(
      403,
    );
    expect(fetch).not.toHaveBeenCalled();
  });
  it('fails closed without server credentials', async () => {
    expect((await login(request(), {})).status).toBe(503);
  });
  it('bounds request size', async () => {
    expect(
      (
        await login(
          request(undefined, { username: 'maria', password: 'x'.repeat(5000) }),
          env,
        )
      ).status,
    ).toBe(400);
  });
  it('returns only tokens and sends no raw IP to the resolver', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({ allowed: true, email: 'internal@example.com' }),
      )
      .mockResolvedValueOnce(
        Response.json({
          access_token: 'access',
          refresh_token: 'refresh',
          user: { email: 'internal@example.com' },
        }),
      );
    vi.stubGlobal('fetch', fetch);
    const response = await login(request(), env);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      access_token: 'access',
      refresh_token: 'refresh',
    });
    const args = fetch.mock.calls[0]?.[1] as RequestInit;
    const payload = JSON.parse(args.body as string) as {
      p_username: string;
      p_ip_hash: string;
    };
    expect(payload.p_username).toBe('maria');
    expect(payload.p_ip_hash).toMatch(/^[a-f0-9]{64}$/);
    expect(args.body).not.toContain('192.0.2.1');
  });
  it('honors shared rate limits before password auth', async () => {
    const fetch = vi.fn().mockResolvedValue(Response.json({ allowed: false }));
    vi.stubGlobal('fetch', fetch);
    const response = await login(request(), env);
    expect(response.status).toBe(429);
    expect(response.headers.get('Retry-After')).toBe('60');
    expect(fetch).toHaveBeenCalledTimes(1);
  });
  it.each([null, 'internal@example.com'])(
    'returns the same error for unknown or wrong credentials (%s)',
    async (email) => {
      const fetch = vi
        .fn()
        .mockResolvedValueOnce(Response.json({ allowed: true, email }))
        .mockResolvedValueOnce(
          Response.json({ error: 'invalid' }, { status: 400 }),
        );
      vi.stubGlobal('fetch', fetch);
      const response = await login(request(), env);
      expect(response.status).toBe(401);
      expect(await response.json()).toEqual({ error: 'invalid_credentials' });
      expect(fetch).toHaveBeenCalledTimes(2);
    },
  );
  it('hides upstream failures', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new Error('private upstream details')),
    );
    const response = await login(request(), env);
    expect(response.status).toBe(503);
    expect(await response.text()).not.toContain('private');
  });
});
