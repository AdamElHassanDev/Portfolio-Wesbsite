// Decides when a picture is drawn: quickly while something moves, calmly for the wind, and never without a reason.
import type { Chapters } from './chapters.ts';
import type { Movement } from './clock.ts';
import { DISSOLVE, cover, dissolve, rise } from './cut.ts';
import { follow, heightOf, isJump, split } from './day.ts';
import type { Picture } from './picture.ts';
import type { Player } from './player.ts';
import { groundOf, isClear, panelOf, type Room } from './room.ts';

/** Shortest time between two pictures in milliseconds. A little less than at 60 a second, for screens that are not exact. */
const QUICK = 10;
/** Rest after a picture when only the wind blows. With the wait for the screen this makes about 30 a second. */
const REST = 25;
/** The longest time between two pictures that counts. After a pause nothing leaps. */
const LONGEST = 50;

export interface Scene {
  canvas: HTMLCanvasElement;
  chapters: Chapters;
  room: Room;
  movement: Movement;
  picture: Picture;
  player: Player;
}

export class Loop {
  private readonly scene: Scene;
  /** The moment in the picture. It follows the page softly. */
  private shown: number;
  private frame = 0;
  private timer = 0;
  private last = 0;
  /** The picture before was drawn, and this one follows it directly. */
  private wasQuick = false;
  /** Until this time the ground of a text comes up, and the picture still shines through it. */
  private bare = 0;

  constructor(scene: Scene) {
    this.scene = scene;
    this.shown = scene.chapters.moment;
  }

  /** Something has changed. */
  wake() {
    if (this.frame) return;
    clearTimeout(this.timer);
    this.frame = requestAnimationFrame((now) => this.next(now));
  }

  /** Nobody can see the stage. */
  sleep() {
    cancelAnimationFrame(this.frame);
    clearTimeout(this.timer);
    this.frame = 0;
    this.wasQuick = false;
  }

  draw(seconds = 0) {
    const { chapters, room, movement, picture } = this.scene;
    picture.draw(this.shown, movement, performance.now() < this.bare ? undefined : room.seenAt(chapters.y), seconds);
  }

  private next(now: number) {
    const { chapters, movement, picture, player } = this.scene;
    this.frame = 0;
    const passed = now - this.last;
    if (passed < QUICK) return this.wake();
    this.last = now;
    const seconds = Math.min(passed, LONGEST) / 1000;

    player.advance(seconds);
    movement.advance(seconds);
    const isLate = picture.isFlying && player.isPulling;
    if (player.hasCut || isLate || isJump(this.shown, chapters.moment)) this.cut();
    // While everything is stopped, the picture belongs to the place of the page and to nothing else.
    else if (movement.isStopped && !player.isMoving) this.shown = chapters.moment;
    else this.shown = follow(this.shown, chapters.moment, seconds);

    if (this.wasQuick) picture.note(passed);
    this.draw(this.wasQuick ? seconds : 0);
    this.wasQuick = player.isMoving || movement.isQuick || picture.isFlying || this.shown !== chapters.moment;
    if (this.wasQuick) this.wake();
    else if (movement.runs) this.timer = window.setTimeout(() => this.wake(), REST);
  }

  /** Too far to follow: the camera flies there. Under a hand, and on a slow device, the old picture dissolves. */
  private cut() {
    const { canvas, chapters, movement, picture, player, room } = this.scene;
    const { sections, present, tops } = chapters;
    const from = split(this.shown, sections.length).chapter;
    const ground = groundOf(panelOf(sections[from]));
    const isBare = isClear(ground);
    const seen = room.seenAt(heightOf(this.shown, tops));
    if (player.hasCut && !player.isPulling && picture.canFly) {
      if (!isBare && isClear(groundOf(panelOf(sections[present])))) cover(canvas, seen, ground);
      picture.fly(player.landing, movement);
    } else {
      // The last picture is drawn once more, because a canvas forgets it when it has been shown.
      picture.draw(this.shown, movement, seen);
      dissolve(canvas, seen, ground);
      picture.land();
    }
    this.shown = chapters.moment;
    if (present !== from) rise(panelOf(sections[present]), isBare);
    if (isBare) this.bare = performance.now() + DISSOLVE;
    player.hasCut = false;
  }
}
