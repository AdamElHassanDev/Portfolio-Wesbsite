// The small shop to try, open: somebody presses a button, and the order goes its way. What an order changes, stock.ts
// knows. Here it is shown: a dot carries it along the line, and the pieces leave the shelf one after the other.
import { GOODS } from '../../content/shop.ts';
import {
  OPENING,
  canChange,
  canSend,
  change,
  invoice,
  isFull,
  levelOf,
  refill,
  send,
  total,
  type Shop,
} from './stock.ts';

type Point = [x: number, y: number];

/** Milliseconds from one piece to the next. */
const BEAT = 110;
/** How long the dot is on its way: a moment to start, and so many milliseconds for every pixel. */
const [START, PACE] = [260, 0.75];
/** So many pixels it moves to show where it will go. */
const NUDGE = 9;

const calm = matchMedia('(prefers-reduced-motion: reduce)');

const find = (root: Element, name: string) => root.querySelector<HTMLElement>(`[data-${name}]`)!;
const all = (root: Element, name: string) => [...root.querySelectorAll<HTMLElement>(`[data-${name}]`)];
const wait = (time: number) => new Promise((done) => setTimeout(done, time));
const middle = (thing: Element): Point => {
  const { left, top, width, height } = thing.getBoundingClientRect();
  return [left + width / 2, top + height / 2];
};
/** Puts another number into a thing. "$17", "17 $" and "17$" stay as their language writes them. */
const count = (thing: Element, value: number) => {
  const place = find(thing, 'count');
  place.textContent = place.textContent!.replace(/\d+/, `${value}`);
};
/** A button that has nothing to do at the moment. It keeps its place, its name and the focus. */
const rest = (button: Element, isIdle: boolean) => button.setAttribute('aria-disabled', `${isIdle}`);

