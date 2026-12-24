// Serves the project to a browser on this computer, with the types stripped from every .ts file.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { stripTypeScriptTypes } from 'node:module';
import type { AddressInfo } from 'node:net';
import { dirname, extname, join, normalize } from 'node:path';

export const ROOT = join(import.meta.dirname, '..', '..');

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.ts': 'text/javascript',
  '.js': 'text/javascript',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.bin': 'application/octet-stream',
  '.mp4': 'video/mp4',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
};

/** Starts on a free port. Pages may store results with POST /save?path=…, but only inside tools/output. */
export async function serve(port = 0) {
  const server = createServer(async (request, answer) => {
    const url = new URL(request.url ?? '/', 'http://localhost');
    try {
      if (request.method === 'POST') {
        const parts: Buffer[] = [];
        for await (const part of request) parts.push(part as Buffer);
        const file = join(ROOT, 'tools/output', normalize(`/${url.searchParams.get('path')}`));
        await mkdir(dirname(file), { recursive: true });
        await writeFile(file, Buffer.concat(parts));
        answer.end('saved');
        return;
      }
      const file = join(ROOT, normalize(url.pathname));
      const body = await readFile(file);
      answer.writeHead(200, {
        'content-type': TYPES[extname(file)] ?? 'application/octet-stream',
        'cache-control': 'no-store',
      });
      answer.end(extname(file) === '.ts' ? stripTypeScriptTypes(body.toString()) : body);
    } catch {
      answer.writeHead(404).end();
    }
  });
  await new Promise<void>((resolve) => server.listen(port, '127.0.0.1', resolve));
  return { origin: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, close: () => server.close() };
}
