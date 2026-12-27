import type {
  CatalogGameId,
  EmoteId,
  MatchKind,
  PlayableGameId,
  PodAssignment,
} from './types.ts';

export interface GameCatalogEntry {
  id: CatalogGameId;
  titleZh: string;
  titleEn: string;
  originTag: string;
  category: string;
  minPlayers: number;
  maxPlayers: number;
  playable: boolean;
  supportsTeam: boolean;
  matchKinds: MatchKind[];
  accentColor: string;
  summary: string;
  rulesBullets: string[];
}

export const GAME_CATALOG: GameCatalogEntry[] = [
  // ==================== devilsplan.jaehan.blog 全 19 款（依原站首頁順序） ====================
  {
    id: 'rectangle_count',
    titleZh: '數長方形',
    titleEn: 'Rectangle Count',
    originTag: '魔鬼的計謀3',
    category: '幾何搜索・搶答',
    minPlayers: 2,
    maxPlayers: 8,
    playable: true,
    supportsTeam: true,
    matchKinds: ['MAIN_MATCH', 'PRISON_MATCH', 'QUICK_MATCH'],
    accentColor: '#30D158',
    summary: '數長方形是要算出盤面上數字總和等於目標數字的長方形有幾個的遊戲。',
    rulesBullets: [
      '題目開始後，會公開盤面與目標數字，數出內部數字總和等於目標數字的長方形（可包含空格）。',
      '按下搶答鈕後，須在 10 秒內輸入答案；只有按下搶答鈕的一方可以作答。',
      '送出的答案會公開，答錯就不能在該題再次作答。',
    ],
  },
  {
    id: 'russian_roulette',
    titleZh: '俄羅斯輪盤',
    titleEn: 'Russian Roulette',
    originTag: '魔鬼的計謀3',
    category: '秘密點數・心理戰',
    minPlayers: 4,
    maxPlayers: 6,
    playable: true,
    supportsTeam: false,
    matchKinds: ['PRISON_MATCH', 'MAIN_MATCH', 'QUICK_MATCH'],
    accentColor: '#FF375F',
    summary: '俄羅斯輪盤是一款運用給予的點數，掌握實彈位置並設法避免被子彈擊中的遊戲。',
    rulesBullets: [
      '彈巢格數與玩家人數相同（4～6 格），每人擁有僅自己可見的 16 點秘密點數。',
      '行動包含公開調查相鄰兩格（1 點）、不公開調查（2 點）、順時針轉 1 格（3 點）、轉 2 格（4 點）與動手腳（1～3 點，累計滿 6 點可交換相鄰彈藥）。',
      '半數以上玩家點數歸零時，依序扣下扳機，未被實彈擊中者獲勝。',
    ],
  },
  {
    id: 'memory_poker',
    titleZh: '記憶撲克',
    titleEn: 'Memory Poker',
    originTag: '魔鬼的計謀3',
    category: '瞬時記憶・撲克',
    minPlayers: 2,
    maxPlayers: 8,
    playable: true,
    supportsTeam: false,
    matchKinds: ['MAIN_MATCH', 'PRISON_MATCH', 'QUICK_MATCH'],
    accentColor: '#D4AF37',
    summary: '記憶撲克是記住公開 20 秒的 16 張牌，再組出最強牌型的遊戲。',
    rulesBullets: [
      '從 52 張撲克牌中隨機抽出 16 張公開 20 秒後蓋牌。',
      '接著公開 3 張公牌，從蓋著的 16 張牌中挑選 2 張，與 3 張公牌組成最強的 5 張撲克牌型。',
      '若牌型與點數皆相同，抽到公牌以外較大數字牌者勝；若仍相同則並列。',
    ],
  },
  {
    id: 'heavy_13',
    titleZh: '沉重的 13',
    titleEn: 'Heavy Thirteen',
    originTag: '魔鬼的計謀3',
    category: '盲出順位・負重結算',
    minPlayers: 3,
    maxPlayers: 8,
    playable: true,
    supportsTeam: false,
    matchKinds: ['PRISON_MATCH', 'MAIN_MATCH', 'QUICK_MATCH'],
    accentColor: '#0A84FF',
    summary: '沉重的 13 是把岩石放上底座，讓底座上的岩石總和不超過 13 的遊戲。',
    rulesBullets: [
      '每人持有 0～6 岩石牌各一張，以及紅×2、綠×2、藍×2、彩虹×1 顏色籌碼。',
      '同時盲出 1 張岩石與 1 枚籌碼；順序為彩虹優先，其餘依岩石數字由大到小，同數字依先手順時針序。',
      '使底座總和達 13 以上者，將原有岩石方塊數計為罰分，該張岩石留於底座；罰分最少者勝。',
    ],
  },
  {
    id: 'cube_count',
    titleZh: '數方塊',
    titleEn: 'Cube Count',
    originTag: '魔鬼的計謀3',
    category: '空間透視',
    minPlayers: 2,
    maxPlayers: 8,
    playable: true,
    supportsTeam: false,
    matchKinds: ['MAIN_MATCH', 'PRISON_MATCH', 'QUICK_MATCH'],
    accentColor: '#FF453A',
    summary: '數方塊是觀察題目中的立體圖形，判斷方塊數量的遊戲。',
    rulesBullets: [
      '看不到的地方，方塊也一路堆到底，沒有中空的部分。',
      '輸入答案錯誤時，20 秒內無法再次作答。',
      '所有玩家都答對後結束，依答對先後順序決定名次。',
    ],
  },
  {
    id: 'wall_go',
    titleZh: '牆壁圍棋 2',
    titleEn: 'Wall Go 2',
    originTag: '魔鬼的計謀3',
    category: '立牆圍地',
    minPlayers: 2,
    maxPlayers: 3,
    playable: true,
    supportsTeam: false,
    matchKinds: ['PRISON_MATCH', 'FINAL_MATCH', 'QUICK_MATCH'],
    accentColor: '#E5C158',
    summary: '牆壁圍棋 2 是在棋盤上立牆，讓自己的領地最大的遊戲。',
    rulesBullets: [
      '每位玩家持有方棋（正交 1～2 格）與圓棋（正交 1 格後可轉向再走 1 格）各 1 枚。',
      '每回合移動一枚棋子後於周圍四面擇一立牆；整場限用 1 次破牆移動。',
      '各玩家棋子領地完全分離時終局，依合計領地格數排名。',
    ],
  },
  {
    id: 'traffic_light',
    titleZh: '算式紅綠燈',
    titleEn: 'Equation Traffic Light',
    originTag: '魔鬼的計謀3',
    category: '等式推理',
    minPlayers: 2,
    maxPlayers: 2,
    playable: true,
    supportsTeam: false,
    matchKinds: ['FINAL_MATCH', 'PRISON_MATCH', 'QUICK_MATCH'],
    accentColor: '#32D74B',
    summary: '算式紅綠燈是透過顏色提示，猜出對手玩家所出算式的遊戲。',
    rulesBullets: [
      '雙方各在 3 分鐘內秘密提交一條成立的 7 格等式（可使用 0–9、+、-、×、÷、=、^）。',
      '每回合提交預測算式並獲得綠（位置正確）、黃（存在但位置不同）、紅（不存在）提示。',
      '率先猜中對手算式者獲勝；若同回合雙雙猜中則重新出題再戰。',
    ],
  },
  {
    id: 'secret_code',
    titleZh: '秘密代碼',
    titleEn: 'Secret Code',
    originTag: '魔鬼的計謀3',
    category: '邏輯演繹',
    minPlayers: 2,
    maxPlayers: 4,
    playable: true,
    supportsTeam: false,
    matchKinds: ['MAIN_MATCH', 'PRISON_MATCH', 'QUICK_MATCH'],
    accentColor: '#64D2FF',
    summary: '在秘密代碼中，要找出一組符合公開圖片中所有條件的代碼。',
    rulesBullets: [
      '共提供 A（1）到 Z（26）的 26 張卡牌，每張牌各有字母、數字、顏色（5 種）與圖形（5 種）。',
      '答案代碼由 4 個依字母順序排列的字母組成，按下搶答鈕後須在 10 秒內作答。',
      '答錯則無法在同一題再次作答，依答對先後順序決定名次與積分。',
    ],
  },
  {
    id: 'fence_loop',
    titleZh: '圍籬笆',
    titleEn: 'Fence Building',
    originTag: '魔鬼的計謀3',
    category: '單迴圈拓樸',
    minPlayers: 2,
    maxPlayers: 8,
    playable: true,
    supportsTeam: false,
    matchKinds: ['MAIN_MATCH', 'PRISON_MATCH', 'QUICK_MATCH'],
    accentColor: '#5E5CE6',
    summary: '圍籬笆是參考盤面上的數字，把點與點連起來，用一條線完成籬笆的遊戲。',
    rulesBullets: [
      '格內 0 到 3 的數字表示圍繞它的四條邊中需連起幾條線；空白處表示線條數未公開。',
      '所有線條必須連成唯一一道不中斷、不分岔的封閉籬笆。',
      '完成後按下搶答鈕驗證，答錯將鎖定 20 秒，依完成順序決定名次。',
    ],
  },
  {
    id: 'piggy_bank',
    titleZh: '小豬撲滿',
    titleEn: 'Piggy Bank',
    originTag: '魔鬼的計謀3',
    category: '記憶・吹牛質疑',
    minPlayers: 3,
    maxPlayers: 4,
    playable: false,
    supportsTeam: false,
    matchKinds: ['PRISON_MATCH', 'MAIN_MATCH', 'QUICK_MATCH'],
    accentColor: '#F5D061',
    summary: '小豬撲滿是一款記住撲滿裡的硬幣數量，並透過質疑對手來獲得積分的遊戲。',
    rulesBullets: [
      '所有撲滿起始各有黑幣與白幣各 1 枚；持有兩個撲滿者投幣 1～5 枚公開後，將下格撲滿傳給他人。',
      '接獲撲滿者須於 20 秒內報出指定顏色（黑／白輪流）的硬幣總數；其餘玩家可於 10 秒內按鈴質疑。',
      '質疑成功得 1 分、被質疑者扣 1 分；質疑失敗扣 1 分；僅剩一人未申請重置時可宣告全場挑戰（+3／-2 分）。',
    ],
  },
  {
    id: 'equation_hilo',
    titleZh: '算式高低',
    titleEn: 'Equation Hi-Lo',
    originTag: '魔鬼的計謀1',
    category: '下注・算式組裝',
    minPlayers: 4,
    maxPlayers: 8,
    playable: true,
    supportsTeam: false,
    matchKinds: ['MAIN_MATCH', 'PRISON_MATCH', 'QUICK_MATCH'],
    accentColor: '#FFD60A',
    summary: '算式高低是利用數字牌與符號牌組出接近 20 或 1 的算式，再依算式結果選擇押高或押低的遊戲。',
    rulesBullets: [
      '每人起始 20 枚籌碼與 ＋、－、÷ 共通符號牌，牌庫含金銀銅黑 0～10 數字牌及根號、乘號牌。',
      '經發牌與兩輪下注後，於 90 秒內組合算式並決定押高（近 20）、押低（近 1）或雙押。',
      '押高與押低勝者平分底池；雙押者須同時贏得高與低兩側方為成功。',
    ],
  },
  {
    id: 'hidden_word',
    titleZh: '隱藏詞',
    titleEn: 'Hidden Word',
    originTag: '魔鬼的計謀3',
    category: '語意相似度推理',
    minPlayers: 2,
    maxPlayers: 6,
    playable: false,
    supportsTeam: false,
    matchKinds: ['MAIN_MATCH', 'PRISON_MATCH', 'QUICK_MATCH'],
    accentColor: '#64D2FF',
    summary: '「隱藏詞」是一款運用相似度的概念，藏住自己的隱藏詞並找出對手隱藏詞的遊戲。',
    rulesBullets: [
      '從裝有 5 個名詞的信封選出各輪隱藏詞；輪流擔任出題者提出提示詞並公開語意相似度。',
      '相似度達 95% 以上或達上限時結束提示，其餘玩家於 30 秒內猜詞，答對得 1 分。',
      '無人答對則出題者依階段獲得 1／2／3 分並進入下一階段；第 2 輪所有分數加倍。',
    ],
  },
  {
    id: 'world_flags',
    titleZh: '萬國旗',
    titleEn: 'Flags of the World',
    originTag: '魔鬼的計謀3',
    category: '視覺圖像記憶',
    minPlayers: 2,
    maxPlayers: 16,
    playable: true,
    supportsTeam: false,
    matchKinds: ['MAIN_MATCH', 'PRISON_MATCH', 'QUICK_MATCH'],
    accentColor: '#0A84FF',
    summary: '萬國旗是要記住依序公開的國旗，再從許多國旗中把它們找出來的遊戲。',
    rulesBullets: [
      '10 面不同國旗依序每面公開 1 秒，重複 3 次，共公開 30 秒。',
      '隨後於 25 面國旗中在 60 秒內找出剛才出現過的 5 面國旗。',
      '每答對一面得 1 分，共進行 3 回合依總分排名。',
    ],
  },
  {
    id: 'equation_tower',
    titleZh: '算式之塔',
    titleEn: 'Tower of Equations',
    originTag: '魔鬼的計謀3',
    category: '最少步數競標・疊塔',
    minPlayers: 2,
    maxPlayers: 6,
    playable: false,
    supportsTeam: false,
    matchKinds: ['PRISON_MATCH', 'MAIN_MATCH', 'QUICK_MATCH'],
    accentColor: '#FF9F0A',
    summary: '算式之塔是移動數字方塊、堆疊成塔，完成目標數字的遊戲。',
    rulesBullets: [
      '16 個方塊（數字與加、減、乘各 4 個）堆於 4 個底座上，每回合公開目標數字與目標層數。',
      '3 分鐘內搶答宣告最少移動步數，隨即開啟 1 分鐘追加時間供他人宣告更少步數。',
      '宣告最少步數者須於 1 分鐘內剛好以宣告步數搬移或翻轉堆疊完成算式（初始 ±1 分、追加 ±2 分）。',
    ],
  },
  {
    id: 'point_gomoku',
    titleZh: '點數五子棋',
    titleEn: 'Point Gomoku',
    originTag: '魔鬼的計謀3',
    category: '點數盲標・五子棋',
    minPlayers: 2,
    maxPlayers: 2,
    playable: true,
    supportsTeam: false,
    matchKinds: ['FINAL_MATCH', 'PRISON_MATCH', 'QUICK_MATCH'],
    accentColor: '#D4AF37',
    summary: '點數五子棋是用點數下注搶下落子的點，率先連成五子的遊戲。',
    rulesBullets: [
      '雙方輪流擔任選擇玩家，於 90 秒內選出連續 3 個空點。',
      '每回合各獲 10 點（上回合剩餘點數折半捨去小數結轉），每點至少下注 1 點。',
      '點數高者落子，同分歸非選擇玩家；剛好連成 5 顆（超過不算）即勝。',
    ],
  },
  {
    id: 'hit_stay',
    titleZh: 'HIT, STAY',
    titleEn: 'HIT, STAY',
    originTag: '魔鬼的計謀3',
    category: '極限骰・籌碼下注',
    minPlayers: 4,
    maxPlayers: 6,
    playable: true,
    supportsTeam: false,
    matchKinds: ['MAIN_MATCH', 'PRISON_MATCH', 'QUICK_MATCH'],
    accentColor: '#FF9F0A',
    summary: 'HIT, STAY 是一款調整自己數字牌的點數總和、贏取下注籌碼並存活下來的遊戲。',
    rulesBullets: [
      '起始 30 枚籌碼，每輪擲八面骰決定 5～12 的極限數字，各發 3 張暗牌並擇 1 張公開。',
      '進行第一次下注後，依序選擇 HIT（公開抽追加牌）或 STAY，再進行第二次下注並攤牌。',
      '未超過極限數字且總和最高者贏得底池（同分比張數多者勝）；輸光籌碼即淘汰。',
    ],
  },
  {
    id: 'gradation',
    titleZh: '漸層',
    titleEn: 'Gradation',
    originTag: '魔鬼的計謀3',
    category: '對稱漸層・一對一對決',
    minPlayers: 2,
    maxPlayers: 3,
    playable: false,
    supportsTeam: false,
    matchKinds: ['PRISON_MATCH', 'FINAL_MATCH', 'QUICK_MATCH'],
    accentColor: '#AC8E68',
    summary: '漸層是一款將數字方塊策略性地分配到自己的方塊筒中，並在對決中取勝的遊戲。',
    rulesBullets: [
      '3 分鐘內將 0～9 數字方塊放入 7 個對稱漸層方塊筒，由左至右遞增（可相等）且總和不超過 30。',
      '每回合由先手提交方塊筒（對手僅見筒色），雙方公開數字大者得 1 分，共 7 回合。',
      '採一對一輪戰，率先達成 2 連勝者獲勝。',
    ],
  },
  {
    id: 'card_janggi',
    titleZh: '卡牌韓國象棋',
    titleEn: 'Card Janggi',
    originTag: '魔鬼的計謀3',
    category: '行棋卡排程・對奕',
    minPlayers: 2,
    maxPlayers: 2,
    playable: true,
    supportsTeam: false,
    matchKinds: ['FINAL_MATCH', 'PRISON_MATCH', 'QUICK_MATCH'],
    accentColor: '#FF453A',
    summary: '卡牌韓國象棋是決定 5 張行棋卡的順序，抵達對手大棋子的格子或吃掉對手大棋子即獲勝的遊戲。',
    rulesBullets: [
      '6×5 棋盤各有大棋子 1 枚與小棋子 3 枚；5 張行棋卡為老鼠、猴子、大象、長頸鹿、馬。',
      '首輪先攻排 5 卡、後攻選 4 卡依序公開走棋；卡片用罄即重新排定 5 卡順序。',
      '吃掉對手大棋子或大棋子踏入對手大棋子起始格即勝；三戰兩勝制，每局上限 60 步。',
    ],
  },
  {
    id: 'color_link',
    titleZh: '色彩連線',
    titleEn: 'Color Link',
    originTag: '魔鬼的計謀3',
    category: '路徑拓樸・反證對決',
    minPlayers: 2,
    maxPlayers: 2,
    playable: false,
    supportsTeam: false,
    matchKinds: ['FINAL_MATCH', 'PRISON_MATCH', 'QUICK_MATCH'],
    accentColor: '#30D158',
    summary: '色彩連線是一款放置棋子的遊戲，必須讓連接 2 顆同色棋子的各條路徑互不重疊。',
    rulesBullets: [
      '7×7 棋盤使用 14 色棋子；先攻首手放 1 顆，之後每回合須於 3 分鐘內放 2 顆異色棋。',
      '所有同色對須存在互不重疊、互不交叉且含端點至少 6 格的相連路徑。',
      '對手可宣告不可能，迫使落子方於 5 分鐘內證明所有路徑；五戰三勝制。',
    ],
  },
  {
    id: 'symmetry_puzzle',
    titleZh: '對稱謎題',
    titleEn: 'Symmetry Puzzle',
    originTag: '魔鬼的計謀3',
    category: '幾何拼圖・線對稱',
    minPlayers: 2,
    maxPlayers: 8,
    playable: true,
    supportsTeam: false,
    matchKinds: ['MAIN_MATCH', 'PRISON_MATCH', 'QUICK_MATCH'],
    accentColor: '#30D158',
    summary: '對稱謎題是將同色的拼片拼在一起，完成線對稱圖形的遊戲。',
    rulesBullets: [
      '將同一顏色的所有拼片組合成以一條對稱軸左右完全一致的線對稱圖形，拼片不可翻面使用。',
      '完成所有顏色的拼圖後按下搶答鈕進行判定；答錯後 20 秒內無法按搶答鈕（期間仍可移動拼片）。',
      '依完成的先後順序決定名次；首名完成後其餘玩家須於倒數結束前完成作答。',
    ],
  },

  // ==================== Devil's Eve 保留多人群戰項目（支援至 40 人同桌） ====================
  {
    id: 'remove_one',
    titleZh: '魔鬼的移除',
    titleEn: 'Remove One',
    originTag: '魔鬼的計謀2',
    category: '少數決博弈',
    minPlayers: 2,
    maxPlayers: 40,
    playable: false,
    supportsTeam: false,
    matchKinds: ['MAIN_MATCH', 'PRISON_MATCH', 'FINAL_MATCH', 'QUICK_MATCH'],
    accentColor: '#FF9F0A',
    summary: '每人持有數字牌 1～8，經兩階段選牌，以全場唯一且最小的數字奪取積分。',
    rulesBullets: [
      '第一階段秘密挑出 2 張可用手牌同時公開。',
      '第二階段二擇一打出（永久消耗），另一張下回合鎖定 1 輪。',
      '撞號作廢，未撞號數字中最小者獨得該回合分數。',
    ],
  },
  {
    id: 'equation_pyramid',
    titleZh: '算式金字塔',
    titleEn: 'Equation Pyramid',
    originTag: '魔鬼的計謀2',
    category: '心算推理',
    minPlayers: 2,
    maxPlayers: 40,
    playable: false,
    supportsTeam: false,
    matchKinds: ['MAIN_MATCH', 'PRISON_MATCH', 'FINAL_MATCH', 'QUICK_MATCH'],
    accentColor: '#FFD60A',
    summary: '從 6 張數字磚中挑選 3 張不重複位置，搭配 2 個四則運算符號湊出目標數字。',
    rulesBullets: [
      '每回合公開 6 個 1～9 數字磚與保證有解的目標數字。',
      '依先乘除後加減計算，除法須整除。',
      '依解題時間結算積分。',
    ],
  },
  {
    id: 'golden_appraiser',
    titleZh: '黃金估價師',
    titleEn: 'Golden Appraiser',
    originTag: "Devil's Eve",
    category: '物價直覺',
    minPlayers: 2,
    maxPlayers: 40,
    playable: false,
    supportsTeam: true,
    matchKinds: ['MAIN_MATCH', 'QUICK_MATCH'],
    accentColor: '#34C759',
    summary: '針對台灣商品與服務定價進行高低判斷與盲標競價。',
    rulesBullets: [
      '高低模式：判斷真實售價高於或低於基準價。',
      '競標模式：最接近且不超過真實售價者勝；若全體超過，超出最少者得分。',
    ],
  },
  {
    id: 'ultimate_quiz',
    titleZh: '終極問答',
    titleEn: 'Ultimate Quiz',
    originTag: "Devil's Eve",
    category: '知識推理',
    minPlayers: 2,
    maxPlayers: 40,
    playable: false,
    supportsTeam: true,
    matchKinds: ['MAIN_MATCH', 'QUICK_MATCH'],
    accentColor: '#F5D061',
    summary: '限時四選一生存問答，每人握有一次 1/2 刪去法與一次 Call Out 加碼機會。',
    rulesBullets: [
      '四選一限時作答，依正確與作答速度計分。',
      '1/2 刪去法剔除兩個錯誤選項；Call Out 延長作答時間並以 1.5 倍積分對賭。',
    ],
  },
];

