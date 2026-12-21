import { adaLovelace } from './ada-lovelace.js';
import { nikolaTesla } from './nikola-tesla.js';
import { sherlockHolmes } from './sherlock-holmes.js';
import { socrates } from './socrates.js';
import type { Character, CharacterId, TriggerId } from './types.js';

const ALL: readonly Character[] = [adaLovelace, sherlockHolmes, socrates, nikolaTesla];

const BY_TRIGGER = new Map<TriggerId, Character>(ALL.map((c) => [c.triggerId, c]));

export function listCharacters(): readonly Character[] {
  return ALL;
}

export function characterForTrigger(triggerId: TriggerId): Character {
  const character = BY_TRIGGER.get(triggerId);
  if (!character) throw new Error(`No character mapped to trigger "${triggerId}"`);
  return character;
}

/** Inbound dial-in easter egg (SPEC FR-22): a random unseen character. */
export function randomCharacter(exclude?: CharacterId): Character {
  const pool = exclude ? ALL.filter((c) => c.id !== exclude) : ALL;
  const pick = pool[Math.floor(Math.random() * pool.length)];
  if (!pick) throw new Error('Character registry is empty');
  return pick;
}

export type { Character, CharacterId, NewsCategory, TriggerId } from './types.js';
