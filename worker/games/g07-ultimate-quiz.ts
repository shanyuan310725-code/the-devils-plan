import type { PlayerProfile } from '../../shared/types.ts';
import type { GameRankEntry, ServerGameCartridge } from './types.ts';

interface QuizQuestion {
  category: string;
  question: string;
  options: [string, string, string, string];
  answerIndex: number;
  explanation: string;
}

const QUIZ_BANK: QuizQuestion[] = [
  {
    category: '賽局與邏輯',
    question: '在賽局理論「囚徒困境」中，若兩名無法溝通的理性嫌犯都只追求自身風險最小化，最終會落入什麼納許均衡？',
    options: ['雙方皆保持沉默', '雙方皆選擇背叛指證對方', '一人沉默一人背叛', '隨機擲硬幣決定'],
    answerIndex: 1,
    explanation: '無論對方沉默或背叛，單方選擇「背叛」皆為嚴格優勢策略，故納許均衡為雙方皆背叛。',
  },
  {
    category: '台灣在地',
    question: '台灣本島地理中心碑位於南投縣哪一個鄉鎮市？',
    options: ['草屯鎮', '竹山鎮', '埔里鎮', '魚池鄉'],
    answerIndex: 2,
    explanation: '台灣地理中心碑座落於南投縣埔里鎮虎頭山麓。',
  },
  {
    category: '科學冷知識',
    question: '人體內唯一「沒有血管分佈」，直接靠空氣與淚液取得氧氣的透明組織是？',
    options: ['視網膜', '眼角膜', '水晶體旁虹膜', '耳膜'],
    answerIndex: 1,
    explanation: '眼角膜為了維持完全透明的光學折射率而無血管，直接從空氣溶於淚液中吸收氧氣。',
  },
  {
    category: '魔鬼機率題',
    question: '經典「蒙提霍爾三門問題」中，你選了 1 號門，知情主持人打開沒獎的 3 號門後問你要不要換選 2 號門，換門的中獎機率是？',
    options: ['1/3', '1/2', '2/3', '3/4'],
    answerIndex: 2,
    explanation: '不換門中獎率維持初始的 1/3；知情主持人必排除錯誤門，因此換門可贏得另外 2/3 的全部機率！',
  },
  {
    category: '歷史與文化',
    question: '撲克牌四種花色中的「黑桃 K（King of Spades）」，傳統上代表歷史上哪一位君主？',
    options: ['大衛王（King David）', '查理曼大帝', '凱撒大帝', '亞歷山大大帝'],
    answerIndex: 0,
    explanation: '法國傳統牌面中：黑桃 K 為以色列大衛王、紅心 K 為查理曼、方塊 K 為凱撒、梅花 K 為亞歷山大。',
  },
  {
    category: '生活常識',
    question: '國際標準撲克牌（不含鬼牌共 52 張）中，哪一個花色的 A 通常印有製造商最華麗的版權徽章？',
    options: ['紅心 A', '方塊 A', '黑桃 A', '梅花 A'],
    answerIndex: 2,
    explanation: '源自 18 世紀英國撲克牌印花稅制度，稅務官印統一蓋在黑桃 A 上，演變為今日最華麗的主牌面。',
  },
  {
    category: '數理推理',
    question: '池塘裡的睡蓮面積每天擴大為前一天的一倍，若第 30 天剛好長滿整個池塘，請問長滿「一半池塘」是第幾天？',
    options: ['第 15 天', '第 20 天', '第 28 天', '第 29 天'],
    answerIndex: 3,
    explanation: '每天翻倍，因此第 30 天長滿全池的前一天（第 29 天）正好是一半！',
  },
  {
    category: '台灣冷知識',
    question: '台灣身分證字號開頭英文字母中，「O」與「I」在現行縣市代碼中分別代表哪兩個市？',
    options: ['不使用以防混淆', '新竹市與嘉義市', '基隆市與台南市', '苗栗縣與宜蘭縣'],
    answerIndex: 1,
    explanation: '早期規劃時「I」編配給嘉義市、「O」編配給新竹市！',
  },
];

export interface UltimateQuizState {
  round: number;
  maxRounds: number;
  subPhase: 'PLAY' | 'REVEAL';
  roundStartedAt: number;
  phaseEndsAt: number;
  usedIndices: number[];
  current: QuizQuestion;
  answers: Record<string, { option: number; at: number }>;
  usedFiftyFifty: Record<string, boolean>;
  hiddenOptionsByPlayer: Record<string, number[]>;
  usedCallOut: Record<string, boolean>;
  callOutOwnerId: string | null;
  scores: Record<string, number>;
}

function pickQuestion(used: number[]): { idx: number; q: QuizQuestion } {
  const avail = QUIZ_BANK.map((_, i) => i).filter((i) => !used.includes(i));
  const idx = avail[Math.floor(Math.random() * avail.length)] ?? 0;
  return { idx, q: QUIZ_BANK[idx] };
}

function settleQuizRound(state: UltimateQuizState, players: PlayerProfile[]): void {
  for (const p of players) {
    const ans = state.answers[p.id];
    const isCaller = state.callOutOwnerId === p.id;
    if (!ans) {
      if (isCaller) {
        state.scores[p.id] = Math.max(0, (state.scores[p.id] ?? 0) - 45);
      }
      continue;
    }
    if (ans.option === state.current.answerIndex) {
      const elapsed = Math.max(0, ans.at - state.roundStartedAt);
      const speedBonus = Math.max(0, Math.round((1 - Math.min(1, elapsed / 18000)) * 35));
      const base = 95 + speedBonus;
      const total = isCaller ? Math.round(base * 1.5) : base;
      state.scores[p.id] = (state.scores[p.id] ?? 0) + total;
    } else if (isCaller) {
      state.scores[p.id] = Math.max(0, (state.scores[p.id] ?? 0) - 45);
    }
  }
}

