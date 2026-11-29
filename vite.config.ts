import { randomBytes } from 'node:crypto';
import { fileURLToPath, URL } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { cloudflare } from '@cloudflare/vite-plugin';

export default defineConfig(({ command, isPreview, mode }) => {
  // Nonce efêmero por sessão do dev server, nunca presente no build publicado.
  const nonce =
    command === 'serve' && !isPreview
      ? randomBytes(32).toString('base64')
      : null;
  const configuredUrl = loadEnv(mode, process.cwd(), 'VITE_').VITE_SUPABASE_URL;
  const parsed = configuredUrl ? new URL(configuredUrl) : null;
  if (
    parsed &&
    !(
      parsed.protocol === 'https:' && parsed.hostname.endsWith('.supabase.co')
    ) &&
    !(
      parsed.protocol === 'http:' &&
      ['localhost', '127.0.0.1'].includes(parsed.hostname)
    )
  )
    throw new Error('Origem Supabase não autorizada');
  return {
    html: nonce ? { cspNonce: nonce } : {},
    define: {
      __DEV_CSP_NONCE__: JSON.stringify(nonce),
      __SUPABASE_ORIGIN__: JSON.stringify(parsed?.origin ?? ''),
    },
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'local-client-address',
        apply: 'serve',
        configureServer(server) {
          // Somente Vite dev: usa o endereço da conexão local, nunca o header do cliente.
          // Não é incluído no Worker publicado nem altera o comportamento de produção.
          server.middlewares.use((request, _response, next) => {
            const address = request.socket.remoteAddress;
            if (address) request.headers['cf-connecting-ip'] = address;
            next();
          });
        },
      },
      cloudflare(),
    ],
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    server: { port: 5173, strictPort: true },
    preview: { port: 4173, strictPort: true },
  };
});
