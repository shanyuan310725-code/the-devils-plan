import type { PlayerProfile } from '../../shared/types.ts';
import type { GameRankEntry, ServerGameCartridge } from './types.ts';

export type SymmetryColorId = 'red' | 'blue' | 'green';

export interface Vec2 {
  x: number;
  y: number;
}

export interface SymmetryPieceSpec {
  id: string;
  color: SymmetryColorId;
  dots: number; // 1 = red, 2 = blue, 3 = green (front-face & color indicator)
  points: Vec2[]; // polygon vertices in local coordinates centered at (0, 0)
  initX: number;
  initY: number;
  initAngle: number; // degrees
  solutionX: number;
  solutionY: number;
  solutionAngle: number;
}

export interface PiecePlacement {
  id: string;
  x: number;
  y: number;
  angle: number; // degrees
}

export type SymmetrySubPhase = 'PLAY' | 'REVEAL';

export interface SymmetryPuzzleState {
  subPhase: SymmetrySubPhase;
  boardWidth: number;
  boardHeight: number;
  phaseStartedAt: number;
  phaseEndsAt: number;
  suddenDeathTriggered: boolean;
  playerIds: string[];
  pieces: SymmetryPieceSpec[];
  shapeNames: Record<SymmetryColorId, string>;
  // Per-player current placements (broadcast to TV/spectators for live watch)
  boards: Record<string, PiecePlacement[]>;
  lockoutUntil: Record<string, number>;
  wrongCounts: Record<string, number>;
  lastFeedback: Record<string, string | null>;
  finishOrder: Array<{ playerId: string; solvedAt: number; elapsedMs: number }>;
  // Bot target finish timestamps
  botSolveAt: Record<string, number>;
}

const BOARD_W = 1120;
const BOARD_H = 640;
const PLAY_MS = 300_000; // 5 minutes
const SUDDEN_DEATH_MS = 45_000; // 45s after 1st finisher
const LOCKOUT_MS = 20_000; // 20s wrong buzzer penalty
const REVEAL_MS = 5_500;

interface RawShapeTemplate {
  nameZh: string;
  pieceCount: 2 | 3;
  // Each polygon is in shape-local coords (symmetric about x = 0)
  polygons: Vec2[][];
}

// Curated symmetric figures (all exact line-symmetric about x = 0) sliced asymmetrically
// so pieces are non-trivial, non-overlapping, and include both solid & hollow-center forms.
const TWO_PIECE_TEMPLATES: RawShapeTemplate[] = [
  {
    nameZh: '盾形徽章',
    pieceCount: 2,
    polygons: [
      [
        { x: -78, y: -95 },
        { x: 32, y: -95 },
        { x: -18, y: 15 },
        { x: -78, y: 30 },
      ],
      [
        { x: 32, y: -95 },
        { x: 78, y: -95 },
        { x: 78, y: 30 },
        { x: 0, y: 105 },
        { x: -78, y: 30 },
        { x: -18, y: 15 },
      ],
    ],
  },
  {
    nameZh: '雙峰王冠',
    pieceCount: 2,
    polygons: [
      [
        { x: -95, y: -65 },
        { x: -45, y: -15 },
        { x: 0, y: -85 },
        { x: 24, y: -50 },
        { x: -22, y: 78 },
        { x: -95, y: 78 },
      ],
      [
        { x: 24, y: -50 },
        { x: 45, y: -15 },
        { x: 95, y: -65 },
        { x: 95, y: 78 },
        { x: -22, y: 78 },
      ],
    ],
  },
  {
    nameZh: '尖頂箭頭',
    pieceCount: 2,
    polygons: [
      [
        { x: 0, y: -110 },
        { x: 92, y: -12 },
        { x: 42, y: -12 },
        { x: -34, y: 42 },
        { x: -42, y: -12 },
        { x: -92, y: -12 },
      ],
      [
        { x: 42, y: -12 },
        { x: 42, y: 100 },
        { x: -42, y: 100 },
        { x: -42, y: -12 },
        { x: -34, y: 42 },
      ],
    ],
  },
  {
    nameZh: '鑽石沙漏',
    pieceCount: 2,
    polygons: [
      [
        { x: -86, y: -90 },
        { x: 86, y: -90 },
        { x: 32, y: 0 },
        { x: -50, y: 36 },
        { x: -32, y: 0 },
      ],
      [
        { x: 32, y: 0 },
        { x: 86, y: 90 },
        { x: -86, y: 90 },
        { x: -50, y: 36 },
      ],
    ],
  },
];