function buildRankings(state: UltimateQuizState, players: PlayerProfile[]): GameRankEntry[] {
  return [...players]
    .sort((a, b) => (state.scores[b.id] ?? 0) - (state.scores[a.id] ?? 0))
    .map((p, idx) => ({
      playerId: p.id,
      rank: idx + 1,
      rawScore: state.scores[p.id] ?? 0,
      note: `${state.scores[p.id] ?? 0} 分`,
    }));
}

export const ultimateQuizCartridge: ServerGameCartridge<UltimateQuizState> = {
  id: 'ultimate_quiz',

  init({ players, now }) {
    const picked = pickQuestion([]);
    const scores: Record<string, number> = {};
    for (const p of players) scores[p.id] = 0;
    const endsAt = now + 18000;
    return {
      state: {
        round: 1,
        maxRounds: 4,
        subPhase: 'PLAY',
        roundStartedAt: now,
        phaseEndsAt: endsAt,
        usedIndices: [picked.idx],
        current: picked.q,
        answers: {},
        usedFiftyFifty: {},
        hiddenOptionsByPlayer: {},
        usedCallOut: {},
        callOutOwnerId: null,
        scores,
      },
      finished: false,
      nextAlarmAt: endsAt,
    };
  },

  onAction(state, playerId, action, players, now) {
    if (state.subPhase !== 'PLAY') {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    if (action.lifeline === 'FIFTY_FIFTY' && !state.usedFiftyFifty[playerId]) {
      state.usedFiftyFifty[playerId] = true;
      const wrongs = [0, 1, 2, 3].filter((i) => i !== state.current.answerIndex);
      wrongs.splice(Math.floor(Math.random() * wrongs.length), 1);
      state.hiddenOptionsByPlayer[playerId] = wrongs;
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    if (
      action.lifeline === 'CALL_OUT' &&
      !state.usedCallOut[playerId] &&
      !state.callOutOwnerId
    ) {
      state.usedCallOut[playerId] = true;
      state.callOutOwnerId = playerId;
      state.phaseEndsAt = Math.max(state.phaseEndsAt, now + 15000);
      const caller = players.find((p) => p.id === playerId);
      return {
        state,
        finished: false,
        nextAlarmAt: state.phaseEndsAt,
        announcement: `${caller?.name ?? '玩家'} 已宣告 Call Out，延長作答時間 15 秒，本題以 1.5 倍計分。`,
      };
    }

    if (typeof action.option === 'number' && !state.answers[playerId]) {
      const opt = Math.floor(action.option);
      if (opt < 0 || opt > 3) {
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }
      state.answers[playerId] = { option: opt, at: now };
      if (players.every((p) => Boolean(state.answers[p.id]))) {
        settleQuizRound(state, players);
        state.subPhase = 'REVEAL';
        state.phaseEndsAt = now + 5000;
      }
    }
    return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
  },

  runBots(state, bots, allPlayers, now) {
    if (state.subPhase !== 'PLAY') {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }
    for (const bot of bots) {
      if (state.answers[bot.id]) continue;
      if (Math.random() < 0.35) {
        const right = Math.random() < 0.68;
        const opt = right
          ? state.current.answerIndex
          : (state.current.answerIndex + 1 + Math.floor(Math.random() * 3)) % 4;
        this.onAction(state, bot.id, { option: opt }, allPlayers, now);
      }
    }
    return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
  },

  onAlarm(state, players, now) {
    if (now < state.phaseEndsAt) {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }
    if (state.subPhase === 'PLAY') {
      settleQuizRound(state, players);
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

    const nextRound = state.round + 1;
    const picked = pickQuestion(state.usedIndices);
    state.round = nextRound;
    state.subPhase = 'PLAY';
    state.roundStartedAt = now;
    state.phaseEndsAt = now + 18000;
    state.usedIndices.push(picked.idx);
    state.current = picked.q;
    state.answers = {};
    state.hiddenOptionsByPlayer = {};
    state.callOutOwnerId = null;
    return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
  },

  projectPublic(state) {
    return {
      round: state.round,
      maxRounds: state.maxRounds,
      subPhase: state.subPhase,
      phaseEndsAt: state.phaseEndsAt,
      category: state.current.category,
      question: state.current.question,
      options: state.current.options,
      answerIndex: state.subPhase === 'REVEAL' ? state.current.answerIndex : null,
      explanation: state.subPhase === 'REVEAL' ? state.current.explanation : null,
      submittedIds: Object.keys(state.answers),
      answers: state.subPhase === 'REVEAL' ? state.answers : null,
      callOutOwnerId: state.callOutOwnerId,
      scores: state.scores,
    };
  },

  projectPrivate(state, playerId) {
    return {
      myAnswer: state.answers[playerId]?.option ?? null,
      usedFiftyFifty: Boolean(state.usedFiftyFifty[playerId]),
      usedCallOut: Boolean(state.usedCallOut[playerId]),
      hiddenOptions: state.hiddenOptionsByPlayer[playerId] ?? [],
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
