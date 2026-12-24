import type { PlayerProfile } from '../../shared/types.ts';
import type { GameRankEntry, ServerGameCartridge } from './types.ts';

export type HiddenWordSubPhase = 'PICK_WORD' | 'HINT' | 'GUESS' | 'STAGE_REVEAL';

export interface HiddenWordHint {
  stage: number;
  word: string;
  similarity: number;
  auto?: boolean;
}

export interface HiddenWordGuessResult {
  playerId: string;
  word: string;
  correct: boolean;
}

export interface HiddenWordState {
  round: number;
  maxRounds: number;
  subPhase: HiddenWordSubPhase;
  phaseEndsAt: number;
  playerIds: string[];
  envelopes: Record<string, string[]>;
  chosenWords: Record<string, string[]>;
  turnOrder: string[];
  turnIndex: number;
  stage: number;
  maxStages: number;
  maxHints: number;
  hints: HiddenWordHint[];
  pendingGuesses: Record<string, string>;
  revealedGuesses: HiddenWordGuessResult[] | null;
  revealedSecret: string | null;
  turnEnded: boolean;
  scores: Record<string, number>;
}

interface ClueEntry {
  word: string;
  sim: number;
}

interface VocabEntry {
  word: string;
  cluster: string;
  tags: string[];
  highClues: ClueEntry[];
  mediumClues: ClueEntry[];
}

const PICK_WORD_MS = 30_000;
const HINT_MS = 90_000;
const GUESS_MS = 30_000;
const STAGE_REVEAL_MS = 4_000;
const MAX_ROUNDS = 2;
const MAX_STAGES = 3;
const MAX_HINTS_PER_STAGE = 5;