const THREE_PIECE_TEMPLATES: RawShapeTemplate[] = [
  {
    nameZh: '稜鏡六邊形',
    pieceCount: 3,
    polygons: [
      [
        { x: -56, y: -96 },
        { x: 56, y: -96 },
        { x: 108, y: 0 },
        { x: 14, y: -18 },
        { x: -56, y: -96 },
      ].slice(0, 4),
      [
        { x: -56, y: -96 },
        { x: 14, y: -18 },
        { x: -24, y: 96 },
        { x: -56, y: 96 },
        { x: -108, y: 0 },
      ],
      [
        { x: 14, y: -18 },
        { x: 108, y: 0 },
        { x: 56, y: 96 },
        { x: -24, y: 96 },
      ],
    ],
  },
  {
    nameZh: '對稱羽翼',
    pieceCount: 3,
    polygons: [
      [
        { x: 0, y: -98 },
        { x: 102, y: -26 },
        { x: 64, y: 44 },
        { x: 12, y: -12 },
        { x: -34, y: -48 },
      ],
      [
        { x: 0, y: -98 },
        { x: -34, y: -48 },
        { x: 12, y: -12 },
        { x: -64, y: 44 },
        { x: -102, y: -26 },
      ],
      [
        { x: 12, y: -12 },
        { x: 64, y: 44 },
        { x: 0, y: 92 },
        { x: -64, y: 44 },
      ],
    ],
  },
  {
    nameZh: '拱門窗框（中空）',
    pieceCount: 3,
    polygons: [
      // Left pillar + top-left arch
      [
        { x: -94, y: 88 },
        { x: -94, y: -44 },
        { x: -46, y: -92 },
        { x: 18, y: -92 },
        { x: 18, y: -46 },
        { x: -46, y: -46 },
        { x: -46, y: 42 },
        { x: -24, y: 42 },
        { x: -24, y: 88 },
      ],
      // Right pillar + top-right arch
      [
        { x: 18, y: -92 },
        { x: 46, y: -92 },
        { x: 94, y: -44 },
        { x: 94, y: 88 },
        { x: 46, y: 88 },
        { x: 46, y: -46 },
        { x: 18, y: -46 },
      ],
      // Bottom bridge completing hollow center
      [
        { x: -24, y: 42 },
        { x: 46, y: 42 },
        { x: 46, y: 88 },
        { x: -24, y: 88 },
      ],
    ],
  },
  {
    nameZh: '寶石星盾',
    pieceCount: 3,
    polygons: [
      [
        { x: 0, y: -106 },
        { x: 68, y: -42 },
        { x: 20, y: -6 },
        { x: -44, y: -24 },
      ],
      [
        { x: 0, y: -106 },
        { x: -44, y: -24 },
        { x: -84, y: 26 },
        { x: -68, y: -42 },
      ],
      [
        { x: 68, y: -42 },
        { x: 84, y: 26 },
        { x: 0, y: 102 },
        { x: -84, y: 26 },
        { x: -44, y: -24 },
        { x: 20, y: -6 },
      ],
    ],
  },
  {
    nameZh: '雙角梯形',
    pieceCount: 3,
    polygons: [
      [
        { x: -98, y: -72 },
        { x: 26, y: -72 },
        { x: -16, y: 16 },
        { x: -72, y: 84 },
      ],
      [
        { x: 26, y: -72 },
        { x: 98, y: -72 },
        { x: 72, y: 84 },
        { x: 22, y: 84 },
        { x: -16, y: 16 },
      ],
      [
        { x: -16, y: 16 },
        { x: 22, y: 84 },
        { x: -72, y: 84 },
      ],
    ],
  },
  {
    nameZh: '中空菱框',
    pieceCount: 3,
    polygons: [
      // Top-left L-chevron
      [
        { x: 0, y: -104 },
        { x: 46, y: -58 },
        { x: 16, y: -28 },
        { x: 0, y: -44 },
        { x: -44, y: 0 },
        { x: -16, y: 28 },
        { x: -46, y: 58 },
        { x: -104, y: 0 },
      ],
      // Right chevron
      [
        { x: 46, y: -58 },
        { x: 104, y: 0 },
        { x: 46, y: 58 },
        { x: 16, y: 28 },
        { x: 44, y: 0 },
        { x: 16, y: -28 },
      ],
      // Bottom triangle cap
      [
        { x: -46, y: 58 },
        { x: -16, y: 28 },
        { x: 0, y: 44 },
        { x: 16, y: 28 },
        { x: 46, y: 58 },
        { x: 0, y: 104 },
      ],
    ],
  },
];