export function open(section: HTMLElement) {
  const [dot, status, desk, screen, paper] = ['dot', 'status', 'desk', 'screen', 'paper'].map((n) => find(section, n));
  const [sendIt, createIt, refillIt] = ['send', 'create', 'refill'].map((name) => find(section, name));
  const [wares, asked, lanes] = ['ware', 'asked', 'lane'].map((name) => all(section, name));
  const isRtl = getComputedStyle(section).direction === 'rtl';

  let shop = OPENING;
  /** Ends when somebody presses the next button. */
  let turn = new AbortController();

  const showPhone = () => {
    wares.forEach((ware, i) => {
      ware.dataset.level = levelOf(shop.stock[i]);
      count(ware, shop.basket[i]);
      rest(find(ware, 'fewer'), !canChange(shop, i, -1));
      rest(find(ware, 'more'), !canChange(shop, i, 1));
    });
    count(sendIt, total(shop.basket));
    rest(sendIt, !canSend(shop));
    section.toggleAttribute('data-sent', !!shop.order);
  };

  const showCounter = () => {
    const order = shop.order ?? shop.paid;
    asked.forEach((item, i) => {
      item.hidden = !order?.[i];
      if (order) count(item, order[i]);
    });
    if (shop.paid) count(paper, total(shop.paid));
    paper.toggleAttribute('data-out', !!shop.paid);
    if (shop.paid) section.dataset.sold = '';
    rest(createIt, !shop.order);
  };

  const showLane = (lane: HTMLElement, left: number) => {
    count(lane, left);
    all(lane, 'piece').forEach((piece, i) => piece.toggleAttribute('data-gone', i >= left));
  };
  const showStore = () => {
    lanes.forEach((lane, i) => {
      showLane(lane, shop.stock[i]);
      lane.dataset.level = levelOf(shop.stock[i]);
    });
    rest(refillIt, isFull(shop));
  };

  /** Whoever is faster than the dot finds everything done that was still on its way. */
  const begin = (next: Shop) => {
    turn.abort();
    turn = new AbortController();
    for (const move of dot.getAnimations()) move.cancel();
    showPhone();
    showCounter();
    showStore();
    shop = next;
    return turn.signal;
  };

  /** Read aloud: the words and numbers that have changed, as they stand on the page. */
  const say = (...parts: (Element | string)[]) => {
    const words = parts.map((part) => (typeof part === 'string' ? part : part.textContent!));
    status.textContent = words.map((text) => text.replace(/\s+/g, ' ').trim()).join('. ');
  };
  const nameOf = (i: number) => find(wares[i], 'name').textContent!;
  const signOf = (i: number) => find(lanes[i], levelOf(shop.stock[i]) === 'out' ? 'none' : 'few').textContent!;
  const sayStock = () =>
    GOODS.map((_, i) => {
      const [left, isLow] = [shop.stock[i], levelOf(shop.stock[i]) !== 'plenty'];
      return `${nameOf(i)}: ${left}${isLow ? `, ${signOf(i)}` : ''}`;
    });

  // --- The way of the dot ---

  /** Along the edge of the desk to the foot of the screen, and up into it. */
  const toCounter = (): Point[] => {
    const [from, [x]] = [middle(dot), middle(screen)];
    const edge = desk.getBoundingClientRect().top;
    return [from, [from[0], edge], [x, edge], [x, screen.getBoundingClientRect().bottom]];
  };
  /** From there to the end of the desk, and to the shelf with these goods. */
  const toShelf = (good: number): Point[] => {
    const [[x], { top, left, right }] = [middle(screen), desk.getBoundingClientRect()];
    const [end, shelf] = [isRtl ? left : right, find(lanes[good], 'pieces').getBoundingClientRect().bottom];
    return [
      [x, top],
      [end, top],
      [end, shelf],
      [middle(lanes[good])[0], shelf],
    ];
  };

  const go = async (way: Point[], signal: AbortSignal) => {
    if (calm.matches) return;
    for (const move of dot.getAnimations()) move.cancel();
    const [x, y] = middle(dot);
    const steps = way.map((p, i) => (i ? Math.hypot(p[0] - way[i - 1][0], p[1] - way[i - 1][1]) : 0));
    const length = steps.reduce((sum, step) => sum + step);
    let far = 0;
    const frames = way.map(([px, py], i) => {
      far += steps[i];
      return { offset: far / length, opacity: 1, transform: `translate(${px - x}px, ${py - y}px)` };
    });
    const move = dot.animate(frames, {
      duration: START + length * PACE,
      easing: 'cubic-bezier(0.5, 0, 0.25, 1)',
      fill: 'forwards',
    });
    signal.addEventListener('abort', () => move.cancel());
    // It has arrived, or the next button was faster.
    await move.finished.catch(() => {});
  };

  /** Shows where it begins: the dot moves a little towards the counter. */
  const hint = () => {
    if (calm.matches || !canSend(shop)) return;
    const [[x, y], ...others] = toCounter();
    const [ax, ay] = others.find((p) => Math.hypot(p[0] - x, p[1] - y) > 1)!;
    const far = Math.hypot(ax - x, ay - y) / NUDGE;
    const there = `translate(${(ax - x) / far}px, ${(ay - y) / far}px)`;
    dot.animate({ transform: ['none', there, 'none'] }, { duration: 520, easing: 'ease-in-out' });
  };

  // --- What somebody presses ---

  wares.forEach((ware, i) => {
    for (const [name, by] of [
      ['fewer', -1],
      ['more', 1],
    ] as const)
      find(ware, name).addEventListener('click', () => {
        if (!canChange(shop, i, by)) return;
        begin(change(shop, i, by));
        showPhone();
        say(`${nameOf(i)}: ${shop.basket[i]}`, find(sendIt, 'count'));
      });
  });

  sendIt.addEventListener('click', async () => {
    if (!canSend(shop)) return;
    const signal = begin(send(shop));
    showPhone();
    const order = GOODS.flatMap((_, i) => (shop.order![i] ? `${shop.order![i]} ${nameOf(i)}` : []));
    say(find(section, 'counter'), ...order, find(sendIt, 'count'));
    find(section, 'house').scrollIntoView({ block: 'nearest' });
    await go(toCounter(), signal);
    if (signal.aborted) return;
    for (const move of dot.getAnimations()) move.cancel();
    showCounter();
  });

  createIt.addEventListener('click', async () => {
    if (!shop.order) return hint();
    const order = shop.order;
    const signal = begin(invoice(shop));
    showCounter();
    say(paper, find(section, 'store'), ...sayStock());
    find(section, 'house').scrollIntoView({ block: 'nearest' });
    const isAsked = (i: number) => order[i] > 0;
    const low = lanes.findIndex((_, i) => isAsked(i) && levelOf(shop.stock[i]) !== 'plenty');
    const goal = low < 0 ? order.findIndex(Boolean) : low;
    await go(toShelf(goal), signal);
    await sell(signal);
    if (signal.aborted) return;
    // On a shelf that is nearly empty the dot stays as its sign.
    if (low >= 0) await go([toShelf(goal).at(-1)!, middle(find(lanes[goal], 'count'))], signal);
    if (signal.aborted) return;
    for (const move of dot.getAnimations()) move.cancel();
    showStore();
    showPhone();
    if (!calm.matches) dot.animate({ transform: ['scale(0)', 'none'] }, { duration: 200, easing: 'ease-out' });
  });

  refillIt.addEventListener('click', async () => {
    if (isFull(shop)) return;
    const signal = begin(refill(shop));
    lanes.forEach((lane, i) => (lane.dataset.level = levelOf(shop.stock[i])));
    rest(refillIt, true);
    showPhone();
    say(find(section, 'store'), ...sayStock());
    await sell(signal);
  });

  /** The pieces leave the shelves one after the other, or come back, and the numbers count along. */
  const sell = async (signal: AbortSignal) => {
    for (const [i, lane] of lanes.entries()) {
      let left = Number(find(lane, 'count').textContent);
      while (left !== shop.stock[i] && !signal.aborted) {
        left += Math.sign(shop.stock[i] - left);
        showLane(lane, left);
        if (!calm.matches) await wait(BEAT);
      }
    }
  };

  begin(OPENING);
  // Until here nobody has seen the buttons, because nothing would have happened.
  section.dataset.works = '';
  const first = new IntersectionObserver(
    (entries) => {
      if (!entries.at(-1)!.isIntersecting) return;
      first.disconnect();
      hint();
    },
    { threshold: 1 },
  );
  first.observe(sendIt);
}