const VOCABULARY: VocabEntry[] = [
  // Cluster 1: 飲食與烹飪
  {
    word: '咖啡',
    cluster: 'food',
    tags: ['飲料', '提神', '烘焙', '苦味', '早晨', '杯子'],
    highClues: [
      { word: '拿鐵', sim: 95.4 },
      { word: '濃縮', sim: 92.8 },
      { word: '美式', sim: 90.6 },
      { word: '摩卡', sim: 87.2 },
      { word: '豆子', sim: 82.5 },
    ],
    mediumClues: [
      { word: '茶葉', sim: 71.4 },
      { word: '奶泡', sim: 76.8 },
      { word: '早晨', sim: 64.2 },
      { word: '馬克杯', sim: 69.5 },
      { word: '焦糖', sim: 62.1 },
    ],
  },
  {
    word: '麵包',
    cluster: 'food',
    tags: ['主食', '烘焙', '麵粉', '烤箱', '早餐', '麥類'],
    highClues: [
      { word: '吐司', sim: 95.2 },
      { word: '可頌', sim: 92.4 },
      { word: '貝果', sim: 89.7 },
      { word: '酵母', sim: 85.3 },
      { word: '奶油', sim: 81.6 },
    ],
    mediumClues: [
      { word: '烤箱', sim: 74.2 },
      { word: '麵粉', sim: 77.6 },
      { word: '果醬', sim: 68.9 },
      { word: '早餐', sim: 63.4 },
      { word: '小麥', sim: 66.8 },
    ],
  },
  {
    word: '拉麵',
    cluster: 'food',
    tags: ['主食', '湯頭', '麵條', '熱食', '餐廳', '叉燒'],
    highClues: [
      { word: '豚骨', sim: 94.8 },
      { word: '叉燒', sim: 92.1 },
      { word: '溏心蛋', sim: 88.6 },
      { word: '湯頭', sim: 85.9 },
      { word: '烏龍麵', sim: 82.4 },
    ],
    mediumClues: [
      { word: '味噌', sim: 76.2 },
      { word: '海苔', sim: 71.5 },
      { word: '蔥花', sim: 68.4 },
      { word: '筷子', sim: 62.7 },
      { word: '宵夜', sim: 58.3 },
    ],
  },
  {
    word: '蘋果',
    cluster: 'food',
    tags: ['水果', '紅色', '果園', '甜脆', '植物', '健康'],
    highClues: [
      { word: '水梨', sim: 93.6 },
      { word: '果核', sim: 90.4 },
      { word: '果派', sim: 87.8 },
      { word: '紅皮', sim: 84.2 },
      { word: '果園', sim: 81.5 },
    ],
    mediumClues: [
      { word: '香蕉', sim: 73.8 },
      { word: '柳橙', sim: 71.2 },
      { word: '果汁', sim: 69.6 },
      { word: '水果', sim: 77.4 },
      { word: '清脆', sim: 62.9 },
    ],
  },
  {
    word: '蛋糕',
    cluster: 'food',
    tags: ['甜點', '慶祝', '烘焙', '奶油', '生日', '甜食'],
    highClues: [
      { word: '鮮奶油', sim: 94.6 },
      { word: '海綿', sim: 90.2 },
      { word: '蠟燭', sim: 88.9 },
      { word: '草莓', sim: 85.4 },
      { word: '布丁', sim: 81.8 },
    ],
    mediumClues: [
      { word: '生日', sim: 77.3 },
      { word: '派對', sim: 67.5 },
      { word: '巧克力', sim: 74.1 },
      { word: '甜點', sim: 78.6 },
      { word: '烤箱', sim: 64.2 },
    ],
  },
  {
    word: '火鍋',
    cluster: 'food',
    tags: ['熱食', '聚餐', '冬天', '湯底', '蔬菜', '肉片'],
    highClues: [
      { word: '麻辣', sim: 94.5 },
      { word: '湯底', sim: 91.7 },
      { word: '肉片', sim: 88.3 },
      { word: '沙茶', sim: 86.1 },
      { word: '鴛鴦鍋', sim: 83.4 },
    ],
    mediumClues: [
      { word: '聚餐', sim: 74.8 },
      { word: '寒流', sim: 67.2 },
      { word: '豆腐', sim: 71.9 },
      { word: '高湯', sim: 75.4 },
      { word: '沾醬', sim: 69.3 },
    ],
  },

  // Cluster 2: 自然與天文
  {
    word: '海洋',
    cluster: 'nature',
    tags: ['水域', '藍色', '浪潮', '自然', '廣闊', '鹽分'],
    highClues: [
      { word: '浪花', sim: 94.9 },
      { word: '潮汐', sim: 92.3 },
      { word: '深藍', sim: 88.7 },
      { word: '沙灘', sim: 86.4 },
      { word: '珊瑚', sim: 83.1 },
    ],
    mediumClues: [
      { word: '島嶼', sim: 74.6 },
      { word: '燈塔', sim: 71.2 },
      { word: '鯨魚', sim: 76.5 },
      { word: '帆船', sim: 69.4 },
      { word: '鹽水', sim: 73.8 },
    ],
  },
  {
    word: '森林',
    cluster: 'nature',
    tags: ['樹木', '綠色', '自然', '生態', '芬多精', '野生'],
    highClues: [
      { word: '樹林', sim: 95.6 },
      { word: '神木', sim: 91.2 },
      { word: '芬多精', sim: 88.9 },
      { word: '落葉', sim: 85.7 },
      { word: '苔蘚', sim: 82.4 },
    ],
    mediumClues: [
      { word: '步道', sim: 73.1 },
      { word: '松鼠', sim: 71.8 },
      { word: '山谷', sim: 74.5 },
      { word: '露營', sim: 66.2 },
      { word: '氧氣', sim: 64.9 },
    ],
  },
  {
    word: '火山',
    cluster: 'nature',
    tags: ['地質', '高溫', '噴發', '自然', '山脈', '岩石'],
    highClues: [
      { word: '岩漿', sim: 95.8 },
      { word: '噴發', sim: 93.1 },
      { word: '硫磺', sim: 89.4 },
      { word: '溫泉', sim: 85.2 },
      { word: '玄武岩', sim: 82.6 },
    ],
    mediumClues: [
      { word: '地震', sim: 75.3 },
      { word: '濃煙', sim: 72.1 },
      { word: '地熱', sim: 76.8 },
      { word: '山峰', sim: 68.4 },
      { word: '灰燼', sim: 70.5 },
    ],
  },
  {
    word: '月亮',
    cluster: 'nature',
    tags: ['天文', '夜晚', '光芒', '圓缺', '太空', '引力'],
    highClues: [
      { word: '滿月', sim: 95.1 },
      { word: '潮汐', sim: 90.8 },
      { word: '月食', sim: 89.3 },
      { word: '隕石坑', sim: 86.5 },
      { word: '中秋', sim: 83.2 },
    ],
    mediumClues: [
      { word: '星空', sim: 75.4 },
      { word: '夜晚', sim: 73.9 },
      { word: '銀白', sim: 68.7 },
      { word: '衛星', sim: 77.2 },
      { word: '弦月', sim: 79.1 },
    ],
  },
  {
    word: '彩虹',
    cluster: 'nature',
    tags: ['氣象', '色彩', '光學', '雨後', '天空', '弧形'],
    highClues: [
      { word: '七彩', sim: 95.3 },
      { word: '折射', sim: 91.4 },
      { word: '雨後', sim: 89.6 },
      { word: '稜鏡', sim: 85.8 },
      { word: '光譜', sim: 82.9 },
    ],
    mediumClues: [
      { word: '太陽雨', sim: 77.5 },
      { word: '天空', sim: 71.3 },
      { word: '水滴', sim: 73.6 },
      { word: '拱橋', sim: 64.8 },
      { word: '雲層', sim: 66.2 },
    ],
  },
  {
    word: '沙漠',
    cluster: 'nature',
    tags: ['乾燥', '沙丘', '高溫', '自然', '荒涼', '日照'],
    highClues: [
      { word: '綠洲', sim: 94.7 },
      { word: '駱駝', sim: 92.6 },
      { word: '沙丘', sim: 90.9 },
      { word: '仙人掌', sim: 87.5 },
      { word: '乾旱', sim: 84.1 },
    ],
    mediumClues: [
      { word: '烈日', sim: 75.2 },
      { word: '風沙', sim: 77.8 },
      { word: '海市蜃樓', sim: 78.4 },
      { word: '金黃', sim: 66.5 },
      { word: '荒野', sim: 71.9 },
    ],
  },

  // Cluster 3: 動物世界
  {
    word: '企鵝',
    cluster: 'animal',
    tags: ['鳥類', '南極', '冰雪', '黑白', '游泳', '群居'],
    highClues: [
      { word: '南極', sim: 94.9 },
      { word: '冰山', sim: 90.7 },
      { word: '燕尾服', sim: 86.8 },
      { word: '搖擺', sim: 84.3 },
      { word: '海鳥', sim: 81.9 },
    ],
    mediumClues: [
      { word: '極地', sim: 76.4 },
      { word: '游泳', sim: 71.2 },
      { word: '黑白', sim: 72.8 },
      { word: '孵蛋', sim: 69.5 },
      { word: '磷蝦', sim: 74.1 },
    ],
  },
  {
    word: '鯨魚',
    cluster: 'animal',
    tags: ['海洋', '哺乳類', '巨大', '噴水', '深海', '遷徙'],
    highClues: [
      { word: '藍鯨', sim: 95.5 },
      { word: '噴水', sim: 91.6 },
      { word: '海豚', sim: 88.4 },
      { word: '尾鰭', sim: 85.9 },
      { word: '聲納', sim: 82.7 },
    ],
    mediumClues: [
      { word: '深海', sim: 76.1 },
      { word: '巨獸', sim: 72.4 },
      { word: '哺乳類', sim: 74.9 },
      { word: '海洋', sim: 77.3 },
      { word: '磷蝦', sim: 68.5 },
    ],
  },
  {
    word: '蝴蝶',
    cluster: 'animal',
    tags: ['昆蟲', '翅膀', '花朵', '蛻變', '色彩', '飛翔'],
    highClues: [
      { word: '毛毛蟲', sim: 94.6 },
      { word: '破繭', sim: 92.2 },
      { word: '花蜜', sim: 88.9 },
      { word: '鱗粉', sim: 86.1 },
      { word: '彩翼', sim: 83.5 },
    ],
    mediumClues: [
      { word: '花叢', sim: 75.8 },
      { word: '昆蟲', sim: 76.9 },
      { word: '蜜蜂', sim: 73.4 },
      { word: '春天', sim: 67.2 },
      { word: '飛舞', sim: 71.6 },
    ],
  },
  {
    word: '貓頭鷹',
    cluster: 'animal',
    tags: ['鳥類', '夜行', '猛禽', '森林', '視力', '安靜'],
    highClues: [
      { word: '夜行性', sim: 94.4 },
      { word: '大眼', sim: 90.3 },
      { word: '羽毛', sim: 86.2 },
      { word: '樹洞', sim: 84.8 },
      { word: '老鷹', sim: 81.7 },
    ],
    mediumClues: [
      { word: '深夜', sim: 74.5 },
      { word: '智慧', sim: 71.9 },
      { word: '利爪', sim: 73.2 },
      { word: '森林', sim: 70.6 },
      { word: '靜音', sim: 68.4 },
    ],
  },
  {
    word: '獅子',
    cluster: 'animal',
    tags: ['猛獸', '草原', '鬃毛', '群居', '狩獵', '王者'],
    highClues: [
      { word: '鬃毛', sim: 95.4 },
      { word: '萬獸之王', sim: 93.2 },
      { word: '草原', sim: 89.1 },
      { word: '老虎', sim: 86.7 },
      { word: '吼聲', sim: 83.8 },
    ],
    mediumClues: [
      { word: '獵豹', sim: 76.5 },
      { word: '狩獵', sim: 73.9 },
      { word: '獅群', sim: 78.2 },
      { word: '利齒', sim: 70.4 },
      { word: '非洲', sim: 74.6 },
    ],
  },
  {
    word: '烏龜',
    cluster: 'animal',
    tags: ['爬蟲類', '硬殼', '長壽', '緩慢', '水域', '陸地'],
    highClues: [
      { word: '龜殼', sim: 95.2 },
      { word: '緩慢', sim: 91.5 },
      { word: '長壽', sim: 89.2 },
      { word: '海龜', sim: 87.6 },
      { word: '縮頭', sim: 84.1 },
    ],
    mediumClues: [
      { word: '爬蟲類', sim: 76.8 },
      { word: '沙灘', sim: 68.4 },
      { word: '池塘', sim: 71.3 },
      { word: '兔子', sim: 66.9 },
      { word: '堅硬', sim: 72.1 },
    ],
  },

  // Cluster 4: 交通與旅行
  {
    word: '飛機',
    cluster: 'transport',
    tags: ['航空', '雲層', '機場', '旅行', '機翼', '速度'],
    highClues: [
      { word: '跑道', sim: 94.8 },
      { word: '機長', sim: 92.5 },
      { word: '起飛', sim: 90.4 },
      { word: '登機門', sim: 87.6 },
      { word: '亂流', sim: 84.2 },
    ],
    mediumClues: [
      { word: '護照', sim: 75.8 },
      { word: '行李', sim: 72.4 },
      { word: '雲端', sim: 74.1 },
      { word: '空服員', sim: 78.6 },
      { word: '降落', sim: 79.3 },
    ],
  },
  {
    word: '火車',
    cluster: 'transport',
    tags: ['鐵路', '月台', '車廂', '旅行', '軌道', '車站'],
    highClues: [
      { word: '鐵軌', sim: 95.3 },
      { word: '月台', sim: 92.4 },
      { word: '車廂', sim: 90.1 },
      { word: '平交道', sim: 87.3 },
      { word: '汽笛', sim: 83.6 },
    ],
    mediumClues: [
      { word: '高鐵', sim: 78.5 },
      { word: '便當', sim: 71.2 },
      { word: '隧道', sim: 74.8 },
      { word: '車站', sim: 77.9 },
      { word: '車票', sim: 73.4 },
    ],
  },
  {
    word: '腳踏車',
    cluster: 'transport',
    tags: ['兩輪', '運動', '踏板', '通勤', '環保', '鏈條'],
    highClues: [
      { word: '踏板', sim: 95.1 },
      { word: '鏈條', sim: 92.3 },
      { word: '單車', sim: 94.6 },
      { word: '龍頭', sim: 87.9 },
      { word: '煞車', sim: 84.5 },
    ],
    mediumClues: [
      { word: '安全帽', sim: 74.2 },
      { word: '輪胎', sim: 76.8 },
      { word: '河濱', sim: 69.5 },
      { word: '變速', sim: 75.4 },
      { word: '坐墊', sim: 73.7 },
    ],
  },
  {
    word: '指南針',
    cluster: 'transport',
    tags: ['方向', '磁場', '航海', '探險', '工具', '指針'],
    highClues: [
      { word: '羅盤', sim: 95.7 },
      { word: '磁針', sim: 93.4 },
      { word: '北方', sim: 90.2 },
      { word: '方位', sim: 87.5 },
      { word: '航海', sim: 84.1 },
    ],
    mediumClues: [
      { word: '地圖', sim: 77.6 },
      { word: '迷路', sim: 72.3 },
      { word: '磁鐵', sim: 75.9 },
      { word: '探險', sim: 73.1 },
      { word: '刻度', sim: 68.4 },
    ],
  },
  {
    word: '護照',
    cluster: 'transport',
    tags: ['證件', '出國', '海關', '旅行', '機場', '印章'],
    highClues: [
      { word: '簽證', sim: 94.9 },
      { word: '海關', sim: 92.1 },
      { word: '出境', sim: 89.6 },
      { word: '登機證', sim: 86.8 },
      { word: '國籍', sim: 83.4 },
    ],
    mediumClues: [
      { word: '機場', sim: 77.2 },
      { word: '入境', sim: 78.4 },
      { word: '證件', sim: 75.6 },
      { word: '行李箱', sim: 71.3 },
      { word: '印章', sim: 69.8 },
    ],
  },
  {
    word: '燈塔',
    cluster: 'transport',
    tags: ['海岸', '指引', '建築', '光束', '航海', '安全'],
    highClues: [
      { word: '光束', sim: 94.2 },
      { word: '海岸', sim: 91.5 },
      { word: '引航', sim: 89.8 },
      { word: '礁岩', sim: 85.4 },
      { word: '港口', sim: 82.9 },
    ],
    mediumClues: [
      { word: '船隻', sim: 76.4 },
      { word: '黑夜', sim: 71.8 },
      { word: '守望', sim: 69.2 },
      { word: '高塔', sim: 74.6 },
      { word: '濃霧', sim: 72.5 },
    ],
  },

  // Cluster 5: 生活器物與空間
  {
    word: '雨傘',
    cluster: 'daily',
    tags: ['雨天', '遮蔽', '隨身', '骨架', '防水', '外出'],
    highClues: [
      { word: '雨衣', sim: 94.6 },
      { word: '傘骨', sim: 92.8 },
      { word: '摺疊', sim: 88.5 },
      { word: '遮陽', sim: 85.7 },
      { word: '陣雨', sim: 82.9 },
    ],
    mediumClues: [
      { word: '防水', sim: 75.4 },
      { word: '握把', sim: 72.1 },
      { word: '梅雨', sim: 73.6 },
      { word: '雨滴', sim: 76.8 },
      { word: '開花', sim: 64.2 },
    ],
  },
  {
    word: '時鐘',
    cluster: 'daily',
    tags: ['時間', '指針', '刻度', '滴答', '日常', '機械'],
    highClues: [
      { word: '手錶', sim: 95.2 },
      { word: '指針', sim: 92.6 },
      { word: '鬧鐘', sim: 91.4 },
      { word: '秒針', sim: 88.7 },
      { word: '齒輪', sim: 83.5 },
    ],
    mediumClues: [
      { word: '時間', sim: 78.4 },
      { word: '滴答', sim: 75.1 },
      { word: '鐘擺', sim: 77.9 },
      { word: '整點', sim: 73.6 },
      { word: '電池', sim: 66.8 },
    ],
  },
  {
    word: '鏡子',
    cluster: 'daily',
    tags: ['反射', '玻璃', '影像', '日常', '整理', '光學'],
    highClues: [
      { word: '倒影', sim: 95.1 },
      { word: '反射', sim: 92.9 },
      { word: '玻璃', sim: 88.4 },
      { word: '梳妝台', sim: 86.2 },
      { word: '對稱', sim: 82.8 },
    ],
    mediumClues: [
      { word: '儀容', sim: 74.3 },
      { word: '浴室', sim: 71.6 },
      { word: '清晰', sim: 66.9 },
      { word: '起霧', sim: 70.4 },
      { word: '稜鏡', sim: 73.8 },
    ],
  },
  {
    word: '鑰匙',
    cluster: 'daily',
    tags: ['門鎖', '金屬', '安全', '開啟', '隨身', '空間'],
    highClues: [
      { word: '門鎖', sim: 95.6 },
      { word: '鎖孔', sim: 93.1 },
      { word: '密碼鎖', sim: 88.7 },
      { word: '鑰匙圈', sim: 86.5 },
      { word: '大門', sim: 83.2 },
    ],
    mediumClues: [
      { word: '金屬', sim: 71.8 },
      { word: '保險箱', sim: 76.4 },
      { word: '齒痕', sim: 74.9 },
      { word: '遺失', sim: 68.5 },
      { word: '反鎖', sim: 75.2 },
    ],
  },
  {
    word: '枕頭',
    cluster: 'daily',
    tags: ['睡眠', '臥室', '柔軟', '床鋪', '夜晚', '休息'],
    highClues: [
      { word: '棉被', sim: 95.3 },
      { word: '床墊', sim: 92.1 },
      { word: '羽絨', sim: 88.6 },
      { word: '睡覺', sim: 86.9 },
      { word: '記憶棉', sim: 84.3 },
    ],
    mediumClues: [
      { word: '夢境', sim: 73.5 },
      { word: '臥室', sim: 75.8 },
      { word: '落枕', sim: 77.2 },
      { word: '柔軟', sim: 72.4 },
      { word: '抱枕', sim: 79.1 },
    ],
  },
  {
    word: '蠟燭',
    cluster: 'daily',
    tags: ['火焰', '照明', '香氣', '熔化', '儀式', '微光'],
    highClues: [
      { word: '燭芯', sim: 95.4 },
      { word: '燭台', sim: 92.7 },
      { word: '香氛', sim: 88.9 },
      { word: '停電', sim: 85.3 },
      { word: '許願', sim: 82.6 },
    ],
    mediumClues: [
      { word: '火焰', sim: 77.4 },
      { word: '打火機', sim: 74.8 },
      { word: '微光', sim: 73.2 },
      { word: '熔化', sim: 71.9 },
      { word: '生日', sim: 70.5 },
    ],
  },

  // Cluster 6: 藝術與文化
  {
    word: '鋼琴',
    cluster: 'culture',
    tags: ['樂器', '音樂', '黑白鍵', '演奏', '古典', '旋律'],
    highClues: [
      { word: '琴鍵', sim: 95.7 },
      { word: '黑白鍵', sim: 94.1 },
      { word: '樂譜', sim: 89.6 },
      { word: '踏板', sim: 86.2 },
      { word: '獨奏', sim: 83.4 },
    ],
    mediumClues: [
      { word: '小提琴', sim: 77.8 },
      { word: '音樂廳', sim: 75.4 },
      { word: '交響樂', sim: 74.2 },
      { word: '和弦', sim: 76.5 },
      { word: '旋律', sim: 73.1 },
    ],
  },
  {
    word: '電影',
    cluster: 'culture',
    tags: ['影像', '戲院', '導演', '劇本', '娛樂', '銀幕'],
    highClues: [
      { word: '銀幕', sim: 95.2 },
      { word: '導演', sim: 92.8 },
      { word: '戲院', sim: 91.3 },
      { word: '爆米花', sim: 87.5 },
      { word: '預告片', sim: 84.9 },
    ],
    mediumClues: [
      { word: '劇本', sim: 77.6 },
      { word: '演員', sim: 76.4 },
      { word: '字幕', sim: 74.8 },
      { word: '配樂', sim: 73.2 },
      { word: '票房', sim: 75.9 },
    ],
  },
  {
    word: '圖書館',
    cluster: 'culture',
    tags: ['閱讀', '書籍', '安靜', '知識', '建築', '借閱'],
    highClues: [
      { word: '書架', sim: 95.1 },
      { word: '借書證', sim: 93.2 },
      { word: '閱覽室', sim: 91.6 },
      { word: '安靜', sim: 86.8 },
      { word: '藏書', sim: 84.5 },
    ],
    mediumClues: [
      { word: '書店', sim: 78.4 },
      { word: '自習', sim: 75.1 },
      { word: '小說', sim: 72.3 },
      { word: '館員', sim: 76.7 },
      { word: '百科', sim: 70.9 },
    ],
  },
  {
    word: '象棋',
    cluster: 'culture',
    tags: ['棋類', '對弈', '策略', '棋盤', '傳統', '勝負'],
    highClues: [
      { word: '楚河漢界', sim: 95.8 },
      { word: '將軍', sim: 93.4 },
      { word: '棋盤', sim: 89.7 },
      { word: '圍棋', sim: 86.5 },
      { word: '車馬炮', sim: 84.9 },
    ],
    mediumClues: [
      { word: '對弈', sim: 78.2 },
      { word: '殘局', sim: 76.4 },
      { word: '西洋棋', sim: 79.1 },
      { word: '策略', sim: 71.5 },
      { word: '棋子', sim: 77.3 },
    ],
  },
  {
    word: '相機',
    cluster: 'culture',
    tags: ['攝影', '鏡頭', '快門', '影像', '記錄', '光線'],
    highClues: [
      { word: '鏡頭', sim: 95.5 },
      { word: '快門', sim: 93.7 },
      { word: '光圈', sim: 91.2 },
      { word: '底片', sim: 87.8 },
      { word: '腳架', sim: 84.1 },
    ],
    mediumClues: [
      { word: '照片', sim: 78.6 },
      { word: '閃光燈', sim: 76.9 },
      { word: '對焦', sim: 77.4 },
      { word: '構圖', sim: 73.5 },
      { word: '相簿', sim: 70.2 },
    ],
  },
  {
    word: '舞台',
    cluster: 'culture',
    tags: ['表演', '燈光', '劇場', '觀眾', '藝術', '布幕'],
    highClues: [
      { word: '布幕', sim: 94.8 },
      { word: '聚光燈', sim: 92.6 },
      { word: '劇場', sim: 90.4 },
      { word: '後台', sim: 88.2 },
      { word: '謝幕', sim: 85.1 },
    ],
    mediumClues: [
      { word: '話劇', sim: 76.8 },
      { word: '掌聲', sim: 74.5 },
      { word: '彩排', sim: 77.9 },
      { word: '觀眾席', sim: 75.3 },
      { word: '麥克風', sim: 69.8 },
    ],
  },

  // Cluster 7: 科技與科學
  {
    word: '望遠鏡',
    cluster: 'science',
    tags: ['光學', '觀星', '鏡片', '遠方', '科學', '天文'],
    highClues: [
      { word: '觀星', sim: 94.7 },
      { word: '鏡片', sim: 91.5 },
      { word: '顯微鏡', sim: 89.2 },
      { word: '天文台', sim: 87.6 },
      { word: '倍數', sim: 83.4 },
    ],
    mediumClues: [
      { word: '星座', sim: 75.8 },
      { word: '焦距', sim: 77.2 },
      { word: '遠方', sim: 72.4 },
      { word: '賞鳥', sim: 73.9 },
      { word: '行星', sim: 74.6 },
    ],
  },
  {
    word: '電池',
    cluster: 'science',
    tags: ['電力', '能源', '正負極', '充電', '電子', '儲能'],
    highClues: [
      { word: '充電', sim: 95.3 },
      { word: '正負極', sim: 92.9 },
      { word: '鋰電', sim: 90.6 },
      { word: '電量', sim: 88.4 },
      { word: '行動電源', sim: 85.1 },
    ],
    mediumClues: [
      { word: '遙控器', sim: 74.5 },
      { word: '電流', sim: 77.8 },
      { word: '插座', sim: 73.2 },
      { word: '電壓', sim: 76.4 },
      { word: '續航', sim: 75.1 },
    ],
  },
  {
    word: '密碼',
    cluster: 'science',
    tags: ['資安', '加密', '驗證', '數位', '秘密', '保護'],
    highClues: [
      { word: '加密', sim: 95.4 },
      { word: '驗證碼', sim: 92.8 },
      { word: '帳號', sim: 89.5 },
      { word: '指紋', sim: 85.6 },
      { word: '破解', sim: 83.2 },
    ],
    mediumClues: [
      { word: '鎖定', sim: 75.3 },
      { word: '登入', sim: 77.9 },
      { word: '金鑰', sim: 78.4 },
      { word: '安全', sim: 72.1 },
      { word: '保險箱', sim: 74.6 },
    ],
  },
  {
    word: '機器人',
    cluster: 'science',
    tags: ['機械', '自動化', '程式', '科技', '人工智慧', '感測'],
    highClues: [
      { word: '機械臂', sim: 94.9 },
      { word: '自動化', sim: 91.8 },
      { word: '人工智慧', sim: 90.2 },
      { word: '晶片', sim: 86.4 },
      { word: '感測器', sim: 83.7 },
    ],
    mediumClues: [
      { word: '程式', sim: 76.5 },
      { word: '齒輪', sim: 72.8 },
      { word: '掃地機', sim: 77.9 },
      { word: '科幻', sim: 74.1 },
      { word: '金屬', sim: 69.3 },
    ],
  },
  {
    word: '火箭',
    cluster: 'science',
    tags: ['太空', '推進', '發射', '軌道', '航空', '燃料'],
    highClues: [
      { word: '發射台', sim: 95.2 },
      { word: '推進器', sim: 93.1 },
      { word: '太空船', sim: 91.4 },
      { word: '倒數', sim: 86.9 },
      { word: '衛星', sim: 84.3 },
    ],
    mediumClues: [
      { word: '軌道', sim: 77.5 },
      { word: '燃料', sim: 75.2 },
      { word: '宇宙', sim: 76.8 },
      { word: '升空', sim: 78.9 },
      { word: '太空人', sim: 77.1 },
    ],
  },
  {
    word: '磁鐵',
    cluster: 'science',
    tags: ['物理', '磁場', '吸引', '兩極', '金屬', '力量'],
    highClues: [
      { word: '磁極', sim: 95.6 },
      { word: '吸引', sim: 92.2 },
      { word: '磁場', sim: 91.4 },
      { word: '排斥', sim: 87.9 },
      { word: '鐵粉', sim: 84.6 },
    ],
    mediumClues: [
      { word: '冰箱貼', sim: 76.4 },
      { word: '指南針', sim: 78.2 },
      { word: '線圈', sim: 74.8 },
      { word: '金屬', sim: 71.5 },
      { word: '南北極', sim: 79.3 },
    ],
  },

  // Cluster 8: 運動與競技
  {
    word: '籃球',
    cluster: 'sports',
    tags: ['球類', '運動', '籃框', '團隊', '運球', '比賽'],
    highClues: [
      { word: '灌籃', sim: 95.5 },
      { word: '三分球', sim: 93.8 },
      { word: '籃框', sim: 92.1 },
      { word: '運球', sim: 88.7 },
      { word: '籃板', sim: 86.4 },
    ],
    mediumClues: [
      { word: '球場', sim: 77.2 },
      { word: '傳球', sim: 75.6 },
      { word: '罰球', sim: 78.9 },
      { word: '球鞋', sim: 71.4 },
      { word: '犯規', sim: 74.3 },
    ],
  },
  {
    word: '游泳',
    cluster: 'sports',
    tags: ['水上', '運動', '泳池', '換氣', '體能', '比賽'],
    highClues: [
      { word: '自由式', sim: 95.2 },
      { word: '蛙式', sim: 93.4 },
      { word: '泳池', sim: 91.8 },
      { word: '泳鏡', sim: 88.5 },
      { word: '換氣', sim: 85.9 },
    ],
    mediumClues: [
      { word: '水道', sim: 77.6 },
      { word: '救生員', sim: 74.2 },
      { word: '跳水', sim: 76.8 },
      { word: '浮板', sim: 75.1 },
      { word: '水花', sim: 72.4 },
    ],
  },
  {
    word: '馬拉松',
    cluster: 'sports',
    tags: ['長跑', '耐力', '賽道', '運動', '終點', '體能'],
    highClues: [
      { word: '長跑', sim: 95.6 },
      { word: '路跑', sim: 93.2 },
      { word: '補給站', sim: 89.7 },
      { word: '配速', sim: 87.4 },
      { word: '完賽', sim: 84.8 },
    ],
    mediumClues: [
      { word: '慢跑', sim: 78.5 },
      { word: '跑鞋', sim: 76.2 },
      { word: '耐力', sim: 77.1 },
      { word: '終點線', sim: 75.8 },
      { word: '號碼布', sim: 74.3 },
    ],
  },
  {
    word: '射箭',
    cluster: 'sports',
    tags: ['靶心', '弓弦', '專注', '競技', '精準', '距離'],
    highClues: [
      { word: '弓箭', sim: 95.8 },
      { word: '靶心', sim: 93.6 },
      { word: '拉弓', sim: 91.2 },
      { word: '箭袋', sim: 87.5 },
      { word: '十環', sim: 84.9 },
    ],
    mediumClues: [
      { word: '瞄準', sim: 78.4 },
      { word: '箭矢', sim: 79.2 },
      { word: '風向', sim: 71.6 },
      { word: '專注', sim: 73.1 },
      { word: '護腕', sim: 70.8 },
    ],
  },
  {
    word: '滑雪',
    cluster: 'sports',
    tags: ['冬季', '雪地', '速度', '裝備', '山坡', '運動'],
    highClues: [
      { word: '雪板', sim: 95.4 },
      { word: '雪道', sim: 92.9 },
      { word: '雪杖', sim: 90.5 },
      { word: '纜車', sim: 86.7 },
      { word: '護目鏡', sim: 84.1 },
    ],
    mediumClues: [
      { word: '溜冰', sim: 78.2 },
      { word: '冬天', sim: 74.6 },
      { word: '雪山', sim: 77.3 },
      { word: '防寒', sim: 72.1 },
      { word: '滑降', sim: 76.5 },
    ],
  },
  {
    word: '羽球',
    cluster: 'sports',
    tags: ['球拍', '球網', '殺球', '室內', '雙打', '運動'],
    highClues: [
      { word: '殺球', sim: 95.3 },
      { word: '球拍', sim: 92.4 },
      { word: '網球', sim: 88.6 },
      { word: '羽毛', sim: 86.9 },
      { word: '發球', sim: 84.2 },
    ],
    mediumClues: [
      { word: '桌球', sim: 78.4 },
      { word: '球網', sim: 76.7 },
      { word: '雙打', sim: 75.8 },
      { word: '界外', sim: 72.3 },
      { word: '體育館', sim: 71.5 },
    ],
  },
];

