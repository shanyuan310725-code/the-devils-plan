import {
  createShuffledDeck,
  evaluateFiveCardHand,
  type PlayingCard,
} from '../../shared/poker.ts';
import type { PlayerProfile } from '../../shared/types.ts';
import type { GameRankEntry, ServerGameCartridge } from './types.ts';

export interface MemoryPokerRoundResult {
  categoryName: string;
  powerScore: number;
  isWinner: boolean;
  pointsAwarded: number;
  pickedCards: [PlayingCard, PlayingCard];
}

export interface MemoryPokerState {
  round: number;
  maxRounds: number;
  targetWins: number;
  subPhase: 'MEMORIZE' | 'PICK' | 'REVEAL';
  phaseStartedAt: number;
  phaseEndsAt: number;
  gridCards: PlayingCard[]; // 16 cards A..P
  communityCards: PlayingCard[]; // 3 cards
  picks: Record<string, [number, number]>;
  roundWinnerIds: string[];
  roundResults: Record<string, MemoryPokerRoundResult>;
  wins: Record<string, number>;
  scores: Record<string, number>;
}

const MEMORIZE_MS = 20_000;
const PICK_MS = 30_000;
const REVEAL_MS = 8_000;
const TARGET_WINS = 3;
const MAX_ROUNDS = 15;

function dealMemoryRound() {
  const deck = createShuffledDeck(false);
  return {
    gridCards: deck.slice(0, 16),
    communityCards: deck.slice(16, 19),
  };
}

function scoreRound(state: MemoryPokerState, players: PlayerProfile[]): void {
  const evaluated: Array<{
    playerId: string;
    categoryName: string;
    powerScore: number;
    pickedCards: [PlayingCard, PlayingCard];
  }> = [];

  for (const p of players) {
    let pick = state.picks[p.id];
    if (!pick) {
      const a = Math.floor(Math.random() * 16);
      const b = (a + 1 + Math.floor(Math.random() * 15)) % 16;
      pick = [a, b];
      state.picks[p.id] = pick;
    }
    const c1 = state.gridCards[pick[0]];
    const c2 = state.gridCards[pick[1]];
    const res = evaluateFiveCardHand([c1, c2, ...state.communityCards]);
    evaluated.push({
      playerId: p.id,
      categoryName: res.categoryName,
      powerScore: res.powerScore,
      pickedCards: [c1, c2],
    });
  }

  evaluated.sort((a, b) => b.powerScore - a.powerScore);
  const topPower = evaluated[0]?.powerScore ?? -1;
  const winnerIds = evaluated
    .filter((e) => e.powerScore === topPower)
    .map((e) => e.playerId);

  state.roundWinnerIds = winnerIds;
  state.roundResults = {};

  let sharedRankIdx = 0;
  evaluated.forEach((entry, idx) => {
    if (idx > 0 && evaluated[idx - 1].powerScore !== entry.powerScore) {
      sharedRankIdx = idx;
    }
    const isWinner = entry.powerScore === topPower;
    if (isWinner) {
      state.wins[entry.playerId] = (state.wins[entry.playerId] ?? 0) + 1;
    }
    const pts = isWinner
      ? 100
      : Math.max(10, 70 - sharedRankIdx * 12);
    state.scores[entry.playerId] = (state.scores[entry.playerId] ?? 0) + pts;
    state.roundResults[entry.playerId] = {
      categoryName: entry.categoryName,
      powerScore: entry.powerScore,
      isWinner,
      pointsAwarded: isWinner ? 1 : 0,
      pickedCards: entry.pickedCards,
    };
  });
}

function hasReachedTargetWins(state: MemoryPokerState, players: PlayerProfile[]): boolean {
  return players.some((p) => (state.wins[p.id] ?? 0) >= state.targetWins);
}

function buildRankings(state: MemoryPokerState, players: PlayerProfile[]): GameRankEntry[] {
  return [...players]
    .sort((a, b) => {
      const wDiff = (state.wins[b.id] ?? 0) - (state.wins[a.id] ?? 0);
      if (wDiff !== 0) return wDiff;
      return (state.scores[b.id] ?? 0) - (state.scores[a.id] ?? 0);
    })
    .map((p, idx) => {
      const w = state.wins[p.id] ?? 0;
      const lastCat = state.roundResults[p.id]?.categoryName;
      return {
        playerId: p.id,
        rank: idx + 1,
        rawScore: w,
        note: lastCat ? `${w} 勝 · ${lastCat}` : `${w} 勝`,
      };
    });
}

