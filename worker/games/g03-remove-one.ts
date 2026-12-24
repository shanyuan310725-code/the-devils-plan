import type { PlayerProfile } from '../../shared/types.ts';
import type { GameRankEntry, ServerGameCartridge } from './types.ts';

export interface RemoveOneState {
  round: number;
  maxRounds: number;
  subPhase: 'PICK_TWO' | 'KEEP_ONE' | 'REVEAL';
  phaseEndsAt: number;
  hands: Record<string, number[]>;
  lockedCard: Record<string, number | null>; // unplayed card from previous round locked for 1 round!
  selectedTwo: Record<string, [number, number]>;
  keptOne: Record<string, number>;
  lastWinnerIds: string[];
  lastWinningCard: number | null;
  scores: Record<string, number>;
}

function getPlayableCards(state: RemoveOneState, pid: string): number[] {
  const hand = state.hands[pid] ?? [];
  const locked = state.lockedCard[pid];
  const filtered = hand.filter((c) => c !== locked);
  return filtered.length >= 2 ? filtered : hand;
}

function ensureAllPickedTwo(state: RemoveOneState, players: PlayerProfile[]): void {
  for (const p of players) {
    if (state.selectedTwo[p.id]) continue;
    const avail = [...getPlayableCards(state, p.id)];
    const i1 = Math.floor(Math.random() * avail.length);
    const c1 = avail.splice(i1, 1)[0] ?? 1;
    const c2 = avail[Math.floor(Math.random() * avail.length)] ?? 2;
    state.selectedTwo[p.id] = [c1, c2].sort((a, b) => a - b) as [number, number];
  }
}

function resolveKeepOne(state: RemoveOneState, players: PlayerProfile[]): void {
  for (const p of players) {
    const pair = state.selectedTwo[p.id];
    if (!pair) continue;
    if (!state.keptOne[p.id]) {
      state.keptOne[p.id] = pair[Math.floor(Math.random() * 2)];
    }
    const kept = state.keptOne[p.id];
    const unplayed = pair[0] === kept ? pair[1] : pair[0];
    state.hands[p.id] = (state.hands[p.id] ?? []).filter((c) => c !== kept);
    state.lockedCard[p.id] = unplayed;
  }

  const freq = new Map<number, string[]>();
  for (const p of players) {
    const val = state.keptOne[p.id];
    if (val === undefined) continue;
    const list = freq.get(val) ?? [];
    list.push(p.id);
    freq.set(val, list);
  }

  const uniques = Array.from(freq.entries())
    .filter(([, list]) => list.length === 1)
    .sort((a, b) => a[0] - b[0]);

  if (uniques.length > 0) {
    const [winCard, [winnerId]] = uniques[0];
    state.lastWinningCard = winCard;
    state.lastWinnerIds = [winnerId];
    state.scores[winnerId] = (state.scores[winnerId] ?? 0) + 100 + winCard * 10;
  } else {
    // All clashed: fewest collisions & smallest number splits half points
    const sortedClashes = Array.from(freq.entries()).sort(
      (a, b) => a[1].length - b[1].length || a[0] - b[0]
    );
    if (sortedClashes.length > 0) {
      const [winCard, winners] = sortedClashes[0];
      state.lastWinningCard = winCard;
      state.lastWinnerIds = winners;
      for (const wid of winners) {
        state.scores[wid] = (state.scores[wid] ?? 0) + 55;
      }
    }
  }
}

function buildRankings(state: RemoveOneState, players: PlayerProfile[]): GameRankEntry[] {
  return [...players]
    .sort((a, b) => (state.scores[b.id] ?? 0) - (state.scores[a.id] ?? 0))
    .map((p, idx) => ({
      playerId: p.id,
      rank: idx + 1,
      rawScore: state.scores[p.id] ?? 0,
      note: `${state.scores[p.id] ?? 0} 分`,
    }));
}

