import { afterEach, describe, expect, it, vi } from 'vitest';
import { createUser } from './users';
const env = {
  SUPABASE_URL: 'https://example.supabase.co',
  SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
  SUPABASE_SECRET_KEY: 'sb_secret_test',
};
const id = '00000000-0000-4000-8000-000000000041';
function request(
  origin = 'https://app.test',
  authorization = 'Bearer verified-by-upstream',
) {
  return new Request('https://app.test/api/admin/users', {
    method: 'POST',
    headers: {
      Origin: origin,
      Authorization: authorization,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      request_id: id,
      company_id: id,
      username: 'maria',
      password: 'test-password-123',
      role: 'service_sales',
    }),
  });
}
afterEach(() => vi.unstubAllGlobals());
describe('user provisioning boundary', () => {
  it('rejects cross-origin requests', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    expect((await createUser(request('https://evil.test'), env)).status).toBe(
      403,
    );
    expect(fetch).not.toHaveBeenCalled();
  });
  it('requires bearer authentication', async () => {
    expect((await createUser(request(undefined, ''), env)).status).toBe(401);
  });
  it('does not provision if JWT verification fails', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValue(new Response(null, { status: 401 }));
    vi.stubGlobal('fetch', fetch);
    expect((await createUser(request(), env)).status).toBe(401);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
  it.each([
    ['42501', 403],
    ['23505', 409],
    ['P0429', 429],
  ])(
    'does not create an account after reservation rejection %s',
    async (code, status) => {
      const fetch = vi
        .fn()
        .mockResolvedValueOnce(Response.json({ id }))
        .mockResolvedValueOnce(Response.json({ code }, { status: 400 }));
      vi.stubGlobal('fetch', fetch);
      expect((await createUser(request(), env)).status).toBe(status);
      expect(fetch).toHaveBeenCalledTimes(2);
    },
  );
  it('uses caller JWT for authorization and server credential only for Auth provisioning', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ id }))
      .mockResolvedValueOnce(
        Response.json({ id, email: 'internal@users.longanimos.invalid' }),
      )
      .mockResolvedValueOnce(Response.json({ id }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetch);
    const result = await createUser(request(), env);
    expect(result.status).toBe(201);
    expect(await result.json()).toEqual({ user_id: id });
    const reserve = fetch.mock.calls[1]?.[1] as RequestInit;
    expect(reserve.headers).toHaveProperty(
      'Authorization',
      'Bearer verified-by-upstream',
    );
    expect(reserve.body).not.toContain('password');
    const create = fetch.mock.calls[2]?.[1] as RequestInit;
    expect(create.headers).toHaveProperty('apikey', 'sb_secret_test');
    expect(create.headers).not.toHaveProperty('Authorization');
  });
  it('preserves uncertain completion for reconciliation without unsafe delete or retry', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ id }))
      .mockResolvedValueOnce(
        Response.json({ id, email: 'internal@users.longanimos.invalid' }),
      )
      .mockResolvedValueOnce(Response.json({ id }))
      .mockRejectedValueOnce(Error('timeout'));
    vi.stubGlobal('fetch', fetch);
    expect((await createUser(request(), env)).status).toBe(503);
    expect(fetch).toHaveBeenCalledTimes(4);
  });
});
