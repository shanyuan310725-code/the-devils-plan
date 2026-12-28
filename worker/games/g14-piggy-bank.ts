import type { PlayerProfile } from '../../shared/types.ts';
import type { GameRankEntry, ServerGameCartridge } from './types.ts';

export type CoinColor = 'black' | 'white';

export interface PiggyData {
  id: number;
  black: number;
  white: number;
}

export interface PlayerPiggySlot {
  bottomPiggyId: number;
  topPiggyId: number | null;
}

export interface PiggyInsertRecord {
  playerId: string;
  piggyId: number;
  addBlack: number;
  addWhite: number;
  toPlayerId: string;
}

export interface PiggyClaimRecord {
  playerId: string;
  piggyId: number;
  color: CoinColor;
  count: number;
}

export interface PiggyRevealRecord {
  piggyId: number;
  black: number;
  white: number;
  doubterId?: string;
  speakerId?: string;
  doubtSuccess?: boolean;
  summary: string;
}

export interface PiggyBankState {
  turn: number;
  targetScore: number;
  consecutiveAfkTurns: number;
  subPhase: 'INSERT_PASS' | 'SPEAK' | 'DOUBT_WINDOW' | 'CHALLENGE' | 'REVEAL';
  phaseEndsAt: number;
  activePlayerId: string;
  nextPiggyId: number;
  piggies: Record<number, PiggyData>;
  slots: Record<string, PlayerPiggySlot>;
  expectedColor: CoinColor;
  lastInsert: PiggyInsertRecord | null;
  currentClaim: PiggyClaimRecord | null;
  doubtPassedIds: string[];
  resetVoterIds: string[];
  challengePlayerId: string | null;
  lastReveal: PiggyRevealRecord | null;
  scores: Record<string, number>;
  historyLog: string[];
  postRevealMode: 'NEXT_TURN' | 'RESUME_INSERT' | 'FINISH';
  finished: boolean;
}

const INSERT_DURATION_MS = 60_000;
const SPEAK_DURATION_MS = 20_000;
const DOUBT_DURATION_MS = 10_000;
const CHALLENGE_DURATION_MS = 30_000;
const REVEAL_DURATION_MS = 4_000;

function colorZh(color: CoinColor): string {
  return color === 'black' ? '黑' : '白';
}

function flipColor(color: CoinColor): CoinColor {
  return color === 'black' ? 'white' : 'black';
}

function createFreshPiggy(state: PiggyBankState): PiggyData {
  const id = state.nextPiggyId;
  state.nextPiggyId += 1;
  const piggy: PiggyData = { id, black: 1, white: 1 };
  state.piggies[id] = piggy;
  return piggy;
}

function getPlayerName(players: PlayerProfile[], playerId: string): string {
  return players.find((p) => p.id === playerId)?.name ?? '玩家';
}

function hasReachedTargetScore(state: PiggyBankState): boolean {
  return Object.values(state.scores).some((s) => s >= state.targetScore);
}

function buildRankings(state: PiggyBankState, players: PlayerProfile[]): GameRankEntry[] {
  const sorted = [...players].sort(
    (a, b) => (state.scores[b.id] ?? 0) - (state.scores[a.id] ?? 0)
  );
  let lastRank = 1;
  let lastScore: number | null = null;
  return sorted.map((p, idx) => {
    const score = state.scores[p.id] ?? 0;
    const rank = lastScore !== null && score === lastScore ? lastRank : idx + 1;
    lastRank = rank;
    lastScore = score;
    return {
      playerId: p.id,
      rank,
      rawScore: score,
      note: `最終得分 ${score} 分`,
    };
  });
}