function shuffle<T>(arr: readonly T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function polygonCentroidAndArea(pts: Vec2[]): { cx: number; cy: number; area: number } {
  let a2 = 0;
  let cx = 0;
  let cy = 0;
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const p0 = pts[i];
    const p1 = pts[(i + 1) % n];
    const cross = p0.x * p1.y - p1.x * p0.y;
    a2 += cross;
    cx += (p0.x + p1.x) * cross;
    cy += (p0.y + p1.y) * cross;
  }
  if (Math.abs(a2) < 1e-4) {
    const avgX = pts.reduce((s, p) => s + p.x, 0) / Math.max(1, n);
    const avgY = pts.reduce((s, p) => s + p.y, 0) / Math.max(1, n);
    return { cx: avgX, cy: avgY, area: 1 };
  }
  return {
    cx: cx / (3 * a2),
    cy: cy / (3 * a2),
    area: Math.abs(a2) * 0.5,
  };
}

function transformPoints(localPts: Vec2[], x: number, y: number, angleDeg: number): Vec2[] {
  const rad = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return localPts.map((p) => ({
    x: x + p.x * cos - p.y * sin,
    y: y + p.x * sin + p.y * cos,
  }));
}

function pointInPolygon(px: number, py: number, poly: Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const intersect =
      yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function distPointToSeg(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function minPolygonDistance(a: Vec2[], b: Vec2[]): number {
  let best = Number.POSITIVE_INFINITY;
  for (const p of a) {
    if (pointInPolygon(p.x, p.y, b)) return 0;
    for (let i = 0; i < b.length; i++) {
      const b0 = b[i];
      const b1 = b[(i + 1) % b.length];
      const d = distPointToSeg(p.x, p.y, b0.x, b0.y, b1.x, b1.y);
      if (d < best) best = d;
    }
  }
  for (const p of b) {
    if (pointInPolygon(p.x, p.y, a)) return 0;
    for (let i = 0; i < a.length; i++) {
      const a0 = a[i];
      const a1 = a[(i + 1) % a.length];
      const d = distPointToSeg(p.x, p.y, a0.x, a0.y, a1.x, a1.y);
      if (d < best) best = d;
    }
  }
  return best;
}

export interface ColorGroupCheckResult {
  color: SymmetryColorId;
  valid: boolean;
  reason?: string;
  bestIoU: number;
}

export function verifySymmetrySubmission(
  specs: SymmetryPieceSpec[],
  placements: PiecePlacement[]
): { allValid: boolean; groups: ColorGroupCheckResult[] } {
  const placeMap = new Map(placements.map((p) => [p.id, p]));
  const colors: SymmetryColorId[] = ['red', 'blue', 'green'];
  const groups: ColorGroupCheckResult[] = [];

  for (const color of colors) {
    const groupSpecs = specs.filter((s) => s.color === color);
    if (groupSpecs.length === 0) continue;

    const polys: Vec2[][] = [];
    for (const s of groupSpecs) {
      const pl = placeMap.get(s.id);
      const x = pl ? pl.x : s.initX;
      const y = pl ? pl.y : s.initY;
      const angle = pl ? pl.angle : s.initAngle;
      polys.push(transformPoints(s.points, x, y, angle));
    }

    // 1. Connectedness check (BFS with <= 20px touch tolerance)
    const visited = new Set<number>([0]);
    const queue = [0];
    while (queue.length > 0) {
      const cur = queue.shift()!;
      for (let nxt = 0; nxt < polys.length; nxt++) {
        if (visited.has(nxt)) continue;
        if (minPolygonDistance(polys[cur], polys[nxt]) <= 20) {
          visited.add(nxt);
          queue.push(nxt);
        }
      }
    }
    if (visited.size < polys.length) {
      groups.push({ color, valid: false, reason: '拼片尚未連接成同一個圖形', bestIoU: 0 });
      continue;
    }

    // 2. Bounding box & rasterization onto a 60x60 local grid for overlap + symmetry IoU
    let minX = Number.POSITIVE_INFINITY;
    let maxX = Number.NEGATIVE_INFINITY;
    let minY = Number.POSITIVE_INFINITY;
    let maxY = Number.NEGATIVE_INFINITY;
    for (const poly of polys) {
      for (const p of poly) {
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.y > maxY) maxY = p.y;
      }
    }

    const span = Math.max(maxX - minX, maxY - minY, 40);
    const pad = span * 0.14;
    const gridN = 60;
    const cellSize = (span + pad * 2) / gridN;
    const originX = (minX + maxX) * 0.5 - (gridN * cellSize) * 0.5;
    const originY = (minY + maxY) * 0.5 - (gridN * cellSize) * 0.5;

    const unionMask = new Uint8Array(gridN * gridN);
    let unionCount = 0;
    let overlapCount = 0;
    let sumX = 0;
    let sumY = 0;

    for (let gy = 0; gy < gridN; gy++) {
      const wy = originY + (gy + 0.5) * cellSize;
      for (let gx = 0; gx < gridN; gx++) {
        const wx = originX + (gx + 0.5) * cellSize;
        let hits = 0;
        for (let k = 0; k < polys.length; k++) {
          if (pointInPolygon(wx, wy, polys[k])) {
            hits += 1;
          }
        }
        if (hits > 0) {
          unionMask[gy * gridN + gx] = 1;
          unionCount += 1;
          sumX += gx + 0.5;
          sumY += gy + 0.5;
          if (hits > 1) {
            overlapCount += 1;
          }
        }
      }
    }

    if (unionCount < 20) {
      groups.push({ color, valid: false, reason: '圖形無效', bestIoU: 0 });
      continue;
    }

    if (overlapCount / unionCount > 0.085) {
      groups.push({ color, valid: false, reason: '拼片重疊過多', bestIoU: 0 });
      continue;
    }

    const gcx = sumX / unionCount;
    const gcy = sumY / unionCount;

    // Collect filled pixel coords for fast reflection IoU test
    const filled: Array<[number, number]> = [];
    for (let gy = 0; gy < gridN; gy++) {
      for (let gx = 0; gx < gridN; gx++) {
        if (unionMask[gy * gridN + gx]) {
          filled.push([gx + 0.5 - gcx, gy + 0.5 - gcy]);
        }
      }
    }

    const evalAxisIoU = (deg: number): number => {
      const rad = (deg * Math.PI) / 180;
      const cos2 = Math.cos(2 * rad);
      const sin2 = Math.sin(2 * rad);
      let matched = 0;
      for (let i = 0; i < filled.length; i++) {
        const [dx, dy] = filled[i];
        const rx = dx * cos2 + dy * sin2 + gcx;
        const ry = dx * sin2 - dy * cos2 + gcy;
        const ix = Math.floor(rx);
        const iy = Math.floor(ry);
        if (ix >= 0 && ix < gridN && iy >= 0 && iy < gridN && unionMask[iy * gridN + ix]) {
          matched += 1;
        }
      }
      // IoU = matched / (2 * unionCount - matched)
      return matched / Math.max(1, 2 * unionCount - matched);
    };

    let bestIoU = 0;
    let bestDeg = 0;
    for (let deg = 0; deg < 180; deg += 3) {
      const iou = evalAxisIoU(deg);
      if (iou > bestIoU) {
        bestIoU = iou;
        bestDeg = deg;
      }
    }
    // Fine refinement ±3 deg in 0.75 deg steps
    for (let d = -3; d <= 3; d += 0.75) {
      const iou = evalAxisIoU(bestDeg + d);
      if (iou > bestIoU) bestIoU = iou;
    }

    if (bestIoU >= 0.85) {
      groups.push({ color, valid: true, bestIoU });
    } else {
      groups.push({ color, valid: false, reason: '尚未構成線對稱圖形', bestIoU });
    }
  }

  return {
    allValid: groups.length > 0 && groups.every((g) => g.valid),
    groups,
  };
}

function generatePuzzle(): {
  pieces: SymmetryPieceSpec[];
  shapeNames: Record<SymmetryColorId, string>;
} {
  const redTpl = shuffle(TWO_PIECE_TEMPLATES)[0];
  const threePick = shuffle(THREE_PIECE_TEMPLATES);
  const blueTpl = threePick[0];
  const greenTpl = threePick[1];

  const chosen: Array<{ color: SymmetryColorId; dots: number; tpl: RawShapeTemplate; solCenterX: number }> = [
    { color: 'red', dots: 1, tpl: redTpl, solCenterX: 230 },
    { color: 'blue', dots: 2, tpl: blueTpl, solCenterX: 560 },
    { color: 'green', dots: 3, tpl: greenTpl, solCenterX: 890 },
  ];

  // 8 non-overlapping scatter anchors across the 1120x640 tray
  const scatterAnchors = shuffle([
    { x: 165, y: 175 },
    { x: 430, y: 155 },
    { x: 705, y: 155 },
    { x: 960, y: 175 },
    { x: 210, y: 465 },
    { x: 470, y: 475 },
    { x: 745, y: 470 },
    { x: 955, y: 465 },
  ]);

  const pieces: SymmetryPieceSpec[] = [];
  let anchorIdx = 0;

  for (const group of chosen) {
    const solAngle = 0;
    const solCenterY = 320;
    group.tpl.polygons.forEach((poly, pIdx) => {
      const { cx, cy } = polygonCentroidAndArea(poly);
      const localPoints = poly.map((p) => ({
        x: Math.round((p.x - cx) * 10) / 10,
        y: Math.round((p.y - cy) * 10) / 10,
      }));
      const anchor = scatterAnchors[anchorIdx++ % scatterAnchors.length];
      const jitterX = Math.round((Math.random() - 0.5) * 34);
      const jitterY = Math.round((Math.random() - 0.5) * 28);
      const initAngle = (Math.floor(Math.random() * 24) * 15) % 360;

      pieces.push({
        id: `${group.color}-${pIdx + 1}`,
        color: group.color,
        dots: group.dots,
        points: localPoints,
        initX: Math.max(115, Math.min(BOARD_W - 115, anchor.x + jitterX)),
        initY: Math.max(115, Math.min(BOARD_H - 115, anchor.y + jitterY)),
        initAngle,
        solutionX: Math.round((group.solCenterX + cx) * 10) / 10,
        solutionY: Math.round((solCenterY + cy) * 10) / 10,
        solutionAngle: solAngle,
      });
    });
  }

  return {
    pieces,
    shapeNames: {
      red: redTpl.nameZh,
      blue: blueTpl.nameZh,
      green: greenTpl.nameZh,
    },
  };
}

function initialPlacements(pieces: SymmetryPieceSpec[]): PiecePlacement[] {
  return pieces.map((p) => ({
    id: p.id,
    x: p.initX,
    y: p.initY,
    angle: p.initAngle,
  }));
}

function solutionPlacements(pieces: SymmetryPieceSpec[]): PiecePlacement[] {
  return pieces.map((p) => ({
    id: p.id,
    x: p.solutionX,
    y: p.solutionY,
    angle: p.solutionAngle,
  }));
}

function sanitizePlacements(raw: unknown, specs: SymmetryPieceSpec[]): PiecePlacement[] | null {
  if (!Array.isArray(raw)) return null;
  const specMap = new Map(specs.map((s) => [s.id, s]));
  const result: PiecePlacement[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const id = String(rec.id ?? '');
    if (!specMap.has(id) || seen.has(id)) continue;
    seen.add(id);
    const x = Number(rec.x);
    const y = Number(rec.y);
    const angle = Number(rec.angle);
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(angle)) continue;
    result.push({
      id,
      x: Math.max(30, Math.min(BOARD_W - 30, Math.round(x * 10) / 10)),
      y: Math.max(30, Math.min(BOARD_H - 30, Math.round(y * 10) / 10)),
      angle: ((angle % 360) + 360) % 360,
    });
  }
  return result.length === specs.length ? result : null;
}

