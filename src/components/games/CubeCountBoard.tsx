import React, { useEffect, useRef, useState } from 'react';
import { Check, Delete, Lock, Trophy, X } from 'lucide-react';
import { soundEngine } from '../../audio/soundEngine';
import type { GameViewProps } from './BrainMassGames.tsx';

interface CubeSolveRecord {
  playerId: string;
  rank: number;
  elapsedMs: number;
  points: number;
}

interface CubeCountPublicView {
  round: number;
  maxRounds: number;
  subPhase: 'PLAY' | 'REVEAL';
  phaseStartedAt?: number;
  phaseEndsAt: number;
  gridSize: number;
  maxHeight?: number;
  seedCode?: string;
  heights: number[][];
  targetCount: number | null;
  solvedIds: string[];
  solvedOrder?: CubeSolveRecord[];
  scores: Record<string, number>;
  suddenDeathTriggered: boolean;
}

interface CubeCountPrivateView {
  solved?: boolean;
  myRank?: number | null;
  myElapsedMs?: number | null;
  lockedUntil?: number;
  lastGuess?: number | null;
  wrongCount?: number;
}

const PLAYER_DOTS = ['#ef4444', '#f97316', '#3b82f6', '#22c55e', '#a855f7', '#eab308', '#ec4899', '#14b8a6'];

// Exact devilsplan.jaehan.blog Cube Count projection constants:
// Fixed 40° orthographic elevation, synchronized 12-second 360° horizontal spin, zero manual drag/zoom.
const CUBE_ELEVATION_RAD = (40 * Math.PI) / 180;
const CUBE_SIN_P = Math.sin(CUBE_ELEVATION_RAD);
const CUBE_COS_P = Math.cos(CUBE_ELEVATION_RAD);
const CUBE_SPIN_PERIOD_MS = 12_000;
const SIDE_DIRS: ReadonlyArray<readonly [number, number]> = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
const LIGHT_NORM = Math.hypot(-0.6, 0.5);

const TOP_RGB: readonly [number, number, number] = [255, 204, 76];
const SIDE_RGB: readonly [number, number, number] = [245, 182, 46];
const SHADE_RGB: readonly [number, number, number] = [184, 116, 15];
const LINE_COLOR = '#6b3f0a';

