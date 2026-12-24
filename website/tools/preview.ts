// Shows the built site exactly as Cloudflare Pages will send it: pnpm preview [options]
// --rate    thousands of bytes a second, for example 80 for a poor phone line
// --delay   milliseconds before every answer begins, for example 300
// --open    also for phones and tablets in the same network
// --port    default 4321, or any free one if that is taken
// --folder  default dist
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { host } from './lib/host.ts';

const { values } = parseArgs({
  options: {
    rate: { type: 'string' },
    delay: { type: 'string' },
    open: { type: 'boolean' },
    port: { type: 'string' },
    folder: { type: 'string', default: join(import.meta.dirname, '../dist') },
  },
});
const folder = resolve(values.folder);
if (!existsSync(join(folder, 'index.html'))) {
  console.error(`There is no built site in ${folder}. Run pnpm build first.`);
  process.exit(1);
}
const number = (text?: string) => (text === undefined ? undefined : Number(text));
const options = { folder, rate: number(values.rate), delay: number(values.delay), open: values.open };
const site = values.port
  ? await host({ ...options, port: Number(values.port) })
  : await host({ ...options, port: 4321 }).catch(() => host(options));
console.log([site.origin, ...site.others].join('\n'));
