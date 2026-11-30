// @ts-check
import { defineConfig, fontProviders } from 'astro/config';

import tailwindcss from '@tailwindcss/vite';
import vercel from '@astrojs/vercel';

// https://astro.build/config
export default defineConfig({
  vite: {
    plugins: [tailwindcss()]
  },

  adapter: vercel(),

  fonts: [
    {
      provider: fontProviders.google(),
      name: 'Chakra Petch',
      cssVariable: '--font-chakra',
      weights: [500, 600, 700],
      // Italic is for rank letters. Browsers only download the faces a page uses.
      styles: ['normal', 'italic'],
      fallbacks: ['ui-sans-serif', 'system-ui', 'sans-serif']
    },
    {
      provider: fontProviders.google(),
      name: 'Atkinson Hyperlegible Next',
      cssVariable: '--font-atkinson',
      weights: [400, 700],
      fallbacks: ['ui-sans-serif', 'system-ui', 'sans-serif']
    },
    {
      provider: fontProviders.google(),
      name: 'Martian Mono',
      cssVariable: '--font-martian',
      weights: [400, 700],
      fallbacks: ['ui-monospace', 'monospace']
    },
    // The hero character card's trading-card faces (from the user's card mock).
    {
      provider: fontProviders.google(),
      name: 'Bebas Neue',
      cssVariable: '--font-bebas',
      weights: [400],
      fallbacks: ['Oswald', 'sans-serif']
    },
    {
      provider: fontProviders.google(),
      name: 'Oswald',
      cssVariable: '--font-oswald',
      weights: [700],
      fallbacks: ['sans-serif']
    },
    {
      provider: fontProviders.google(),
      name: 'Rajdhani',
      cssVariable: '--font-rajdhani',
      weights: [700],
      fallbacks: ['sans-serif']
    },
    {
      provider: fontProviders.google(),
      name: 'Cinzel',
      cssVariable: '--font-cinzel',
      weights: [800],
      fallbacks: ['Georgia', 'serif']
    }
  ]
});
