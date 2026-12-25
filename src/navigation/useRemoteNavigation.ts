import { useEffect, useState } from 'react';

export interface RemoteKeyEventInfo {
  key: string;
  keyCode: number;
  label: string;
  timestamp: number;
}

export const TV_KEYCODES = {
  ENTER: 13,
  ESCAPE: 27,
  BACKSPACE: 8,
  LEFT: 37,
  UP: 38,
  RIGHT: 39,
  DOWN: 40,
  TIZEN_RETURN: 10009,
  COLOR_RED: 403,
  COLOR_GREEN: 404,
  COLOR_YELLOW: 405,
  COLOR_BLUE: 406,
  MEDIA_PLAY: 415,
  MEDIA_PAUSE: 19,
  MEDIA_STOP: 413,
  INFO: 457,
} as const;

export function getKeyLabel(keyCode: number, key: string): string {
  switch (keyCode) {
    case TV_KEYCODES.UP:
      return 'D-Pad Up';
    case TV_KEYCODES.DOWN:
      return 'D-Pad Down';
    case TV_KEYCODES.LEFT:
      return 'D-Pad Left';
    case TV_KEYCODES.RIGHT:
      return 'D-Pad Right';
    case TV_KEYCODES.ENTER:
      return 'OK / Enter';
    case TV_KEYCODES.TIZEN_RETURN:
      return 'TV Return';
    case TV_KEYCODES.ESCAPE:
      return 'Back / Escape';
    case TV_KEYCODES.COLOR_RED:
      return 'Red Key (Receiver)';
    case TV_KEYCODES.COLOR_GREEN:
      return 'Green Key (Discovery)';
    case TV_KEYCODES.COLOR_YELLOW:
      return 'Yellow Key (Diagnostics)';
    case TV_KEYCODES.COLOR_BLUE:
      return 'Blue Key (Settings)';
    case TV_KEYCODES.MEDIA_PLAY:
      return 'Media Play';
    case TV_KEYCODES.MEDIA_PAUSE:
      return 'Media Pause';
    case TV_KEYCODES.MEDIA_STOP:
      return 'Media Stop';
    case TV_KEYCODES.INFO:
      return 'Info';
    default:
      return key || `Key ${keyCode}`;
  }
}

function registerTizenKeys(): void {
  try {
    const w = window as unknown as {
      tizen?: { tvinputdevice?: { registerKey?: (keyName: string) => void } };
    };
    const registerKey = w.tizen?.tvinputdevice?.registerKey;
    if (typeof registerKey !== 'function') return;

    const keysToRegister = [
      'ColorF0Red',
      'ColorF1Green',
      'ColorF2Yellow',
      'ColorF3Blue',
      'MediaPlay',
      'MediaPause',
      'MediaStop',
      'Info',
    ];
    keysToRegister.forEach((name) => {
      try {
        registerKey(name);
      } catch {
        // Ignore individual key errors on older Tizen models
      }
    });
  } catch {
    // Not inside Tizen runtime
  }
}

function getFocusableElements(): HTMLElement[] {
  const nodes = Array.from(
    document.querySelectorAll<HTMLElement>('[data-focusable="true"]')
  );
  return nodes.filter((el) => {
    if (el.hasAttribute('disabled') || el.getAttribute('aria-disabled') === 'true') {
      return false;
    }
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  });
}

