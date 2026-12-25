import type { Language } from '../i18n/languages.ts';

/** Edges of a part of the screen, from -1 to 1: -1 is left or bottom, 1 is right or top. */
export type Area = [left: number, bottom: number, right: number, top: number];

/** The screen the story plays on. The page measures it again after every change of size. */
export interface Place {
  width: number;
  height: number;
  /** The part of the screen without text. The word of a chapter always fits inside it. */
  free: Area;
  language: Language;
}

/** What moves without scrolling. */
export interface Clock {
  /** Seconds, for wind, clouds and water. */
  time: number;
  /** 1 while everything moves, 0 when it has come to rest. Whoever walks puts their feet down with it. 1 if it is missing. */
  lively?: number;
  /** Seconds since the first picture. The opening plays once. */
  intro: number;
  /** How large the still picture was when the film went on from it. 1 is its own size. */
  nearer?: number;
  /** Where the mouse is, from -1 to 1. Always [0, 0] on touch screens. */
  pointer: [number, number];
  /**
   * What the windows of the building write instead of the name of the service, for how many seconds, and what stood there
   * until then. Empty is the name of the service. What somebody writes just now, by hand, stands there at once. Otherwise
   * the lights write it when its moment in the day comes.
   */
  writing: { text: string; since: number; before?: string; byHand?: boolean };
}
