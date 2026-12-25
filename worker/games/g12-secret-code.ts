import type { PlayerProfile } from '../../shared/types.ts';
import type { GameRankEntry, ServerGameCartridge } from './types.ts';

export type SecretCardColor = 'ivory' | 'cyan' | 'purple' | 'yellow' | 'lime';
export type SecretCardShape = 'square' | 'circle' | 'triangle' | 'diamond' | 'star';

export interface SecretCodeCard {
  letter: string;
  num: number;
  color: SecretCardColor;
  shape: SecretCardShape;
}

export interface SecretCodeWrongNote {
  code: string[];
  failedConditions: number[];
}

type ConditionSpec =
  | { kind: 'SUM'; sum: number }
  | { kind: 'COLOR'; distinctCount: number; targetColor: SecretCardColor; targetCount: number }
  | { kind: 'SHAPE'; distinctCount: number; targetShape: SecretCardShape; targetCount: number }
  | { kind: 'RANGE'; diff: number }
  | { kind: 'ODD_AND_PAIR_SUM'; oddCount: number; firstTwoSum: number };

interface BotSchedule {
  readyAt: number;
  buzzedAt: number | null;
}

export interface SecretCodeState {
  round: number;
  maxRounds: number;
  subPhase: 'PLAY' | 'REVEAL';
  phaseEndsAt: number;
  cards: SecretCodeCard[];
  secretCode: string[];
  conditionSpecs: ConditionSpec[];
  conditions: string[];
  buzzerPlayerId: string | null;
  buzzerEndsAt: number | null;
  suddenDeathEndsAt: number | null;
  solvedIds: string[];
  wrongIds: string[];
  wrongNotes: Record<string, SecretCodeWrongNote>;
  scores: Record<string, number>;
  botSchedules: Record<string, BotSchedule>;
}

const COLORS: SecretCardColor[] = ['ivory', 'cyan', 'purple', 'yellow', 'lime'];
const SHAPES: SecretCardShape[] = ['square', 'circle', 'triangle', 'diamond', 'star'];
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

const COLOR_ZH: Record<SecretCardColor, string> = {
  ivory: '象牙白',
  cyan: '青色',
  purple: '紫色',
  yellow: '黃色',
  lime: '萊姆綠',
};

const SHAPE_ZH: Record<SecretCardShape, string> = {
  square: '方形',
  circle: '圓形',
  triangle: '三角形',
  diamond: '菱形',
  star: '星形',
};

const ROUND_DURATION_MS = 300_000;
const BUZZER_DURATION_MS = 10_000;
const SUDDEN_DEATH_MS = 30_000;
const REVEAL_DURATION_MS = 5_000;

function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function generateCards(): SecretCodeCard[] {
  const colorPool: SecretCardColor[] = [];
  const shapePool: SecretCardShape[] = [];
  for (let i = 0; i < 5; i++) {
    colorPool.push(...COLORS);
    shapePool.push(...SHAPES);
  }
  colorPool.push(COLORS[Math.floor(Math.random() * COLORS.length)]);
  shapePool.push(SHAPES[Math.floor(Math.random() * SHAPES.length)]);

  const shuffledColors = shuffle(colorPool);
  const shuffledShapes = shuffle(shapePool);

  return LETTERS.map((letter, idx) => ({
    letter,
    num: idx + 1,
    color: shuffledColors[idx],
    shape: shuffledShapes[idx],
  }));
}

