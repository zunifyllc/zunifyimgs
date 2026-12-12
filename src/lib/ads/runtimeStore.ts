import {
  selectAdFormatForWidth,
  type AdPlacementKind,
  type OnclickaBannerFormatKey,
} from './units';

interface RegisteredSlot {
  slotId: string;
  placement: AdPlacementKind;
  width: number;
  order: number;
}

/**
 * Lightweight client-side coordinator for direct-DOM Onclicka slots on public pages.
 *
 * Why this exists:
 * - Onclicka's live `banner-admanager/build.js` queries each banner spot ONCE via
 *   `document.querySelector('[data-clickadilla-banner="<id>"]')`.
 * - Assigning each visible public slot a distinct fitting format guarantees zero
 *   duplicate banner IDs in the same document and zero blank unclaimed containers.
 * - Tracks when initial mounted slots have measured their column width so
 *   `OnclickaManager` initializes `adManager.js` strictly AFTER containers are mounted
 *   and strictly ONCE per document.
 */
let nextOrder = 1;
const slots = new Map<string, RegisteredSlot>();
let assignments = new Map<string, OnclickaBannerFormatKey | null>();
const listeners = new Set<() => void>();

function recomputeAssignments(): void {
  const ordered = Array.from(slots.values()).sort((a, b) => a.order - b.order);
  const used = new Set<OnclickaBannerFormatKey>();
  const next = new Map<string, OnclickaBannerFormatKey | null>();

  for (const entry of ordered) {
    if (entry.width <= 0) {
      next.set(entry.slotId, null);
      continue;
    }
    const chosen = selectAdFormatForWidth(entry.placement, entry.width, used);
    if (chosen) {
      used.add(chosen);
    }
    next.set(entry.slotId, chosen);
  }

  let changed = next.size !== assignments.size;
  if (!changed) {
    for (const [k, v] of next.entries()) {
      if (assignments.get(k) !== v) {
        changed = true;
        break;
      }
    }
  }

  if (changed) {
    assignments = next;
    for (const listener of listeners) {
      listener();
    }
  }
}

export function subscribePublicAdSlots(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function registerPublicAdSlot(
  slotId: string,
  placement: AdPlacementKind,
  width: number
): void {
  const existing = slots.get(slotId);
  if (existing) {
    if (existing.placement === placement && existing.width === width) {
      return;
    }
    existing.placement = placement;
    existing.width = width;
  } else {
    slots.set(slotId, {
      slotId,
      placement,
      width,
      order: nextOrder++,
    });
  }
  recomputeAssignments();
}

export function unregisterPublicAdSlot(slotId: string): void {
  if (slots.delete(slotId)) {
    recomputeAssignments();
  }
}

export function getAssignedPublicAdFormat(slotId: string): OnclickaBannerFormatKey | null {
  return assignments.get(slotId) ?? null;
}

export function getReadyPublicAdSlotCount(): number {
  let count = 0;
  for (const fmt of assignments.values()) {
    if (fmt !== null) count++;
  }
  return count;
}

export function hasPendingPublicAdMeasurements(): boolean {
  for (const entry of slots.values()) {
    if (entry.width < 0) return true;
  }
  return false;
}