function lerpRgb(
  a: readonly [number, number, number],
  b: readonly [number, number, number],
  t: number,
  mul: number
): string {
  const r = Math.min(255, Math.round((a[0] + (b[0] - a[0]) * t) * mul));
  const g = Math.min(255, Math.round((a[1] + (b[1] - a[1]) * t) * mul));
  const bl = Math.min(255, Math.round((a[2] + (b[2] - a[2]) * t) * mul));
  return `rgb(${r},${g},${bl})`;
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m.toString().padStart(2, '0')}:${rem.toString().padStart(2, '0')}`;
}

function formatElapsed(ms: number): string {
  const totalSec = Math.max(0, ms) / 1000;
  const m = Math.floor(totalSec / 60);
  const s = (totalSec % 60).toFixed(1).padStart(4, '0');
  return `${m}:${s}`;
}

/** Fixed-40° Orthographic Auto-Rotating Golden Voxel Viewport (1:1 devilsplan.jaehan.blog) */
const GoldenVoxelViewport: React.FC<{
  heights: number[][];
  gridSize: number;
  spinFrom: number;
  isTv?: boolean;
}> = ({ heights, gridSize, spinFrom, isTv }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let maxH = 1;
    for (let r = 0; r < gridSize; r++) {
      for (let c = 0; c < gridSize; c++) {
        const h = heights[r]?.[c] ?? 0;
        if (h > maxH) maxH = h;
      }
    }
    const heightSpan = Math.max(gridSize, maxH);
    const halfGrid = gridSize / 2;
    const halfHeight = maxH / 2;

    let rafId = 0;

    const renderFrame = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.round(rect.width));
      const h = Math.max(1, Math.round(rect.height));
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const angle = -((2 * (Date.now() - spinFrom)) / CUBE_SPIN_PERIOD_MS) * Math.PI;
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);

      const diag = gridSize * Math.SQRT2;
      const unitScale = Math.min(
        (w - 24) / diag,
        (h - 24) / (heightSpan * CUBE_COS_P + diag * CUBE_SIN_P)
      );

      if (unitScale > 0) {
        const project = (gx: number, gy: number, gz: number): [number, number] => {
          const dx = gx - halfGrid;
          const dz = gz - halfGrid;
          const dy = gy - halfHeight;
          return [
            w * 0.5 + (dx * cosA + dz * sinA) * unitScale,
            h * 0.5 + (-dy * CUBE_COS_P + (-dx * sinA + dz * cosA) * CUBE_SIN_P) * unitScale,
          ];
        };

        const depthOf = (gx: number, gy: number, gz: number): number =>
          (-gx * sinA + gz * cosA) * CUBE_COS_P + gy * CUBE_SIN_P;

        const cubes: Array<{
          depth: number;
          faces: Array<{ pts: Array<[number, number]>; fill: string }>;
        }> = [];

        for (let r = 0; r < gridSize; r++) {
          for (let c = 0; c < gridSize; c++) {
            const colH = heights[r]?.[c] ?? 0;
            for (let y = 0; y < colH; y++) {
              const faces: Array<{ pts: Array<[number, number]>; fill: string }> = [];

              // Top face of column
              if (y === colH - 1) {
                const topShade = 0.86 + (0.14 * colH) / heightSpan;
                faces.push({
                  pts: [
                    project(c, colH, r),
                    project(c + 1, colH, r),
                    project(c + 1, colH, r + 1),
                    project(c, colH, r + 1),
                  ],
                  fill: lerpRgb(TOP_RGB, TOP_RGB, 0, topShade),
                });
              }

              // Visible exterior vertical faces
              for (const [dc, dr] of SIDE_DIRS) {
                const nc = c + dc;
                const nr = r + dr;
                const inBounds = nc >= 0 && nr >= 0 && nc < gridSize && nr < gridSize;
                if (inBounds && (heights[nr]?.[nc] ?? 0) > y) continue;

                const facing = -dc * sinA + dr * cosA;
                if (facing <= 1e-4) continue;

                const lightT = Math.max(
                  0,
                  Math.min(1, (-0.6 * (dc * cosA + dr * sinA) + 0.5 * facing + LIGHT_NORM) / (2 * LIGHT_NORM))
                );
                const aoMul = inBounds ? 0.9 : 1;

                const pts: Array<[number, number]> =
                  dc !== 0
                    ? (() => {
                        const xEdge = dc > 0 ? c + 1 : c;
                        return [
                          project(xEdge, y, r),
                          project(xEdge, y, r + 1),
                          project(xEdge, y + 1, r + 1),
                          project(xEdge, y + 1, r),
                        ];
                      })()
                    : (() => {
                        const zEdge = dr > 0 ? r + 1 : r;
                        return [
                          project(c, y, zEdge),
                          project(c + 1, y, zEdge),
                          project(c + 1, y + 1, zEdge),
                          project(c, y + 1, zEdge),
                        ];
                      })();

                faces.push({
                  pts,
                  fill: lerpRgb(SHADE_RGB, SIDE_RGB, lightT, aoMul),
                });
              }

              if (faces.length > 0) {
                cubes.push({
                  depth: depthOf(c + 0.5, y + 0.5, r + 0.5),
                  faces,
                });
              }
            }
          }
        }

        cubes.sort((a, b) => a.depth - b.depth);

        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.strokeStyle = LINE_COLOR;
        ctx.lineWidth = Math.max(1, Math.min(1.6, 0.06 * unitScale));

        for (let i = 0; i < cubes.length; i++) {
          const faces = cubes[i].faces;
          for (let j = 0; j < faces.length; j++) {
            const face = faces[j];
            ctx.fillStyle = face.fill;
            ctx.beginPath();
            ctx.moveTo(face.pts[0][0], face.pts[0][1]);
            for (let k = 1; k < face.pts.length; k++) {
              ctx.lineTo(face.pts[k][0], face.pts[k][1]);
            }
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          }
        }
      }

      rafId = window.requestAnimationFrame(renderFrame);
    };

    rafId = window.requestAnimationFrame(renderFrame);
    return () => window.cancelAnimationFrame(rafId);
  }, [heights, gridSize, spinFrom]);

  return (
    <div className="cc-canvas-wrap" data-tv={isTv ? 'true' : undefined}>
      <canvas
        ref={canvasRef}
        role="img"
        className="cc-canvas"
        aria-label="固定仰角 40° 旋轉的立體方塊圖形"
      />
    </div>
  );
};

export const CubeCountBoard: React.FC<GameViewProps> = ({
  room,
  isTv,
  canAct,
  controllerOnly,
  onAction,
}) => {
  const pub = room.gamePublicView as CubeCountPublicView | null;
  const priv = (room.gamePrivateView ?? {}) as CubeCountPrivateView;

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Round-keyed input state (zero useEffect setState!)
  const inputKey = `${pub?.round ?? 0}-${pub?.subPhase ?? ''}`;
  const [inputState, setInputState] = useState<{ key: string; digits: string }>({
    key: '',
    digits: '',
  });

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 250);
    return () => window.clearInterval(id);
  }, []);

  const digits = inputState.key === inputKey ? inputState.digits : '';
  const isPlay = pub?.subPhase === 'PLAY';
  const isReveal = pub?.subPhase === 'REVEAL';
  const lockSec = Math.max(0, Math.ceil(((priv.lockedUntil ?? 0) - nowMs) / 1000));
  const isLocked = lockSec > 0 && isPlay && !priv.solved;
  const canInput = Boolean(!isTv && canAct && isPlay && !priv.solved && !isLocked);

  const pushDigit = (d: string) => {
    if (!canInput) return;
    soundEngine.play('click');
    setInputState((prev) => {
      const base = prev.key === inputKey ? prev.digits : '';
      if (base.length >= 4) return { key: inputKey, digits: base };
      if (base === '0') return { key: inputKey, digits: d };
      return { key: inputKey, digits: base + d };
    });
  };

  const popDigit = () => {
    if (!canInput) return;
    soundEngine.play('click');
    setInputState((prev) => {
      const base = prev.key === inputKey ? prev.digits : '';
      return { key: inputKey, digits: base.slice(0, -1) };
    });
  };

  const clearDigits = () => {
    if (!canInput) return;
    soundEngine.play('click');
    setInputState({ key: inputKey, digits: '' });
  };

  const submitAnswer = () => {
    if (!canInput || digits.length === 0) return;
    const val = Number(digits);
    if (!Number.isFinite(val)) return;
    soundEngine.play('lock');
    onAction({ guess: val });
    setInputState({ key: inputKey, digits: '' });
    setDrawerOpen(false);
  };

  // Physical keyboard support when modal open or in controller view
  const keyboardActive = canInput && (drawerOpen || Boolean(controllerOnly));
  useEffect(() => {
    if (!keyboardActive) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'Escape') {
        setDrawerOpen(false);
        return;
      }
      if (e.key === 'Backspace') {
        e.preventDefault();
        soundEngine.play('click');
        setInputState((prev) => {
          const base = prev.key === inputKey ? prev.digits : '';
          return { key: inputKey, digits: base.slice(0, -1) };
        });
        return;
      }
      if (e.key === 'Enter' && digits.length > 0) {
        e.preventDefault();
        const val = Number(digits);
        if (Number.isFinite(val)) {
          soundEngine.play('lock');
          onAction({ guess: val });
          setInputState({ key: inputKey, digits: '' });
          setDrawerOpen(false);
        }
        return;
      }
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        soundEngine.play('click');
        setInputState((prev) => {
          const base = prev.key === inputKey ? prev.digits : '';
          if (base.length >= 4) return { key: inputKey, digits: base };
          if (base === '0') return { key: inputKey, digits: e.key };
          return { key: inputKey, digits: base + e.key };
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [keyboardActive, inputKey, digits, onAction]);

  if (!pub) return null;

  const remainSec = Math.max(0, Math.ceil((pub.phaseEndsAt - nowMs) / 1000));
  const solvedOrder = pub.solvedOrder ?? [];
  const rankByPlayer = new Map<string, CubeSolveRecord>();
  for (const rec of solvedOrder) {
    rankByPlayer.set(rec.playerId, rec);
  }

  const renderPlayerPills = () => (
    <div className="cc-player-pills" role="list" aria-label="玩家狀態">
      {room.players.map((pl, idx) => {
        const rec = rankByPlayer.get(pl.id);
        const isSelf = pl.id === room.selfId;
        const dotColor = PLAYER_DOTS[idx % PLAYER_DOTS.length];
        return (
          <div
            key={pl.id}
            role="listitem"
            className="cc-pill"
            data-self={isSelf ? 'true' : undefined}
            data-rank={rec ? (rec.rank === 1 ? 'first' : 'solved') : undefined}
          >
            <span className="cc-pill-dot" style={{ background: dotColor }} />
            <span className="cc-pill-name">{pl.name}</span>
            <span className="cc-pill-state">
              {rec ? `第 ${rec.rank} 名` : isReveal ? '未答出' : '解題中'}
            </span>
          </div>
        );
      })}
    </div>
  );

  const renderNumericKeypad = (compact?: boolean) => (
    <div className="cc-keypad-body" data-compact={compact ? 'true' : undefined}>
      <div
        className="cc-display-box font-display tabular"
        data-empty={digits.length === 0 ? 'true' : undefined}
        aria-live="polite"
      >
        {digits.length > 0 ? digits : '個數'}
      </div>

      <div className="cc-numgrid">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
          <button
            key={d}
            type="button"
            className="cc-numkey font-display"
            disabled={!canInput}
            onClick={() => pushDigit(d)}
          >
            {d}
          </button>
        ))}
        <button
          type="button"
          className="cc-numkey cc-numkey-muted"
          disabled={!canInput || digits.length === 0}
          onClick={clearDigits}
        >
          清除
        </button>
        <button
          type="button"
          className="cc-numkey font-display"
          disabled={!canInput}
          onClick={() => pushDigit('0')}
        >
          0
        </button>
        <button
          type="button"
          className="cc-numkey cc-numkey-muted"
          aria-label="刪除一個數字"
          disabled={!canInput || digits.length === 0}
          onClick={popDigit}
        >
          <Delete size={20} aria-hidden="true" />
        </button>
      </div>

      <button
        type="button"
        className="cc-submit-btn"
        disabled={!canInput || digits.length === 0}
        onClick={submitAnswer}
      >
        送出
      </button>
    </div>
  );

  const renderRevealCard = () => (
    <div className="cc-reveal-card">
      <div className="cc-reveal-top">
        <span className="cc-reveal-eyebrow">答案</span>
        <strong className="cc-reveal-number font-display tabular">
          {pub.targetCount}
        </strong>
        {pub.seedCode && (
          <span className="cc-reveal-seed font-mono">種子碼 {pub.seedCode}</span>
        )}
      </div>

      {solvedOrder.length > 0 ? (
        <div className="cc-reveal-ranks">
          {solvedOrder.map((rec) => {
            const pl = room.players.find((p) => p.id === rec.playerId);
            return (
              <div
                key={rec.playerId}
                className="cc-reveal-rank-row"
                data-first={rec.rank === 1 ? 'true' : undefined}
              >
                <span className="cc-reveal-rank-no font-mono">#{rec.rank}</span>
                <span className="cc-reveal-rank-name">{pl?.name ?? '玩家'}</span>
                <span className="cc-reveal-rank-time font-mono tabular">
                  {formatElapsed(rec.elapsedMs)}
                </span>
                <span className="cc-reveal-rank-pts font-mono">+{rec.points}</span>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="cc-reveal-empty">本回合無人於限時內答出正解</div>
      )}
    </div>
  );

  // ==================== 1. TV PROJECTOR BROADCAST VIEW (/tv/:code 1440x900) ====================
  if (isTv) {
    return (
      <div className="cc-stage cc-tv-stage" data-tv="true" data-sd={pub.suddenDeathTriggered && isPlay ? 'true' : undefined}>
        <div className="cc-header-bar">
          <div className="cc-mode-tag" data-alert={pub.suddenDeathTriggered && isPlay ? 'true' : undefined}>
            {pub.suddenDeathTriggered && isPlay
              ? '驟死倒數！'
              : `第 ${pub.round} / ${pub.maxRounds} 回合 · ${pub.gridSize}×${pub.gridSize}`}
          </div>
          <div className="cc-timer font-display tabular" data-alert={pub.suddenDeathTriggered && isPlay ? 'true' : undefined}>
            {isReveal ? '揭曉' : formatClock(remainSec)}
          </div>
          <div className="cc-header-right font-mono tabular">
            已解出 {pub.solvedIds.length} / {room.players.length}
          </div>
        </div>

        {renderPlayerPills()}

        <div className="cc-tv-body" data-reveal={isReveal ? 'true' : undefined}>
          <GoldenVoxelViewport
            heights={pub.heights}
            gridSize={pub.gridSize}
            spinFrom={pub.phaseStartedAt ?? pub.phaseEndsAt - 180_000}
            isTv
          />
          {isReveal && renderRevealCard()}
        </div>
      </div>
    );
  }

  // ==================== 2. HANDHELD CONTROLLER VIEW (TV_AND_MOBILE Phone 390x844) ====================
  if (controllerOnly) {
    return (
      <div
        className="cc-controller"
        data-locked={isLocked ? 'true' : undefined}
        data-sd={pub.suddenDeathTriggered && isPlay ? 'true' : undefined}
      >
        <div className="cc-ctrl-head">
          <div className="cc-ctrl-meta">
            <span
              className="cc-mode-tag"
              data-alert={isLocked || (pub.suddenDeathTriggered && isPlay) ? 'true' : undefined}
            >
              {isLocked
                ? `答錯 · 鎖定 ${lockSec} 秒`
                : pub.suddenDeathTriggered && isPlay
                ? '驟死倒數！'
                : `第 ${pub.round} / ${pub.maxRounds} 回合`}
            </span>
            <span className="cc-ctrl-sub">
              已解出 {pub.solvedIds.length}/{room.players.length} · 累計 {pub.scores[room.selfId ?? ''] ?? 0} 分
            </span>
          </div>
          <span
            className="cc-timer font-display tabular"
            data-alert={pub.suddenDeathTriggered && isPlay ? 'true' : undefined}
          >
            {isReveal ? '揭曉' : formatClock(remainSec)}
          </span>
        </div>

        {isReveal ? (
          renderRevealCard()
        ) : priv.solved ? (
          <div className="cc-ctrl-solved-card">
            <Trophy size={26} color="#d6b46a" aria-hidden="true" />
            <strong>第 {priv.myRank ?? 1} 名答對！</strong>
            {priv.myElapsedMs != null && (
              <span className="font-mono tabular">
                作答時間 {formatElapsed(priv.myElapsedMs)}
              </span>
            )}
            <p>請觀看大螢幕等待其餘玩家或進入下一回合。</p>
          </div>
        ) : isLocked ? (
          <div className="cc-ctrl-lock-card">
            <Lock size={28} color="#f87171" aria-hidden="true" />
            <strong>答錯 · 鎖定 {lockSec} 秒</strong>
            <span>上次輸入：{priv.lastGuess}，請重新核對大螢幕上的立體方塊總數。</span>
          </div>
        ) : (
          <div className="cc-ctrl-pad-card">
            <div className="cc-ctrl-pad-title">
              <span>輸入答案</span>
              <span className="cc-ctrl-pad-hint">無中空 · 一路堆到底</span>
            </div>
            {renderNumericKeypad(true)}
          </div>
        )}
      </div>
    );
  }

  // ==================== 3. FULL 1:1 ALL_MOBILE VIEW (Desktop 1440x900 + Mobile 390x844) ====================
  return (
    <div
      className="cc-stage"
      data-locked={isLocked ? 'true' : undefined}
      data-sd={pub.suddenDeathTriggered && isPlay ? 'true' : undefined}
    >
      {/* Top Mode / Timer / Solved Header */}
      <div className="cc-header-bar">
        <div
          className="cc-mode-tag"
          data-alert={isLocked || (pub.suddenDeathTriggered && isPlay) ? 'true' : undefined}
        >
          {isLocked
            ? `答錯 · 鎖定 ${lockSec} 秒`
            : pub.suddenDeathTriggered && isPlay
            ? '驟死倒數！'
            : `第 ${pub.round} / ${pub.maxRounds} 回合`}
        </div>
        <div
          className="cc-timer font-display tabular"
          data-alert={pub.suddenDeathTriggered && isPlay ? 'true' : undefined}
        >
          {isReveal ? '揭曉' : formatClock(remainSec)}
        </div>
        <div className="cc-header-right font-mono tabular">
          {pub.gridSize}×{pub.gridSize} · {pub.solvedIds.length}/{room.players.length}
        </div>
      </div>

      {/* Player Status Pills */}
      {renderPlayerPills()}

      {/* Center Fixed-40° Auto-Rotating Golden Voxel Cluster */}
      <div className="cc-arena-body">
        <GoldenVoxelViewport
          heights={pub.heights}
          gridSize={pub.gridSize}
          spinFrom={pub.phaseStartedAt ?? pub.phaseEndsAt - 180_000}
        />

        {isReveal && (
          <div className="cc-reveal-overlay">
            {renderRevealCard()}
          </div>
        )}
      </div>

      {/* Bottom Action Bar (1:1 single violet CTA button "送出", or crimson lock warning, or solved banner) */}
      {canAct && isPlay && (
        <div className="cc-bottom-bar">
          {priv.solved ? (
            <div className="cc-solved-banner">
              <Check size={18} color="#4ade80" aria-hidden="true" />
              <span>
                第 {priv.myRank ?? 1} 名答對！
                {priv.myElapsedMs != null ? `（${formatElapsed(priv.myElapsedMs)}）` : ''}
                等待其餘玩家或本回合結算…
              </span>
            </div>
          ) : isLocked ? (
            <div className="cc-lock-wrap">
              <div className="cc-lock-caption">
                答錯（{priv.lastGuess}）· 鎖定 {lockSec} 秒
              </div>
              <button type="button" className="cc-cta-btn" disabled>
                <Lock size={17} aria-hidden="true" />
                <span>鎖定 {lockSec}</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="cc-cta-btn"
              onClick={() => {
                soundEngine.play('click');
                setDrawerOpen(true);
              }}
            >
              送出
            </button>
          )}
        </div>
      )}

      {/* Centered Desktop Dialog / Slide-Up Mobile Bottom Drawer ("輸入答案") */}
      {drawerOpen && canInput && (
        <div
          className="cc-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="輸入答案"
          onClick={() => setDrawerOpen(false)}
        >
          <div className="cc-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="cc-modal-head">
              <strong>輸入答案</strong>
              <button
                type="button"
                className="cc-modal-close"
                aria-label="關閉"
                onClick={() => setDrawerOpen(false)}
              >
                <X size={18} />
              </button>
            </div>
            {renderNumericKeypad(false)}
          </div>
        </div>
      )}
    </div>
  );
};
