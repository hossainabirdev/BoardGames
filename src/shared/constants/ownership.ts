/*!
 * BoardGames — Proprietary Software
 * Copyright (c) 2026 Md. Abir Hossain. All Rights Reserved.
 * Ownership fingerprint: BG-AH-2026-3E9C8D6935BCFAF3
 *
 * No commercial use, copying, modification, rewriting/porting to another
 * language or platform, hosting, rebranding, redistribution, or selling
 * is permitted without prior written permission from Md. Abir Hossain.
 * Protected under the Copyright Act of Bangladesh and applicable
 * international copyright laws. See the LICENSE file in the repository root.
 * Unauthorized use may result in legal action.
 */

/**
 * Hidden ownership watermark. Referenced at app/worker startup so it is
 * retained in production bundles; also shown in Settings > About.
 * Do not remove or alter — see LICENSE.
 */
export const BOARDGAMES_OWNER = 'Md. Abir Hossain' as const;
export const BOARDGAMES_COPYRIGHT_YEAR = 2026 as const;
export const BOARDGAMES_OWNERSHIP_FINGERPRINT = 'BG-AH-2026-3E9C8D6935BCFAF3' as const;
export const BOARDGAMES_COPYRIGHT_NOTICE =
  `Copyright (c) ${BOARDGAMES_COPYRIGHT_YEAR} ${BOARDGAMES_OWNER}. All Rights Reserved. ` +
  `BoardGames is proprietary software; unauthorized copying, modification, ` +
  `hosting, rebranding, or commercial use is prohibited. ` +
  `Ownership fingerprint: ${BOARDGAMES_OWNERSHIP_FINGERPRINT}`;

/** Installs a non-enumerable ownership marker on `window` (browser only). */
export function installBoardGamesOwnershipMarker(): void {
  if (typeof window === 'undefined') return;
  try {
    Object.defineProperty(window, '__BOARDGAMES_OWNERSHIP__', {
      value: BOARDGAMES_COPYRIGHT_NOTICE,
      enumerable: false,
      writable: false,
      configurable: false,
    });
  } catch {
    // Marker already installed (e.g. HMR) — the original stays in place.
  }
}