function playerName(players: PlayerProfile[], pid: string): string {
  return players.find((p) => p.id === pid)?.name ?? '參賽者';
}

function buildRankings(state: SymmetryPuzzleState, players: PlayerProfile[]): GameRankEntry[] {
  const solvedMap = new Map(state.finishOrder.map((f, idx) => [f.playerId, { idx, ...f }]));
  const sorted = [...players].sort((a, b) => {
    const sa = solvedMap.get(a.id);
    const sb = solvedMap.get(b.id);
    if (sa && sb) return sa.idx - sb.idx;
    if (sa) return -1;
    if (sb) return 1;
    return (state.wrongCounts[a.id] ?? 0) - (state.wrongCounts[b.id] ?? 0);
  });

  const firstUnsolvedRank = state.finishOrder.length + 1;
  return sorted.map((p, idx) => {
    const s = solvedMap.get(p.id);
    if (s) {
      const sec = (s.elapsedMs / 1000).toFixed(1);
      return {
        playerId: p.id,
        rank: idx + 1,
        rawScore: Math.max(100, 1000 - Math.round(s.elapsedMs / 100)),
        note: `第 ${idx + 1} 位完成（${sec} 秒）`,
      };
    }
    return {
      playerId: p.id,
      rank: firstUnsolvedRank,
      rawScore: 0,
      note: '時間內未完成',
    };
  });
}

