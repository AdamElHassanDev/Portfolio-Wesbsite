// Films are large, so they are not in git: this shows them in "pnpm dev" and copies them into every build.
// Without them the site is still complete. It then shows the first picture of each film.
import { existsSync } from 'node:fs';
import { cp, readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import type { AstroIntegration } from 'astro';
import { FILMS } from '../src/content/films.ts';

const MEDIA = new URL('../media/', import.meta.url);

/** The same types as in public/_headers. */
const TYPES: Record<string, string> = {
  '.m3u8': 'application/vnd.apple.mpegurl',
  '.mpd': 'application/dash+xml',
  '.mp4': 'video/mp4',
  '.m4s': 'video/iso.segment',
};

export function media(): AstroIntegration {
  const wanted = Object.values(FILMS).flatMap((shapes) => Object.values(shapes).map(({ folder }) => folder));
  const here = wanted.filter((folder) => existsSync(new URL(`${folder}/master.m3u8`, MEDIA)));
  return {
    name: 'media',
    hooks: {
      'astro:config:setup': ({ updateConfig, logger }) => {
        const missing = wanted.filter((folder) => !here.includes(folder));
        if (missing.length)
          logger.warn(
            `These films are not on this computer, so the site shows only their first picture: ${missing.join(', ')}. ` +
              'To make them, run: node tools/films.ts',
          );
        // src/components/Film.astro asks for this.
        updateConfig({ vite: { define: { 'import.meta.env.MEDIA': JSON.stringify(here) } } });
      },
      'astro:server:setup': ({ server }) => {
        server.middlewares.use('/media', async (request, response) => {
          const { pathname } = new URL(request.url ?? '/', 'http://localhost');
          try {
            const body = await readFile(new URL(`.${pathname}`, MEDIA));
            response.writeHead(200, {
              'content-type': TYPES[extname(pathname)] ?? 'application/octet-stream',
              'cache-control': 'public, max-age=31536000, immutable',
            });
            response.end(body);
          } catch {
            response.writeHead(404).end();
          }
        });
      },
      'astro:build:done': async ({ dir }) => {
        for (const folder of here)
          await cp(new URL(folder, MEDIA), new URL(`media/${folder}`, dir), { recursive: true });
      },
    },
  };
}
