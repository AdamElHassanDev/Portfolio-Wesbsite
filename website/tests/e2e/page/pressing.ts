// Everything that can be pressed must be large enough for a finger, and nothing may lie in its way.
import type { Box, Eyes } from './eyes.ts';

/** Runs inside the page, so it uses nothing from outside. */
export function startPressing(eyes: Eyes) {
  const CONTROLS = 'a[href], button, input:not([type="hidden"]), select, textarea, summary, [role="button"]';
  const FINGER = 44;
  /** The least room between the words and signs of two neighbours. */
  const GAP = 4;
  const met = new Map<Element, string>();

  const at = (x: number, y: number) => document.elementFromPoint(x, y);

  /** A link in the middle of a sentence is as high as its line, and that is fine. */
  function inSentence(control: Element) {
    const words = (element: Element) => element.textContent.trim().length;
    return getComputedStyle(control).display === 'inline' && words(control.parentElement!) > words(control) + 3;
  }

  /** Not half behind a bar. */
  function whole(element: Element) {
    const { left, right, top, bottom } = element.getBoundingClientRect();
    return [left + 1, right - 1].every((x) => [top + 1, bottom - 1].every((y) => !eyes.hides(element, x, y)));
  }

  /** What one sees of a sign. A link can cut off what reaches over its edge. */
  function visible(sign: Element, control: Element): Box {
    const [box, edge] = [sign.getBoundingClientRect(), control.getBoundingClientRect()];
    if (getComputedStyle(control).overflow === 'visible') return box;
    return {
      left: Math.max(box.left, edge.left),
      top: Math.max(box.top, edge.top),
      right: Math.min(box.right, edge.right),
      bottom: Math.min(box.bottom, edge.bottom),
    };
  }

  /** The names of two neighbours that nearly touch. */
  function crowded(controls: Element[]) {
    const lines = eyes.lines();
    const parts = eyes
      .openly(() => controls.filter(whole))
      .map((control) => ({
        control,
        boxes: [
          ...lines.filter(({ element }) => control.contains(element)),
          ...[...control.querySelectorAll('svg, img')].filter(eyes.shown).map((sign) => visible(sign, control)),
        ] as Box[],
      }));
    const near = (a: Box, b: Box) =>
      Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2 &&
      Math.max(a.left, b.left) - Math.min(a.right, b.right) < GAP;
    return parts.flatMap((one, i) =>
      parts
        .slice(i + 1)
        .filter(({ control }) => !control.contains(one.control) && !one.control.contains(control))
        .filter(({ boxes }) => boxes.some((box) => one.boxes.some((other) => near(box, other))))
        .map(({ control }) => `${eyes.describe(control)} stands too close to ${eyes.describe(one.control)}`),
    );
  }

  /** Looks at the screen once. Returns the controls that are too small or too close to each other. */
  function look() {
    const faults: string[] = [];
    const reached: Element[] = [];
    for (const control of document.querySelectorAll(CONTROLS)) {
      if (!eyes.shown(control)) continue;
      const { left, right, top, bottom, width, height } = control.getBoundingClientRect();
      const [x, y] = [(left + right) / 2, (top + bottom) / 2];
      if (!eyes.onScreen({ left: x, right: x, top: y - height / 4, bottom: y + height / 4 })) {
        if (!met.has(control)) met.set(control, 'never on the screen');
        continue;
      }
      const front = at(x, y);
      const hit = front && (control.contains(front) || (inSentence(control) && front.contains(control)));
      if (!hit) {
        if (met.get(control) !== '') met.set(control, front ? `behind ${eyes.describe(front)}` : 'out of reach');
        continue;
      }
      met.set(control, '');
      reached.push(control);
      if (inSentence(control) || Math.min(width, height) >= FINGER - 0.5) continue;
      // It may be larger than it looks.
      const reach = FINGER / 2 - 1;
      const own = (dx: number, dy: number) => at(x + dx, y + dy)?.closest(CONTROLS) === control;
      if (!own(-reach, 0) || !own(reach, 0) || !own(0, -reach) || !own(0, reach))
        faults.push(`${eyes.describe(control)} is only ${Math.round(width)} by ${Math.round(height)} px`);
    }
    return [...faults, ...crowded(reached)];
  }

  const unreached = () => [...met].filter(([control, why]) => why && control.isConnected && eyes.shown(control));

  /** Brings one control that could not be pressed yet to the middle of the screen. False when there is none. */
  function bring(number: number) {
    const [control] = unreached()[number] ?? [];
    if (control) eyes.bring(control);
    return !!control;
  }

  const missed = () => unreached().map(([control, why]) => `${eyes.describe(control)} cannot be pressed: ${why}`);

  /** Looks for a whole, solid button with the sign and the name of WhatsApp. Returns why there is none. */
  function whatsapp({ links, name }: { links: string; name: string }) {
    const why: string[] = [];
    const found = [...document.querySelectorAll(links)].some((link) => {
      if (!eyes.shown(link)) return false;
      const box = link.getBoundingClientRect();
      const { left, right, top, bottom, width, height } = box;
      const fail = (reason: string) => {
        why.push(`${eyes.describe(link)} ${reason}`);
        return false;
      };
      if (!eyes.onScreen(box)) return fail('is not on the screen');
      if (width < FINGER - 0.5 || height < FINGER - 0.5) return fail('is too small');
      const points = [
        [(left + right) / 2, (top + bottom) / 2],
        ...[left + 4, right - 4].flatMap((x) => [top + 4, bottom - 4].map((y) => [x, y])),
      ];
      const front = eyes.openly(() => points.map(([x, y]) => eyes.hides(link, x, y)).find((element) => element));
      if (front) return fail(`is behind ${eyes.describe(front)}`);
      if (eyes.alpha(getComputedStyle(link).backgroundColor) < 1) return fail('has no solid colour');
      const sign = [...link.querySelectorAll('svg, img')].find((picture) => eyes.shown(picture));
      if (!sign || sign.getBoundingClientRect().height < 16) return fail('has no sign');
      const word = eyes.lines().find((line) => link.contains(line.element) && new RegExp(name).test(line.text));
      if (!word || eyes.openly(() => eyes.obstacle(word))) return fail('does not show the name');
      return true;
    });
    return found ? [] : [`no WhatsApp button: ${why.join(', ') || 'none on the page'}`];
  }

  return { look, bring, missed, whatsapp };
}