function resetAllBoardPiggies(state: PiggyBankState, players: PlayerProfile[]): void {
  const newPiggies: Record<number, PiggyData> = {};
  state.piggies = newPiggies;
  for (const p of players) {
    const slot = state.slots[p.id];
    const bottom = createFreshPiggy(state);
    slot.bottomPiggyId = bottom.id;
    if (slot.topPiggyId !== null) {
      const top = createFreshPiggy(state);
      slot.topPiggyId = top.id;
    }
  }
  state.resetVoterIds = [];
  state.challengePlayerId = null;
  state.currentClaim = null;
  state.lastInsert = null;
  state.doubtPassedIds = [];
}

function advanceTurnToInsert(
  state: PiggyBankState,
  players: PlayerProfile[],
  now: number
): { finished: boolean; announcement: string } {
  if (hasReachedTargetScore(state)) {
    state.finished = true;
    return {
      finished: true,
      announcement: '已有玩家達成目標積分，小豬撲滿結束並結算最終名次。',
    };
  }

  state.turn += 1;
  state.expectedColor = flipColor(state.expectedColor);
  state.subPhase = 'INSERT_PASS';
  state.phaseEndsAt = now + INSERT_DURATION_MS;
  state.currentClaim = null;
  state.doubtPassedIds = [];
  state.lastReveal = null;

  const activeName = getPlayerName(players, state.activePlayerId);
  return {
    finished: false,
    announcement: `第 ${state.turn} 回合，由 ${activeName} 投入硬幣並傳遞底部撲滿。`,
  };
}

function executeInsertAndPass(
  state: PiggyBankState,
  playerId: string,
  addBlack: number,
  addWhite: number,
  targetPlayerId: string,
  players: PlayerProfile[],
  now: number
): string {
  const giverSlot = state.slots[playerId];
  const receiverSlot = state.slots[targetPlayerId];
  const passedPiggyId = giverSlot.bottomPiggyId;
  const piggy = state.piggies[passedPiggyId];

  piggy.black += addBlack;
  piggy.white += addWhite;

  // Shift giver's top piggy down to bottom slot
  giverSlot.bottomPiggyId = giverSlot.topPiggyId ?? passedPiggyId;
  giverSlot.topPiggyId = null;

  // Receiver gets passed piggy in top slot
  receiverSlot.topPiggyId = passedPiggyId;

  state.lastInsert = {
    playerId,
    piggyId: passedPiggyId,
    addBlack,
    addWhite,
    toPlayerId: targetPlayerId,
  };
  state.activePlayerId = targetPlayerId;
  state.subPhase = 'SPEAK';
  state.phaseEndsAt = now + SPEAK_DURATION_MS;
  state.currentClaim = null;
  state.doubtPassedIds = [];
  state.lastReveal = null;

  const giverName = getPlayerName(players, playerId);
  const receiverName = getPlayerName(players, targetPlayerId);
  const logLine = `${giverName} 向 #${passedPiggyId} 號撲滿投入黑 ${addBlack} 枚、白 ${addWhite} 枚，傳遞給 ${receiverName}。`;
  state.historyLog.push(logLine);
  return `${logLine} 請 ${receiverName} 宣告該撲滿內的${colorZh(state.expectedColor)}幣總數。`;
}

function executeSpeakClaim(
  state: PiggyBankState,
  playerId: string,
  count: number,
  players: PlayerProfile[],
  now: number
): string {
  const slot = state.slots[playerId];
  const receivedPiggyId = slot.topPiggyId ?? slot.bottomPiggyId;

  state.currentClaim = {
    playerId,
    piggyId: receivedPiggyId,
    color: state.expectedColor,
    count,
  };
  state.subPhase = 'DOUBT_WINDOW';
  state.phaseEndsAt = now + DOUBT_DURATION_MS;
  state.doubtPassedIds = [];

  const speakerName = getPlayerName(players, playerId);
  const logLine = `${speakerName} 宣告 #${receivedPiggyId} 號撲滿內共有 ${count} 枚${colorZh(state.expectedColor)}幣。`;
  state.historyLog.push(logLine);
  return `${logLine} 其餘玩家有 10 秒可選擇質疑。`;
}

