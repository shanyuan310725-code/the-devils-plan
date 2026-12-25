import type { PlayerProfile } from '../../shared/types.ts';
import {
  COIN_TOSS_MS,
  type CoinTossState,
  createCoinToss,
  projectPublicCoinToss,
} from './coin-toss.ts';
import type { GameRankEntry, ServerGameCartridge } from './types.ts';

export type BaseColor = 'RED' | 'GREEN' | 'BLUE';
export type ChipColor = BaseColor | 'RAINBOW';

export interface Heavy13QueueItem {
  playerId: string;
  rock: number;
  chip: ChipColor;
  skippedOnce: boolean;
}

export interface Heavy13PedestalBlock {
  value: number;
  ownerId: string;
  placedAtRound: number;
}

export interface Heavy13RoundCard {
  playerId: string;
  order: number;
  rock: number;
  chip: ChipColor;
  status: 'WAITING' | 'SKIPPED' | 'PLACED';
  placedBase?: BaseColor;
  bustedCount?: number;
}

export interface Heavy13LastEvent {
  seq: number;
  kind: 'PLACE' | 'BUST' | 'SKIP';
  playerId: string;
  rock?: number;
  base?: BaseColor;
  penaltyCount?: number;
}

export interface Heavy13State {
  round: number;
  maxRounds: number;
  subPhase: 'COIN_TOSS' | 'SUBMIT' | 'PLACE' | 'REVEAL';
  phaseStartedAt: number;
  phaseEndsAt: number;
  startPlayerIndex: number;
  coinToss: CoinTossState | null;
  pedestals: Record<BaseColor, number[]>; // stacked rock numbers on each base
  pedestalBlocks: Record<BaseColor, Heavy13PedestalBlock[]>;
  handsRocks: Record<string, number[]>;
  handsChips: Record<string, ChipColor[]>;
  submissions: Record<string, { rock: number; chip: ChipColor }>;
  roundCards: Heavy13RoundCard[];
  queue: Heavy13QueueItem[];
  skippedStack: Heavy13QueueItem[]; // LIFO stack!
  inLifoPhase: boolean;
  penalties: Record<string, number>;
  lastPenalizedSeq: Record<string, number>;
  penaltySeq: number;
  lastPenaltyPlayerId: string | null;
  lastEvent: Heavy13LastEvent | null;
  eventSeq: number;
  actionLog: string[];
}

const SUBMIT_MS = 35000;
const PLACE_MS = 18000;
const REVEAL_MS = 3800;

function dealFreshHand(): { rocks: number[]; chips: ChipColor[] } {
  return {
    rocks: [0, 1, 2, 3, 4, 5, 6],
    chips: ['RED', 'RED', 'GREEN', 'GREEN', 'BLUE', 'BLUE', 'RAINBOW'],
  };
}

function buildPlacementQueue(
  state: Heavy13State,
  players: PlayerProfile[]
): Heavy13QueueItem[] {
  const n = players.length;
  const startIdx = state.startPlayerIndex % n;

  // Ensure every player has submitted
  for (const p of players) {
    if (!state.submissions[p.id]) {
      const rocks = state.handsRocks[p.id] ?? [0];
      const chips = state.handsChips[p.id] ?? ['RED'];
      state.submissions[p.id] = {
        rock: rocks[0] ?? 0,
        chip: chips[0] ?? 'RED',
      };
    }
    // Consume rock & chip from hand
    const sub = state.submissions[p.id];
    const rIdx = state.handsRocks[p.id].indexOf(sub.rock);
    if (rIdx >= 0) state.handsRocks[p.id].splice(rIdx, 1);
    const cIdx = state.handsChips[p.id].indexOf(sub.chip);
    if (cIdx >= 0) state.handsChips[p.id].splice(cIdx, 1);
  }

  // Order rule: 1) RAINBOW first 2) Higher rock number 3) Clockwise after startIdx, with startIdx itself LAST among ties!
  const orderScore = (pid: string): number => {
    const idx = players.findIndex((p) => p.id === pid);
    const offset = (idx - startIdx + n) % n;
    return offset === 0 ? n : offset; // smaller = earlier; startIdx has offset 0 -> n (goes last!)
  };

  const ordered = players
    .map((p) => ({
      playerId: p.id,
      rock: state.submissions[p.id].rock,
      chip: state.submissions[p.id].chip,
      skippedOnce: false,
    }))
    .sort((a, b) => {
      const aRain = a.chip === 'RAINBOW' ? 1 : 0;
      const bRain = b.chip === 'RAINBOW' ? 1 : 0;
      if (aRain !== bRain) return bRain - aRain;
      if (a.rock !== b.rock) return b.rock - a.rock;
      return orderScore(a.playerId) - orderScore(b.playerId);
    });

  state.roundCards = ordered.map((item, idx) => ({
    playerId: item.playerId,
    order: idx + 1,
    rock: item.rock,
    chip: item.chip,
    status: 'WAITING',
  }));

  return ordered;
}