export const memoryPokerCartridge: ServerGameCartridge<MemoryPokerState> = {
  id: 'memory_poker',

  init({ players, now }) {
    const dealt = dealMemoryRound();
    const wins: Record<string, number> = {};
    const scores: Record<string, number> = {};
    for (const p of players) {
      wins[p.id] = 0;
      scores[p.id] = 0;
    }
    const endsAt = now + MEMORIZE_MS;
    return {
      state: {
        round: 1,
        maxRounds: MAX_ROUNDS,
        targetWins: TARGET_WINS,
        subPhase: 'MEMORIZE',
        phaseStartedAt: now,
        phaseEndsAt: endsAt,
        ...dealt,
        picks: {},
        roundWinnerIds: [],
        roundResults: {},
        wins,
        scores,
      },
      finished: false,
      nextAlarmAt: endsAt,
      announcement: '記憶撲克開始（三勝制），16 張牌公開 20 秒，請記住位置。',
    };
  },

  onAction(state, playerId, action, players, now) {
    if (state.subPhase !== 'PICK') {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }
    if (state.picks[playerId]) {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }
    const slots = action.slots;
    if (!Array.isArray(slots) || slots.length !== 2) {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }
    const i1 = Number(slots[0]);
    const i2 = Number(slots[1]);
    if (
      !Number.isInteger(i1) ||
      !Number.isInteger(i2) ||
      i1 === i2 ||
      i1 < 0 ||
      i1 > 15 ||
      i2 < 0 ||
      i2 > 15
    ) {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }
    state.picks[playerId] = [i1, i2];
    if (players.every((p) => Boolean(state.picks[p.id]))) {
      scoreRound(state, players);
      state.subPhase = 'REVEAL';
      state.phaseStartedAt = now;
      state.phaseEndsAt = now + REVEAL_MS;
      const winNames = state.roundWinnerIds
        .map((id) => players.find((p) => p.id === id)?.name ?? '玩家')
        .join('、');
      const topCat =
        state.roundResults[state.roundWinnerIds[0] ?? '']?.categoryName ?? '';
      return {
        state,
        finished: false,
        nextAlarmAt: state.phaseEndsAt,
        announcement: `第 ${state.round} 回合公開，${winNames} 以「${topCat}」勝出。`,
      };
    }
    return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
  },

  runBots(state, bots, allPlayers, now) {
    if (state.subPhase !== 'PICK') {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }
    let announcement: string | undefined;
    for (const bot of bots) {
      if (state.picks[bot.id]) continue;
      // Bot remembers ~6 random positions and picks the strongest pair among them
      const sample = new Set<number>();
      while (sample.size < 6) {
        sample.add(Math.floor(Math.random() * 16));
      }
      const arr = Array.from(sample);
      let bestPair: [number, number] = [arr[0], arr[1]];
      let bestPower = -1;
      for (let i = 0; i < arr.length; i++) {
        for (let j = i + 1; j < arr.length; j++) {
          const ev = evaluateFiveCardHand([
            state.gridCards[arr[i]],
            state.gridCards[arr[j]],
            ...state.communityCards,
          ]);
          if (ev.powerScore > bestPower) {
            bestPower = ev.powerScore;
            bestPair = [arr[i], arr[j]];
          }
        }
      }
      const res = this.onAction(state, bot.id, { slots: bestPair }, allPlayers, now);
      if (res.announcement) announcement = res.announcement;
    }
    return { state, finished: false, nextAlarmAt: state.phaseEndsAt, announcement };
  },

  onAlarm(state, players, now) {
    if (now < state.phaseEndsAt) {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }
    if (state.subPhase === 'MEMORIZE') {
      state.subPhase = 'PICK';
      state.phaseStartedAt = now;
      state.phaseEndsAt = now + PICK_MS;
      return {
        state,
        finished: false,
        nextAlarmAt: state.phaseEndsAt,
        announcement: '公共牌已公開，請從記憶的 16 張牌中選出 2 張牌。',
      };
    }
    if (state.subPhase === 'PICK') {
      scoreRound(state, players);
      state.subPhase = 'REVEAL';
      state.phaseStartedAt = now;
      state.phaseEndsAt = now + REVEAL_MS;
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }
    if (hasReachedTargetWins(state, players) || state.round >= state.maxRounds) {
      return {
        state,
        finished: true,
        nextAlarmAt: null,
        rankings: buildRankings(state, players),
        announcement: '記憶撲克三勝制結束，正在結算最終名次。',
      };
    }

    const dealt = dealMemoryRound();
    state.round += 1;
    state.subPhase = 'MEMORIZE';
    state.phaseStartedAt = now;
    state.phaseEndsAt = now + MEMORIZE_MS;
    state.gridCards = dealt.gridCards;
    state.communityCards = dealt.communityCards;
    state.picks = {};
    state.roundWinnerIds = [];
    state.roundResults = {};
    return {
      state,
      finished: false,
      nextAlarmAt: state.phaseEndsAt,
      announcement: `第 ${state.round} 回合開始，16 張牌公開 20 秒。`,
    };
  },

  projectPublic(state) {
    return {
      round: state.round,
      maxRounds: state.maxRounds,
      targetWins: state.targetWins,
      subPhase: state.subPhase,
      phaseStartedAt: state.phaseStartedAt,
      phaseEndsAt: state.phaseEndsAt,
      // Strictly hide gridCards during PICK phase so DevTools cannot peek!
      gridCards: state.subPhase === 'PICK' ? null : state.gridCards,
      communityCards: state.subPhase === 'MEMORIZE' ? [] : state.communityCards,
      submittedIds: Object.keys(state.picks),
      picks: state.subPhase === 'REVEAL' ? state.picks : null,
      roundWinnerIds: state.subPhase === 'REVEAL' ? state.roundWinnerIds : [],
      roundResults: state.subPhase === 'REVEAL' ? state.roundResults : null,
      wins: state.wins,
      scores: state.scores,
    };
  },

  projectPrivate(state, playerId) {
    return {
      myPick: state.picks[playerId] ?? null,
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
