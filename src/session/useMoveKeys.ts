import { useEffect } from 'react';
import { FACES, type Face, type Move } from '../engine';

function isTypingTarget(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
}

/**
 * Turns the keyboard into moves while a page with a cube is open: a face
 * letter turns that face (with Shift, the other way), "2" makes the turn just
 * made a half turn, and Backspace undoes. Keys typed into a text field are left alone.
 */
export function useMoveKeys(move: (move: Move) => void, double: () => void, undo: () => void): void {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat || isTypingTarget(event.target)) return;
      const key = event.key.toUpperCase();
      if ((FACES as readonly string[]).includes(key)) {
        move({ face: key as Face, turns: event.shiftKey ? 3 : 1 });
      } else if (event.key === '2') {
        double();
      } else if (event.key === 'Backspace') {
        undo();
      } else {
        return;
      }
      event.preventDefault();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [move, double, undo]);
}
