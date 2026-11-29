import { z } from 'zod';
export interface LoginEnv {
  SUPABASE_URL?: string;
  SUPABASE_PUBLISHABLE_KEY?: string;
  SUPABASE_SECRET_KEY?: string;
}
const inputSchema = z.object({
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z][a-z0-9._-]{2,31}$/),
  password: z.string().min(1).max(256),
});
const lookupSchema = z.object({
  allowed: z.boolean(),
  email: z.email().nullable().optional(),
});
const tokenSchema = z.object({
  access_token: z.string().min(1),
  refresh_token: z.string().min(1),
});
const errorResponse = (status: number, error: string) =>
  Response.json(
    { error },
    { status, headers: status === 429 ? { 'Retry-After': '60' } : {} },
  );
export async function boundedJson(request: Request): Promise<unknown> {
  if (!request.body) throw new Error('Empty body');
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const next = await reader.read();
      if (next.done) break;
      size += next.value.byteLength;
      if (size > 4096) throw new Error('Body too large');
      chunks.push(next.value);
    }
  } finally {
    await reader.cancel();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  return JSON.parse(new TextDecoder().decode(bytes));
}
export async function login(
  request: Request,
  env: LoginEnv,
): Promise<Response> {
  if (request.method !== 'POST')
    return new Response(null, { status: 405, headers: { Allow: 'POST' } });
  if (request.headers.get('Origin') !== new URL(request.url).origin)
    return errorResponse(403, 'forbidden');
  if (
    request.headers.get('Content-Type')?.split(';')[0]?.trim() !==
    'application/json'
  )
    return errorResponse(415, 'invalid_request');
  let input: z.infer<typeof inputSchema>;
  try {
    input = inputSchema.parse(await boundedJson(request));
  } catch {
    return errorResponse(400, 'invalid_request');
  }
  let origin: string;
  try {
    const parsed = new URL(env.SUPABASE_URL ?? '');
    if (
      parsed.protocol !== 'https:' ||
      !parsed.hostname.endsWith('.supabase.co') ||
      parsed.username ||
      parsed.password
    )
      throw new Error('Invalid origin');
    origin = parsed.origin;
  } catch {
    return errorResponse(503, 'unavailable');
  }
  if (
    !env.SUPABASE_SECRET_KEY?.startsWith('sb_secret_') ||
    !env.SUPABASE_PUBLISHABLE_KEY?.startsWith('sb_publishable_')
  )
    return errorResponse(503, 'unavailable');
  try {
    const secret = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(env.SUPABASE_SECRET_KEY),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign'],
    );
    // Em produção este header é definido pela Cloudflare. Sem IP, falha fechada.
    const ip = request.headers.get('CF-Connecting-IP');
    if (!ip) return errorResponse(503, 'unavailable');
    const signature = await crypto.subtle.sign(
      'HMAC',
      secret,
      new TextEncoder().encode(ip),
    );
    const ipHash = Array.from(new Uint8Array(signature), (b) =>
      b.toString(16).padStart(2, '0'),
    ).join('');
    const lookup = await fetch(`${origin}/rest/v1/rpc/resolve_login_identity`, {
      method: 'POST',
      headers: {
        apikey: env.SUPABASE_SECRET_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ p_username: input.username, p_ip_hash: ipHash }),
      signal: AbortSignal.timeout(10000),
    });
    if (!lookup.ok) return errorResponse(503, 'unavailable');
    const identity = lookupSchema.parse(await lookup.json());
    if (!identity.allowed) return errorResponse(429, 'rate_limited');
    // Usuário desconhecido percorre também a etapa Auth; nunca responder com e-mail ou existência.
    const auth = await fetch(`${origin}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: {
        apikey: env.SUPABASE_PUBLISHABLE_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email: identity.email ?? `${crypto.randomUUID()}@invalid.invalid`,
        password: input.password,
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (auth.status === 429) return errorResponse(429, 'rate_limited');
    if (auth.status >= 500) return errorResponse(503, 'unavailable');
    if (!auth.ok || !identity.email)
      return errorResponse(401, 'invalid_credentials');
    const tokens = tokenSchema.parse(await auth.json());
    return Response.json(tokens);
  } catch {
    return errorResponse(503, 'unavailable');
  }
}