export const piggyBankCartridge: ServerGameCartridge<PiggyBankState> = {
  id: 'piggy_bank',

  init({ players, now }) {
    const scores: Record<string, number> = {};
    const slots: Record<string, PlayerPiggySlot> = {};
    const state: PiggyBankState = {
      turn: 1,
      targetScore: 5,
      consecutiveAfkTurns: 0,
      subPhase: 'INSERT_PASS',
      phaseEndsAt: now + INSERT_DURATION_MS,
      activePlayerId: players[0]?.id ?? '',
      nextPiggyId: 1,
      piggies: {},
      slots,
      expectedColor: 'black',
      lastInsert: null,
      currentClaim: null,
      doubtPassedIds: [],
      resetVoterIds: [],
      challengePlayerId: null,
      lastReveal: null,
      scores,
      historyLog: ['遊戲開始：每個撲滿初始均含黑幣 1 枚與白幣 1 枚。'],
      postRevealMode: 'NEXT_TURN',
      finished: false,
    };

    for (let i = 0; i < players.length; i++) {
      const p = players[i];
      scores[p.id] = 0;
      const bottom = createFreshPiggy(state);
      const top = i === 0 ? createFreshPiggy(state) : null;
      slots[p.id] = {
        bottomPiggyId: bottom.id,
        topPiggyId: top ? top.id : null,
      };
    }

    const firstName = players[0]?.name ?? '首位玩家';
    return {
      state,
      finished: false,
      nextAlarmAt: state.phaseEndsAt,
      announcement: `小豬撲滿開始，由 ${firstName} 率先向底部撲滿投入硬幣並傳遞。`,
    };
  },

  onAction(state, playerId, action, players, now) {
    if (state.finished) {
      return {
        state,
        finished: true,
        nextAlarmAt: null,
        rankings: buildRankings(state, players),
      };
    }

    const type = String(action.type ?? '');
    if (players.some((p) => p.id === playerId) && type !== '') {
      state.consecutiveAfkTurns = 0;
    }

    // Reset vote can be requested during active play phases
    if (
      type === 'REQUEST_RESET' &&
      (state.subPhase === 'INSERT_PASS' ||
        state.subPhase === 'SPEAK' ||
        state.subPhase === 'DOUBT_WINDOW')
    ) {
      if (!state.resetVoterIds.includes(playerId)) {
        state.resetVoterIds.push(playerId);
      }
      const voterName = getPlayerName(players, playerId);
      state.historyLog.push(`${voterName} 提出撲滿重置請求（${state.resetVoterIds.length}/${Math.max(1, players.length - 1)}）。`);

      if (players.length >= 2 && state.resetVoterIds.length >= players.length - 1) {
        const remaining = players.find((p) => !state.resetVoterIds.includes(p.id));
        if (remaining) {
          state.subPhase = 'CHALLENGE';
          state.challengePlayerId = remaining.id;
          state.phaseEndsAt = now + CHALLENGE_DURATION_MS;
          const msg = `重置請求人數已達標，由 ${remaining.name} 決定接受重置或挑戰全場撲滿。`;
          state.historyLog.push(msg);
          return {
            state,
            finished: false,
            nextAlarmAt: state.phaseEndsAt,
            announcement: msg,
          };
        }
      }
      return {
        state,
        finished: false,
        nextAlarmAt: state.phaseEndsAt,
        announcement: `${voterName} 已投票請求重置。`,
      };
    }

    if (state.subPhase === 'INSERT_PASS' && type === 'INSERT_AND_PASS') {
      if (playerId !== state.activePlayerId) {
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }
      const addBlack = Math.floor(Number(action.addBlack ?? 0));
      const addWhite = Math.floor(Number(action.addWhite ?? 0));
      const targetPlayerId = String(action.targetPlayerId ?? '');
      const total = addBlack + addWhite;

      if (
        !Number.isFinite(addBlack) ||
        !Number.isFinite(addWhite) ||
        addBlack < 0 ||
        addWhite < 0 ||
        total < 1 ||
        total > 5 ||
        targetPlayerId === playerId ||
        !players.some((p) => p.id === targetPlayerId)
      ) {
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }

      const announcement = executeInsertAndPass(
        state,
        playerId,
        addBlack,
        addWhite,
        targetPlayerId,
        players,
        now
      );
      return {
        state,
        finished: false,
        nextAlarmAt: state.phaseEndsAt,
        announcement,
      };
    }

    if (state.subPhase === 'SPEAK' && type === 'SPEAK_CLAIM') {
      if (playerId !== state.activePlayerId) {
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }
      const count = Math.floor(Number(action.count));
      if (!Number.isFinite(count) || count < 0 || count > 200) {
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }
      const announcement = executeSpeakClaim(state, playerId, count, players, now);
      return {
        state,
        finished: false,
        nextAlarmAt: state.phaseEndsAt,
        announcement,
      };
    }

    if (state.subPhase === 'DOUBT_WINDOW') {
      if (playerId === state.activePlayerId || !state.currentClaim) {
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }

      if (type === 'DOUBT') {
        const claim = state.currentClaim;
        const piggy = state.piggies[claim.piggyId];
        if (!piggy) {
          return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
        }

        const actual = claim.color === 'black' ? piggy.black : piggy.white;
        const doubtSuccess = claim.count !== actual;
        const doubterName = getPlayerName(players, playerId);
        const speakerName = getPlayerName(players, claim.playerId);

        if (doubtSuccess) {
          state.scores[playerId] = (state.scores[playerId] ?? 0) + 1;
          state.scores[claim.playerId] = (state.scores[claim.playerId] ?? 0) - 1;
        } else {
          state.scores[playerId] = (state.scores[playerId] ?? 0) - 1;
        }

        const revealedBlack = piggy.black;
        const revealedWhite = piggy.white;

        // Replace revealed piggy with a fresh 1B/1W piggy in speaker's top slot
        delete state.piggies[claim.piggyId];
        const fresh = createFreshPiggy(state);
        state.slots[claim.playerId].topPiggyId = fresh.id;

        const summary = doubtSuccess
          ? `${doubterName} 質疑成功。#${claim.piggyId} 號撲滿實際為黑 ${revealedBlack}、白 ${revealedWhite}，${doubterName} 得 1 分，${speakerName} 扣 1 分，已更換為 #${fresh.id} 號新撲滿。`
          : `${doubterName} 質疑失敗。#${claim.piggyId} 號撲滿確實為黑 ${revealedBlack}、白 ${revealedWhite}，${doubterName} 扣 1 分，已更換為 #${fresh.id} 號新撲滿。`;

        state.lastReveal = {
          piggyId: claim.piggyId,
          black: revealedBlack,
          white: revealedWhite,
          doubterId: playerId,
          speakerId: claim.playerId,
          doubtSuccess,
          summary,
        };
        state.historyLog.push(summary);
        state.subPhase = 'REVEAL';
        state.phaseEndsAt = now + REVEAL_DURATION_MS;
        state.postRevealMode = hasReachedTargetScore(state) ? 'FINISH' : 'NEXT_TURN';

        return {
          state,
          finished: false,
          nextAlarmAt: state.phaseEndsAt,
          announcement: summary,
        };
      }

      if (type === 'PASS_DOUBT') {
        if (!state.doubtPassedIds.includes(playerId)) {
          state.doubtPassedIds.push(playerId);
        }
        const otherCount = Math.max(0, players.length - 1);
        if (state.doubtPassedIds.length >= otherCount) {
          const res = advanceTurnToInsert(state, players, now);
          if (res.finished) {
            return {
              state,
              finished: true,
              nextAlarmAt: null,
              rankings: buildRankings(state, players),
              announcement: res.announcement,
            };
          }
          return {
            state,
            finished: false,
            nextAlarmAt: state.phaseEndsAt,
            announcement: `無人質疑。${res.announcement}`,
          };
        }
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }
    }

    if (state.subPhase === 'CHALLENGE' && playerId === state.challengePlayerId) {
      const challengerName = getPlayerName(players, playerId);

      if (type === 'ACCEPT_RESET') {
        resetAllBoardPiggies(state, players);
        state.subPhase = 'INSERT_PASS';
        state.phaseEndsAt = now + INSERT_DURATION_MS;
        const msg = `${challengerName} 同意重置，場上所有撲滿已恢復為初始狀態（黑 1、白 1）。`;
        state.historyLog.push(msg);
        return {
          state,
          finished: false,
          nextAlarmAt: state.phaseEndsAt,
          announcement: msg,
        };
      }

      if (type === 'CHALLENGE_ALL') {
        const guesses = (action.guesses ?? {}) as Record<
          string,
          { black?: unknown; white?: unknown }
        >;
        const activePiggies = Object.values(state.piggies);
        let allCorrect = activePiggies.length > 0;
        for (const p of activePiggies) {
          const g = guesses[String(p.id)];
          if (
            !g ||
            Math.floor(Number(g.black)) !== p.black ||
            Math.floor(Number(g.white)) !== p.white
          ) {
            allCorrect = false;
            break;
          }
        }

        const samplePiggy = activePiggies[0] ?? { id: 0, black: 1, white: 1 };
        if (allCorrect) {
          state.scores[playerId] = (state.scores[playerId] ?? 0) + 3;
        } else {
          state.scores[playerId] = (state.scores[playerId] ?? 0) - 2;
        }

        const summary = allCorrect
          ? `${challengerName} 全場猜測挑戰成功，獲得 3 分，所有撲滿已重置。`
          : `${challengerName} 全場猜測挑戰失敗，扣除 2 分，所有撲滿已重置。`;

        resetAllBoardPiggies(state, players);
        state.lastReveal = {
          piggyId: samplePiggy.id,
          black: samplePiggy.black,
          white: samplePiggy.white,
          speakerId: playerId,
          doubtSuccess: allCorrect,
          summary,
        };
        state.historyLog.push(summary);
        state.subPhase = 'REVEAL';
        state.phaseEndsAt = now + REVEAL_DURATION_MS;
        state.postRevealMode = hasReachedTargetScore(state) ? 'FINISH' : 'RESUME_INSERT';

        return {
          state,
          finished: false,
          nextAlarmAt: state.phaseEndsAt,
          announcement: summary,
        };
      }
    }

    return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
  },

  runBots(state, bots, allPlayers, now) {
    if (state.finished) {
      return {
        state,
        finished: true,
        nextAlarmAt: null,
        rankings: buildRankings(state, allPlayers),
      };
    }

    if (state.subPhase === 'INSERT_PASS') {
      const bot = bots.find((b) => b.id === state.activePlayerId);
      if (bot) {
        const others = allPlayers.filter((p) => p.id !== bot.id);
        const target = others[Math.floor(Math.random() * others.length)];
        if (target) {
          const total = 1 + Math.floor(Math.random() * 4);
          const addBlack = Math.floor(Math.random() * (total + 1));
          const addWhite = total - addBlack;
          return this.onAction(
            state,
            bot.id,
            {
              type: 'INSERT_AND_PASS',
              addBlack,
              addWhite,
              targetPlayerId: target.id,
            },
            allPlayers,
            now
          );
        }
      }
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    if (state.subPhase === 'SPEAK') {
      const bot = bots.find((b) => b.id === state.activePlayerId);
      if (bot) {
        const slot = state.slots[bot.id];
        const piggyId = slot.topPiggyId ?? slot.bottomPiggyId;
        const piggy = state.piggies[piggyId];
        const actual = piggy
          ? state.expectedColor === 'black'
            ? piggy.black
            : piggy.white
          : 1;
        const bluff = Math.random() < 0.38;
        const delta = Math.random() < 0.5 ? 1 : -1;
        const count = bluff ? Math.max(0, actual + delta) : actual;
        return this.onAction(
          state,
          bot.id,
          { type: 'SPEAK_CLAIM', count },
          allPlayers,
          now
        );
      }
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    if (state.subPhase === 'DOUBT_WINDOW' && state.currentClaim) {
      // Allow a short grace window so human players can press doubt first
      const humansEligible = allPlayers.some(
        (p) =>
          !p.isBot &&
          p.id !== state.activePlayerId &&
          !state.doubtPassedIds.includes(p.id)
      );
      if (humansEligible && now < state.phaseEndsAt - DOUBT_DURATION_MS + 2500) {
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }

      const claim = state.currentClaim;
      const piggy = state.piggies[claim.piggyId];
      const actual = piggy
        ? claim.color === 'black'
          ? piggy.black
          : piggy.white
        : claim.count;
      const isLie = claim.count !== actual;

      for (const bot of bots) {
        if (bot.id === state.activePlayerId) continue;
        if (state.doubtPassedIds.includes(bot.id)) continue;
        const doubtChance = isLie ? 0.72 : 0.03;
        if (Math.random() < doubtChance) {
          return this.onAction(state, bot.id, { type: 'DOUBT' }, allPlayers, now);
        }
        const passRes = this.onAction(
          state,
          bot.id,
          { type: 'PASS_DOUBT' },
          allPlayers,
          now
        );
        if (passRes.finished || state.subPhase !== 'DOUBT_WINDOW') {
          return passRes;
        }
      }
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    if (state.subPhase === 'CHALLENGE' && state.challengePlayerId) {
      const bot = bots.find((b) => b.id === state.challengePlayerId);
      if (bot) {
        return this.onAction(state, bot.id, { type: 'ACCEPT_RESET' }, allPlayers, now);
      }
    }

    return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
  },

  onAlarm(state, players, now) {
    if (state.finished) {
      return {
        state,
        finished: true,
        nextAlarmAt: null,
        rankings: buildRankings(state, players),
      };
    }

    if (now < state.phaseEndsAt) {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    if (state.subPhase === 'INSERT_PASS') {
      const others = players.filter((p) => p.id !== state.activePlayerId);
      const target = others[0];
      if (!target) {
        state.finished = true;
        return {
          state,
          finished: true,
          nextAlarmAt: null,
          rankings: buildRankings(state, players),
        };
      }
      const announcement = executeInsertAndPass(
        state,
        state.activePlayerId,
        1,
        0,
        target.id,
        players,
        now
      );
      return {
        state,
        finished: false,
        nextAlarmAt: state.phaseEndsAt,
        announcement: `操作逾時，系統自動投入黑幣 1 枚並傳遞。${announcement}`,
      };
    }

    if (state.subPhase === 'SPEAK') {
      const speakerId = state.activePlayerId;
      const speakerName = getPlayerName(players, speakerId);
      const slot = state.slots[speakerId];
      const piggyId = slot?.topPiggyId ?? slot?.bottomPiggyId ?? 0;
      const piggy = state.piggies[piggyId];
      const actualBlack = piggy?.black ?? 1;
      const actualWhite = piggy?.white ?? 1;

      state.scores[speakerId] = (state.scores[speakerId] ?? 0) - 1;
      state.consecutiveAfkTurns += 1;

      // Open & replace the timed-out piggy with a fresh one
      if (piggy) {
        delete state.piggies[piggyId];
      }
      const replacement = createFreshPiggy(state);
      if (slot) {
        if (slot.topPiggyId === piggyId) {
          slot.topPiggyId = replacement.id;
        } else {
          slot.bottomPiggyId = replacement.id;
        }
      }

      const summary = `${speakerName} 未於時間內宣告（逾時），扣 1 分，#${piggyId} 號撲滿開箱後更換為 #${replacement.id} 號。`;
      state.historyLog.push(summary);
      state.lastReveal = {
        piggyId,
        black: actualBlack,
        white: actualWhite,
        speakerId,
        doubtSuccess: false,
        summary,
      };
      state.currentClaim = null;
      state.subPhase = 'REVEAL';
      state.phaseEndsAt = now + REVEAL_DURATION_MS;
      state.postRevealMode = state.consecutiveAfkTurns >= 12 ? 'FINISH' : 'NEXT_TURN';

      return {
        state,
        finished: false,
        nextAlarmAt: state.phaseEndsAt,
        announcement: summary,
      };
    }

    if (state.subPhase === 'DOUBT_WINDOW') {
      const res = advanceTurnToInsert(state, players, now);
      if (res.finished) {
        return {
          state,
          finished: true,
          nextAlarmAt: null,
          rankings: buildRankings(state, players),
          announcement: res.announcement,
        };
      }
      return {
        state,
        finished: false,
        nextAlarmAt: state.phaseEndsAt,
        announcement: `質疑時間結束。${res.announcement}`,
      };
    }

    if (state.subPhase === 'CHALLENGE') {
      resetAllBoardPiggies(state, players);
      state.subPhase = 'INSERT_PASS';
      state.phaseEndsAt = now + INSERT_DURATION_MS;
      const msg = '挑戰決定逾時，系統自動執行全場撲滿重置。';
      state.historyLog.push(msg);
      return {
        state,
        finished: false,
        nextAlarmAt: state.phaseEndsAt,
        announcement: msg,
      };
    }

    // subPhase === 'REVEAL'
    if (state.postRevealMode === 'FINISH' || hasReachedTargetScore(state)) {
      state.finished = true;
      return {
        state,
        finished: true,
        nextAlarmAt: null,
        rankings: buildRankings(state, players),
        announcement: '小豬撲滿結束，正在結算最終名次。',
      };
    }

    if (state.postRevealMode === 'RESUME_INSERT') {
      state.subPhase = 'INSERT_PASS';
      state.phaseEndsAt = now + INSERT_DURATION_MS;
      state.lastReveal = null;
      return {
        state,
        finished: false,
        nextAlarmAt: state.phaseEndsAt,
        announcement: `請繼續第 ${state.turn} 回合的硬幣投入與傳遞。`,
      };
    }

    const res = advanceTurnToInsert(state, players, now);
    if (res.finished) {
      return {
        state,
        finished: true,
        nextAlarmAt: null,
        rankings: buildRankings(state, players),
        announcement: res.announcement,
      };
    }
    return {
      state,
      finished: false,
      nextAlarmAt: state.phaseEndsAt,
      announcement: res.announcement,
    };
  },

  projectPublic(state) {
    return {
      turn: state.turn,
      targetScore: state.targetScore,
      subPhase: state.subPhase,
      phaseEndsAt: state.phaseEndsAt,
      activePlayerId: state.activePlayerId,
      slots: state.slots,
      expectedColor: state.expectedColor,
      lastInsert: state.lastInsert,
      currentClaim: state.currentClaim,
      doubtPassedIds: state.doubtPassedIds,
      resetVoterIds: state.resetVoterIds,
      challengePlayerId: state.challengePlayerId,
      lastReveal: state.lastReveal,
      scores: state.scores,
      historyLog: state.historyLog.slice(-12),
    };
  },

  projectPrivate(state, playerId) {
    const isMyTurn =
      state.subPhase === 'INSERT_PASS' || state.subPhase === 'SPEAK'
        ? state.activePlayerId === playerId
        : state.subPhase === 'CHALLENGE'
        ? state.challengePlayerId === playerId
        : false;
    const canDoubt =
      state.subPhase === 'DOUBT_WINDOW' &&
      state.activePlayerId !== playerId &&
      !state.doubtPassedIds.includes(playerId);

    return {
      isMyTurn,
      canDoubt,
      hasVotedReset: state.resetVoterIds.includes(playerId),
    };
  },

  forceFinish(state, players) {
    state.finished = true;
    return {
      state,
      finished: true,
      nextAlarmAt: null,
      rankings: buildRankings(state, players),
    };
  },
};
