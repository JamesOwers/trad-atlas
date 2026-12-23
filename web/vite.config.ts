import { defineConfig } from 'vite';
export default defineConfig(({ mode }) => ({
  base: '/trad-atlas/',
  publicDir: '../LICENSES',
  build: {
    minify: mode !== 'test',
    rollupOptions: {
      input: [
        'index',
        'festivals',
        'stages',
        'network',
        'guide',
        'about',
        'map',
        'musicians',
        'changelog',
      ].map((name) => name + '.html'),
    },
  },
}));
