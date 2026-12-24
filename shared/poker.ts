export interface PlayingCard {
  rank: number; // 2..14 (14 = Ace)
  suit: 'S' | 'H' | 'D' | 'C';
  label: string;
}

const SUITS: Array<PlayingCard['suit']> = ['S', 'H', 'D', 'C'];
const RANK_LABELS: Record<number, string> = {
  2: '2',
  3: '3',
  4: '4',
  5: '5',
  6: '6',
  7: '7',
  8: '8',
  9: '9',
  10: '10',
  11: 'J',
  12: 'Q',
  13: 'K',
  14: 'A',
};

export function createShuffledDeck(shortDeck = false): PlayingCard[] {
  const minRank = shortDeck ? 7 : 2;
  const deck: PlayingCard[] = [];
  for (let r = minRank; r <= 14; r++) {
    for (const s of SUITS) {
      deck.push({
        rank: r,
        suit: s,
        label: RANK_LABELS[r],
      });
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export interface EvaluatedHand {
  category: number; // 8=StraightFlush .. 0=HighCard
  categoryName: string;
  tiebreakers: number[];
  powerScore: number; // single monotonic comparable integer
}

const CATEGORY_NAMES = [
  '高牌',
  '一對',
  '兩對',
  '三條',
  '順子',
  '同花',
  '葫蘆',
  '四條',
  '同花順',
];

export function evaluateFiveCardHand(cards: PlayingCard[]): EvaluatedHand {
  const ranks = cards.map((c) => c.rank).sort((a, b) => b - a);
  const isFlush = cards.every((c) => c.suit === cards[0].suit);

  // Check straight (including A-2-3-4-5 wheel)
  const uniqueRanks = Array.from(new Set(ranks));
  let isStraight = false;
  let straightHigh = ranks[0];
  if (uniqueRanks.length === 5) {
    if (uniqueRanks[0] - uniqueRanks[4] === 4) {
      isStraight = true;
      straightHigh = uniqueRanks[0];
    } else if (
      uniqueRanks[0] === 14 &&
      uniqueRanks[1] === 5 &&
      uniqueRanks[2] === 4 &&
      uniqueRanks[3] === 3 &&
      uniqueRanks[4] === 2
    ) {
      isStraight = true;
      straightHigh = 5;
    }
  }

  const counts = new Map<number, number>();
  for (const r of ranks) {
    counts.set(r, (counts.get(r) ?? 0) + 1);
  }
  const groups = Array.from(counts.entries()).sort(
    (a, b) => b[1] - a[1] || b[0] - a[0]
  );

  let category = 0;
  let tiebreakers: number[] = [];

  if (isFlush && isStraight) {
    category = 8;
    tiebreakers = [straightHigh];
  } else if (groups[0][1] === 4) {
    category = 7;
    tiebreakers = [groups[0][0], groups[1][0]];
  } else if (groups[0][1] === 3 && groups[1][1] === 2) {
    category = 6;
    tiebreakers = [groups[0][0], groups[1][0]];
  } else if (isFlush) {
    category = 5;
    tiebreakers = ranks;
  } else if (isStraight) {
    category = 4;
    tiebreakers = [straightHigh];
  } else if (groups[0][1] === 3) {
    category = 3;
    tiebreakers = [groups[0][0], groups[1][0], groups[2][0]];
  } else if (groups[0][1] === 2 && groups[1][1] === 2) {
    category = 2;
    tiebreakers = [groups[0][0], groups[1][0], groups[2][0]];
  } else if (groups[0][1] === 2) {
    category = 1;
    tiebreakers = [groups[0][0], groups[1][0], groups[2][0], groups[3][0]];
  } else {
    category = 0;
    tiebreakers = ranks;
  }

  let powerScore = category * 1_000_000;
  const weights = [38416, 2744, 196, 14, 1];
  for (let i = 0; i < 5; i++) {
    powerScore += (tiebreakers[i] ?? 0) * weights[i];
  }

  return {
    category,
    categoryName: CATEGORY_NAMES[category],
    tiebreakers,
    powerScore,
  };
}
