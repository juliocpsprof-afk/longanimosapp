import { expect, it } from 'vitest';
import { createPublicSupabaseClient } from './client';
it('aceita configuração local pública sem acessar a rede', () => {
  expect(
    createPublicSupabaseClient({
      url: 'http://127.0.0.1:54321',
      publishableKey: 'sb_publishable_example_only',
    }),
  ).toBeDefined();
});
it.each(['sb_secret_example_only', 'service_role', 'eyJhbGciOiJIUzI1NiJ9'])(
  'rejeita chave não publicável: %s',
  (publishableKey) => {
    expect(() =>
      createPublicSupabaseClient({
        url: 'https://example.supabase.co',
        publishableKey,
      }),
    ).toThrow();
  },
);
it('rejeita HTTP remoto', () => {
  expect(() =>
    createPublicSupabaseClient({
      url: 'http://example.com',
      publishableKey: 'sb_publishable_example_only',
    }),
  ).toThrow();
});