function activeQueueHead(state: Heavy13State): Heavy13QueueItem | null {
  if (state.queue.length > 0) return state.queue[0];
  if (state.skippedStack.length > 0) {
    state.inLifoPhase = true;
    return state.skippedStack[state.skippedStack.length - 1]; // LIFO!
  }
  return null;
}

function executePlacement(
  state: Heavy13State,
  item: Heavy13QueueItem,
  chosenBase: BaseColor,
  players: PlayerProfile[]
): void {
  const targetBase: BaseColor = item.chip === 'RAINBOW' ? chosenBase : item.chip;
  const currentBlocks = state.pedestals[targetBase];
  const currentSum = currentBlocks.reduce((a, b) => a + b, 0);
  const newSum = currentSum + item.rock;
  const actor = players.find((p) => p.id === item.playerId);
  const baseZh = targetBase === 'RED' ? '紅色底座' : targetBase === 'GREEN' ? '綠色底座' : '藍色底座';
  const card = state.roundCards.find((c) => c.playerId === item.playerId);
  const newBlock: Heavy13PedestalBlock = {
    value: item.rock,
    ownerId: item.playerId,
    placedAtRound: state.round,
  };

  if (newSum >= 13) {
    const penaltyTaken = currentBlocks.length;
    state.penalties[item.playerId] = (state.penalties[item.playerId] ?? 0) + penaltyTaken;
    state.pedestals[targetBase] = [item.rock]; // Just-placed rock stays on the base!
    state.pedestalBlocks[targetBase] = [newBlock];
    state.lastPenaltyPlayerId = item.playerId;
    state.penaltySeq += 1;
    state.lastPenalizedSeq[item.playerId] = state.penaltySeq;
    const pIdx = players.findIndex((p) => p.id === item.playerId);
    if (pIdx >= 0) state.startPlayerIndex = pIdx;
    if (card) {
      card.status = 'PLACED';
      card.placedBase = targetBase;
      card.bustedCount = penaltyTaken;
    }
    state.eventSeq += 1;
    state.lastEvent = {
      seq: state.eventSeq,
      kind: 'BUST',
      playerId: item.playerId,
      rock: item.rock,
      base: targetBase,
      penaltyCount: penaltyTaken,
    };
    state.actionLog.push(
      `${actor?.name ?? '玩家'} 將 [${item.rock}] 放上${baseZh}（總和 ${newSum} >= 13，罰分 -${penaltyTaken}）`
    );
  } else {
    state.pedestals[targetBase].push(item.rock);
    state.pedestalBlocks[targetBase].push(newBlock);
    if (card) {
      card.status = 'PLACED';
      card.placedBase = targetBase;
    }
    state.eventSeq += 1;
    state.lastEvent = {
      seq: state.eventSeq,
      kind: 'PLACE',
      playerId: item.playerId,
      rock: item.rock,
      base: targetBase,
    };
    state.actionLog.push(
      `${actor?.name ?? '玩家'} 將 [${item.rock}] 放上${baseZh}`
    );
  }
}

function buildRankings(state: Heavy13State, players: PlayerProfile[]): GameRankEntry[] {
  const sorted = [...players].sort((a, b) => {
    const pa = state.penalties[a.id] ?? 0;
    const pb = state.penalties[b.id] ?? 0;
    if (pa !== pb) return pa - pb; // Lower penalty wins!
    const seqA = state.lastPenalizedSeq[a.id] ?? 0;
    const seqB = state.lastPenalizedSeq[b.id] ?? 0;
    if (seqA !== seqB) return seqA - seqB; // More recently penalized ranks lower!
    return 0;
  });

  let currentRank = 1;
  return sorted.map((p, idx) => {
    const pen = state.penalties[p.id] ?? 0;
    const seq = state.lastPenalizedSeq[p.id] ?? 0;
    const prev = idx > 0 ? sorted[idx - 1] : null;
    if (prev) {
      const prevPen = state.penalties[prev.id] ?? 0;
      const prevSeq = state.lastPenalizedSeq[prev.id] ?? 0;
      if (prevPen !== pen || prevSeq !== seq) {
        currentRank = idx + 1;
      }
    }
    return {
      playerId: p.id,
      rank: currentRank,
      rawScore: Math.max(0, 500 - pen * 20),
      note: pen > 0 ? `罰分 -${pen}` : '罰分 0',
    };
  });
}