const VOCAB_BY_WORD = new Map<string, VocabEntry>(VOCABULARY.map((entry) => [entry.word, entry]));

function shuffle<T>(arr: readonly T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function stableHash(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function round1(value: number): number {
  const clamped = Math.max(10, Math.min(99, value));
  return Math.round(clamped * 10) / 10;
}

function normalizeWord(raw: unknown): string {
  return String(raw ?? '')
    .trim()
    .replace(/\s+/g, '');
}

function sharedCharCount(a: string, b: string): number {
  const setA = new Set(Array.from(a));
  let count = 0;
  for (const ch of new Set(Array.from(b))) {
    if (setA.has(ch)) count += 1;
  }
  return count;
}

export function computeWordSimilarity(secretWord: string, hintWord: string): number {
  const secret = normalizeWord(secretWord);
  const hint = normalizeWord(hintWord);
  const entry = VOCAB_BY_WORD.get(secret);
  const jitter = ((stableHash(`${secret}|${hint}`) % 100) / 100) * 4.8; // 0..4.8

  if (entry) {
    const exactHigh = entry.highClues.find((c) => c.word === hint);
    if (exactHigh) return round1(exactHigh.sim);

    const exactMed = entry.mediumClues.find((c) => c.word === hint);
    if (exactMed) return round1(exactMed.sim);

    // Check substring or strong character overlap with curated high clues
    let bestHighOverlap = 0;
    for (const c of entry.highClues) {
      if (hint.includes(c.word) || c.word.includes(hint)) {
        bestHighOverlap = Math.max(bestHighOverlap, c.sim - 3.5);
      } else {
        const shared = sharedCharCount(c.word, hint);
        if (shared >= 2) {
          bestHighOverlap = Math.max(bestHighOverlap, c.sim - 8.5);
        } else if (shared === 1 && hint.length <= 4) {
          bestHighOverlap = Math.max(bestHighOverlap, 66 + jitter);
        }
      }
    }

    // Check if hint itself is another vocabulary word
    const otherVocab = VOCAB_BY_WORD.get(hint);
    let vocabScore = 0;
    if (otherVocab) {
      const sharedTags = otherVocab.tags.filter((t) => entry.tags.includes(t)).length;
      if (otherVocab.cluster === entry.cluster) {
        vocabScore = 64 + sharedTags * 5.2 + jitter;
      } else if (sharedTags > 0) {
        vocabScore = 41 + sharedTags * 8.5 + jitter;
      } else {
        vocabScore = 15 + ((stableHash(`${secret}#${hint}`) % 180) / 10);
      }
    }

    // Check if hint matches a tag or overlaps with medium clues
    let tagOrMedScore = 0;
    for (const tag of entry.tags) {
      if (hint === tag) {
        tagOrMedScore = Math.max(tagOrMedScore, 74.5 + jitter * 0.7);
      } else if (hint.includes(tag) || tag.includes(hint)) {
        tagOrMedScore = Math.max(tagOrMedScore, 67.2 + jitter * 0.8);
      } else if (sharedCharCount(tag, hint) >= 1) {
        tagOrMedScore = Math.max(tagOrMedScore, 50.4 + jitter);
      }
    }
    for (const c of entry.mediumClues) {
      if (hint.includes(c.word) || c.word.includes(hint)) {
        tagOrMedScore = Math.max(tagOrMedScore, c.sim - 2.5);
      } else if (sharedCharCount(c.word, hint) >= 1) {
        tagOrMedScore = Math.max(tagOrMedScore, 53.0 + jitter);
      }
    }

    // Check if hint appears in another same-cluster vocabulary item's clues
    let clusterClueScore = 0;
    for (const v of VOCABULARY) {
      if (v.word === secret) continue;
      const inClues =
        v.highClues.some((c) => c.word === hint) || v.mediumClues.some((c) => c.word === hint);
      if (inClues) {
        if (v.cluster === entry.cluster) {
          clusterClueScore = Math.max(clusterClueScore, 57.5 + jitter);
        } else {
          const sharedTags = v.tags.filter((t) => entry.tags.includes(t)).length;
          if (sharedTags > 0) {
            clusterClueScore = Math.max(clusterClueScore, 39.0 + sharedTags * 6.5 + jitter);
          }
        }
      }
    }

    // Single-character overlap with secret word (not containing full secret)
    const directCharOverlap = sharedCharCount(secret, hint);
    const charScore =
      directCharOverlap >= 2
        ? 78.5 + jitter
        : directCharOverlap === 1
          ? 56.5 + jitter
          : 0;

    const best = Math.max(bestHighOverlap, vocabScore, tagOrMedScore, clusterClueScore, charScore);
    if (best > 0) {
      return round1(Math.min(94.6, best));
    }
  }

  // Fallback deterministic low-to-moderate similarity
  const base = 11.2 + ((stableHash(`${secret}::${hint}`) % 255) / 10);
  return round1(base);
}

function getAutoRevealClue(secret: string, existingHints: HiddenWordHint[]): ClueEntry {
  const used = new Set(existingHints.map((h) => h.word));
  const entry = VOCAB_BY_WORD.get(secret);
  if (entry) {
    const sorted = [...entry.highClues].sort((a, b) => b.sim - a.sim);
    const unused = sorted.find((c) => !used.has(c.word));
    if (unused) return unused;
    return sorted[0];
  }
  return { word: '核心概念', sim: 88.5 };
}

function getCurrentPresenterId(state: HiddenWordState): string | null {
  if (state.subPhase === 'PICK_WORD') return null;
  return state.turnOrder[state.turnIndex] ?? null;
}

function getCurrentSecretWord(state: HiddenWordState): string | null {
  const presenterId = getCurrentPresenterId(state);
  if (!presenterId) return null;
  const chosen = state.chosenWords[presenterId] ?? [];
  return chosen[state.round - 1] ?? chosen[0] ?? null;
}

function getMultiplier(round: number): number {
  return round >= 2 ? 2 : 1;
}

function getPlayerName(players: PlayerProfile[], playerId: string): string {
  return players.find((p) => p.id === playerId)?.name ?? '玩家';
}

function buildRankings(state: HiddenWordState, players: PlayerProfile[]): GameRankEntry[] {
  const sorted = [...players].sort(
    (a, b) => (state.scores[b.id] ?? 0) - (state.scores[a.id] ?? 0)
  );
  let lastScore: number | null = null;
  let lastRank = 1;
  return sorted.map((p, idx) => {
    const score = state.scores[p.id] ?? 0;
    const rank = lastScore !== null && score === lastScore ? lastRank : idx + 1;
    lastScore = score;
    lastRank = rank;
    return {
      playerId: p.id,
      rank,
      rawScore: score,
      note: `總分 ${score} 分`,
    };
  });
}

function startPresenterTurn(state: HiddenWordState, now: number, players: PlayerProfile[]): string {
  state.subPhase = 'HINT';
  state.stage = 1;
  state.hints = [];
  state.pendingGuesses = {};
  state.revealedGuesses = null;
  state.revealedSecret = null;
  state.turnEnded = false;
  state.phaseEndsAt = now + HINT_MS;
  const presenterId = getCurrentPresenterId(state);
  const presenterName = presenterId ? getPlayerName(players, presenterId) : '出題者';
  const multNote = state.round === 2 ? '（第 2 回合，得分兩倍）' : '';
  return `第 ${state.round} 回合${multNote}，由 ${presenterName} 擔任出題者，進入第 1 階段提示。`;
}

function enterGuessPhase(state: HiddenWordState, now: number, note?: string): string {
  state.subPhase = 'GUESS';
  state.pendingGuesses = {};
  state.revealedGuesses = null;
  state.phaseEndsAt = now + GUESS_MS;
  return note ?? `第 ${state.stage} 階段提示結束，請所有猜題者於 30 秒內提交答案。`;
}

function resolveGuessStage(
  state: HiddenWordState,
  players: PlayerProfile[],
  now: number
): string {
  const presenterId = getCurrentPresenterId(state);
  const secret = getCurrentSecretWord(state) ?? '';
  const multiplier = getMultiplier(state.round);
  const guessers = state.playerIds.filter((pid) => pid !== presenterId);

  const results: HiddenWordGuessResult[] = guessers.map((pid) => {
    const word = normalizeWord(state.pendingGuesses[pid] ?? '');
    const correct = word.length > 0 && word === secret;
    return { playerId: pid, word, correct };
  });

  state.revealedGuesses = results;
  state.subPhase = 'STAGE_REVEAL';
  state.phaseEndsAt = now + STAGE_REVEAL_MS;

  const winners = results.filter((r) => r.correct);
  if (winners.length > 0) {
    const gain = 1 * multiplier;
    for (const w of winners) {
      state.scores[w.playerId] = (state.scores[w.playerId] ?? 0) + gain;
    }
    state.turnEnded = true;
    state.revealedSecret = secret;
    const names = winners.map((w) => getPlayerName(players, w.playerId)).join('、');
    return `${names} 猜中隱藏詞「${secret}」，各得 ${gain} 分，本回合出題結束。`;
  }

  const presenterGain = state.stage * multiplier;
  if (presenterId) {
    state.scores[presenterId] = (state.scores[presenterId] ?? 0) + presenterGain;
  }
  const presenterName = presenterId ? getPlayerName(players, presenterId) : '出題者';

  if (state.stage >= state.maxStages) {
    state.turnEnded = true;
    state.revealedSecret = secret;
    return `無人猜中。${presenterName} 獲得 ${presenterGain} 分，隱藏詞為「${secret}」。`;
  }

  state.turnEnded = false;
  state.revealedSecret = null;
  return `無人猜中。${presenterName} 獲得 ${presenterGain} 分，即將進入第 ${state.stage + 1} 階段。`;
}

export const hiddenWordCartridge: ServerGameCartridge<HiddenWordState> = {
  id: 'hidden_word',

  init({ players, now }) {
    const playerIds = players.map((p) => p.id);
    const pool = shuffle(VOCABULARY.map((v) => v.word));
    const envelopes: Record<string, string[]> = {};
    const chosenWords: Record<string, string[]> = {};
    const scores: Record<string, number> = {};

    playerIds.forEach((pid, idx) => {
      const start = idx * 5;
      envelopes[pid] = pool.slice(start, start + 5);
      chosenWords[pid] = [];
      scores[pid] = 0;
    });

    const phaseEndsAt = now + PICK_WORD_MS;
    return {
      state: {
        round: 1,
        maxRounds: MAX_ROUNDS,
        subPhase: 'PICK_WORD',
        phaseEndsAt,
        playerIds,
        envelopes,
        chosenWords,
        turnOrder: shuffle(playerIds),
        turnIndex: 0,
        stage: 1,
        maxStages: MAX_STAGES,
        maxHints: MAX_HINTS_PER_STAGE,
        hints: [],
        pendingGuesses: {},
        revealedGuesses: null,
        revealedSecret: null,
        turnEnded: false,
        scores,
      },
      finished: false,
      nextAlarmAt: phaseEndsAt,
      announcement: '請於 30 秒內從信封的 5 個詞彙中，選出第 1 回合與第 2 回合的隱藏詞。',
    };
  },

  onAction(state, playerId, action, players, now) {
    if (!state.playerIds.includes(playerId)) {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    const type = String(action.type ?? '');

    if (state.subPhase === 'PICK_WORD') {
      const envelope = state.envelopes[playerId] ?? [];
      if (type === 'PICK_WORDS' || type === 'PICK_WORD') {
        const current = state.chosenWords[playerId] ?? [];
        if (Array.isArray(action.words)) {
          const picked = action.words
            .map((w) => normalizeWord(w))
            .filter((w) => envelope.includes(w));
          const unique = Array.from(new Set(picked));
          if (unique.length !== 2) {
            return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
          }
          state.chosenWords[playerId] = unique;
        } else if (typeof action.round1 === 'string' && typeof action.round2 === 'string') {
          const w1 = normalizeWord(action.round1);
          const w2 = normalizeWord(action.round2);
          if (w1 === w2 || !envelope.includes(w1) || !envelope.includes(w2)) {
            return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
          }
          state.chosenWords[playerId] = [w1, w2];
        } else if (typeof action.word === 'string') {
          const w = normalizeWord(action.word);
          if (!envelope.includes(w)) {
            return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
          }
          if (current.includes(w)) {
            state.chosenWords[playerId] = current.filter((x) => x !== w);
          } else if (current.length < 2) {
            state.chosenWords[playerId] = [...current, w];
          } else {
            state.chosenWords[playerId] = [current[1], w];
          }
        } else {
          return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
        }

        const allPicked = state.playerIds.every((pid) => (state.chosenWords[pid]?.length ?? 0) === 2);
        if (allPicked) {
          const announcement = startPresenterTurn(state, now, players);
          return { state, finished: false, nextAlarmAt: state.phaseEndsAt, announcement };
        }
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    if (state.subPhase === 'HINT') {
      const presenterId = getCurrentPresenterId(state);
      if (playerId !== presenterId) {
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }
      const secret = getCurrentSecretWord(state) ?? '';
      const stageHints = state.hints.filter((h) => h.stage === state.stage && !h.auto);

      if (type === 'SUBMIT_HINT') {
        if (stageHints.length >= state.maxHints) {
          return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
        }
        const word = normalizeWord(action.word);
        if (word.length === 0 || word.length > 16) {
          return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
        }
        if (word === secret || word.includes(secret)) {
          return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
        }
        if (state.hints.some((h) => h.word === word)) {
          return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
        }

        const similarity = computeWordSimilarity(secret, word);
        state.hints.push({ stage: state.stage, word, similarity });

        if (similarity >= 95) {
          const announcement = enterGuessPhase(
            state,
            now,
            `提示詞「${word}」相似度達 ${similarity.toFixed(1)}%，立即進入猜題階段。`
          );
          return { state, finished: false, nextAlarmAt: state.phaseEndsAt, announcement };
        }

        const newCount = stageHints.length + 1;
        if (newCount >= state.maxHints) {
          const autoClue = getAutoRevealClue(secret, state.hints);
          state.hints.push({
            stage: state.stage,
            word: autoClue.word,
            similarity: autoClue.sim,
            auto: true,
          });
          const announcement = enterGuessPhase(
            state,
            now,
            `5 次提示皆未達 95%，系統自動公開高相似度提示「${autoClue.word}」（${autoClue.sim.toFixed(1)}%），進入猜題階段。`
          );
          return { state, finished: false, nextAlarmAt: state.phaseEndsAt, announcement };
        }

        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }

      if (type === 'FINISH_HINTS') {
        if (stageHints.length < 1) {
          return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
        }
        const announcement = enterGuessPhase(state, now);
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt, announcement };
      }

      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    if (state.subPhase === 'GUESS') {
      const presenterId = getCurrentPresenterId(state);
      if (playerId === presenterId || state.pendingGuesses[playerId] !== undefined) {
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }
      if (type === 'SUBMIT_GUESS') {
        const word = normalizeWord(action.word);
        if (word.length === 0 || word.length > 20) {
          return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
        }
        state.pendingGuesses[playerId] = word;

        const guessers = state.playerIds.filter((pid) => pid !== presenterId);
        const allGuessed = guessers.every((pid) => state.pendingGuesses[pid] !== undefined);
        if (allGuessed) {
          const announcement = resolveGuessStage(state, players, now);
          return { state, finished: false, nextAlarmAt: state.phaseEndsAt, announcement };
        }
      }
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
  },

  runBots(state, bots, allPlayers, now) {
    if (state.subPhase === 'PICK_WORD') {
      for (const bot of bots) {
        if ((state.chosenWords[bot.id]?.length ?? 0) === 2) continue;
        const env = shuffle(state.envelopes[bot.id] ?? []);
        if (env.length >= 2) {
          const res = this.onAction(
            state,
            bot.id,
            { type: 'PICK_WORDS', words: [env[0], env[1]] },
            allPlayers,
            now
          );
          if (state.subPhase !== 'PICK_WORD') return res;
        }
      }
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    if (state.subPhase === 'HINT') {
      const presenterId = getCurrentPresenterId(state);
      const bot = bots.find((b) => b.id === presenterId);
      if (!bot) {
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }
      const secret = getCurrentSecretWord(state) ?? '';
      const entry = VOCAB_BY_WORD.get(secret);
      const used = new Set(state.hints.map((h) => h.word));

      const candidatePool: string[] = [];
      if (entry) {
        if (state.stage === 1) {
          candidatePool.push(
            ...shuffle(entry.mediumClues).map((c) => c.word),
            ...shuffle(entry.highClues.slice(2)).map((c) => c.word)
          );
        } else if (state.stage === 2) {
          candidatePool.push(
            ...shuffle(entry.highClues.slice(1)).map((c) => c.word),
            ...shuffle(entry.mediumClues).map((c) => c.word)
          );
        } else {
          candidatePool.push(
            ...entry.highClues.map((c) => c.word),
            ...entry.mediumClues.map((c) => c.word)
          );
        }
      }

      const fresh = candidatePool.filter((w) => !used.has(w) && w !== secret && !w.includes(secret));
      const hintsToGive = state.stage === 1 ? 2 : state.stage === 2 ? 2 : 1;

      let lastRes: ReturnType<ServerGameCartridge<HiddenWordState>['onAction']> = {
        state,
        finished: false,
        nextAlarmAt: state.phaseEndsAt,
      };

      for (let i = 0; i < hintsToGive && state.subPhase === 'HINT'; i++) {
        const nextWord = fresh[i] ?? `線索${state.stage}${i + 1}`;
        lastRes = this.onAction(state, bot.id, { type: 'SUBMIT_HINT', word: nextWord }, allPlayers, now);
      }

      if (state.subPhase === 'HINT') {
        lastRes = this.onAction(state, bot.id, { type: 'FINISH_HINTS' }, allPlayers, now);
      }
      return lastRes;
    }

    if (state.subPhase === 'GUESS') {
      const presenterId = getCurrentPresenterId(state);
      const secret = getCurrentSecretWord(state) ?? '';
      const entry = VOCAB_BY_WORD.get(secret);
      const maxSim = state.hints.reduce((acc, h) => Math.max(acc, h.similarity), 0);

      // Progressively smarter guess probability across stages and hint strength
      const stageBase = state.stage === 1 ? 0.18 : state.stage === 2 ? 0.42 : 0.68;
      const simBonus = maxSim >= 93 ? 0.24 : maxSim >= 85 ? 0.14 : maxSim >= 75 ? 0.06 : 0;
      const correctProb = Math.min(0.88, stageBase + simBonus);

      let lastRes: ReturnType<ServerGameCartridge<HiddenWordState>['onAction']> = {
        state,
        finished: false,
        nextAlarmAt: state.phaseEndsAt,
      };

      for (const bot of bots) {
        if (bot.id === presenterId || state.pendingGuesses[bot.id] !== undefined) continue;

        let guess = secret;
        if (Math.random() >= correctProb) {
          const sameCluster = entry
            ? VOCABULARY.filter((v) => v.cluster === entry.cluster && v.word !== secret).map(
                (v) => v.word
              )
            : [];
          const distractors = sameCluster.length > 0 ? sameCluster : VOCABULARY.map((v) => v.word).filter((w) => w !== secret);
          guess = distractors[Math.floor(Math.random() * distractors.length)] ?? '未知詞彙';
        }

        lastRes = this.onAction(state, bot.id, { type: 'SUBMIT_GUESS', word: guess }, allPlayers, now);
        if (state.subPhase !== 'GUESS') return lastRes;
      }

      return lastRes;
    }

    return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
  },

  onAlarm(state, players, now) {
    if (now < state.phaseEndsAt) {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    if (state.subPhase === 'PICK_WORD') {
      for (const pid of state.playerIds) {
        const current = state.chosenWords[pid] ?? [];
        if (current.length < 2) {
          const env = state.envelopes[pid] ?? [];
          const merged = [...current];
          for (const w of env) {
            if (!merged.includes(w)) merged.push(w);
            if (merged.length === 2) break;
          }
          state.chosenWords[pid] = merged;
        }
      }
      const announcement = startPresenterTurn(state, now, players);
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt, announcement };
    }

    if (state.subPhase === 'HINT') {
      const secret = getCurrentSecretWord(state) ?? '';
      const autoClue = getAutoRevealClue(secret, state.hints);
      state.hints.push({
        stage: state.stage,
        word: autoClue.word,
        similarity: autoClue.sim,
        auto: true,
      });
      const announcement = enterGuessPhase(
        state,
        now,
        `提示時間截止，系統公開高相似度提示「${autoClue.word}」（${autoClue.sim.toFixed(1)}%），進入猜題階段。`
      );
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt, announcement };
    }

    if (state.subPhase === 'GUESS') {
      const announcement = resolveGuessStage(state, players, now);
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt, announcement };
    }

    // STAGE_REVEAL finished
    if (!state.turnEnded) {
      state.stage += 1;
      state.subPhase = 'HINT';
      state.pendingGuesses = {};
      state.revealedGuesses = null;
      state.phaseEndsAt = now + HINT_MS;
      return {
        state,
        finished: false,
        nextAlarmAt: state.phaseEndsAt,
        announcement: `進入第 ${state.stage} 階段提示，請出題者提交新的提示詞。`,
      };
    }

    if (state.turnIndex + 1 < state.turnOrder.length) {
      state.turnIndex += 1;
      const announcement = startPresenterTurn(state, now, players);
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt, announcement };
    }

    if (state.round < state.maxRounds) {
      state.round += 1;
      state.turnOrder = shuffle(state.playerIds);
      state.turnIndex = 0;
      const announcement = startPresenterTurn(state, now, players);
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt, announcement };
    }

    return {
      state,
      finished: true,
      nextAlarmAt: null,
      rankings: buildRankings(state, players),
      announcement: '隱藏詞兩個回合已全數結束，以下為最終積分排名。',
    };
  },

  projectPublic(state) {
    const pickedWordIds = state.playerIds.filter(
      (pid) => (state.chosenWords[pid]?.length ?? 0) === 2
    );
    return {
      round: state.round,
      maxRounds: state.maxRounds,
      multiplier: getMultiplier(state.round),
      subPhase: state.subPhase,
      phaseEndsAt: state.phaseEndsAt,
      presenterId: getCurrentPresenterId(state),
      stage: state.stage,
      maxStages: state.maxStages,
      maxHints: state.maxHints,
      hints: state.hints,
      pickedWordIds,
      guessedIds: Object.keys(state.pendingGuesses),
      revealedGuesses: state.subPhase === 'STAGE_REVEAL' ? state.revealedGuesses : null,
      revealedSecret: state.subPhase === 'STAGE_REVEAL' ? state.revealedSecret : null,
      scores: state.scores,
      turnIndex: state.turnIndex,
      totalTurns: state.turnOrder.length,
    };
  },

  projectPrivate(state, playerId) {
    const chosen = state.chosenWords[playerId] ?? [];
    const myHiddenWord =
      state.subPhase === 'PICK_WORD'
        ? (chosen[0] ?? null)
        : (chosen[state.round - 1] ?? chosen[0] ?? null);
    return {
      envelope: state.envelopes[playerId] ?? [],
      chosenWords: chosen,
      myHiddenWord,
      myGuess: state.pendingGuesses[playerId] ?? null,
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
