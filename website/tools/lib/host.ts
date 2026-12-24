import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { networkInterfaces } from 'node:os';
import { createLine, type Line } from './line.ts';
import { openPages } from './pages.ts';

export interface HostOptions extends Line {
  folder: string;
  port?: number;
  /** Also answers other devices in the same network. */
  open?: boolean;
}

/** Serves a built site on this computer. Port 0 is any free one. */
export async function host({ folder, port = 0, open = false, ...line }: HostOptions) {
  const pages = openPages(folder);
  const send = createLine(line);
  const server = createServer((request, response) => {
    const asked = new Headers(request.headers as Record<string, string>);
    const url = new URL(`http://${asked.get('host')}${request.url}`);
    const { status, headers, body } = pages(url, asked, request.method);
    // Phones reach this computer without https, so they must not be told to insist on it.
    const policy = headers.get('content-security-policy');
    if (open && policy) headers.set('content-security-policy', policy.replace(/;\s*upgrade-insecure-requests/, ''));
    response.writeHead(status, Object.fromEntries(headers));
    void send(body, response);
  });
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject).listen(port, open ? '0.0.0.0' : '127.0.0.1', resolve);
  });
  const address = (name: string) => `http://${name}:${(server.address() as AddressInfo).port}`;
  const others = Object.values(networkInterfaces()).flatMap((list) =>
    (list ?? []).filter(({ family, internal }) => family === 'IPv4' && !internal).map((entry) => entry.address),
  );
  return {
    origin: address('127.0.0.1'),
    others: open ? others.map(address) : [],
    close: () => {
      server.closeAllConnections();
      server.close();
    },
  };
}
