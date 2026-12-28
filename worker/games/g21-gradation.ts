import type { PlayerProfile } from '../../shared/types.ts';
import {
  createCoinToss,
  projectPublicCoinToss,
  type CoinTossState,
} from './coin-toss.ts';
import type { GameRankEntry, ServerGameCartridge } from './types.ts';

export type GradationCupColor = 'black' | 'dark' | 'light' | 'white';
export type GradationSubPhase =
  | 'COIN_TOSS'
  | 'PLACE'
  | 'FIRST_PICK'
  | 'SECOND_PICK'
  | 'ROUND_REVEAL'
  | 'DUEL_END';

export interface GradationReveal {
  firstId: string;
  firstColor: GradationCupColor;
  firstVal: number;
  secondId: string;
  secondColor: GradationCupColor;
  secondVal: number;
  winnerId: string | null;
}

export interface GradationState {
  duelNumber: number;
  duelRound: number;
  subPhase: GradationSubPhase;
  phaseEndsAt: number;
  coinToss: CoinTossState | null;
  cupColors: GradationCupColor[];
  seatIds: string[];
  duelistIds: [string, string];
  waitingId: string | null;
  firstPlayerId: string;
  activePlayerId: string | null;
  placedIds: string[];
  secretCups: Record<string, number[]>;
  usedIndices: Record<string, number[]>;
  usedColors: Record<string, GradationCupColor[]>;
  firstPickIndex: number | null;
  secondPickIndex: number | null;
  currentSubmitted: { firstColor: GradationCupColor | null; secondColor: GradationCupColor | null };
  lastReveal: GradationReveal | null;
  duelScores: Record<string, number>;
  totalDuelWins: Record<string, number>;
  consecutiveWins: Record<string, number>;
  lastDuelWinnerId: string | null;
  championId: string | null;
  isTiebreakDuel: boolean;
}

const CUP_COLORS: GradationCupColor[] = [
  'black',
  'dark',
  'light',
  'white',
  'light',
  'dark',
  'black',
];

const PLACE_MS = 180000;
const PICK_MS = 30000;
const REVEAL_MS = 4000;
const DUEL_END_MS = 4000;

const BOT_CUP_PRESETS: number[][] = [
  [0, 1, 2, 5, 6, 8, 8],
  [0, 0, 3, 5, 6, 7, 9],
  [1, 1, 3, 4, 6, 7, 8],
  [0, 2, 3, 4, 5, 7, 9],
  [0, 1, 3, 4, 6, 8, 8],
  [1, 2, 2, 4, 5, 7, 9],
  [0, 1, 2, 4, 6, 8, 9],
  [0, 2, 2, 5, 5, 7, 9],
  [1, 1, 2, 5, 6, 6, 9],
  [0, 1, 4, 4, 5, 7, 9],
];

function validateCups(raw: unknown): number[] | null {
  if (!Array.isArray(raw) || raw.length !== 7) return null;
  const cups: number[] = [];
  const counts: Record<number, number> = {};
  let sum = 0;

  for (let i = 0; i < 7; i++) {
    const val = Number(raw[i]);
    if (!Number.isInteger(val) || val < 0 || val > 9) return null;
    counts[val] = (counts[val] ?? 0) + 1;
    if (counts[val] > 2) return null;
    if (i > 0 && val < cups[i - 1]) return null;
    cups.push(val);
    sum += val;
  }

  if (sum > 30) return null;
  return cups;
}

function generateBotCups(): number[] {
  const base = [...BOT_CUP_PRESETS[Math.floor(Math.random() * BOT_CUP_PRESETS.length)]];
  // Occasionally reduce one tile by 1 to stay in 28..30 range for unpredictability
  if (Math.random() < 0.3) {
    const idx = Math.floor(Math.random() * 7);
    const candidate = [...base];
    candidate[idx] = Math.max(0, candidate[idx] - 1);
    candidate.sort((a, b) => a - b);
    if (validateCups(candidate)) return candidate;
  }
  return base;
}

function getSecondPlayerId(state: GradationState): string {
  return state.duelistIds[0] === state.firstPlayerId
    ? state.duelistIds[1]
    : state.duelistIds[0];
}