const COLOR_ZH: Record<SymmetryColorId, string> = {
  red: '紅色',
  blue: '藍色',
  green: '綠色',
};

export const symmetryPuzzleCartridge: ServerGameCartridge<SymmetryPuzzleState> = {
  id: 'symmetry_puzzle',

  init({ players, now }) {
    const playerIds = players.map((p) => p.id);
    const { pieces, shapeNames } = generatePuzzle();
    const boards: Record<string, PiecePlacement[]> = {};
    const lockoutUntil: Record<string, number> = {};
    const wrongCounts: Record<string, number> = {};
    const lastFeedback: Record<string, string | null> = {};
    const botSolveAt: Record<string, number> = {};

    for (const p of players) {
      boards[p.id] = initialPlacements(pieces);
      lockoutUntil[p.id] = 0;
      wrongCounts[p.id] = 0;
      lastFeedback[p.id] = null;
      if (p.isBot) {
        botSolveAt[p.id] = now + 14_000 + Math.floor(Math.random() * 18_000);
      }
    }

    const phaseEndsAt = now + PLAY_MS;
    return {
      state: {
        subPhase: 'PLAY',
        boardWidth: BOARD_W,
        boardHeight: BOARD_H,
        phaseStartedAt: now,
        phaseEndsAt,
        suddenDeathTriggered: false,
        playerIds,
        pieces,
        shapeNames,
        boards,
        lockoutUntil,
        wrongCounts,
        lastFeedback,
        finishOrder: [],
        botSolveAt,
      },
      finished: false,
      nextAlarmAt: phaseEndsAt,
      announcement: '對稱謎題開始！請將紅、藍、綠三組同色拼片各自拼出線對稱圖形（不可翻面），全部完成後按下搶答鈕。',
    };
  },

  onAction(state, playerId, action, players, now) {
    if (state.subPhase !== 'PLAY') {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }
    if (!state.playerIds.includes(playerId)) {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }
    if (state.finishOrder.some((f) => f.playerId === playerId)) {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    const type = String(action.type ?? '');

    if (type === 'SYNC_BOARD') {
      const cleaned = sanitizePlacements(action.placements, state.pieces);
      if (cleaned) {
        state.boards[playerId] = cleaned;
      }
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    if (type === 'SUBMIT_BUZZER') {
      const lockedUntil = state.lockoutUntil[playerId] ?? 0;
      if (now < lockedUntil) {
        return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
      }

      const submitted = sanitizePlacements(action.placements, state.pieces);
      if (submitted) {
        state.boards[playerId] = submitted;
      }
      const currentBoard = state.boards[playerId] ?? initialPlacements(state.pieces);
      const check = verifySymmetrySubmission(state.pieces, currentBoard);

      if (check.allValid) {
        const elapsedMs = Math.max(100, now - state.phaseStartedAt);
        state.finishOrder.push({ playerId, solvedAt: now, elapsedMs });
        state.lastFeedback[playerId] = `完成！第 ${state.finishOrder.length} 名（${(elapsedMs / 1000).toFixed(1)} 秒）`;

        const allDone = state.finishOrder.length >= state.playerIds.length;
        if (allDone) {
          state.subPhase = 'REVEAL';
          state.phaseEndsAt = now + REVEAL_MS;
          return {
            state,
            finished: false,
            nextAlarmAt: state.phaseEndsAt,
            announcement: `${playerName(players, playerId)} 完成拼圖！全員皆已解題，即將揭曉參考解答與最終名次。`,
          };
        }

        // Sudden death countdown once 1st place finishes
        let announcement = `${playerName(players, playerId)} 搶先完成全部三組對稱圖形，暫居第 ${state.finishOrder.length} 名！`;
        if (!state.suddenDeathTriggered && state.finishOrder.length === 1) {
          state.suddenDeathTriggered = true;
          const sdEnd = now + SUDDEN_DEATH_MS;
          if (sdEnd < state.phaseEndsAt) {
            state.phaseEndsAt = sdEnd;
            announcement = `${playerName(players, playerId)} 奪得第 1 名！其餘玩家須在 45 秒內完成對稱拼圖！`;
          }
        }

        return {
          state,
          finished: false,
          nextAlarmAt: state.phaseEndsAt,
          announcement,
        };
      }

      // Wrong buzzer: 20s buzzer lockout (pieces remain movable)
      state.wrongCounts[playerId] = (state.wrongCounts[playerId] ?? 0) + 1;
      state.lockoutUntil[playerId] = now + LOCKOUT_MS;
      const failedColors = check.groups
        .filter((g) => !g.valid)
        .map((g) => `${COLOR_ZH[g.color]}（${g.reason ?? '未對稱'}）`)
        .join('、');
      state.lastFeedback[playerId] = `判定未通過：${failedColors}。搶答鈕鎖定 20 秒，期間仍可調整拼片。`;
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
  },

  runBots(state, bots, allPlayers, now) {
    if (state.subPhase !== 'PLAY') {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    let lastRes: ReturnType<ServerGameCartridge<SymmetryPuzzleState>['onAction']> = {
      state,
      finished: false,
      nextAlarmAt: state.phaseEndsAt,
    };

    for (const bot of bots) {
      if (state.finishOrder.some((f) => f.playerId === bot.id)) continue;
      const targetAt = state.botSolveAt[bot.id] ?? state.phaseStartedAt + 18_000;
      const progress = Math.max(0, Math.min(1, (now - state.phaseStartedAt) / Math.max(1000, targetAt - state.phaseStartedAt)));

      // Smoothly interpolate bot's board pieces toward solution for live TV spectators
      state.boards[bot.id] = state.pieces.map((p) => ({
        id: p.id,
        x: Math.round((p.initX + (p.solutionX - p.initX) * progress) * 10) / 10,
        y: Math.round((p.initY + (p.solutionY - p.initY) * progress) * 10) / 10,
        angle: progress >= 0.99 ? p.solutionAngle : Math.round(p.initAngle * (1 - progress)),
      }));

      if (now >= targetAt) {
        lastRes = this.onAction(
          state,
          bot.id,
          { type: 'SUBMIT_BUZZER', placements: solutionPlacements(state.pieces) },
          allPlayers,
          now
        );
        if (state.subPhase !== 'PLAY') return lastRes;
      }
    }

    return lastRes;
  },

  onAlarm(state, players, now) {
    if (now < state.phaseEndsAt) {
      return { state, finished: false, nextAlarmAt: state.phaseEndsAt };
    }

    if (state.subPhase === 'PLAY') {
      state.subPhase = 'REVEAL';
      state.phaseEndsAt = now + REVEAL_MS;
      return {
        state,
        finished: false,
        nextAlarmAt: state.phaseEndsAt,
        announcement: '作答時間結束！公開本題參考對稱解答並結算名次。',
      };
    }

    return {
      state,
      finished: true,
      nextAlarmAt: null,
      rankings: buildRankings(state, players),
      announcement: '對稱謎題結束，已依完成先後決定最終名次。',
    };
  },

  projectPublic(state) {
    const publicPieces = state.pieces.map((p) => ({
      id: p.id,
      color: p.color,
      dots: p.dots,
      points: p.points,
      initX: p.initX,
      initY: p.initY,
      initAngle: p.initAngle,
      ...(state.subPhase === 'REVEAL'
        ? {
            solutionX: p.solutionX,
            solutionY: p.solutionY,
            solutionAngle: p.solutionAngle,
          }
        : {}),
    }));

    return {
      subPhase: state.subPhase,
      boardWidth: state.boardWidth,
      boardHeight: state.boardHeight,
      phaseStartedAt: state.phaseStartedAt,
      phaseEndsAt: state.phaseEndsAt,
      suddenDeathTriggered: state.suddenDeathTriggered,
      pieces: publicPieces,
      shapeNames: state.subPhase === 'REVEAL' ? state.shapeNames : null,
      boards: state.boards,
      finishOrder: state.finishOrder,
      lockoutUntil: state.lockoutUntil,
    };
  },

  projectPrivate(state, playerId) {
    const solvedEntry = state.finishOrder.find((f) => f.playerId === playerId);
    return {
      myBoard: state.boards[playerId] ?? initialPlacements(state.pieces),
      lockedUntil: state.lockoutUntil[playerId] ?? 0,
      wrongCount: state.wrongCounts[playerId] ?? 0,
      solved: Boolean(solvedEntry),
      solvedRank: solvedEntry ? state.finishOrder.indexOf(solvedEntry) + 1 : null,
      lastFeedback: state.lastFeedback[playerId] ?? null,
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
