import { describe, expect, it, vi } from 'vitest';
import worker from './index';
const assets = {
  fetch: vi.fn(
    async () =>
      new Response('<html></html>', {
        headers: { 'Content-Type': 'text/html' },
      }),
  ),
};
const call = (path: string, method = 'GET') =>
  worker.fetch(new Request(`https://example.com${path}`, { method }), {
    ASSETS: assets,
  });
describe('limite HTTP', () => {
  it('retorna saúde sem dados internos', async () => {
    const response = await call('/api/health');
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: 'ok' });
    expect(response.headers.get('Cache-Control')).toBe('no-store');
  });
  it.each(['/api', '/api/customers', '/api/health/'])(
    'nega rota não implementada %s',
    async (path) => {
      expect((await call(path)).status).toBe(404);
    },
  );
  it.each(['POST', 'PUT', 'DELETE', 'OPTIONS'])(
    'rejeita método %s',
    async (method) => {
      const response = await call('/api/health', method);
      expect(response.status).toBe(405);
      expect(response.headers.get('Access-Control-Allow-Origin')).toBeNull();
    },
  );
  it('HEAD não tem corpo', async () =>
    expect(await (await call('/api/health', 'HEAD')).text()).toBe(''));
  it('aplica segurança também aos assets', async () => {
    const response = await call('/');
    expect(response.headers.get('Content-Security-Policy')).toContain(
      "frame-ancestors 'none'",
    );
    expect(response.headers.get('Strict-Transport-Security')).toBe(
      'max-age=31536000',
    );
    expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff');
  });
});