function playerName(players: PlayerProfile[], id: string): string {
  return players.find((p) => p.id === id)?.name ?? '參賽者';
}

function startDuel(
  state: GradationState,
  duelistIds: [string, string],
  waitingId: string | null,
  firstPlayerId: string,
  now: number
): void {
  state.duelistIds = duelistIds;
  state.waitingId = waitingId;
  state.firstPlayerId = firstPlayerId;
  state.duelRound = 1;
  state.subPhase = 'PLACE';
  state.phaseEndsAt = now + PLACE_MS;
  state.activePlayerId = null;
  state.placedIds = [];
  state.secretCups = {};
  state.usedIndices = {
    [duelistIds[0]]: [],
    [duelistIds[1]]: [],
  };
  state.usedColors = {
    [duelistIds[0]]: [],
    [duelistIds[1]]: [],
  };
  state.firstPickIndex = null;
  state.secondPickIndex = null;
  state.currentSubmitted = { firstColor: null, secondColor: null };
  state.lastReveal = null;
  state.duelScores = {
    [duelistIds[0]]: 0,
    [duelistIds[1]]: 0,
  };
  state.lastDuelWinnerId = null;
}

function beginFirstPick(state: GradationState, now: number): void {
  state.subPhase = 'FIRST_PICK';
  state.activePlayerId = state.firstPlayerId;
  state.firstPickIndex = null;
  state.secondPickIndex = null;
  state.currentSubmitted = { firstColor: null, secondColor: null };
  state.phaseEndsAt = now + PICK_MS;
}

function concludeDuel(state: GradationState, now: number): void {
  const [p0, p1] = state.duelistIds;
  const s0 = state.duelScores[p0] ?? 0;
  const s1 = state.duelScores[p1] ?? 0;

  let winnerId: string | null = null;
  if (s0 > s1) winnerId = p0;
  else if (s1 > s0) winnerId = p1;

  state.lastDuelWinnerId = winnerId;
  if (winnerId !== null) {
    state.totalDuelWins[winnerId] = (state.totalDuelWins[winnerId] ?? 0) + 1;
    if (!state.isTiebreakDuel) {
      state.consecutiveWins[winnerId] = (state.consecutiveWins[winnerId] ?? 0) + 1;
      for (const id of state.seatIds) {
        if (id !== winnerId) {
          state.consecutiveWins[id] = 0;
        }
      }
    }
  }

  state.subPhase = 'DUEL_END';
  state.activePlayerId = null;
  state.phaseEndsAt = now + DUEL_END_MS;
}

function buildRankings(state: GradationState, players: PlayerProfile[]): GameRankEntry[] {
  const sorted = [...players].sort((a, b) => {
    const aChamp = state.championId === a.id ? 1 : 0;
    const bChamp = state.championId === b.id ? 1 : 0;
    if (aChamp !== bChamp) return bChamp - aChamp;
    const aStreak = state.consecutiveWins[a.id] ?? 0;
    const bStreak = state.consecutiveWins[b.id] ?? 0;
    if (aStreak !== bStreak) return bStreak - aStreak;
    const aWins = state.totalDuelWins[a.id] ?? 0;
    const bWins = state.totalDuelWins[b.id] ?? 0;
    if (aWins !== bWins) return bWins - aWins;
    return (state.duelScores[b.id] ?? 0) - (state.duelScores[a.id] ?? 0);
  });

  let lastRank = 1;
  let lastKey: string | null = null;
  return sorted.map((p, idx) => {
    const isChamp = state.championId === p.id;
    const streak = state.consecutiveWins[p.id] ?? 0;
    const wins = state.totalDuelWins[p.id] ?? 0;
    const dScore = state.duelScores[p.id] ?? 0;
    const key = `${isChamp ? 1 : 0}:${streak}:${wins}:${dScore}`;
    const rank = lastKey !== null && key === lastKey ? lastRank : idx + 1;
    lastRank = rank;
    lastKey = key;
    return {
      playerId: p.id,
      rank,
      rawScore: (isChamp ? 500 : 0) + streak * 100 + wins * 35 + dScore * 5,
      note:
        isChamp || streak >= 2
          ? `達成 2 連勝奪冠（累計 ${wins} 場對決勝）`
          : `累計 ${wins} 場對決勝（連勝 ${streak}）`,
    };
  });
}

