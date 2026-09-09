import { defineConfig } from 'vite';
import path from 'path';

export default defineConfig({
  plugins: [
    {
      name: 'js-as-jsx',
      enforce: 'pre',
      async transform(code, id) {
        if (id.endsWith('.js') && id.includes('/source/')) {
          const { transformSync } = await import('esbuild');
          const result = transformSync(code, {
            loader: 'jsx',
            jsx: 'automatic',
          });
          return { code: result.code, map: result.map || null };
        }
      },
    },
  ],
  esbuild: {
    jsx: 'automatic',
  },
  root: '.',
  publicDir: 'public',
  build: {
    outDir: 'build',
    emptyOutDir: true,
  },
  resolve: {
    alias: {
      '~': path.resolve(__dirname, 'source'),
    },
  },
  optimizeDeps: {
    esbuild: {
      loader: { '.js': 'jsx' },
    },
  },
  css: {
    preprocessorOptions: {
      scss: {
        silenceDeprecations: ['color-functions', 'global-builtin', 'import', 'legacy-js-api'],
      },
    },
  },
  define: {
    'process.env.NODE_ENV': JSON.stringify(process.env.NODE_ENV || 'development'),
    'process.env.PUBLIC_URL': JSON.stringify(''),
    'process.env.REACT_APP_MICROSTOPS': JSON.stringify(process.env.REACT_APP_MICROSTOPS || '2'),
  },
});
