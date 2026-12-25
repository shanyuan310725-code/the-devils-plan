/**
 * Reusable 3D Coin-Flip First-Player Ceremony sub-phase helper.
 * Used by Point Gomoku (2-player duel) and Heavy 13 (3-8 player roster)
 * so every match opens with a synchronized metallic coin-flip animation
 * before gameplay timers begin.
 */

export const COIN_TOSS_MS = 4200;

export interface CoinTossState {
  candidateIds: string[];
  winnerId: string;
  startedAt: number;
  endsAt: number;
}

export interface PublicCoinTossView {
  candidateIds: string[];
  winnerId: string;
  startedAt: number;
  endsAt: number;
}

export function createCoinToss(
  candidateIds: string[],
  winnerId: string,
  now: number,
  durationMs: number = COIN_TOSS_MS
): CoinTossState {
  return {
    candidateIds: [...candidateIds],
    winnerId,
    startedAt: now,
    endsAt: now + durationMs,
  };
}

export function projectPublicCoinToss(
  coin: CoinTossState | null | undefined
): PublicCoinTossView | null {
  if (!coin) return null;
  return {
    candidateIds: coin.candidateIds,
    winnerId: coin.winnerId,
    startedAt: coin.startedAt,
    endsAt: coin.endsAt,
  };
}