function buildConditionSpecs(selected: SecretCodeCard[]): {
  specs: ConditionSpec[];
  texts: string[];
} {
  const nums = selected.map((c) => c.num);
  const sum = nums.reduce((a, b) => a + b, 0);
  const diff = nums[3] - nums[0];

  const colorCounts = new Map<SecretCardColor, number>();
  const shapeCounts = new Map<SecretCardShape, number>();
  for (const c of selected) {
    colorCounts.set(c.color, (colorCounts.get(c.color) ?? 0) + 1);
    shapeCounts.set(c.shape, (shapeCounts.get(c.shape) ?? 0) + 1);
  }

  const colorEntries = [...colorCounts.entries()].sort((a, b) => b[1] - a[1]);
  const shapeEntries = [...shapeCounts.entries()].sort((a, b) => b[1] - a[1]);

  const [targetColor, targetColorCount] = colorEntries[0];
  const [targetShape, targetShapeCount] = shapeEntries[0];

  const oddCount = nums.filter((n) => n % 2 === 1).length;
  const firstTwoSum = nums[0] + nums[1];

  const specs: ConditionSpec[] = [
    { kind: 'SUM', sum },
    {
      kind: 'COLOR',
      distinctCount: colorCounts.size,
      targetColor,
      targetCount: targetColorCount,
    },
    {
      kind: 'SHAPE',
      distinctCount: shapeCounts.size,
      targetShape,
      targetCount: targetShapeCount,
    },
    { kind: 'RANGE', diff },
    { kind: 'ODD_AND_PAIR_SUM', oddCount, firstTwoSum },
  ];

  const texts = [
    `四張牌的數字總和為 ${sum}。`,
    `包含恰好 ${colorCounts.size} 種顏色，其中${COLOR_ZH[targetColor]}牌恰好有 ${targetColorCount} 張。`,
    `包含恰好 ${shapeCounts.size} 種圖形，其中${SHAPE_ZH[targetShape]}牌恰好有 ${targetShapeCount} 張。`,
    `最大數字與最小數字之差為 ${diff}。`,
    `奇數牌恰好有 ${oddCount} 張，且前兩張牌的數字總和為 ${firstTwoSum}。`,
  ];

  return { specs, texts };
}

function checkSpec(selected: SecretCodeCard[], spec: ConditionSpec): boolean {
  switch (spec.kind) {
    case 'SUM': {
      const sum =
        selected[0].num + selected[1].num + selected[2].num + selected[3].num;
      return sum === spec.sum;
    }
    case 'COLOR': {
      const seen = new Set<SecretCardColor>();
      let targetCount = 0;
      for (const c of selected) {
        seen.add(c.color);
        if (c.color === spec.targetColor) targetCount += 1;
      }
      return seen.size === spec.distinctCount && targetCount === spec.targetCount;
    }
    case 'SHAPE': {
      const seen = new Set<SecretCardShape>();
      let targetCount = 0;
      for (const c of selected) {
        seen.add(c.shape);
        if (c.shape === spec.targetShape) targetCount += 1;
      }
      return seen.size === spec.distinctCount && targetCount === spec.targetCount;
    }
    case 'RANGE': {
      return selected[3].num - selected[0].num === spec.diff;
    }
    case 'ODD_AND_PAIR_SUM': {
      let oddCount = 0;
      for (const c of selected) {
        if (c.num % 2 === 1) oddCount += 1;
      }
      return (
        oddCount === spec.oddCount &&
        selected[0].num + selected[1].num === spec.firstTwoSum
      );
    }
  }
}

function evaluateFailedConditions(
  cards: SecretCodeCard[],
  specs: ConditionSpec[],
  code: string[]
): number[] {
  const byLetter = new Map<string, SecretCodeCard>();
  for (const c of cards) byLetter.set(c.letter, c);
  const selected: SecretCodeCard[] = [];
  for (const l of code) {
    const card = byLetter.get(l);
    if (!card) return specs.map((_, i) => i);
    selected.push(card);
  }
  const failed: number[] = [];
  for (let i = 0; i < specs.length; i++) {
    if (!checkSpec(selected, specs[i])) {
      failed.push(i);
    }
  }
  return failed;
}

function countSolutions(cards: SecretCodeCard[], specs: ConditionSpec[]): number {
  let count = 0;
  const pick: SecretCodeCard[] = [cards[0], cards[1], cards[2], cards[3]];
  const sumSpec = specs[0];
  const rangeSpec = specs[3];
  const targetSum = sumSpec.kind === 'SUM' ? sumSpec.sum : -1;
  const targetDiff = rangeSpec.kind === 'RANGE' ? rangeSpec.diff : -1;

  for (let a = 0; a <= 22; a++) {
    const d = a + targetDiff;
    if (d > 25 || d < a + 3) continue;
    pick[0] = cards[a];
    pick[3] = cards[d];
    const outerSum = pick[0].num + pick[3].num;
    for (let b = a + 1; b <= d - 2; b++) {
      pick[1] = cards[b];
      const neededNum = targetSum - outerSum - pick[1].num;
      const c = neededNum - 1;
      if (c <= b || c >= d) continue;
      pick[2] = cards[c];
      let ok = true;
      for (let s = 0; s < specs.length; s++) {
        if (!checkSpec(pick, specs[s])) {
          ok = false;
          break;
        }
      }
      if (ok) {
        count += 1;
        if (count > 5) return count;
      }
    }
  }
  return count;
}

