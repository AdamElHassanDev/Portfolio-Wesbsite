// What a phone needs to put the site on its home screen, once for each language.
import type { APIRoute } from 'astro';
import { siteName } from '../../content/site.ts';
import { direction, languagePaths, messages, path, type Language } from '../../i18n/index.ts';
import tokens from '../../styles/tokens.css?raw';
import { colour } from '../../styles/tokens.ts';

export const getStaticPaths = languagePaths;

export const GET: APIRoute<{ language: Language }> = ({ props: { language } }) =>
  Response.json({
    name: siteName(language),
    description: messages(language).meta.description,
    lang: language,
    dir: direction(language),
    start_url: path(language),
    // An ordinary page in the browser. Any other value makes Android offer to install the site, with a banner that
    // covers the WhatsApp button.
    display: 'browser',
    theme_color: colour(tokens, 'band', 'light'),
    background_color: colour(tokens, 'paper', 'light'),
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  });
