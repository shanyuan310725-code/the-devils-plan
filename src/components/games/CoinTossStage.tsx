import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Crown } from 'lucide-react';
import type { PlayerProfile } from '../../../shared/types.ts';
import { soundEngine } from '../../audio/soundEngine.ts';

export interface PublicCoinTossView {
  candidateIds: string[];
  winnerId: string;
  startedAt: number;
  endsAt: number;
}

interface CoinTossStageProps {
  title: string;
  subtitle: string;
  mode: 'duel' | 'roster';
  winnerRoleLabel: string;
  loserRoleLabel?: string;
  coin: PublicCoinTossView;
  players: PlayerProfile[];
  selfId: string | null;
  isTv: boolean;
  controllerOnly?: boolean;
}

const SEAT_DOT_COLORS = [
  '#ef4444',
  '#f97316',
  '#facc15',
  '#22c55e',
  '#3b82f6',
  '#a855f7',
  '#ec4899',
  '#14b8a6',
];

// Animation phase boundaries (ms from local animation start)
const SPIN_START_MS = 220;
const LAND_MS = 1850;
const SWEEP_END_MS = 2480;
const TAGS_REVEAL_MS = 1980;

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function easeInOutQuad(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

function drawMetallicCoin(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  angle: number,
  arcHeight: number,
  sweepProgress: number,
  mode: 'duel' | 'roster',
  obverseGlyph: string,
  reverseGlyph: string
): void {
  ctx.clearRect(0, 0, w, h);

  const cx = w * 0.5;
  const baseCy = h * 0.56;
  const radius = Math.min(w, h) * 0.27;
  const liftY = arcHeight * (h * 0.23);
  const cy = baseCy - liftY;

  // Dynamic elliptical floor shadow (shrinks and softens while coin is airborne)
  const shadowScale = 1 - arcHeight * 0.42;
  const shadowAlpha = 0.54 - arcHeight * 0.28;
  ctx.save();
  const shadowGrad = ctx.createRadialGradient(
    cx,
    baseCy + radius * 1.12,
    radius * 0.08,
    cx,
    baseCy + radius * 1.12,
    radius * 1.12 * shadowScale
  );
  shadowGrad.addColorStop(0, `rgba(0, 0, 0, ${shadowAlpha.toFixed(3)})`);
  shadowGrad.addColorStop(0.65, `rgba(0, 0, 0, ${(shadowAlpha * 0.42).toFixed(3)})`);
  shadowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = shadowGrad;
  ctx.beginPath();
  ctx.ellipse(
    cx,
    baseCy + radius * 1.12,
    radius * 1.12 * shadowScale,
    radius * 0.24 * shadowScale,
    0,
    0,
    Math.PI * 2
  );
  ctx.fill();
  ctx.restore();

  // Subtle ambient gold aura behind coin on landing
  if (arcHeight < 0.12) {
    const auraAlpha = (1 - arcHeight / 0.12) * 0.22;
    ctx.save();
    const aura = ctx.createRadialGradient(cx, cy, radius * 0.2, cx, cy, radius * 1.48);
    aura.addColorStop(0, `rgba(214, 180, 106, ${auraAlpha.toFixed(3)})`);
    aura.addColorStop(1, 'rgba(214, 180, 106, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 1.48, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Flip around horizontal axis (tumble) with subtle vertical tilt
  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);
  const showingObverse = cosA >= 0;
  const faceScaleY = Math.max(0.06, Math.abs(cosA));
  const thickness = radius * 0.15;
  const edgeShift = sinA * thickness;

  // Draw 3D milled metallic edge rim slices
  const slices = 14;
  for (let i = 0; i <= slices; i++) {
    const frac = i / slices - 0.5;
    const sy = cy - frac * edgeShift;
    ctx.beginPath();
    ctx.ellipse(cx, sy, radius, radius * faceScaleY, 0, 0, Math.PI * 2);
    const rimShade = Math.sin((i / slices) * Math.PI);
    const r = Math.round(135 + rimShade * 85);
    const g = Math.round(105 + rimShade * 68);
    const b = Math.round(45 + rimShade * 42);
    ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
    ctx.fill();
  }

  // Front face center offset
  const faceCy = cy - 0.5 * edgeShift;

  ctx.save();
  ctx.translate(cx, faceCy);
  ctx.scale(1, faceScaleY);

  // Outer brass/gold bevel ring
  const outerGrad = ctx.createLinearGradient(-radius, -radius, radius, radius);
  if (mode === 'duel' && !showingObverse) {
    // Ivory/Silver reverse for duel white side
    outerGrad.addColorStop(0, '#f8fafc');
    outerGrad.addColorStop(0.35, '#cbd5e1');
    outerGrad.addColorStop(0.7, '#94a3b8');
    outerGrad.addColorStop(1, '#e2e8f0');
  } else {
    // Antique Devil's Plan gold bevel
    outerGrad.addColorStop(0, '#fef08a');
    outerGrad.addColorStop(0.32, '#d6b46a');
    outerGrad.addColorStop(0.68, '#8a6623');
    outerGrad.addColorStop(1, '#f5d78e');
  }
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fillStyle = outerGrad;
  ctx.fill();

  // Inner engraved medallion field
  const innerRadius = radius * 0.84;
  const innerGrad = ctx.createRadialGradient(
    -innerRadius * 0.3,
    -innerRadius * 0.3,
    innerRadius * 0.1,
    0,
    0,
    innerRadius
  );

  if (mode === 'duel') {
    if (showingObverse) {
      // Obsidian Black face
      innerGrad.addColorStop(0, '#34364a');
      innerGrad.addColorStop(0.55, '#171724');
      innerGrad.addColorStop(1, '#090910');
    } else {
      // Pearl Ivory face
      innerGrad.addColorStop(0, '#ffffff');
      innerGrad.addColorStop(0.6, '#ece8dc');
      innerGrad.addColorStop(1, '#c5beaf');
    }
  } else {
    if (showingObverse) {
      // Royal Gold First-Player Medallion
      innerGrad.addColorStop(0, '#fde68a');
      innerGrad.addColorStop(0.45, '#d6b46a');
      innerGrad.addColorStop(1, '#6f4e16');
    } else {
      // Obsidian XIII Crest
      innerGrad.addColorStop(0, '#2e2a45');
      innerGrad.addColorStop(0.6, '#141322');
      innerGrad.addColorStop(1, '#090812');
    }
  }

  ctx.beginPath();
  ctx.arc(0, 0, innerRadius, 0, Math.PI * 2);
  ctx.fillStyle = innerGrad;
  ctx.fill();

  // Fine milled inner ring & geometric diamond frame
  ctx.strokeStyle =
    mode === 'duel' && !showingObverse
      ? 'rgba(71, 85, 105, 0.45)'
      : showingObverse && mode === 'roster'
      ? 'rgba(42, 24, 5, 0.55)'
      : 'rgba(214, 180, 106, 0.55)';
  ctx.lineWidth = Math.max(1.4, radius * 0.025);
  ctx.beginPath();
  ctx.arc(0, 0, innerRadius * 0.88, 0, Math.PI * 2);
  ctx.stroke();

  // Subtle Devil's Plan diamond ornament
  const dSize = innerRadius * 0.72;
  ctx.strokeStyle =
    mode === 'duel' && !showingObverse
      ? 'rgba(100, 116, 139, 0.28)'
      : showingObverse && mode === 'roster'
      ? 'rgba(54, 32, 6, 0.28)'
      : 'rgba(214, 180, 106, 0.28)';
  ctx.lineWidth = Math.max(1, radius * 0.018);
  ctx.beginPath();
  ctx.moveTo(0, -dSize);
  ctx.lineTo(dSize, 0);
  ctx.lineTo(0, dSize);
  ctx.lineTo(-dSize, 0);
  ctx.closePath();
  ctx.stroke();

  // Face center typography
  const glyph = showingObverse ? obverseGlyph : reverseGlyph;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const fontSize = Math.round(radius * (glyph.length > 2 ? 0.42 : 0.62));
  ctx.font = `700 ${fontSize}px 'Cinzel', 'Noto Serif TC', Georgia, serif`;
  ctx.fillStyle =
    mode === 'duel' && !showingObverse
      ? '#1e293b'
      : showingObverse && mode === 'roster'
      ? '#1b1204'
      : '#f7e5b4';
  ctx.fillText(glyph, 0, radius * 0.03);

  // Diagonal specular sweep flash after landing
  if (sweepProgress > 0 && sweepProgress < 1) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.clip();
    const sweepX = -radius * 1.9 + sweepProgress * radius * 3.8;
    const sweepGrad = ctx.createLinearGradient(
      sweepX - radius * 0.42,
      -radius,
      sweepX + radius * 0.42,
      radius
    );
    sweepGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
    sweepGrad.addColorStop(0.5, 'rgba(255, 250, 230, 0.65)');
    sweepGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = sweepGrad;
    ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
    ctx.restore();
  }

  ctx.restore();
}

export const CoinTossStage: React.FC<CoinTossStageProps> = ({
  title,
  subtitle,
  mode,
  winnerRoleLabel,
  loserRoleLabel = '後手',
  coin,
  players,
  selfId,
  isTv,
  controllerOnly = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const reducedMotion = useMemo(
    () =>
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches),
    []
  );

  const playerMap = useMemo(() => {
    const map: Record<string, PlayerProfile> = {};
    for (const p of players) map[p.id] = p;
    return map;
  }, [players]);

  const candidates = coin.candidateIds;
  const winnerIdx = Math.max(0, candidates.indexOf(coin.winnerId));
  const winnerName = playerMap[coin.winnerId]?.name ?? '玩家';

  const [landed, setLanded] = useState(() => reducedMotion);
  const [spotlightIdx, setSpotlightIdx] = useState<number>(() =>
    reducedMotion ? winnerIdx : 0
  );

  // For duel mode: side 0 = obverse (even half-turns), side 1 = reverse (odd half-turns)
  // For roster mode: always land on obverse ("先")
  const targetHalfTurns = mode === 'duel' ? (winnerIdx === 0 ? 10 : 11) : 10;
  const obverseGlyph = mode === 'duel' ? '黑' : '先';
  const reverseGlyph = mode === 'duel' ? '白' : 'XIII';

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d') ?? null;

    const resizeCanvas = () => {
      if (!canvas) return { w: 220, h: 200 };
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(160, Math.round(rect.width));
      const h = Math.max(140, Math.round(rect.height));
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      return { w, h };
    };

    if (reducedMotion) {
      soundEngine.play('coin_land');
      const { w, h } = resizeCanvas();
      if (ctx) {
        drawMetallicCoin(
          ctx,
          w,
          h,
          targetHalfTurns * Math.PI,
          0,
          0,
          mode,
          obverseGlyph,
          reverseGlyph
        );
      }
      return;
    }

    // Clamp initial offset so slight server/client clock skew still shows full crisp flip
    const initialElapsed = Math.min(350, Math.max(0, Date.now() - coin.startedAt));
    const animOrigin = performance.now() - initialElapsed;
    let playedToss = false;
    let playedLand = false;
    let tagsShown = false;
    let lastSpotStep = -1;
    let rafId = 0;

    const tick = (nowPerf: number) => {
      const elapsed = nowPerf - animOrigin;
      const { w, h } = resizeCanvas();

      if (!playedToss && elapsed >= SPIN_START_MS) {
        playedToss = true;
        soundEngine.play('coin_toss');
      }

      if (!playedLand && elapsed >= LAND_MS) {
        playedLand = true;
        soundEngine.play('coin_land');
      }

      if (!tagsShown && elapsed >= TAGS_REVEAL_MS) {
        tagsShown = true;
        setLanded(true);
        setSpotlightIdx(winnerIdx);
      }

      let angle = 0;
      let arcHeight = 0;
      let sweepProgress = 0;

      if (elapsed < SPIN_START_MS) {
        const t = Math.max(0, elapsed / SPIN_START_MS);
        angle = easeInOutQuad(t) * 0.25;
        arcHeight = 0;
      } else if (elapsed < LAND_MS) {
        const t = (elapsed - SPIN_START_MS) / (LAND_MS - SPIN_START_MS);
        const eased = easeOutCubic(t);
        angle = eased * (targetHalfTurns * Math.PI);
        arcHeight = Math.sin(Math.min(1, t) * Math.PI);

        // Scan spotlight across roster players while medallion spins
        if (mode === 'roster' && candidates.length > 0) {
          const totalHops = Math.max(candidates.length * 2, 10) + winnerIdx;
          const step = Math.floor(eased * totalHops);
          if (step !== lastSpotStep) {
            lastSpotStep = step;
            const cur = step % candidates.length;
            setSpotlightIdx(cur);
          }
        }
      } else {
        angle = targetHalfTurns * Math.PI;
        arcHeight = 0;
        if (elapsed < SWEEP_END_MS) {
          sweepProgress = (elapsed - LAND_MS) / (SWEEP_END_MS - LAND_MS);
        }
      }

      if (ctx) {
        drawMetallicCoin(
          ctx,
          w,
          h,
          angle,
          arcHeight,
          sweepProgress,
          mode,
          obverseGlyph,
          reverseGlyph
        );
      }

      if (elapsed < SWEEP_END_MS + 180) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [coin.startedAt, coin.winnerId, candidates.length, mode, obverseGlyph, reducedMotion, reverseGlyph, targetHalfTurns, winnerIdx]);

  const statusLine = landed
    ? `由 ${winnerName} 擔任${winnerRoleLabel}`
    : subtitle;

  return (
    <div
      className="dp-coin-stage"
      data-mode={mode}
      data-tv={isTv ? 'true' : undefined}
      data-controller={controllerOnly && !isTv ? 'true' : undefined}
      data-landed={landed ? 'true' : undefined}
    >
      <div className="dp-coin-head">
        <div className="dp-coin-kicker font-display">FIRST PLAYER · COIN FLIP</div>
        <h2 className="dp-coin-title font-display">{title}</h2>
      </div>

      {mode === 'duel' ? (
        <div className="dp-coin-duel-row">
          {/* Left Duelist */}
          {(() => {
            const leftId = candidates[0] ?? '';
            const leftPl = playerMap[leftId];
            const isWin = landed && leftId === coin.winnerId;
            const isLose = landed && leftId !== coin.winnerId;
            const isMe = !isTv && leftId === selfId;
            return (
              <div
                className="dp-coin-duel-card"
                data-winner={isWin ? 'true' : undefined}
                data-loser={isLose ? 'true' : undefined}
                data-self={isMe ? 'true' : undefined}
              >
                <span className="dp-coin-face-chip" data-face="black" aria-hidden="true">
                  黑
                </span>
                <div className="dp-coin-duel-name">
                  {leftPl?.name ?? '玩家 1'}
                  {isMe && <span className="dp-coin-self-tag">我</span>}
                </div>
                <div className="dp-coin-role-slot">
                  {landed ? (
                    <span className="dp-coin-role-badge" data-win={isWin ? 'true' : 'false'}>
                      {isWin ? winnerRoleLabel : loserRoleLabel}
                    </span>
                  ) : (
                    <span className="dp-coin-role-wait">黑面代表</span>
                  )}
                </div>
              </div>
            );
          })()}

          {/* Center 3D Metallic Coin Canvas */}
          <div className="dp-coin-canvas-wrap">
            <canvas
              ref={canvasRef}
              className="dp-coin-canvas"
              aria-label="3D 擲硬幣決定先手動畫"
            />
          </div>

          {/* Right Duelist */}
          {(() => {
            const rightId = candidates[1] ?? '';
            const rightPl = playerMap[rightId];
            const isWin = landed && rightId === coin.winnerId;
            const isLose = landed && rightId !== coin.winnerId;
            const isMe = !isTv && rightId === selfId;
            return (
              <div
                className="dp-coin-duel-card"
                data-winner={isWin ? 'true' : undefined}
                data-loser={isLose ? 'true' : undefined}
                data-self={isMe ? 'true' : undefined}
              >
                <span className="dp-coin-face-chip" data-face="white" aria-hidden="true">
                  白
                </span>
                <div className="dp-coin-duel-name">
                  {rightPl?.name ?? '玩家 2'}
                  {isMe && <span className="dp-coin-self-tag">我</span>}
                </div>
                <div className="dp-coin-role-slot">
                  {landed ? (
                    <span className="dp-coin-role-badge" data-win={isWin ? 'true' : 'false'}>
                      {isWin ? winnerRoleLabel : loserRoleLabel}
                    </span>
                  ) : (
                    <span className="dp-coin-role-wait">白面代表</span>
                  )}
                </div>
              </div>
            );
          })()}
        </div>
      ) : (
        <div className="dp-coin-roster-layout">
          <div className="dp-coin-canvas-wrap">
            <canvas
              ref={canvasRef}
              className="dp-coin-canvas"
              aria-label="3D 金幣決定先手標記動畫"
            />
          </div>

          <div
            className="dp-coin-roster-grid"
            data-count={candidates.length}
          >
            {candidates.map((pid, idx) => {
              const pl = playerMap[pid];
              const isMe = !isTv && pid === selfId;
              const isSpotlight = !landed && spotlightIdx === idx;
              const isWin = landed && pid === coin.winnerId;
              const isDim = landed && pid !== coin.winnerId;
              return (
                <div
                  key={pid}
                  className="dp-coin-roster-card"
                  data-spotlight={isSpotlight ? 'true' : undefined}
                  data-winner={isWin ? 'true' : undefined}
                  data-dim={isDim ? 'true' : undefined}
                  data-self={isMe ? 'true' : undefined}
                >
                  <div className="dp-coin-roster-row">
                    <span
                      className="dp-coin-dot"
                      style={{ background: SEAT_DOT_COLORS[idx % SEAT_DOT_COLORS.length] }}
                      aria-hidden="true"
                    />
                    <span className="dp-coin-roster-name">
                      {pl?.name ?? `玩家 ${idx + 1}`}
                    </span>
                    {isMe && <span className="dp-coin-self-tag">我</span>}
                  </div>
                  {isWin && (
                    <span className="dp-coin-crown-pill">
                      <Crown size={13} aria-hidden="true" />
                      <span>{winnerRoleLabel}</span>
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="dp-coin-status" data-landed={landed ? 'true' : undefined}>
        {statusLine}
      </div>
    </div>
  );
};