function generateRoundPuzzle(): {
  cards: SecretCodeCard[];
  secretCode: string[];
  conditionSpecs: ConditionSpec[];
  conditions: string[];
} {
  let best: {
    cards: SecretCodeCard[];
    secretCode: string[];
    conditionSpecs: ConditionSpec[];
    conditions: string[];
    solCount: number;
  } | null = null;

  for (let attempt = 0; attempt < 12; attempt++) {
    const cards = generateCards();
    const indices = shuffle(Array.from({ length: 26 }, (_, i) => i))
      .slice(0, 4)
      .sort((a, b) => a - b);
    const selected = indices.map((i) => cards[i]);
    const { specs, texts } = buildConditionSpecs(selected);
    const solCount = countSolutions(cards, specs);

    const candidate = {
      cards,
      secretCode: selected.map((c) => c.letter),
      conditionSpecs: specs,
      conditions: texts,
      solCount,
    };

    if (!best || candidate.solCount < best.solCount) {
      best = candidate;
    }
    if (solCount === 1) break;
  }

  return {
    cards: best!.cards,
    secretCode: best!.secretCode,
    conditionSpecs: best!.conditionSpecs,
    conditions: best!.conditions,
  };
}

function createBotSchedules(players: PlayerProfile[], now: number): Record<string, BotSchedule> {
  const schedules: Record<string, BotSchedule> = {};
  const hasHumans = players.some((p) => !p.isBot);
  for (const p of players) {
    if (!p.isBot) continue;
    const baseDelay = hasHumans ? 14_000 + Math.random() * 28_000 : 1_500 + Math.random() * 2_500;
    schedules[p.id] = {
      readyAt: now + Math.floor(baseDelay),
      buzzedAt: null,
    };
  }
  return schedules;
}

function nextDeadline(state: SecretCodeState): number {
  let soonest = state.phaseEndsAt;
  if (state.subPhase === 'PLAY' && state.buzzerEndsAt !== null) {
    soonest = Math.min(soonest, state.buzzerEndsAt);
  }
  if (state.subPhase === 'PLAY' && state.suddenDeathEndsAt !== null) {
    soonest = Math.min(soonest, state.suddenDeathEndsAt);
  }
  return soonest;
}

function normalizeCode(raw: unknown): string[] | null {
  if (!Array.isArray(raw) || raw.length !== 4) return null;
  const letters: string[] = [];
  let prevNum = 0;
  for (const item of raw) {
    if (typeof item !== 'string') return null;
    const letter = item.trim().toUpperCase();
    if (!/^[A-Z]$/.test(letter)) return null;
    const num = letter.charCodeAt(0) - 64;
    if (num <= prevNum) return null;
    prevNum = num;
    letters.push(letter);
  }
  return letters;
}

function generatePlausibleWrongCode(secretCode: string[]): string[] {
  const secretNums = secretCode.map((l) => l.charCodeAt(0) - 64);
  for (let tries = 0; tries < 20; tries++) {
    const mutated = [...secretNums];
    const slot = Math.floor(Math.random() * 4);
    const delta = Math.random() < 0.5 ? 1 : -1;
    const candidate = mutated[slot] + delta * (1 + Math.floor(Math.random() * 2));
    if (candidate < 1 || candidate > 26 || mutated.includes(candidate)) continue;
    mutated[slot] = candidate;
    mutated.sort((a, b) => a - b);
    const code = mutated.map((n) => LETTERS[n - 1]);
    if (code.join('') !== secretCode.join('')) return code;
  }
  const fallback = shuffle(Array.from({ length: 26 }, (_, i) => i))
    .slice(0, 4)
    .sort((a, b) => a - b)
    .map((i) => LETTERS[i]);
  return fallback;
}