export const PLAYABLE_GAMES = GAME_CATALOG.filter(
  (g): g is GameCatalogEntry & { id: PlayableGameId } => g.playable
);

export const DEFAULT_PLAYABLE_GAME_ID: PlayableGameId = 'memory_poker';

export function isPlayableGameId(id: unknown): id is PlayableGameId {
  return typeof id === 'string' && PLAYABLE_GAMES.some((g) => g.id === id);
}

export function getGameMeta(id: CatalogGameId): GameCatalogEntry {
  const found = GAME_CATALOG.find((g) => g.id === id);
  if (!found) {
    return PLAYABLE_GAMES[0] ?? GAME_CATALOG[0];
  }
  return found;
}

/**
 * 依剩餘人數與賽制階段動態亂數派發遊戲：
 * 1. 第一優先：原生單桌適配（minPlayers <= N <= maxPlayers），優先選擇與當前人數相符的桌面賽局。
 * 2. 次要選擇：若人數超出單桌上限，將名單平均拆分至多個平行分桌同步進行。
 */
export function dispatchGameByPlayerCount(params: {
  playerIds: string[];
  matchKind: MatchKind;
  playedHistory: PlayableGameId[];
  candidatePool?: PlayableGameId[];
}): {
  gameId: PlayableGameId;
  isParallelPods: boolean;
  pods: PodAssignment[];
  dispatchReason: string;
} {
  const { playerIds, matchKind, playedHistory, candidatePool } = params;
  const count = Math.max(2, playerIds.length);
  const requested =
    candidatePool && candidatePool.length > 0
      ? PLAYABLE_GAMES.filter((g) => candidatePool.includes(g.id))
      : PLAYABLE_GAMES.filter(
          (g) => g.matchKinds.includes(matchKind) || matchKind === 'QUICK_MATCH'
        );
  const pool = requested.length > 0 ? requested : PLAYABLE_GAMES;

  const nativeFits = pool.filter((g) => g.minPlayers <= count && count <= g.maxPlayers);
  if (nativeFits.length > 0) {
    const unplayedNative = nativeFits.filter((g) => !playedHistory.includes(g.id));
    const activeCandidates = unplayedNative.length > 0 ? unplayedNative : nativeFits;

    const weighted = activeCandidates.map((g) => {
      const span = g.maxPlayers - g.minPlayers;
      let weight = 1;
      if (span <= 2) weight = 4.5;
      else if (span <= 6) weight = 3.5;
      if (
        matchKind === 'PRISON_MATCH' &&
        (g.id === 'russian_roulette' ||
          g.id === 'heavy_13' ||
          g.id === 'wall_go' ||
          g.id === 'piggy_bank' ||
          g.id === 'equation_tower' ||
          g.id === 'gradation' ||
          g.id === 'remove_one')
      ) {
        weight *= 1.5;
      }
      if (
        matchKind === 'FINAL_MATCH' &&
        (g.id === 'traffic_light' ||
          g.id === 'wall_go' ||
          g.id === 'point_gomoku' ||
          g.id === 'card_janggi' ||
          g.id === 'color_link')
      ) {
        weight *= 2.0;
      }
      return { game: g, weight };
    });

    const totalWeight = weighted.reduce((acc, item) => acc + item.weight, 0);
    let roll = Math.random() * totalWeight;
    let picked = weighted[0].game;
    for (const item of weighted) {
      roll -= item.weight;
      if (roll <= 0) {
        picked = item.game;
        break;
      }
    }

    return {
      gameId: picked.id,
      isParallelPods: false,
      pods: [
        {
          podId: 'pod-main',
          label: '主桌',
          playerIds: [...playerIds],
        },
      ],
      dispatchReason: `${count} 名參賽者 · 單桌對決`,
    };
  }

  const podCapable = pool.filter((g) => g.minPlayers <= count);
  const unplayedPod = podCapable.filter((g) => !playedHistory.includes(g.id));
  const fallbackPool =
    unplayedPod.length > 0
      ? unplayedPod
      : podCapable.length > 0
      ? podCapable
      : pool.length > 0
      ? pool
      : PLAYABLE_GAMES;
  const picked = fallbackPool[Math.floor(Math.random() * fallbackPool.length)];
  const pods =
    count < picked.minPlayers
      ? [{ podId: 'pod-main', label: '主桌', playerIds: [...playerIds] }]
      : partitionPlayersIntoPods(playerIds, picked.minPlayers, picked.maxPlayers);

  return {
    gameId: picked.id,
    isParallelPods: pods.length > 1,
    pods,
    dispatchReason:
      pods.length > 1
        ? `${count} 名參賽者 · 分為 ${pods.length} 桌同步進行`
        : `${count} 名參賽者 · 單桌對決`,
  };
}

