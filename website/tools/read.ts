// Shows the built pages as search engines and assistants get them, without styles, pictures or scripts:
//   node tools/read.ts                      every page
//   node tools/read.ts /solar/ /ar/solar/   these two; --folder takes another built site than dist
// Each page must answer by itself: who is this, what do they do, where, for whom, how to reach them.
import { join } from 'node:path';
import { parseArgs, styleText } from 'node:util';
import { find, read, readPages, words } from './lib/document.ts';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { folder: { type: 'string', default: join(import.meta.dirname, '../dist') } },
});

const pages = readPages(values.folder);
for (const address of positionals.length ? positionals : pages.keys()) {
  const page = pages.get(address);
  if (!page) throw new Error(`There is no page ${address} in ${values.folder}`);
  const description = find(page, 'meta').find(({ attributes }) => attributes.name === 'description');
  const [title] = find(page, 'title');
  const [body] = find(page, 'body');
  console.log(styleText('bold', `\n${address}  ${words(body).split(' ').length} words`));
  console.log(styleText('dim', `${words(title)}\n${description?.attributes.content}\n`));
  console.log(read(body).join('\n'));
}
