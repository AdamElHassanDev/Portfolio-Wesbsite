// The films of real jobs. Each one lies over the drawing during a part of its chapter.
import { FILMS } from '../../story/films.ts';
import type { Name } from './chapters.ts';
import { covers, type Box } from './place.ts';

/** What film() in src/scripts/film.ts makes of a figure. */
interface Film {
  /** Loads the beginning, so the film can start without a wait. */
  prepare(): void;
  play(): void;
  stop(): void;
}

interface Entry {
  figure: HTMLElement;
  /** Moments of the day: when the film is prepared, when it appears and when it goes. */
  ahead: number;
  from: number;
  to: number;
  film?: Film;
  asked: boolean;
  /** While all movement is stopped, a film waits with its first picture and its own button. */
  state: 'hidden' | 'waits' | 'plays';
  /** When it appeared, in milliseconds. */
  since: number;
  /** Where it lies on the stage. Unknown while it scrolls with its chapter. */
  box: Box | null;
}

/** Milliseconds until a film has certainly faded in. Until then the drawing is seen through it. */
const FADE = 800;

// The site also works without films.
const [load] = Object.values(import.meta.glob<{ film(figure: HTMLElement): Film }>('../film.ts'));

export class Films {
  private readonly entries: Entry[];

  constructor(names: Name[]) {
    this.entries = names.flatMap((name, chapter) => {
      if (name !== 'solar' && name !== 'electrical') return [];
      const { name: film, from, to } = FILMS[name];
      const figure = document.querySelector<HTMLElement>(`[data-film="${film}"]`);
      if (!figure || !load) return [];
      const times = { ahead: chapter - 1, from: chapter + from, to: chapter + to };
      return [{ figure, ...times, asked: false, state: 'hidden', since: 0, box: null }];
    });
  }

  /** Finds out what the films cover. */
  measure(stage: HTMLElement) {
    const { left, top } = stage.getBoundingClientRect();
    for (const entry of this.entries) {
      const box = entry.figure.getBoundingClientRect();
      const isFixed = getComputedStyle(entry.figure).position === 'fixed';
      entry.box = isFixed
        ? { left: box.left - left, top: box.top - top, right: box.right - left, bottom: box.bottom - top }
        : null;
    }
  }

  /** Shows the film that belongs to a moment and hides every other one. `runs` tells whether things may move. */
  update(moment: number, runs: boolean) {
    for (const entry of this.entries) {
      const { figure, ahead, from, to, film } = entry;
      if (moment >= ahead && moment < to) void this.prepare(entry);
      const before = entry.state;
      entry.state = !film || moment < from || moment >= to ? 'hidden' : runs ? 'plays' : 'waits';
      if (entry.state === before) continue;
      if (before === 'hidden') entry.since = performance.now();
      figure.toggleAttribute('data-shown', entry.state !== 'hidden');
      if (entry.state === 'plays') film?.play();
      else film?.stop();
    }
  }

  /** True while a film hides everything that could be seen of the drawing. */
  hide(seen: Box) {
    return this.entries.some(
      ({ state, since, box }) =>
        state !== 'hidden' && performance.now() - since > FADE && box !== null && covers(box, seen),
    );
  }

  private async prepare(entry: Entry) {
    if (entry.asked) return;
    entry.asked = true;
    try {
      entry.film = (await load()).film(entry.figure);
      entry.film.prepare();
    } catch {
      // The drawing behind it tells the same.
    }
  }
}