function buildRankings(state: SecretCodeState, players: PlayerProfile[]): GameRankEntry[] {
  return [...players]
    .sort((a, b) => (state.scores[b.id] ?? 0) - (state.scores[a.id] ?? 0))
    .map((p, idx) => {
      const score = state.scores[p.id] ?? 0;
      return {
        playerId: p.id,
        rank: idx + 1,
        rawScore: score,
        note: `累計積分 ${score} 分`,
      };
    });
}

function startNewRound(
  state: SecretCodeState,
  players: PlayerProfile[],
  round: number,
  now: number
): void {
  const puzzle = generateRoundPuzzle();
  state.round = round;
  state.subPhase = 'PLAY';
  state.phaseEndsAt = now + ROUND_DURATION_MS;
  state.cards = puzzle.cards;
  state.secretCode = puzzle.secretCode;
  state.conditionSpecs = puzzle.conditionSpecs;
  state.conditions = puzzle.conditions;
  state.buzzerPlayerId = null;
  state.buzzerEndsAt = null;
  state.suddenDeathEndsAt = null;
  state.solvedIds = [];
  state.wrongIds = [];
  state.wrongNotes = {};
  state.botSchedules = createBotSchedules(players, now);
}

function checkRoundCompletionOrSuddenDeath(
  state: SecretCodeState,
  players: PlayerProfile[],
  now: number
): string | undefined {
  const remaining = players.filter(
    (p) => !state.solvedIds.includes(p.id) && !state.wrongIds.includes(p.id)
  );
  if (remaining.length === 0) {
    state.subPhase = 'REVEAL';
    state.phaseEndsAt = now + REVEAL_DURATION_MS;
    state.buzzerPlayerId = null;
    state.buzzerEndsAt = null;
    state.suddenDeathEndsAt = null;
    return `第 ${state.round} 回合結束，正解代碼為 ${state.secretCode.join('')}。`;
  }
  if (remaining.length === 1 && players.length >= 2 && state.suddenDeathEndsAt === null) {
    const deadline = Math.min(state.phaseEndsAt, now + SUDDEN_DEATH_MS);
    state.suddenDeathEndsAt = deadline;
    state.phaseEndsAt = deadline;
    return `場上僅餘一名作答者，進入 30 秒倒數。`;
  }
  return undefined;
}