function estimateOpponentValue(
  state: GradationState,
  opponentId: string,
  color: GradationCupColor
): number {
  const oppUsedColors = state.usedColors[opponentId] ?? [];
  const usedSameColorCount = oppUsedColors.filter((c) => c === color).length;
  // Color ranges: white=idx3 (~4.5), light=idx2/4 (~3.0 or 5.5), dark=idx1/5 (~1.5 or 7.0), black=idx0/6 (~0.5 or 8.5)
  if (color === 'white') return 4.5;
  if (color === 'light') return usedSameColorCount >= 2 ? 5.5 : 4.2;
  if (color === 'dark') return usedSameColorCount >= 2 ? 6.5 : 4.5;
  return usedSameColorCount >= 2 ? 8.0 : 5.0;
}

function pickBotCupIndex(
  state: GradationState,
  botId: string,
  isSecond: boolean
): number {
  const cups = state.secretCups[botId] ?? [0, 1, 2, 4, 6, 8, 9];
  const used = state.usedIndices[botId] ?? [];
  const available = [0, 1, 2, 3, 4, 5, 6].filter((idx) => !used.includes(idx));
  if (available.length === 0) return 0;

  if (!isSecond) {
    // First player: pick a mid-strong or deceptive cup
    const shuffled = [...available].sort(() => Math.random() - 0.5);
    return shuffled[0];
  }

  const firstColor = state.currentSubmitted.firstColor ?? 'white';
  const oppVal = estimateOpponentValue(state, state.firstPlayerId, firstColor);

  // Pick smallest value that beats estimated opponent value
  const winning = available
    .filter((idx) => cups[idx] > oppVal)
    .sort((a, b) => cups[a] - cups[b]);
  if (winning.length > 0) {
    return winning[0];
  }

  // Otherwise sacrifice the lowest available tile
  available.sort((a, b) => cups[a] - cups[b]);
  return available[0];
}