function findNextFocusable(
  current: HTMLElement,
  direction: 'up' | 'down' | 'left' | 'right',
  candidates: HTMLElement[]
): HTMLElement | null {
  const rect = current.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;

  let best: HTMLElement | null = null;
  let bestScore = Number.POSITIVE_INFINITY;

  for (const el of candidates) {
    if (el === current) continue;
    const r = el.getBoundingClientRect();
    const tx = r.left + r.width / 2;
    const ty = r.top + r.height / 2;
    const dx = tx - cx;
    const dy = ty - cy;

    let valid = false;
    let primary = 0;
    let secondary = 0;

    if (direction === 'right' && dx > 8) {
      valid = true;
      primary = dx;
      secondary = Math.abs(dy);
    } else if (direction === 'left' && dx < -8) {
      valid = true;
      primary = -dx;
      secondary = Math.abs(dy);
    } else if (direction === 'down' && dy > 8) {
      valid = true;
      primary = dy;
      secondary = Math.abs(dx);
    } else if (direction === 'up' && dy < -8) {
      valid = true;
      primary = -dy;
      secondary = Math.abs(dx);
    }

    if (!valid) continue;

    // Weight perpendicular drift slightly higher so D-pad moves along clean TV rows/columns.
    const score = primary + secondary * 1.85;
    if (score < bestScore) {
      bestScore = score;
      best = el;
    }
  }

  return best;
}

export interface UseRemoteNavigationOptions {
  onSelectTab?: (tab: 'receiver' | 'discovery' | 'diagnostics' | 'settings') => void;
  onBack?: () => void;
  onMediaStop?: () => void;
}

export function useRemoteNavigation({
  onSelectTab,
  onBack,
  onMediaStop,
}: UseRemoteNavigationOptions): RemoteKeyEventInfo | null {
  const [lastKey, setLastKey] = useState<RemoteKeyEventInfo | null>(null);

  useEffect(() => {
    registerTizenKeys();

    const handleKeyDown = (event: KeyboardEvent) => {
      const code = event.keyCode || event.which;
      setLastKey({
        key: event.key,
        keyCode: code,
        label: getKeyLabel(code, event.key),
        timestamp: Date.now(),
      });

      const active = document.activeElement as HTMLElement | null;
      const isTextInput =
        active &&
        (active.tagName === 'INPUT' ||
          active.tagName === 'TEXTAREA' ||
          active.tagName === 'SELECT');

      // Color keys jump between primary sections on Samsung TV remotes.
      if (code === TV_KEYCODES.COLOR_RED && onSelectTab) {
        event.preventDefault();
        onSelectTab('receiver');
        return;
      }
      if (code === TV_KEYCODES.COLOR_GREEN && onSelectTab) {
        event.preventDefault();
        onSelectTab('discovery');
        return;
      }
      if (code === TV_KEYCODES.COLOR_YELLOW && onSelectTab) {
        event.preventDefault();
        onSelectTab('diagnostics');
        return;
      }
      if (code === TV_KEYCODES.COLOR_BLUE && onSelectTab) {
        event.preventDefault();
        onSelectTab('settings');
        return;
      }

      if (code === TV_KEYCODES.MEDIA_STOP && onMediaStop) {
        event.preventDefault();
        onMediaStop();
        return;
      }

      if (code === TV_KEYCODES.TIZEN_RETURN || (code === TV_KEYCODES.ESCAPE && !isTextInput)) {
        event.preventDefault();
        if (onBack) onBack();
        return;
      }

      // Let normal typing/arrow cursor work inside text fields unless user moves Up/Down.
      if (isTextInput && (code === TV_KEYCODES.LEFT || code === TV_KEYCODES.RIGHT)) {
        return;
      }

      let direction: 'up' | 'down' | 'left' | 'right' | null = null;
      if (code === TV_KEYCODES.UP) direction = 'up';
      else if (code === TV_KEYCODES.DOWN) direction = 'down';
      else if (code === TV_KEYCODES.LEFT) direction = 'left';
      else if (code === TV_KEYCODES.RIGHT) direction = 'right';

      if (direction) {
        const focusables = getFocusableElements();
        if (focusables.length === 0) return;

        if (!active || active.getAttribute('data-focusable') !== 'true') {
          event.preventDefault();
          focusables[0].focus();
          return;
        }

        const next = findNextFocusable(active, direction, focusables);
        if (next) {
          event.preventDefault();
          next.focus();
          next.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onSelectTab, onBack, onMediaStop]);

  return lastKey;
}
