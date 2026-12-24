import { ar } from './ar.ts';
import { en } from './en.ts';
import { fr } from './fr.ts';
import type { Language } from './languages.ts';
import type { Messages } from './messages.ts';

export * from './languages.ts';
export type { Messages, ServiceMessages, Theme } from './messages.ts';

const MESSAGES: Record<Language, Messages> = { en, ar, fr };

/** Everything a page says, in its language. */
export const messages = (language: Language) => MESSAGES[language];