export const gradationCartridge: ServerGameCartridge<GradationState> = {
  id: 'gradation',

  init({ players, now }) {
    const seatIds = players.map((p) => p.id);
    for (let i = seatIds.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [seatIds[i], seatIds[j]] = [seatIds[j], seatIds[i]];
    }

    const d0 = seatIds[0] ?? '';
    const d1 = seatIds[1] ?? d0;
    const waitingId = seatIds.length >= 3 ? seatIds[2] : null;
    const firstPlayerId =
      seatIds.length === 2 ? (Math.random() < 0.5 ? d0 : d1) : d0;

    const totalDuelWins: Record<string, number> = {};
    const consecutiveWins: Record<string, number> = {};
    for (const id of seatIds) {
      totalDuelWins[id] = 0;
      consecutiveWins[id] = 0;
    }

    const state: GradationState = {
      duelNumber: 1,
      duelRound: 1,
      subPhase: 'PLACE',
      phaseEndsAt: now + PLACE_MS,
      coinToss: null,
      cupColors: [...CUP_COLORS],
      seatIds,
      duelistIds: [d0, d1],
      waitingId,
      firstPlayerId,
      activePlayerId: null,
      placedIds: [],
      secretCups: {},
      usedIndices: {},
      usedColors: {},
      firstPickIndex: null,
      secondPickIndex: null,
      currentSubmitted: { firstColor: null, secondColor: null },
      lastReveal: null,
      duelScores: {},
      totalDuelWins,
      consecutiveWins,
      lastDuelWinnerId: null,
      championId: null,
      isTiebreakDuel: false,
    };

    startDuel(state, [d0, d1], waitingId, firstPlayerId, now);

    if (seatIds.length === 2) {
      const coin = createCoinToss([d0, d1], firstPlayerId, now);
      state.subPhase = 'COIN_TOSS';
      state.coinToss = coin;
      state.phaseEndsAt = coin.endsAt;
      return {
        state,
        finished: false,
        nextAlarmAt: state.phaseEndsAt,
        announcement: `漸層第 1 場對決開始：${playerName(players, d0)} 對陣 ${playerName(players, d1)}，正在擲硬幣決定先手。`,
      };
    }

    return {
      state,
      finished: false,
      nextAlarmAt: state.phaseEndsAt,
      announcement: `漸層第 1 場對決開始：${playerName(players, d0)} 對陣 ${playerName(players, d1)}。請於 7 個漸層杯中秘密配置數字磚。`,
    };
  },

  onAction(state, playerId, action, players, now) {
    const type = String(action.type ?? '');

    if (state.subPhase === 'PLACE' && type === 'SUBMIT_CUPS') {
      if (!state.duelistIds.includes(playerId)) {
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }
      if (state.placedIds.includes(playerId)) {
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }
      const valid = validateCups(action.cups);
      if (!valid) {
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }

      state.secretCups[playerId] = valid;
      state.placedIds.push(playerId);

      if (state.duelistIds.every((id) => state.placedIds.includes(id))) {
        beginFirstPick(state, now);
        return {
          state,
          finished: false,
          nextAlarmAt: state.phaseEndsAt,
          announcement: `雙方配置完成，第 ${state.duelRound} 回合由 ${playerName(players, state.firstPlayerId)} 先手出杯。`,
        };
      }
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    if (state.subPhase === 'FIRST_PICK' && type === 'PICK_CUP') {
      if (playerId !== state.firstPlayerId) {
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }
      const cupIndex = Number(action.cupIndex);
      const used = state.usedIndices[playerId] ?? [];
      if (!Number.isInteger(cupIndex) || cupIndex < 0 || cupIndex > 6 || used.includes(cupIndex)) {
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }

      state.firstPickIndex = cupIndex;
      used.push(cupIndex);
      state.usedIndices[playerId] = used;
      const color = CUP_COLORS[cupIndex];
      state.usedColors[playerId] = [...(state.usedColors[playerId] ?? []), color];
      state.currentSubmitted = { firstColor: color, secondColor: null };

      const secondId = getSecondPlayerId(state);
      state.subPhase = 'SECOND_PICK';
      state.activePlayerId = secondId;
      state.phaseEndsAt = now + PICK_MS;
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    if (state.subPhase === 'SECOND_PICK' && type === 'PICK_CUP') {
      const secondId = getSecondPlayerId(state);
      if (playerId !== secondId || state.firstPickIndex === null) {
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }
      const cupIndex = Number(action.cupIndex);
      const used = state.usedIndices[playerId] ?? [];
      if (!Number.isInteger(cupIndex) || cupIndex < 0 || cupIndex > 6 || used.includes(cupIndex)) {
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }

      state.secondPickIndex = cupIndex;
      used.push(cupIndex);
      state.usedIndices[playerId] = used;
      const secondColor = CUP_COLORS[cupIndex];
      state.usedColors[playerId] = [...(state.usedColors[playerId] ?? []), secondColor];

      const firstId = state.firstPlayerId;
      const firstColor = CUP_COLORS[state.firstPickIndex];
      const firstVal = (state.secretCups[firstId] ?? [])[state.firstPickIndex] ?? 0;
      const secondVal = (state.secretCups[secondId] ?? [])[cupIndex] ?? 0;

      state.currentSubmitted = { firstColor, secondColor };

      let winnerId: string | null = null;
      if (firstVal > secondVal) {
        winnerId = firstId;
        state.duelScores[firstId] = (state.duelScores[firstId] ?? 0) + 1;
        state.firstPlayerId = firstId;
      } else if (secondVal > firstVal) {
        winnerId = secondId;
        state.duelScores[secondId] = (state.duelScores[secondId] ?? 0) + 1;
        state.firstPlayerId = secondId;
      }

      state.lastReveal = {
        firstId,
        firstColor,
        firstVal,
        secondId,
        secondColor,
        secondVal,
        winnerId,
      };
      state.subPhase = 'ROUND_REVEAL';
      state.activePlayerId = null;
      state.phaseEndsAt = now + REVEAL_MS;

      const summary = winnerId
        ? `第 ${state.duelRound} 回合揭曉：${firstVal} 對 ${secondVal}，${playerName(players, winnerId)} 獲得 1 分。`
        : `第 ${state.duelRound} 回合揭曉：雙方皆為 ${firstVal}，平手不計分。`;

      return {
        state,
        finished: false,
        nextAlarmAt: state.phaseEndsAt,
        announcement: summary,
      };
    }

    return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
  },

  runBots(state, bots, allPlayers, now) {
    if (state.subPhase === 'PLACE') {
      for (const bot of bots) {
        if (!state.duelistIds.includes(bot.id) || state.placedIds.includes(bot.id)) continue;
        this.onAction(state, bot.id, { type: 'SUBMIT_CUPS', cups: generateBotCups() }, allPlayers, now);
      }
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    if (state.subPhase === 'FIRST_PICK' || state.subPhase === 'SECOND_PICK') {
      const bot = bots.find((b) => b.id === state.activePlayerId);
      if (!bot) return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      const cupIndex = pickBotCupIndex(state, bot.id, state.subPhase === 'SECOND_PICK');
      return this.onAction(state, bot.id, { type: 'PICK_CUP', cupIndex }, allPlayers, now);
    }

    return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
  },

  onAlarm(state, players, now) {
    if (now < state.phaseEndsAt) {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    if (state.subPhase === 'COIN_TOSS') {
      state.coinToss = null;
      state.subPhase = 'PLACE';
      state.phaseEndsAt = now + PLACE_MS;
      return {
        state,
        finished: false,
        nextAlarmAt: state.phaseEndsAt,
        announcement: `擲硬幣結果由 ${playerName(players, state.firstPlayerId)} 擔任先手！請於 3 分鐘內秘密配置 7 個漸層杯。`,
      };
    }

    if (state.subPhase === 'PLACE') {
      for (const id of state.duelistIds) {
        if (!state.placedIds.includes(id)) {
          state.secretCups[id] = generateBotCups();
          state.placedIds.push(id);
        }
      }
      beginFirstPick(state, now);
      return {
        state,
        finished: false,
        nextAlarmAt: state.phaseEndsAt,
        announcement: `配置時間結束，第 ${state.duelRound} 回合由 ${playerName(players, state.firstPlayerId)} 先手出杯。`,
      };
    }

    if (state.subPhase === 'FIRST_PICK' || state.subPhase === 'SECOND_PICK') {
      const activeId = state.activePlayerId ?? state.firstPlayerId;
      const used = state.usedIndices[activeId] ?? [];
      const fallback = [0, 1, 2, 3, 4, 5, 6].find((idx) => !used.includes(idx)) ?? 0;
      return this.onAction(state, activeId, { type: 'PICK_CUP', cupIndex: fallback }, players, now);
    }

    if (state.subPhase === 'ROUND_REVEAL') {
      const [d0, d1] = state.duelistIds;
      const s0 = state.duelScores[d0] ?? 0;
      const s1 = state.duelScores[d1] ?? 0;
      const remaining = 7 - state.duelRound;

      if (state.duelRound >= 7 || Math.abs(s0 - s1) > remaining) {
        concludeDuel(state, now);
        const msg = state.lastDuelWinnerId
          ? `第 ${state.duelNumber} 場對決結束，${playerName(players, state.lastDuelWinnerId)} 獲勝（目前連勝 ${state.consecutiveWins[state.lastDuelWinnerId]}）。`
          : `第 ${state.duelNumber} 場對決平手，將重新進行對決。`;
        return {
          state,
          finished: false,
          nextAlarmAt: state.phaseEndsAt,
          announcement: msg,
        };
      }

      state.duelRound += 1;
      beginFirstPick(state, now);
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    // DUEL_END expired
    if (state.isTiebreakDuel) {
      const [d0, d1] = state.duelistIds;
      const tbWinner = state.lastDuelWinnerId;
      if (tbWinner === null) {
        state.duelNumber += 1;
        const nextFirst = state.firstPlayerId === d0 ? d1 : d0;
        startDuel(state, [d0, d1], state.waitingId, nextFirst, now);
        return {
          state,
          finished: false,
          nextAlarmAt: state.phaseEndsAt,
          announcement: `第 2、3 名決定戰平手，${playerName(players, d0)} 與 ${playerName(players, d1)} 將重新進行決定戰。`,
        };
      }
      return {
        state,
        finished: true,
        nextAlarmAt: null,
        rankings: buildRankings(state, players),
        announcement: `${playerName(players, tbWinner)} 贏得第 2、3 名決定戰，漸層比賽結束。`,
      };
    }

    const champion = state.seatIds.find((id) => (state.consecutiveWins[id] ?? 0) >= 2);
    if (champion) {
      state.championId = champion;
      if (state.seatIds.length === 3) {
        const others = state.seatIds.filter((id) => id !== champion);
        if (
          others.length === 2 &&
          (state.totalDuelWins[others[0]] ?? 0) === (state.totalDuelWins[others[1]] ?? 0)
        ) {
          state.isTiebreakDuel = true;
          state.duelNumber += 1;
          startDuel(state, [others[0], others[1]], champion, others[0], now);
          return {
            state,
            finished: false,
            nextAlarmAt: state.phaseEndsAt,
            announcement: `${playerName(players, champion)} 達成二連勝確定第 1 名！${playerName(players, others[0])} 與 ${playerName(players, others[1])} 勝場相同，進入第 2、3 名決定戰。`,
          };
        }
      }
      return {
        state,
        finished: true,
        nextAlarmAt: null,
        rankings: buildRankings(state, players),
        announcement: `${playerName(players, champion)} 達成二連勝，贏得漸層比賽。`,
      };
    }

    state.duelNumber += 1;
    const [d0, d1] = state.duelistIds;
    const winner = state.lastDuelWinnerId;

    if (winner === null) {
      const nextFirst = state.firstPlayerId === d0 ? d1 : d0;
      startDuel(state, [d0, d1], state.waitingId, nextFirst, now);
    } else if (state.waitingId !== null) {
      const loser = winner === d0 ? d1 : d0;
      const challenger = state.waitingId;
      startDuel(state, [winner, challenger], loser, winner, now);
    } else {
      startDuel(state, [d0, d1], null, winner, now);
    }

    return {
      state,
      finished: false,
      nextAlarmAt: state.phaseEndsAt,
      announcement: `第 ${state.duelNumber} 場對決開始：${playerName(players, state.duelistIds[0])} 對陣 ${playerName(players, state.duelistIds[1])}。`,
    };
  },

  projectPublic(state) {
    return {
      duelNumber: state.duelNumber,
      duelRound: state.duelRound,
      subPhase: state.subPhase,
      phaseEndsAt: state.phaseEndsAt,
      coinToss: projectPublicCoinToss(state.coinToss),
      cupColors: state.cupColors,
      seatIds: state.seatIds,
      duelistIds: state.duelistIds,
      waitingId: state.waitingId,
      firstPlayerId: state.firstPlayerId,
      activePlayerId: state.activePlayerId,
      placedIds: state.placedIds,
      usedColors: state.usedColors,
      currentSubmitted: state.currentSubmitted,
      lastReveal: state.lastReveal,
      duelScores: state.duelScores,
      totalDuelWins: state.totalDuelWins,
      consecutiveWins: state.consecutiveWins,
      championId: state.championId,
      isTiebreakDuel: state.isTiebreakDuel,
    };
  },

  projectPrivate(state, playerId) {
    return {
      myCups: state.secretCups[playerId] ?? null,
      myUsedIndices: state.usedIndices[playerId] ?? [],
      isDuelist: state.duelistIds.includes(playerId),
    };
  },

  forceFinish(state, players, now) {
    if (state.subPhase !== 'DUEL_END') {
      concludeDuel(state, now);
    }
    return {
      state,
      finished: true,
      nextAlarmAt: null,
      rankings: buildRankings(state, players),
      announcement: '漸層比賽提前結束，已依目前戰績結算順位。',
    };
  },
};
