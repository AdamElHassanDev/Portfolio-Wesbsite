// In the real site the show of our work moves the films. Here a test does it.
import { Film } from '../../../../src/scripts/film/control.ts';

const element = document.querySelector<HTMLElement>('[data-film]')!;
Object.assign(window, { film: new Film(element, element.querySelector('video')!) });
