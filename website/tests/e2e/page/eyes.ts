// Looks at a page as a person does: which words can be read at this moment, and what covers the others.
import type { Page } from '@playwright/test';
import { HOOKS } from '../contract.ts';

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** One line of text. The box holds the letters, without the empty room above and below them. */
export interface Line extends Box {
  element: Element;
  text: string;
}

/** Runs inside the page, so it uses nothing from outside. */
function open(skip: string) {
  const PICTURES = 'img, video, canvas, iframe, object';
  /** Why words cannot be read that come or go with the scrolling. They are there, but not for reading at this moment. */
  const FADING = 'always fading in or out';
  const range = document.createRange();
  const solid = new CSSStyleSheet();
  solid.replaceSync('*, *::before, *::after { pointer-events: auto !important }');

  const describe = (element: Element) => {
    const text = (element.getAttribute('aria-label') ?? element.textContent).replace(/\s+/g, ' ').trim();
    const name = element.id ? `#${element.id}` : [...element.classList].map((c) => `.${c}`).join('');
    return `<${element.localName}${name}>${text ? ` "${text.slice(0, 48)}"` : ''}`;
  };

  /** False for what is not drawn, for words of one pixel that only screen readers find, and for the skip link. */
  function shown(element: Element) {
    if (element.closest(skip)) return false;
    if (!element.checkVisibility({ opacityProperty: true, visibilityProperty: true, contentVisibilityAuto: true }))
      return false;
    for (let part: Element | null = element; part; part = part.parentElement) {
      const { clipPath, display, overflowX } = getComputedStyle(part);
      // Chrome calls a <g> visible that is not displayed.
      if (display === 'none' || clipPath.startsWith('inset(50%')) return false;
      if (overflowX === 'visible') continue;
      const { width, height } = part.getBoundingClientRect();
      if (width <= 1 && height <= 1) return false;
    }
    return true;
  }

  const alpha = (colour: string) => {
    const [, share] = /^(?:rgba\(.+,|.+\/)\s*([\d.]+)\)$/.exec(colour) ?? [];
    return share === undefined ? 1 : Number(share);
  };

  const isPicture = (element: Element) =>
    element.matches(PICTURES) ||
    element instanceof SVGGeometryElement ||
    getComputedStyle(element).backgroundImage !== 'none';

  const paints = (element: Element) =>
    shown(element) &&
    (isPicture(element) || element.matches('input, textarea') || alpha(getComputedStyle(element).backgroundColor) > 0);

  /** While this works, every element can be found at a point, also the ones that let clicks through. */
  function openly<T>(work: () => T) {
    document.adoptedStyleSheets.push(solid);
    try {
      return work();
    } finally {
      document.adoptedStyleSheets.pop();
    }
  }

  /** What keeps an element from being seen at a point: something in front of it, or the box that cuts it off. */
  function hides(element: Element, x: number, y: number): Element | undefined {
    const all = document.elementsFromPoint(x, y);
    for (const front of all) {
      if (front === element || element.contains(front)) return undefined;
      if (!front.contains(element) && paints(front)) return front;
    }
    return all.find((front) => front.contains(element)) ?? document.documentElement;
  }

  function lines(): Line[] {
    const found: Line[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node; (node = walker.nextNode() as Text | null);) {
      const element = node.parentElement!;
      if (!node.data.trim() || !shown(element)) continue;
      const size = parseFloat(getComputedStyle(element).fontSize);
      range.selectNodeContents(node);
      for (const { left, right, top, bottom, width, height } of range.getClientRects()) {
        if (width <= 1) continue;
        const [middle, half] = [(top + bottom) / 2, Math.min(size, height) * 0.35];
        // Enough to recognise it, and only whole words.
        const [text] = /^.{0,60}\S*/.exec(node.data.replace(/\s+/g, ' ').trim())!;
        found.push({ element, text, left, right, top: middle - half, bottom: middle + half });
      }
    }
    return found;
  }

  const inside = (small: Box, large: Box, slack = 1) =>
    small.left >= large.left - slack &&
    small.top >= large.top - slack &&
    small.right <= large.right + slack &&
    small.bottom <= large.bottom + slack;

  const onScreen = (box: Box) => inside(box, { left: 0, top: 0, right: innerWidth, bottom: innerHeight });

  const above = (element: Element): Element[] =>
    element.parentElement ? [element.parentElement, ...above(element.parentElement)] : [];

  /** True while the way down the page fades an element in or out. Afterwards it is as solid as it stays. */
  const isFading = (element: Element) =>
    [element, ...above(element)].some(
      (part) =>
        getComputedStyle(part).opacity !== '1' &&
        part.getAnimations().some(({ timeline, effect }) => {
          if (timeline instanceof DocumentTimeline || !(effect instanceof KeyframeEffect)) return false;
          const progress = effect.getComputedTiming().progress ?? 0;
          return progress > 0 && progress < 1 && effect.getKeyframes().some((frame) => 'opacity' in frame);
        }),
    );

  /** Why a line cannot be read at this moment, or nothing if it can. */
  function obstacle(line: Line): string | undefined {
    if (!onScreen(line)) return 'never on the screen';
    const [width, height] = [line.right - line.left, line.bottom - line.top];
    // The four corners and three points in the middle.
    for (const [across, down] of [
      [0.02, 0.1],
      [0.98, 0.1],
      [0.02, 0.9],
      [0.98, 0.9],
      [0.25, 0.5],
      [0.5, 0.5],
      [0.75, 0.5],
    ]) {
      const front = hides(line.element, line.left + width * across, line.top + height * down);
      if (!front) continue;
      if (!front.contains(line.element)) return `behind ${describe(front)}`;
      const edge = above(line.element).find(
        (part) => getComputedStyle(part).overflow !== 'visible' && !inside(line, part.getBoundingClientRect()),
      );
      return `cut off by ${describe(edge ?? front)}`;
    }
    return isFading(line.element) ? FADING : undefined;
  }

  /** Scrolls until an element stands in the middle of the screen, but only as far as a visitor could. */
  function bring(element: Element) {
    element.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
    for (const part of above(element))
      if (part.parentElement !== document.documentElement && getComputedStyle(part).overflow === 'hidden')
        part.scrollTo(0, 0);
  }

  return { FADING, describe, shown, alpha, isPicture, paints, openly, hides, lines, inside, onScreen, obstacle, bring };
}

export type Eyes = ReturnType<typeof open>;

/** Belongs to one document: after going to another page, new eyes are needed. */
export const openEyes = (page: Page) => page.evaluateHandle(open, HOOKS.skip);
