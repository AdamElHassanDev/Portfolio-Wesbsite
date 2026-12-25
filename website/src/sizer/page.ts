// The calculator in the page: it reads what somebody chooses and says the result in the same moment. Nothing is kept or
// sent. Only the link to WhatsApp takes the result along, when somebody presses it.
import type { Language } from '../i18n/languages.ts';
import { shown } from './picture.ts';
import { report, type Report, type Words } from './say.ts';
import { LEAST_BILL, size, type Home } from './size.ts';
import { STARTS } from './starts.ts';

/** Whole numbers, also from an Arabic keyboard and with a mark for the thousands. */
export function numberIn(text: string) {
  const latin = text.replace(/[٠-٩۰-۹]/g, (digit) => String(digit.charCodeAt(0) & 15));
  const plain = latin.replace(/[\s.,٬](?=\d{3}(?!\d))/g, '').replace(/[,٫]/, '.');
  return Math.round(parseFloat(plain)) || 0;
}

export function startSizer(root: HTMLElement) {
  const words = JSON.parse(root.dataset.sizer!) as Words;
  const language = document.documentElement.lang as Language;
  const form = root.querySelector('form')!;
  const ask = root.querySelector<HTMLAnchorElement>('[data-sizer-ask]')!;
  /** The number is in the page already. */
  const [chat] = ask.href.split('text=');
  const status = root.querySelector('[role="status"]')!;
  const say = [...root.querySelectorAll<HTMLElement>('[data-say]')];
  const parts = [...root.querySelectorAll<SVGElement>('[data-part]')];
  /** What is there only for a shop, with an air conditioner, with a result, or without one. */
  const optional = [...root.querySelectorAll<HTMLElement>('[data-only]')];
  const field = (name: string) => form.elements.namedItem(name) as HTMLInputElement;

  const count = ({ value, dataset }: HTMLInputElement) => Math.min(Math.max(numberIn(value), 0), Number(dataset.most));

  /** The controls have the names of what they set. A kind of home sets all of them, so its names are the list. */
  const read = () => {
    const kind = field('kind').value as Home['kind'];
    const things = Object.keys(STARTS[kind]).map((name) => {
      const input = field(name);
      return [name, input.type === 'checkbox' ? input.checked : count(input)];
    });
    return {
      ...Object.fromEntries(things),
      kind,
      town: field('town').value,
      state: count(field('state')),
    } as Home;
  };

  let pause = 0;
  function show(isWriting = false) {
    const home = read();
    // Whoever writes 450 begins with 4 and 45. That is no bill yet.
    if (isWriting && home.bill < LEAST_BILL) home.bill = 0;
    const result = size(home);
    const said = report(home, words, language, result);
    for (const place of say) {
      const text = said[place.dataset.say as keyof Report];
      place.textContent = text;
      if (place.matches('dd')) place.parentElement!.hidden = !text;
    }
    for (const part of parts) part.dataset.shown = shown(part.dataset.part!, Number(part.dataset.nth), home, result);
    const there = { shop: home.kind === 'shop', air: home.air > 0, result: !result.beyond, beyond: !!result.beyond };
    for (const element of optional) element.hidden = !there[element.dataset.only as keyof typeof there];
    ask.href = `${chat}text=${encodeURIComponent(said.message)}`;
    // A screen reader says the result once, when somebody has finished tapping.
    clearTimeout(pause);
    pause = window.setTimeout(() => {
      if (status.textContent !== said.short) status.textContent = said.short;
    }, 800);
  }

  function start(kind: Home['kind']) {
    for (const [name, value] of Object.entries(STARTS[kind])) {
      const input = field(name);
      if (typeof value === 'boolean') input.checked = value;
      else input.value = name === 'bill' && !value ? '' : String(value);
    }
  }

  function step(input: HTMLInputElement, by: number) {
    input.value = String(Math.min(Math.max(count(input) + by, 0), Number(input.dataset.most)));
    show();
  }

  form.addEventListener('input', ({ target }) => {
    const { name, value } = target as HTMLInputElement;
    if (name === 'kind') start(value as Home['kind']);
    show(name === 'bill');
  });
  // What cannot be is corrected when somebody goes on, not while they write.
  form.addEventListener('change', ({ target }) => {
    const input = target as HTMLInputElement;
    if (input.dataset.most && (input.value || input.name !== 'bill')) input.value = String(count(input));
    show();
  });
  form.addEventListener('click', ({ target }) => {
    const button = (target as Element).closest<HTMLElement>('[data-step]');
    if (button) step(button.parentElement!.querySelector('input')!, Number(button.dataset.step));
  });
  form.addEventListener('keydown', (event) => {
    const input = event.target as HTMLInputElement;
    if (!input.dataset.most) return;
    // This closes the keyboard of a phone. Whoever has a real one keeps their place.
    if (event.key === 'Enter' && matchMedia('(hover: none)').matches) input.blur();
    const by = { ArrowUp: 1, ArrowDown: -1 }[event.key];
    if (!by) return;
    event.preventDefault();
    step(input, by);
  });

  // The browser may have kept what somebody chose before they went on to another page.
  show();
  clearTimeout(pause);
  form.inert = false;
}