export const secretCodeCartridge: ServerGameCartridge<SecretCodeState> = {
  id: 'secret_code',

  init({ players, now }) {
    const scores: Record<string, number> = {};
    for (const p of players) scores[p.id] = 0;

    const puzzle = generateRoundPuzzle();
    const endsAt = now + ROUND_DURATION_MS;
    const state: SecretCodeState = {
      round: 1,
      maxRounds: 3,
      subPhase: 'PLAY',
      phaseEndsAt: endsAt,
      cards: puzzle.cards,
      secretCode: puzzle.secretCode,
      conditionSpecs: puzzle.conditionSpecs,
      conditions: puzzle.conditions,
      buzzerPlayerId: null,
      buzzerEndsAt: null,
      suddenDeathEndsAt: null,
      solvedIds: [],
      wrongIds: [],
      wrongNotes: {},
      scores,
      botSchedules: createBotSchedules(players, now),
    };

    return {
      state,
      finished: false,
      nextAlarmAt: endsAt,
      announcement: '秘密代碼第 1 回合開始，請依據五項條件推論四碼遞增密碼。',
    };
  },

  onAction(state, playerId, action, players, now) {
    if (state.subPhase !== 'PLAY') {
      return { state, finished: false, nextAlarmAt: nextDeadline(state) };
    }

    if (
      state.buzzerPlayerId !== null &&
      state.buzzerEndsAt !== null &&
      now >= state.buzzerEndsAt
    ) {
      const timedOutId = state.buzzerPlayerId;
      state.buzzerPlayerId = null;
      state.buzzerEndsAt = null;
      if (!state.solvedIds.includes(timedOutId) && !state.wrongIds.includes(timedOutId)) {
        state.wrongIds.push(timedOutId);
      }
      checkRoundCompletionOrSuddenDeath(state, players, now);
      if (state.subPhase !== 'PLAY') {
        return { state, finished: false, nextAlarmAt: nextDeadline(state) };
      }
    }

    if (state.solvedIds.includes(playerId) || state.wrongIds.includes(playerId)) {
      return { state, finished: false, nextAlarmAt: nextDeadline(state) };
    }

    const actor = players.find((p) => p.id === playerId);
    const actorName = actor?.name ?? '玩家';
    const type = String(action.type ?? '');

    if (type === 'BUZZ') {
      if (state.buzzerPlayerId !== null) {
        return { state, finished: false, nextAlarmAt: nextDeadline(state) };
      }
      state.buzzerPlayerId = playerId;
      state.buzzerEndsAt = now + BUZZER_DURATION_MS;
      return {
        state,
        finished: false,
        nextAlarmAt: nextDeadline(state),
        announcement: `${actorName} 已按下搶答鈴，請於 10 秒內提交密碼。`,
      };
    }

    if (type === 'SUBMIT_CODE') {
      if (state.buzzerPlayerId !== null && state.buzzerPlayerId !== playerId) {
        return { state, finished: false, nextAlarmAt: nextDeadline(state) };
      }

      const code = normalizeCode(action.code);
      if (!code) {
        return { state, finished: false, nextAlarmAt: nextDeadline(state) };
      }

      state.buzzerPlayerId = null;
      state.buzzerEndsAt = null;

      const failedConditions = evaluateFailedConditions(
        state.cards,
        state.conditionSpecs,
        code
      );
      const isCorrect =
        code.join('') === state.secretCode.join('') || failedConditions.length === 0;

      let announcement: string;
      if (isCorrect) {
        state.solvedIds.push(playerId);
        const rankIdx = state.solvedIds.length - 1;
        const maxPts = Math.max(4, players.length);
        const awarded = Math.max(1, maxPts - rankIdx);
        state.scores[playerId] = (state.scores[playerId] ?? 0) + awarded;
        announcement = `${actorName} 破譯成功，獲得 ${awarded} 分。`;
      } else {
        state.wrongIds.push(playerId);
        state.wrongNotes[playerId] = { code, failedConditions };
        announcement = `${actorName} 提交錯誤，本回合失去作答資格。`;
      }

      const phaseMsg = checkRoundCompletionOrSuddenDeath(state, players, now);
      return {
        state,
        finished: false,
        nextAlarmAt: nextDeadline(state),
        announcement: phaseMsg ? `${announcement} ${phaseMsg}` : announcement,
      };
    }

    return { state, finished: false, nextAlarmAt: nextDeadline(state) };
  },

  runBots(state, bots, allPlayers, now) {
    if (state.subPhase !== 'PLAY') {
      return { state, finished: false, nextAlarmAt: nextDeadline(state) };
    }

    if (
      state.buzzerPlayerId !== null &&
      state.buzzerEndsAt !== null &&
      now >= state.buzzerEndsAt
    ) {
      const timedOutId = state.buzzerPlayerId;
      state.buzzerPlayerId = null;
      state.buzzerEndsAt = null;
      if (!state.solvedIds.includes(timedOutId) && !state.wrongIds.includes(timedOutId)) {
        state.wrongIds.push(timedOutId);
      }
      checkRoundCompletionOrSuddenDeath(state, allPlayers, now);
      if (state.subPhase !== 'PLAY') {
        return { state, finished: false, nextAlarmAt: nextDeadline(state) };
      }
    }

    // If a bot currently holds the buzzer, submit answer after brief thinking pause
    if (state.buzzerPlayerId !== null) {
      const holderBot = bots.find((b) => b.id === state.buzzerPlayerId);
      if (holderBot) {
        const sched = state.botSchedules[holderBot.id];
        if (!sched || sched.buzzedAt === null || now - sched.buzzedAt >= 1200) {
          const solveRight = Math.random() < 0.65;
          const code = solveRight
            ? [...state.secretCode]
            : generatePlausibleWrongCode(state.secretCode);
          return this.onAction(
            state,
            holderBot.id,
            { type: 'SUBMIT_CODE', code },
            allPlayers,
            now
          );
        }
      }
      return { state, finished: false, nextAlarmAt: nextDeadline(state) };
    }

    const humansRemaining = allPlayers.some(
      (p) => !p.isBot && !state.solvedIds.includes(p.id) && !state.wrongIds.includes(p.id)
    );

    for (const bot of bots) {
      if (state.solvedIds.includes(bot.id) || state.wrongIds.includes(bot.id)) continue;
      let sched = state.botSchedules[bot.id];
      if (!sched) {
        sched = { readyAt: now + 15_000, buzzedAt: null };
        state.botSchedules[bot.id] = sched;
      }
      if (!humansRemaining && sched.readyAt > now + 2_000) {
        sched.readyAt = now;
      }
      if (now >= sched.readyAt) {
        sched.buzzedAt = now;
        return this.onAction(state, bot.id, { type: 'BUZZ' }, allPlayers, now);
      }
    }

    return { state, finished: false, nextAlarmAt: nextDeadline(state) };
  },

  onAlarm(state, players, now) {
    if (state.subPhase === 'PLAY') {
      let announcement: string | undefined;
      if (
        state.buzzerPlayerId !== null &&
        state.buzzerEndsAt !== null &&
        now >= state.buzzerEndsAt
      ) {
        const timedOutId = state.buzzerPlayerId;
        const holder = players.find((p) => p.id === timedOutId);
        state.buzzerPlayerId = null;
        state.buzzerEndsAt = null;
        if (!state.solvedIds.includes(timedOutId) && !state.wrongIds.includes(timedOutId)) {
          state.wrongIds.push(timedOutId);
        }
        const phaseMsg = checkRoundCompletionOrSuddenDeath(state, players, now);
        announcement = `${holder?.name ?? '玩家'} 搶答逾時未作答，本回合失去作答資格。${
          phaseMsg ? ` ${phaseMsg}` : ''
        }`;
        if (state.subPhase !== 'PLAY') {
          return {
            state,
            finished: false,
            nextAlarmAt: nextDeadline(state),
            announcement,
          };
        }
      }

      if (now >= state.phaseEndsAt) {
        state.subPhase = 'REVEAL';
        state.phaseEndsAt = now + REVEAL_DURATION_MS;
        state.buzzerPlayerId = null;
        state.buzzerEndsAt = null;
        state.suddenDeathEndsAt = null;
        return {
          state,
          finished: false,
          nextAlarmAt: state.phaseEndsAt,
          announcement: `第 ${state.round} 回合時間結束，正解代碼為 ${state.secretCode.join('')}。`,
        };
      }

      return {
        state,
        finished: false,
        nextAlarmAt: nextDeadline(state),
        announcement,
      };
    }

    if (now < state.phaseEndsAt) {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    if (state.round >= state.maxRounds) {
      return {
        state,
        finished: true,
        nextAlarmAt: null,
        rankings: buildRankings(state, players),
        announcement: '秘密代碼全部回合結束，正在結算最終名次。',
      };
    }

    startNewRound(state, players, state.round + 1, now);
    return {
      state,
      finished: false,
      nextAlarmAt: state.phaseEndsAt,
      announcement: `秘密代碼第 ${state.round} 回合開始，請重新檢視盤面與條件。`,
    };
  },

  projectPublic(state) {
    return {
      round: state.round,
      maxRounds: state.maxRounds,
      subPhase: state.subPhase,
      phaseEndsAt: state.phaseEndsAt,
      cards: state.cards,
      conditions: state.conditions,
      buzzerPlayerId: state.buzzerPlayerId,
      buzzerEndsAt: state.buzzerEndsAt,
      solvedIds: state.solvedIds,
      wrongIds: state.wrongIds,
      scores: state.scores,
      revealedCode: state.subPhase === 'REVEAL' ? state.secretCode : null,
    };
  },

  projectPrivate(state, playerId) {
    return {
      solved: state.solvedIds.includes(playerId),
      wrong: state.wrongIds.includes(playerId),
      wrongNote: state.wrongNotes[playerId] ?? null,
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