export function partitionPlayersIntoPods(
  playerIds: string[],
  minSize: number,
  maxSize: number
): PodAssignment[] {
  const n = playerIds.length;
  if (n <= maxSize) {
    return [{ podId: 'pod-1', label: '第 1 桌', playerIds: [...playerIds] }];
  }
  const podCount = Math.ceil(n / maxSize);
  const buckets: string[][] = Array.from({ length: podCount }, () => []);
  playerIds.forEach((pid, idx) => {
    const cycle = Math.floor(idx / podCount);
    const pos = idx % podCount;
    const targetBucket = cycle % 2 === 0 ? pos : podCount - 1 - pos;
    buckets[targetBucket].push(pid);
  });

  for (let i = buckets.length - 1; i > 0; i--) {
    while (buckets[i].length < minSize && buckets[i - 1].length > minSize) {
      const moved = buckets[i - 1].pop();
      if (moved) buckets[i].unshift(moved);
    }
  }

  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  return buckets
    .filter((b) => b.length > 0)
    .map((b, idx) => ({
      podId: `pod-${idx + 1}`,
      label: `分桌 ${letters[idx] ?? idx + 1}`,
      playerIds: b,
    }));
}

export const EMOTE_CATALOG: Array<{ id: EmoteId; emoji: string; label: string }> = [
  { id: 'laugh', emoji: '😆', label: '大笑' },
  { id: 'joy', emoji: '😂', label: '笑哭' },
  { id: 'wink', emoji: '😉', label: '眨眼' },
  { id: 'curious', emoji: '🧐', label: '好奇' },
  { id: 'celebrate', emoji: '🥂', label: '慶祝' },
  { id: 'sleepy', emoji: '🥱', label: '打瞌睡' },
  { id: 'cheeky', emoji: '😜', label: '吐舌頭' },
  { id: 'blank', emoji: '😐', label: '呆滯' },
  { id: 'shock', emoji: '😱', label: '驚訝' },
  { id: 'think', emoji: '🤔', label: '思考' },
];

export const AVATAR_EMOJIS = [
  '🦊', '🐺', '🦁', '🐯', '🦅', '🦉', '🐍', '🦂',
  '🎭', '👑', '🎩', '🃏', '♟️', '🗝️', '💎', '🔥',
];