export const heavy13Cartridge: ServerGameCartridge<Heavy13State> = {
  id: 'heavy_13',

  init({ players, now }) {
    const handsRocks: Record<string, number[]> = {};
    const handsChips: Record<string, ChipColor[]> = {};
    const penalties: Record<string, number> = {};
    const lastPenalizedSeq: Record<string, number> = {};
    for (const p of players) {
      const dealt = dealFreshHand();
      handsRocks[p.id] = dealt.rocks;
      handsChips[p.id] = dealt.chips;
      penalties[p.id] = 0;
      lastPenalizedSeq[p.id] = 0;
    }
    const startPlayerIndex =
      players.length > 0 ? Math.floor(Math.random() * players.length) : 0;
    const candidateIds = players.map((p) => p.id);
    const startPlayerId = players[startPlayerIndex]?.id ?? candidateIds[0] ?? '';
    const coinToss = createCoinToss(candidateIds, startPlayerId, now, COIN_TOSS_MS);

    return {
      state: {
        round: 1,
        maxRounds: 14,
        subPhase: 'COIN_TOSS',
        phaseStartedAt: now,
        phaseEndsAt: coinToss.endsAt,
        startPlayerIndex,
        coinToss,
        pedestals: { RED: [], GREEN: [], BLUE: [] },
        pedestalBlocks: { RED: [], GREEN: [], BLUE: [] },
        handsRocks,
        handsChips,
        submissions: {},
        roundCards: [],
        queue: [],
        skippedStack: [],
        inLifoPhase: false,
        penalties,
        lastPenalizedSeq,
        penaltySeq: 0,
        lastPenaltyPlayerId: null,
        lastEvent: null,
        eventSeq: 0,
        actionLog: ['正在擲硬幣決定第 1 輪先手標記持有人…'],
      },
      finished: false,
      nextAlarmAt: coinToss.endsAt,
      announcement: '正在擲硬幣決定第 1 輪的先手標記持有人…',
    };
  },

  onAction(state, playerId, action, players, now) {
    if (state.subPhase === 'SUBMIT') {
      if (state.submissions[playerId]) {
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }
      const rock = Number(action.rock);
      const chip = action.chip as ChipColor;
      if (
        !state.handsRocks[playerId]?.includes(rock) ||
        !state.handsChips[playerId]?.includes(chip)
      ) {
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }
      state.submissions[playerId] = { rock, chip };
      if (players.every((p) => Boolean(state.submissions[p.id]))) {
        state.queue = buildPlacementQueue(state, players);
        state.skippedStack = [];
        state.inLifoPhase = false;
        state.subPhase = 'PLACE';
        state.phaseStartedAt = now;
        state.phaseEndsAt = now + PLACE_MS;
      }
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    if (state.subPhase === 'PLACE') {
      const head = activeQueueHead(state);
      if (!head || head.playerId !== playerId) {
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }

      if (action.move === 'SKIP' && !head.skippedOnce && !state.inLifoPhase) {
        state.queue.shift();
        head.skippedOnce = true;
        state.skippedStack.push(head);
        const card = state.roundCards.find((c) => c.playerId === playerId);
        if (card) card.status = 'SKIPPED';
        state.eventSeq += 1;
        state.lastEvent = {
          seq: state.eventSeq,
          kind: 'SKIP',
          playerId,
          rock: head.rock,
        };
        const actor = players.find((p) => p.id === playerId);
        state.actionLog.push(`${actor?.name ?? '玩家'} 選擇跳過，延後至倒序補放。`);
      } else {
        const chosenBase: BaseColor =
          action.base === 'RED' || action.base === 'GREEN' || action.base === 'BLUE'
            ? action.base
            : head.chip === 'RAINBOW'
            ? 'RED'
            : head.chip;
        if (state.queue.length > 0) {
          state.queue.shift();
        } else {
          state.skippedStack.pop();
        }
        executePlacement(state, head, chosenBase, players);
      }

      const nextHead = activeQueueHead(state);
      state.phaseStartedAt = now;
      if (!nextHead) {
        state.subPhase = 'REVEAL';
        state.phaseEndsAt = now + REVEAL_MS;
      } else {
        state.phaseEndsAt = now + PLACE_MS;
      }
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
  },

  runBots(state, bots, allPlayers, now) {
    if (state.subPhase === 'SUBMIT') {
      for (const bot of bots) {
        if (state.submissions[bot.id]) continue;
        const rocks = state.handsRocks[bot.id] ?? [0];
        const chips = state.handsChips[bot.id] ?? ['RED'];
        const rock = rocks[Math.floor(Math.random() * rocks.length)];
        const chip = chips[Math.floor(Math.random() * chips.length)];
        this.onAction(state, bot.id, { rock, chip }, allPlayers, now);
      }
    } else if (state.subPhase === 'PLACE') {
      const head = activeQueueHead(state);
      if (head && bots.some((b) => b.id === head.playerId)) {
        const bases: BaseColor[] = ['RED', 'GREEN', 'BLUE'];
        if (head.chip === 'RAINBOW') {
          const safeBase =
            bases.find(
              (b) => state.pedestals[b].reduce((x, y) => x + y, 0) + head.rock < 13
            ) ?? 'BLUE';
          this.onAction(state, head.playerId, { move: 'PLACE', base: safeBase }, allPlayers, now);
        } else {
          const sum = state.pedestals[head.chip].reduce((x, y) => x + y, 0);
          if (
            sum + head.rock >= 13 &&
            !head.skippedOnce &&
            !state.inLifoPhase &&
            state.queue.length > 1
          ) {
            this.onAction(state, head.playerId, { move: 'SKIP' }, allPlayers, now);
          } else {
            this.onAction(state, head.playerId, { move: 'PLACE', base: head.chip }, allPlayers, now);
          }
        }
      }
    }
    return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
  },

  onAlarm(state, players, now) {
    if (now < state.phaseEndsAt) {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }
    if (state.subPhase === 'COIN_TOSS') {
      state.coinToss = null;
      state.subPhase = 'SUBMIT';
      state.phaseStartedAt = now;
      state.phaseEndsAt = now + SUBMIT_MS;
      const startPlayer = players[state.startPlayerIndex % Math.max(1, players.length)];
      state.actionLog.push(
        `先手決定：第 1 輪由 ${startPlayer?.name ?? '玩家'} 持有先手標記，請提交岩石牌與顏色籌碼。`
      );
      return {
        state,
        finished: false,
        nextAlarmAt: state.phaseEndsAt,
        announcement: `第 1 輪開始，由 ${startPlayer?.name ?? '玩家'} 持有先手標記，請提交岩石牌與顏色籌碼。`,
      };
    }
    if (state.subPhase === 'SUBMIT') {
      state.queue = buildPlacementQueue(state, players);
      state.skippedStack = [];
      state.inLifoPhase = false;
      state.subPhase = 'PLACE';
      state.phaseStartedAt = now;
      state.phaseEndsAt = now + PLACE_MS;
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }
    if (state.subPhase === 'PLACE') {
      const head = activeQueueHead(state);
      if (head) {
        const fallbackBase: BaseColor = head.chip === 'RAINBOW' ? 'RED' : head.chip;
        if (state.queue.length > 0) state.queue.shift();
        else state.skippedStack.pop();
        executePlacement(state, head, fallbackBase, players);
      }
      state.phaseStartedAt = now;
      if (!activeQueueHead(state)) {
        state.subPhase = 'REVEAL';
        state.phaseEndsAt = now + REVEAL_MS;
      } else {
        state.phaseEndsAt = now + PLACE_MS;
      }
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
    // After Round 7 finishes, replenish every player's rock cards and chips while preserving pedestals
    if (state.round === 8) {
      for (const p of players) {
        const dealt = dealFreshHand();
        state.handsRocks[p.id] = dealt.rocks;
        state.handsChips[p.id] = dealt.chips;
      }
      state.actionLog.push('第 8 輪開始：已重新發放岩石牌與顏色籌碼，底座岩石維持原狀。');
    }
    state.subPhase = 'SUBMIT';
    state.phaseStartedAt = now;
    state.phaseEndsAt = now + SUBMIT_MS;
    state.submissions = {};
    state.roundCards = [];
    state.queue = [];
    state.skippedStack = [];
    state.inLifoPhase = false;
    return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
  },

  projectPublic(state) {
    const head = activeQueueHead(state);
    return {
      round: state.round,
      maxRounds: state.maxRounds,
      subPhase: state.subPhase,
      phaseStartedAt: state.phaseStartedAt,
      phaseEndsAt: state.phaseEndsAt,
      startPlayerIndex: state.startPlayerIndex,
      coinToss: projectPublicCoinToss(state.coinToss),
      pedestals: state.pedestals,
      pedestalBlocks: state.pedestalBlocks,
      submittedIds: Object.keys(state.submissions),
      roundCards: state.subPhase === 'SUBMIT' || state.subPhase === 'COIN_TOSS' ? [] : state.roundCards,
      activePlacer: head,
      queue: state.queue,
      skippedStack: state.skippedStack,
      inLifoPhase: state.inLifoPhase,
      penalties: state.penalties,
      lastPenalizedSeq: state.lastPenalizedSeq,
      lastEvent: state.lastEvent,
      actionLog: state.actionLog.slice(-5),
    };
  },

  projectPrivate(state, playerId) {
    return {
      rocks: state.handsRocks[playerId] ?? [],
      chips: state.handsChips[playerId] ?? [],
      mySubmission: state.submissions[playerId] ?? null,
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
