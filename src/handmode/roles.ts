/**
 * "Swap hands" (hand roles, M2.5): by default the left hand turns the cube and
 * the right hand turns layers; swapped, the other way round, for left-handed
 * users. The moves keep their meaning either way (a roll of the layer hand's
 * top away is R). Remembered in the browser.
 */
import { browserStorage, type KeyValueStorage } from '../storage/localStorageStore';
import { LEFT_HANDED, RIGHT_HANDED, type Roles } from './pipeline';

export const ROLES_KEY = 'cubecode.handmode.swap.v1';

export const rolesFor = (swapped: boolean): Roles => (swapped ? LEFT_HANDED : RIGHT_HANDED);

export function loadSwapped(storage: KeyValueStorage | null = browserStorage()): boolean {
  try {
    return storage?.getItem(ROLES_KEY) === 'swapped';
  } catch {
    return false;
  }
}

export function saveSwapped(swapped: boolean, storage: KeyValueStorage | null = browserStorage()): void {
  try {
    storage?.setItem(ROLES_KEY, swapped ? 'swapped' : 'usual');
  } catch {
    // Kept for this visit only.
  }
}