export const removeOneCartridge: ServerGameCartridge<RemoveOneState> = {
  id: 'remove_one',

  init({ players, now }) {
    const hands: Record<string, number[]> = {};
    const lockedCard: Record<string, number | null> = {};
    const scores: Record<string, number> = {};
    for (const p of players) {
      hands[p.id] = [1, 2, 3, 4, 5, 6, 7, 8];
      lockedCard[p.id] = null;
      scores[p.id] = 0;
    }
    const endsAt = now + 16000;
    return {
      state: {
        round: 1,
        maxRounds: 4,
        subPhase: 'PICK_TWO',
        phaseEndsAt: endsAt,
        hands,
        lockedCard,
        selectedTwo: {},
        keptOne: {},
        lastWinnerIds: [],
        lastWinningCard: null,
        scores,
      },
      finished: false,
      nextAlarmAt: endsAt,
    };
  },

  onAction(state, playerId, action, players, now) {
    if (state.subPhase === 'PICK_TWO') {
      const cards = action.cards;
      if (!Array.isArray(cards) || cards.length !== 2) {
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }
      const c1 = Number(cards[0]);
      const c2 = Number(cards[1]);
      const playable = getPlayableCards(state, playerId);
      if (c1 === c2 || !playable.includes(c1) || !playable.includes(c2)) {
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }
      state.selectedTwo[playerId] = [c1, c2].sort((a, b) => a - b) as [number, number];
      if (players.every((p) => Boolean(state.selectedTwo[p.id]))) {
        state.subPhase = 'KEEP_ONE';
        state.phaseEndsAt = now + 13000;
      }
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    if (state.subPhase === 'KEEP_ONE') {
      const keep = Number(action.keep);
      const pair = state.selectedTwo[playerId];
      if (!pair || !pair.includes(keep)) {
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }
      state.keptOne[playerId] = keep;
      if (players.every((p) => state.keptOne[p.id] !== undefined)) {
        resolveKeepOne(state, players);
        state.subPhase = 'REVEAL';
        state.phaseEndsAt = now + 5000;
      }
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
  },

  runBots(state, bots, allPlayers, now) {
    for (const bot of bots) {
      if (state.subPhase === 'PICK_TWO' && !state.selectedTwo[bot.id]) {
        const playable = [...getPlayableCards(state, bot.id)];
        // Prefer picking 1 low and 1 mid-high bluff card
        const c1 = playable[Math.floor(Math.random() * Math.min(3, playable.length))];
        const rest = playable.filter((c) => c !== c1);
        const c2 = rest[Math.floor(Math.random() * rest.length)];
        if (c1 && c2) {
          this.onAction(state, bot.id, { cards: [c1, c2] }, allPlayers, now);
        }
      } else if (state.subPhase === 'KEEP_ONE' && state.keptOne[bot.id] === undefined) {
        const pair = state.selectedTwo[bot.id];
        if (!pair) continue;
        // Count how many opponents also showed pair[0]
        const clashCount = allPlayers.filter(
          (o) => o.id !== bot.id && state.selectedTwo[o.id]?.includes(pair[0])
        ).length;
        const pick = clashCount >= 2 && Math.random() < 0.65 ? pair[1] : pair[0];
        this.onAction(state, bot.id, { keep: pick }, allPlayers, now);
      }
    }
    return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
  },

  onAlarm(state, players, now) {
    if (now < state.phaseEndsAt) {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }
    if (state.subPhase === 'PICK_TWO') {
      ensureAllPickedTwo(state, players);
      state.subPhase = 'KEEP_ONE';
      state.phaseEndsAt = now + 13000;
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }
    if (state.subPhase === 'KEEP_ONE') {
      resolveKeepOne(state, players);
      state.subPhase = 'REVEAL';
      state.phaseEndsAt = now + 5000;
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }
    if (state.round >= state.maxRounds) {
      return {
        state,
        finished: true,
        nextAlarmAt: null,
        rankings: buildRankings(state, players),
      };
    }

    state.round += 1;
    state.subPhase = 'PICK_TWO';
    state.phaseEndsAt = now + 16000;
    state.selectedTwo = {};
    state.keptOne = {};
    state.lastWinnerIds = [];
    state.lastWinningCard = null;
    return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
  },

  projectPublic(state) {
    return {
      round: state.round,
      maxRounds: state.maxRounds,
      subPhase: state.subPhase,
      phaseEndsAt: state.phaseEndsAt,
      submittedTwoIds: Object.keys(state.selectedTwo),
      submittedKeepIds: Object.keys(state.keptOne),
      selectedTwo: state.subPhase === 'PICK_TWO' ? null : state.selectedTwo,
      keptOne: state.subPhase === 'REVEAL' ? state.keptOne : null,
      lastWinnerIds: state.lastWinnerIds,
      lastWinningCard: state.lastWinningCard,
      scores: state.scores,
    };
  },

  projectPrivate(state, playerId) {
    return {
      hand: state.hands[playerId] ?? [],
      lockedCard: state.lockedCard[playerId] ?? null,
      playableCards: getPlayableCards(state, playerId),
      mySelectedTwo: state.selectedTwo[playerId] ?? null,
      myKeptOne: state.keptOne[playerId] ?? null,
    };
  },

  forceFinish(state, players) {
    return {
      state,
      finished: true,
      nextAlarmAt: null,
      rankings: buildRankings(state, players),
    };
  },
};
