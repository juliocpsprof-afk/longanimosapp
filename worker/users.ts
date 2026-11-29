import { z } from 'zod';
import { boundedJson, type LoginEnv } from './login';
const inputSchema = z.object({
  request_id: z.uuid(),
  company_id: z.uuid(),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z][a-z0-9._-]{2,31}$/),
  password: z.string().min(15).max(128),
  role: z.enum(['administrator', 'service_sales']),
});
const failure = (status: number) =>
  Response.json(
    {
      error:
        status === 409
          ? 'conflict'
          : status === 403
            ? 'forbidden'
            : status === 429
              ? 'rate_limited'
              : 'unavailable',
    },
    { status },
  );
export async function createUser(
  request: Request,
  env: LoginEnv,
): Promise<Response> {
  if (request.method !== 'POST')
    return new Response(null, { status: 405, headers: { Allow: 'POST' } });
  if (request.headers.get('Origin') !== new URL(request.url).origin)
    return failure(403);
  if (
    request.headers.get('Content-Type')?.split(';')[0]?.trim() !==
    'application/json'
  )
    return failure(415);
  const authorization = request.headers.get('Authorization');
  if (!authorization?.startsWith('Bearer ')) return failure(401);
  let input: z.infer<typeof inputSchema>;
  try {
    input = inputSchema.parse(await boundedJson(request));
  } catch {
    return failure(400);
  }
  let origin: string;
  try {
    const url = new URL(env.SUPABASE_URL ?? '');
    if (
      url.protocol !== 'https:' ||
      !url.hostname.endsWith('.supabase.co') ||
      url.username ||
      url.password
    )
      throw Error();
    origin = url.origin;
  } catch {
    return failure(503);
  }
  if (
    !env.SUPABASE_SECRET_KEY?.startsWith('sb_secret_') ||
    !env.SUPABASE_PUBLISHABLE_KEY?.startsWith('sb_publishable_')
  )
    return failure(503);
  const userHeaders = {
    apikey: env.SUPABASE_PUBLISHABLE_KEY,
    Authorization: authorization,
    'Content-Type': 'application/json',
  };
  const serverHeaders = {
    apikey: env.SUPABASE_SECRET_KEY,
    'Content-Type': 'application/json',
  };
  const post = (path: string, headers: Record<string, string>, body: unknown) =>
    fetch(`${origin}${path}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10000),
    });
  try {
    // Auth validates the bearer; the RPC then verifies MFA, active membership and admin role.
    const verified = await fetch(`${origin}/auth/v1/user`, {
      headers: userHeaders,
      signal: AbortSignal.timeout(10000),
    });
    if (!verified.ok) return failure(verified.status >= 500 ? 503 : 401);
    const reserve = await post(
      '/rest/v1/rpc/begin_user_provisioning',
      userHeaders,
      {
        p_request: input.request_id,
        p_company: input.company_id,
        p_username: input.username,
        p_role: input.role,
      },
    );
    if (!reserve.ok) {
      const error = z
        .object({ code: z.string() })
        .safeParse(await reserve.json());
      const code = error.success ? error.data.code : '';
      return failure(
        code === '42501'
          ? 403
          : code === '23505'
            ? 409
            : code === 'P0429'
              ? 429
              : 503,
      );
    }
    const task = z
      .object({ id: z.uuid(), email: z.email() })
      .parse(await reserve.json());
    const created = await post('/auth/v1/admin/users', serverHeaders, {
      email: task.email,
      password: input.password,
      email_confirm: true,
    });
    if (!created.ok) return failure(503);
    const user = z.object({ id: z.uuid() }).parse(await created.json());
    const completed = await post(
      '/rest/v1/rpc/complete_user_provisioning',
      serverHeaders,
      { p_request: task.id, p_user: user.id },
    );
    // Never delete after an ambiguous response: the completion may have committed.
    // An unfinished account has no membership/username and cannot access business data.
    if (!completed.ok) return failure(503);
    return Response.json({ user_id: user.id }, { status: 201 });
  } catch {
    return failure(503);
  }
}
