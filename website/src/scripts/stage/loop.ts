// Decides when a picture is drawn: in an even rhythm while anything moves, and never without a reason.
import type { Chapters } from './chapters.ts';
import type { Movement } from './clock.ts';
import { DISSOLVE, cover, dissolve, rise } from './cut.ts';
import { follow, heightOf, isJump, split } from './day.ts';
import type { Picture } from './picture.ts';
import type { Player } from './player.ts';
import { groundOf, isClear, panelOf, type Room } from './room.ts';
import type { Touch } from './touch.ts';

/** The longest time between two pictures that counts. After a pause nothing leaps. */
const LONGEST = 50;
/** Safari shows a new text one picture late. So long the picture is behind it too, or there would be a black hole. */
const LATE = 120;
/** When nothing has moved for so many milliseconds, the picture becomes as sharp as the screen. */
const CALM = 250;

export interface Scene {
  canvas: HTMLCanvasElement;
  chapters: Chapters;
  room: Room;
  movement: Movement;
  picture: Picture;
  player: Player;
  touch: Touch;
}

export class Loop {
  private readonly scene: Scene;
  /** The moment in the picture. It follows the page softly. */
  private shown: number;
  private frame = 0;
  private last = 0;
  /** Something moved in the picture before, so this one follows it directly. */
  private wasMoving = false;
  /** Until this time the ground of a text is still to come, and the picture shines through. */
  private bare = 0;
  /** Waits until everything has been still for a while. */
  private calm = 0;
  /** Takes the soft picture away that dissolves into the sharp one. */
  private lift = () => {};

  constructor(scene: Scene) {
    this.scene = scene;
    this.shown = scene.chapters.moment;
  }

  /** Something has changed. */
  wake() {
    clearTimeout(this.calm);
    if (this.frame) return;
    this.frame = requestAnimationFrame((now) => this.next(now));
  }

  /** Nobody can see the stage. */
  sleep() {
    clearTimeout(this.calm);
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.wasMoving = false;
  }

  draw(seconds = 0) {
    const { chapters, room, movement, picture } = this.scene;
    picture.draw(this.shown, movement, performance.now() < this.bare ? undefined : room.seenAt(chapters.y), seconds);
  }

  private next(now: number) {
    const { chapters, movement, picture, player, touch } = this.scene;
    this.frame = 0;
    const passed = now - this.last;
    // It is not our turn yet.
    if (passed < picture.rest) return this.wake();
    this.last = now;
    const seconds = Math.min(passed, LONGEST) / 1000;

    player.advance(seconds);
    movement.advance(seconds);
    touch.advance(seconds);
    const isLate = picture.isFlying && player.isPulling;
    const before = this.shown;
    if (player.hasCut || isLate || isJump(this.shown, chapters.moment)) this.cut();
    // While everything is stopped, the picture belongs to the place of the page and to nothing else.
    else if (movement.isStopped && !player.isMoving) this.shown = chapters.moment;
    else this.shown = follow(this.shown, chapters.moment, seconds);

    if (this.wasMoving) picture.note(passed, player.isRunning);
    if (this.moves || this.shown !== before) this.loosen();
    this.draw(this.wasMoving ? seconds : 0);
    this.wasMoving = this.moves || this.shown !== chapters.moment;
    if (this.wasMoving) this.wake();
    else {
      clearTimeout(this.calm);
      this.calm = window.setTimeout(() => this.sharpen(), CALM);
    }
  }

  /** The next picture will be another one than this, also when the page stands still. */
  private get moves() {
    const { movement, picture, player, touch } = this.scene;
    return player.isMoving || movement.isQuick || movement.runs || touch.isMoving || picture.isFlying;
  }

  /** While nothing moves, there is time for every pixel of the screen. The soft picture dissolves into the sharp one. */
  private sharpen() {
    const { canvas, chapters, picture, room } = this.scene;
    if (!picture.isSoft) return;
    // The picture is drawn once more, because a canvas forgets it when it has been shown.
    this.draw();
    const ground = groundOf(panelOf(chapters.sections[chapters.present]));
    this.lift = dissolve(canvas, room.seenAt(chapters.y), ground);
    picture.sharpen();
    this.draw();
  }

  /** Something moves. The soft picture shows the same moment as the next one, so nobody sees it go. */
  private loosen() {
    this.lift();
    this.lift = () => {};
    this.scene.picture.loosen();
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
    this.bare = performance.now() + (isBare ? DISSOLVE : LATE);
    player.hasCut = false;
  }
}
