export interface DrawPouchState {
  stage: 'PICKING' | 'REVEAL';
  /** Secret 1..N ball number per playerId */
  assignments: Record<string, number>;
  /** Player IDs who have drawn from the pouch */
  drawnIds: string[];
  startedAt: number;
  endsAt: number;
}

export interface PublicDrawPouchView {
  stage: 'PICKING' | 'REVEAL';
  drawnIds: string[];
  startedAt: number;
  endsAt: number;
  /** Strictly null during PICKING so TV & opponents never see anyone's ball early */
  revealedBalls: Record<string, number> | null;
}

export const DRAW_PICK_MS = 9000;
export const DRAW_REVEAL_MS = 4800;

export function createDrawPouch(seatIds: string[], now: number): DrawPouchState {
  const nums = Array.from({ length: seatIds.length }, (_, i) => i + 1);
  for (let i = nums.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [nums[i], nums[j]] = [nums[j], nums[i]];
  }
  const assignments: Record<string, number> = {};
  seatIds.forEach((pid, idx) => {
    assignments[pid] = nums[idx];
  });
  return {
    stage: 'PICKING',
    assignments,
    drawnIds: [],
    startedAt: now,
    endsAt: now + DRAW_PICK_MS,
  };
}

export function recordPouchDraw(
  pouch: DrawPouchState,
  playerId: string,
  seatIds: string[],
  now: number
): boolean {
  if (pouch.stage !== 'PICKING') return false;
  if (!seatIds.includes(playerId)) return false;
  if (pouch.drawnIds.includes(playerId)) return false;

  pouch.drawnIds.push(playerId);

  if (seatIds.every((id) => pouch.drawnIds.includes(id))) {
    pouch.stage = 'REVEAL';
    pouch.startedAt = now;
    pouch.endsAt = now + DRAW_REVEAL_MS;
    return true;
  }
  return false;
}

/**
 * Advance pouch on alarm expiry:
 * - If PICKING expired: auto-draw remaining players and switch to REVEAL (returns 'ENTERED_REVEAL').
 * - If REVEAL expired: returns 'FINISHED' so caller sorts seats and starts Round 1.
 */
export function advancePouchOnAlarm(
  pouch: DrawPouchState,
  seatIds: string[],
  now: number
): 'WAITING' | 'ENTERED_REVEAL' | 'FINISHED' {
  if (now < pouch.endsAt) return 'WAITING';

  if (pouch.stage === 'PICKING') {
    for (const id of seatIds) {
      if (!pouch.drawnIds.includes(id)) {
        pouch.drawnIds.push(id);
      }
    }
    pouch.stage = 'REVEAL';
    pouch.startedAt = now;
    pouch.endsAt = now + DRAW_REVEAL_MS;
    return 'ENTERED_REVEAL';
  }

  return 'FINISHED';
}

export function orderedSeatIdsFromPouch(
  pouch: DrawPouchState,
  seatIds: string[]
): string[] {
  return [...seatIds].sort(
    (a, b) => (pouch.assignments[a] ?? 99) - (pouch.assignments[b] ?? 99)
  );
}

export function projectPublicPouch(
  pouch: DrawPouchState | null | undefined
): PublicDrawPouchView | null {
  if (!pouch) return null;
  return {
    stage: pouch.stage,
    drawnIds: pouch.drawnIds,
    startedAt: pouch.startedAt,
    endsAt: pouch.endsAt,
    revealedBalls: pouch.stage === 'REVEAL' ? pouch.assignments : null,
  };
}

export function projectPrivatePouchBall(
  pouch: DrawPouchState | null | undefined,
  playerId: string
): number | null {
  if (!pouch) return null;
  if (!pouch.drawnIds.includes(playerId)) return null;
  return pouch.assignments[playerId] ?? null;
}
