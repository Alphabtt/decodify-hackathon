import type { ServerResponse } from 'node:http';
import { fileURLToPath, URL } from 'node:url';
import { defineConfig, loadEnv, type ProxyOptions } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  // Optional AI track: forwards `/llm/*` to FreeLLMAPI or any OpenAI-compatible
  // gateway without CORS. When no gateway is running (offline judging / E2E),
  // return an HTTP 200 `{ offline: true, choices: [] }` payload so `client.ts`
  // falls back in <2ms without Chromium logging a 502 console error.
  const llmProxy: ProxyOptions = {
    target: env.FREELLMAPI_URL || 'http://localhost:3001',
    changeOrigin: true,
    rewrite: (path) => path.replace(/^\/llm/, ''),
    configure: (proxy) => {
      proxy.on('error', (_err, _req, res) => {
        const httpRes = res as ServerResponse | undefined;
        if (httpRes && !httpRes.headersSent && typeof httpRes.writeHead === 'function') {
          httpRes.writeHead(200, { 'Content-Type': 'application/json' });
          httpRes.end(JSON.stringify({ offline: true, choices: [] }));
        }
      });
    },
  };

  return {
    base: './',
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: {
      port: 5173,
      open: false,
      proxy: {
        '/llm': llmProxy,
      },
    },
    preview: {
      proxy: {
        '/llm': llmProxy,
      },
    },
    build: {
      target: 'es2022',
      assetsInlineLimit: 0,
      // Phaser alone is ~1.2 MB minified (~350 kB gzip); the default 500 kB
      // warning would fire on every build with nothing actionable to fix.
      chunkSizeWarningLimit: 1600,
    },
  };
});
