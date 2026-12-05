import { z } from 'zod';
import { boundedJson, type LoginEnv } from './login';

export interface DriveEnv extends LoginEnv {
  GOOGLE_DRIVE_CLIENT_ID?: string;
  GOOGLE_DRIVE_CLIENT_SECRET?: string;
  GOOGLE_DRIVE_TOKEN_KEY?: string;
}
const base = '/api/integrations/google-drive';
const origin = 'https://longanimosapp-homologacao.longanimosapp.workers.dev';
const redirectUri = origin + base + '/callback';
const scope = 'https://www.googleapis.com/auth/drive.file';
const cookieName = '__Host-longanimos-drive';
const encoder = new TextEncoder();
const decoder = new TextDecoder();
const configSchema = z.object({
  GOOGLE_DRIVE_CLIENT_ID: z.string().min(1),
  GOOGLE_DRIVE_CLIENT_SECRET: z.string().min(1),
  GOOGLE_DRIVE_TOKEN_KEY: z.string().regex(/^[a-fA-F0-9]{64}$/),
  SUPABASE_URL: z.literal('https://qvdmvhlditslwkvbuijy.supabase.co'),
  SUPABASE_PUBLISHABLE_KEY: z.string().startsWith('sb_publishable_'),
  SUPABASE_SECRET_KEY: z.string().startsWith('sb_secret_'),
});
type Config = z.infer<typeof configSchema>;
const connectionSchema = z.object({
  permission_id: z.string(),
  account_email: z.string(),
  encrypted_token: z.string(),
});
const aboutSchema = z.object({
  user: z.object({ permissionId: z.string().min(1), emailAddress: z.email() }),
  storageQuota: z.object({
    limit: z.string().optional(),
    usage: z.string().optional(),
  }).optional(),
});
function fail(status: number, error: string) {
  return Response.json({ error }, { status });
}
function base64url(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}
function decode64(value: string) {
  return Uint8Array.from(atob(value.replace(/-/g, '+').replace(/_/g, '/')), (c) =>
    c.charCodeAt(0),
  );
}
function random() {
  return base64url(crypto.getRandomValues(new Uint8Array(32)));
}
async function hash(value: string) {
  const digest = new Uint8Array(
    await crypto.subtle.digest('SHA-256', encoder.encode(value)),
  );
  return Array.from(digest, (b) => b.toString(16).padStart(2, '0')).join('');
}
async function encryptionKey(config: Config) {
  const bytes = Uint8Array.from(
    config.GOOGLE_DRIVE_TOKEN_KEY.match(/../g) ?? [],
    (b) => Number.parseInt(b, 16),
  );
  return crypto.subtle.importKey('raw', bytes, 'AES-GCM', false, [
    'encrypt',
    'decrypt',
  ]);
}
async function encrypt(config: Config, company: string, token: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: encoder.encode(company) },
    await encryptionKey(config),
    encoder.encode(token),
  );
  return base64url(iv) + '.' + base64url(new Uint8Array(encrypted));
}
async function decrypt(config: Config, company: string, value: string) {
  const [iv, ciphertext] = value.split('.');
  if (!iv || !ciphertext) throw Error('Invalid ciphertext');
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: decode64(iv), additionalData: encoder.encode(company) },
    await encryptionKey(config),
    decode64(ciphertext),
  );
  return decoder.decode(plain);
}
async function rpc(
  config: Config,
  action: string,
  company: string | null,
  actor: string | null,
  data: Record<string, unknown> = {},
) {
  const response = await fetch(
    config.SUPABASE_URL + '/rest/v1/rpc/google_drive_admin',
    {
      method: 'POST',
      headers: {
        apikey: config.SUPABASE_SECRET_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        p_action: action,
        p_company: company,
        p_actor: actor,
        p_data: data,
      }),
      signal: AbortSignal.timeout(10000),
    },
  );
  if (!response.ok) {
    const error = z.object({ code: z.string() }).safeParse(await response.json());
    if (error.success && error.data.code === '42501')
      throw new Error('forbidden');
    throw new Error('database_unavailable');
  }
  return response.json();
}
async function googleToken(config: Config, params: Record<string, string>) {
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({
      client_id: config.GOOGLE_DRIVE_CLIENT_ID,
      client_secret: config.GOOGLE_DRIVE_CLIENT_SECRET,
      ...params,
    }),
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) {
    const error = z.object({ error: z.string() }).safeParse(await response.json());
    if (error.success && error.data.error === 'invalid_grant')
      throw Error('reauthorize');
    throw Error('google_unavailable');
  }
  return z.object({
    access_token: z.string().min(1),
    refresh_token: z.string().min(1).optional(),
    scope: z.string().optional(),
  }).parse(await response.json());
}
async function about(access: string) {
  const query = new URLSearchParams({
    fields: 'user(permissionId,emailAddress),storageQuota(limit,usage)',
  });
  const response = await fetch('https://www.googleapis.com/drive/v3/about?' + query, {
    headers: { Authorization: 'Bearer ' + access },
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw Error('google_unavailable');
  return aboutSchema.parse(await response.json());
}
function cookie(value: string, maxAge: number) {
  return cookieName + '=' + value + '; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=' + maxAge;
}
function callbackResult(ok: boolean) {
  const title = ok ? 'Google Drive conectado' : 'Conexão não concluída';
  const detail = ok
    ? 'A autorização foi registrada. Entre novamente no ERP para conferir a conta.'
    : 'Volte ao ERP, confira a configuração e tente conectar novamente.';
  return new Response(
    '<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>' +
      title + '</title><h1>' + title + '</h1><p>' + detail +
      '</p><p><a href="/sistema">Voltar ao LonganimosAPP</a></p></html>',
    {
      status: ok ? 200 : 400,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Set-Cookie': cookie('', 0),
      },
    },
  );
}
async function callback(request: Request, config: Config) {
  const url = new URL(request.url);
  const state = url.searchParams.get('state') ?? '';
  const code = url.searchParams.get('code') ?? '';
  const proof = request.headers.get('Cookie')?.split(';').map((v) => v.trim())
    .find((v) => v.startsWith(cookieName + '='))?.slice(cookieName.length + 1) ?? '';
  if (!/^[A-Za-z0-9_-]{43}$/.test(state) ||
      !/^[A-Za-z0-9_-]{43}$/.test(proof) ||
      !code || code.length > 2048 || url.searchParams.has('error'))
    return callbackResult(false);
  try {
    const attempt = z.object({
      company_id: z.uuid(),
      actor_id: z.uuid(),
      verifier: z.string(),
    }).parse(await rpc(config, 'consume', null, null, {
      state_hash: await hash(state),
      browser_hash: await hash(proof),
    }));
    const tokens = await googleToken(config, {
      code,
      grant_type: 'authorization_code',
      redirect_uri: redirectUri,
      code_verifier: attempt.verifier,
    });
    if (!tokens.refresh_token || !tokens.scope?.split(' ').includes(scope))
      return callbackResult(false);
    const account = await about(tokens.access_token);
    await rpc(config, 'store', attempt.company_id, attempt.actor_id, {
      permission_id: account.user.permissionId,
      account_email: account.user.emailAddress,
      encrypted_token: await encrypt(config, attempt.company_id, tokens.refresh_token),
    });
    return callbackResult(true);
  } catch {
    return callbackResult(false);
  }
}
export async function googleDrive(request: Request, env: DriveEnv) {
  const url = new URL(request.url);
  if (url.origin !== origin) return fail(403, 'forbidden');
  const isCallback = url.pathname === base + '/callback';
  if (isCallback && request.method !== 'GET') return fail(405, 'method_not_allowed');
  if (!isCallback && ![base + '/start', base + '/status'].includes(url.pathname))
    return fail(404, 'not_found');
  if (!isCallback && request.method !== 'POST') return fail(405, 'method_not_allowed');
  if (!isCallback && request.headers.get('Origin') !== origin)
    return fail(403, 'forbidden');
  const authorization = request.headers.get('Authorization');
  if (!isCallback && !authorization?.startsWith('Bearer '))
    return fail(401, 'unauthorized');
  const config = configSchema.safeParse(env);
  if (!config.success) return isCallback ? callbackResult(false) : fail(503, 'configuration_required');
  if (isCallback) return callback(request, config.data);
  try {
    const input = z.object({ company_id: z.uuid() }).parse(await boundedJson(request));
    const verified = await fetch(config.data.SUPABASE_URL + '/auth/v1/user', {
      headers: { apikey: config.data.SUPABASE_PUBLISHABLE_KEY, Authorization: authorization ?? '' },
      signal: AbortSignal.timeout(10000),
    });
    if (!verified.ok) return fail(401, 'unauthorized');
    const actor = z.object({ id: z.uuid() }).parse(await verified.json()).id;
    if (url.pathname === base + '/start') {
      const state = random();
      const proof = random();
      const verifier = random();
      await rpc(config.data, 'begin', input.company_id, actor, {
        state_hash: await hash(state),
        browser_hash: await hash(proof),
        verifier,
      });
      const challenge = base64url(new Uint8Array(
        await crypto.subtle.digest('SHA-256', encoder.encode(verifier)),
      ));
      const query = new URLSearchParams({
        client_id: config.data.GOOGLE_DRIVE_CLIENT_ID,
        redirect_uri: redirectUri,
        response_type: 'code',
        scope,
        access_type: 'offline',
        prompt: 'consent select_account',
        state,
        code_challenge: challenge,
        code_challenge_method: 'S256',
      });
      return Response.json(
        { url: 'https://accounts.google.com/o/oauth2/v2/auth?' + query },
        { headers: { 'Set-Cookie': cookie(proof, 600) } },
      );
    }
    const connection = connectionSchema.nullable().parse(
      await rpc(config.data, 'read', input.company_id, actor),
    );
    if (!connection) return Response.json({ status: 'disconnected' });
    try {
      const tokens = await googleToken(config.data, {
        grant_type: 'refresh_token',
        refresh_token: await decrypt(config.data, input.company_id, connection.encrypted_token),
      });
      const account = await about(tokens.access_token);
      if (account.user.permissionId !== connection.permission_id)
        return fail(503, 'account_mismatch');
      return Response.json({
        status: 'connected',
        account: account.user.emailAddress,
        quota: account.storageQuota,
      });
    } catch (error) {
      if (error instanceof Error && error.message === 'reauthorize')
        return Response.json({ status: 'reauthorize', account: connection.account_email });
      return fail(503, 'google_unavailable');
    }
  } catch (error) {
    if (error instanceof Error && error.message === 'forbidden')
      return fail(403, 'forbidden');
    if (error instanceof z.ZodError) return fail(400, 'invalid_request');
    return fail(503, 'integration_unavailable');
  }
}
