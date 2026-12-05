import { createUser } from './users';
import { googleDrive, type DriveEnv } from './google-drive';
import { login } from './login';
declare const __SUPABASE_ORIGIN__: string;
const supabaseOrigin =
  typeof __SUPABASE_ORIGIN__ === 'string' ? __SUPABASE_ORIGIN__ : '';
declare const __DEV_CSP_NONCE__: string | null;
const devNonce =
  typeof __DEV_CSP_NONCE__ === 'string' ? ` 'nonce-${__DEV_CSP_NONCE__}'` : '';
interface Env extends DriveEnv {
  ASSETS: { fetch(request: Request): Promise<Response> };
}
const securityHeaders: Record<string, string> = {
  'Content-Security-Policy': `default-src 'none'; script-src 'self'${devNonce}; style-src 'self'${devNonce}; img-src 'self'; font-src 'self'; connect-src 'self' ${supabaseOrigin}; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'self'`,
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'X-Frame-Options': 'DENY',
};
export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    let response: Response;
    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
      if (url.pathname === '/api/auth/login')
        response = await login(request, env);
      else if (url.pathname === '/api/admin/users')
        response = await createUser(request, env);
      else if (url.pathname.startsWith('/api/integrations/google-drive/'))
        response = await googleDrive(request, env);
      else if (url.pathname !== '/api/health')
        response = Response.json({ error: 'not_found' }, { status: 404 });
      else if (request.method !== 'GET' && request.method !== 'HEAD')
        response = Response.json(
          { error: 'method_not_allowed' },
          { status: 405, headers: { Allow: 'GET, HEAD' } },
        );
      else response = Response.json({ status: 'ok' });
      response.headers.set('Cache-Control', 'no-store');
    } else {
      response = await env.ASSETS.fetch(request);
    }
    const result = new Response(
      request.method === 'HEAD' ? null : response.body,
      response,
    );
    for (const [name, value] of Object.entries(securityHeaders))
      result.headers.set(name, value);
    if (url.protocol === 'https:')
      result.headers.set('Strict-Transport-Security', 'max-age=31536000');
    return result;
  },
};
