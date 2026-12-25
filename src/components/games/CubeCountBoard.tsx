import React, { useEffect, useRef, useState } from 'react';
import { Check, Delete, Lock, RotateCw, Trophy, X } from 'lucide-react';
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

interface VoxelQuad {
  verts: Array<[number, number, number]>;
  normal: [number, number, number];
  isTop: boolean;
  ao: number; // 0..1 ambient occlusion factor
  layerFrac: number; // 0..1 height ratio for subtle vertical warmth
}

/** Pre-build only exposed exterior unit-cube faces (strictly zero hidden internal faces) */
function buildExposedVoxelQuads(heights: number[][], gridSize: number): VoxelQuad[] {
  const quads: VoxelQuad[] = [];
  let maxH = 1;
  for (let r = 0; r < gridSize; r++) {
    for (let c = 0; c < gridSize; c++) {
      if ((heights[r]?.[c] ?? 0) > maxH) maxH = heights[r][c];
    }
  }

  const cx = gridSize / 2;
  const cz = gridSize / 2;
  const cy = maxH / 2;

  const hasVoxel = (r: number, c: number, y: number): boolean => {
    if (r < 0 || c < 0 || r >= gridSize || c >= gridSize || y < 0) return false;
    return y < (heights[r]?.[c] ?? 0);
  };

  for (let r = 0; r < gridSize; r++) {
    for (let c = 0; c < gridSize; c++) {
      const h = heights[r]?.[c] ?? 0;
      for (let y = 0; y < h; y++) {
        const x0 = c - cx;
        const x1 = x0 + 1;
        const y0 = y - cy;
        const y1 = y0 + 1;
        const z0 = r - cz;
        const z1 = z0 + 1;
        const layerFrac = maxH > 1 ? y / (maxH - 1) : 1;

        // +Y Top face
        if (!hasVoxel(r, c, y + 1)) {
          let higherNeighbors = 0;
          if (hasVoxel(r - 1, c, y + 1)) higherNeighbors++;
          if (hasVoxel(r + 1, c, y + 1)) higherNeighbors++;
          if (hasVoxel(r, c - 1, y + 1)) higherNeighbors++;
          if (hasVoxel(r, c + 1, y + 1)) higherNeighbors++;
          quads.push({
            verts: [
              [x0, y1, z0],
              [x0, y1, z1],
              [x1, y1, z1],
              [x1, y1, z0],
            ],
            normal: [0, 1, 0],
            isTop: true,
            ao: Math.max(0.84, 1 - higherNeighbors * 0.045),
            layerFrac,
          });
        }

        // +Z Front face (r + 1)
        if (!hasVoxel(r + 1, c, y)) {
          const ao = hasVoxel(r + 1, c, y - 1) ? 0.93 : 1;
          quads.push({
            verts: [
              [x0, y0, z1],
              [x1, y0, z1],
              [x1, y1, z1],
              [x0, y1, z1],
            ],
            normal: [0, 0, 1],
            isTop: false,
            ao,
            layerFrac,
          });
        }

        // -Z Back face (r - 1)
        if (!hasVoxel(r - 1, c, y)) {
          const ao = hasVoxel(r - 1, c, y - 1) ? 0.93 : 1;
          quads.push({
            verts: [
              [x1, y0, z0],
              [x0, y0, z0],
              [x0, y1, z0],
              [x1, y1, z0],
            ],
            normal: [0, 0, -1],
            isTop: false,
            ao,
            layerFrac,
          });
        }

        // +X Right face (c + 1)
        if (!hasVoxel(r, c + 1, y)) {
          const ao = hasVoxel(r, c + 1, y - 1) ? 0.93 : 1;
          quads.push({
            verts: [
              [x1, y0, z1],
              [x1, y0, z0],
              [x1, y1, z0],
              [x1, y1, z1],
            ],
            normal: [1, 0, 0],
            isTop: false,
            ao,
            layerFrac,
          });
        }

        // -X Left face (c - 1)
        if (!hasVoxel(r, c - 1, y)) {
          const ao = hasVoxel(r, c - 1, y - 1) ? 0.93 : 1;
          quads.push({
            verts: [
              [x0, y0, z0],
              [x0, y0, z1],
              [x0, y1, z1],
              [x0, y1, z0],
            ],
            normal: [-1, 0, 0],
            isTop: false,
            ao,
            layerFrac,
          });
        }
      }
    }
  }
  return quads;
}

/** Interactive 3D Golden Voxel Cluster Canvas (Zero-WebGL-Failure High-DPI Perspective Engine) */
const GoldenVoxelViewport: React.FC<{
  heights: number[][];
  gridSize: number;
  roundKey: string;
  autoOrbit?: boolean;
  isTv?: boolean;
}> = ({ heights, gridSize, roundKey, autoOrbit, isTv }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [interacted, setInteracted] = useState(false);

  const cameraRef = useRef({
    yaw: 0.62,
    pitch: 0.62,
    zoom: 1,
    velYaw: 0,
    velPitch: 0,
    dragging: false,
    lastX: 0,
    lastY: 0,
  });

  // Reset viewing angle cleanly on round change inside effect
  useEffect(() => {
    cameraRef.current.yaw = 0.62;
    cameraRef.current.pitch = 0.62;
    cameraRef.current.zoom = 1;
    cameraRef.current.velYaw = 0;
    cameraRef.current.velPitch = 0;
  }, [roundKey]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const quads = buildExposedVoxelQuads(heights, gridSize);
    let rafId = 0;
    let lastTs = performance.now();

    // Studio directional light vector in camera space (warm top-front-left key light)
    const lx = -0.32;
    const ly = 0.84;
    const lz = 0.44;
    const lLen = Math.hypot(lx, ly, lz);
    const keyLight: [number, number, number] = [lx / lLen, ly / lLen, lz / lLen];

    const renderFrame = (nowTs: number) => {
      const dt = Math.min(0.05, (nowTs - lastTs) / 1000);
      lastTs = nowTs;

      const cam = cameraRef.current;
      if (autoOrbit && !cam.dragging) {
        cam.yaw += dt * 0.24;
        cam.pitch = 0.77 + Math.sin(nowTs * 0.00045) * 0.07; // 40.1° .. 48.1° (above 40° visibility guarantee)
      } else if (!cam.dragging) {
        cam.yaw += cam.velYaw;
        cam.pitch = Math.max(0.18, Math.min(1.36, cam.pitch + cam.velPitch));
        cam.velYaw *= 0.9;
        cam.velPitch *= 0.9;
        if (Math.abs(cam.velYaw) < 0.0001) cam.velYaw = 0;
        if (Math.abs(cam.velPitch) < 0.0001) cam.velPitch = 0;
      }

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

      const cosY = Math.cos(cam.yaw);
      const sinY = Math.sin(cam.yaw);
      const cosP = Math.cos(cam.pitch);
      const sinP = Math.sin(cam.pitch);

      const cameraDist = gridSize * 2.55 + 5.2;
      const fovScale = Math.min(w, h) * (isTv ? 0.86 : 0.78) * cam.zoom * (cameraDist / (gridSize * 1.48 + 2.4));

      const project = (vx: number, vy: number, vz: number): [number, number, number] => {
        // Rotate around Y (yaw)
        const rx = vx * cosY - vz * sinY;
        const rz1 = vx * sinY + vz * cosY;
        // Rotate around X (pitch)
        const ry = vy * cosP - rz1 * sinP;
        const rz = vy * sinP + rz1 * cosP;

        const zCam = cameraDist - rz;
        const persp = fovScale / Math.max(1.2, zCam);
        return [w * 0.5 + rx * persp, h * 0.51 - ry * persp, zCam];
      };

      const rotVec = (nx: number, ny: number, nz: number): [number, number, number] => {
        const rx = nx * cosY - nz * sinY;
        const rz1 = nx * sinY + nz * cosY;
        const ry = ny * cosP - rz1 * sinP;
        const rz = ny * sinP + rz1 * cosP;
        return [rx, ry, rz];
      };

      const drawList: Array<{
        pts: Array<[number, number]>;
        depth: number;
        fill: string;
        strokeWidth: number;
      }> = [];

      for (let i = 0; i < quads.length; i++) {
        const q = quads[i];
        const [rnx, rny, rnz] = rotVec(q.normal[0], q.normal[1], q.normal[2]);

        // Project all 4 vertices
        const p0 = project(q.verts[0][0], q.verts[0][1], q.verts[0][2]);
        const p1 = project(q.verts[1][0], q.verts[1][1], q.verts[1][2]);
        const p2 = project(q.verts[2][0], q.verts[2][1], q.verts[2][2]);
        const p3 = project(q.verts[3][0], q.verts[3][1], q.verts[3][2]);

        // Screen-space winding back-face cull (strict perspective accuracy)
        const cross =
          (p1[0] - p0[0]) * (p2[1] - p0[1]) - (p1[1] - p0[1]) * (p2[0] - p0[0]);
        if (cross >= 0) continue;

        // Exact camera-eye squared distance for artifact-free perspective painter's sort
        const cx3 = (q.verts[0][0] + q.verts[1][0] + q.verts[2][0] + q.verts[3][0]) * 0.25;
        const cy3 = (q.verts[0][1] + q.verts[1][1] + q.verts[2][1] + q.verts[3][1]) * 0.25;
        const cz3 = (q.verts[0][2] + q.verts[1][2] + q.verts[2][2] + q.verts[3][2]) * 0.25;
        const [rcx, rcy, rcz] = rotVec(cx3, cy3, cz3);
        const dzCam = cameraDist - rcz;
        const depthDistSq = rcx * rcx + rcy * rcy + dzCam * dzCam;

        // Studio Golden Directional Shading matching devilsplan.jaehan.blog
        const ndotl = Math.max(
          0,
          rnx * keyLight[0] + rny * keyLight[1] + rnz * keyLight[2]
        );

        let rCol: number;
        let gCol: number;
        let bCol: number;
        if (q.isTop) {
          // Luminous warm honey-gold top face (#facd4b .. #ebba34)
          const t = (0.86 + ndotl * 0.16) * q.ao * (0.95 + q.layerFrac * 0.07);
          rCol = Math.min(255, Math.round(252 * t));
          gCol = Math.min(255, Math.round(205 * t));
          bCol = Math.min(255, Math.round(74 * t));
        } else {
          // Side faces: warm golden amber on lit side (#e4a622) -> rich ochre (#be7f0f)
          const sideT = (0.72 + ndotl * 0.34) * q.ao * (0.94 + q.layerFrac * 0.08);
          rCol = Math.min(255, Math.round(232 * sideT));
          gCol = Math.min(255, Math.round(166 * sideT));
          bCol = Math.min(255, Math.round(34 * sideT));
        }

        const pxSize = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
        drawList.push({
          pts: [
            [p0[0], p0[1]],
            [p1[0], p1[1]],
            [p2[0], p2[1]],
            [p3[0], p3[1]],
          ],
          depth: depthDistSq,
          fill: `rgb(${rCol},${gCol},${bCol})`,
          strokeWidth: Math.max(0.95, Math.min(1.65, pxSize * 0.036)),
        });
      }

      // Sort farthest to nearest (descending zCam)
      drawList.sort((a, b) => b.depth - a.depth);

      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#533206';

      for (let i = 0; i < drawList.length; i++) {
        const item = drawList[i];
        ctx.beginPath();
        ctx.moveTo(item.pts[0][0], item.pts[0][1]);
        ctx.lineTo(item.pts[1][0], item.pts[1][1]);
        ctx.lineTo(item.pts[2][0], item.pts[2][1]);
        ctx.lineTo(item.pts[3][0], item.pts[3][1]);
        ctx.closePath();
        ctx.fillStyle = item.fill;
        ctx.fill();
        ctx.lineWidth = item.strokeWidth;
        ctx.stroke();
      }

      rafId = window.requestAnimationFrame(renderFrame);
    };

    rafId = window.requestAnimationFrame(renderFrame);
    return () => window.cancelAnimationFrame(rafId);
  }, [heights, gridSize, autoOrbit, isTv]);

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    cameraRef.current.dragging = true;
    cameraRef.current.lastX = e.clientX;
    cameraRef.current.lastY = e.clientY;
    cameraRef.current.velYaw = 0;
    cameraRef.current.velPitch = 0;
    if (!interacted) setInteracted(true);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!cameraRef.current.dragging) return;
    const dx = e.clientX - cameraRef.current.lastX;
    const dy = e.clientY - cameraRef.current.lastY;
    cameraRef.current.lastX = e.clientX;
    cameraRef.current.lastY = e.clientY;

    const dYaw = dx * 0.0085;
    const dPitch = dy * 0.0075;
    cameraRef.current.yaw += dYaw;
    cameraRef.current.pitch = Math.max(
      0.18,
      Math.min(1.36, cameraRef.current.pitch + dPitch)
    );
    cameraRef.current.velYaw = dYaw * 0.65;
    cameraRef.current.velPitch = dPitch * 0.5;
  };

  const onPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    cameraRef.current.dragging = false;
  };

  const onWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    if (isTv) return;
    const factor = e.deltaY > 0 ? 0.94 : 1.06;
    cameraRef.current.zoom = Math.max(0.72, Math.min(1.48, cameraRef.current.zoom * factor));
  };

  const onDoubleClick = () => {
    cameraRef.current.yaw = 0.62;
    cameraRef.current.pitch = 0.62;
    cameraRef.current.zoom = 1;
    cameraRef.current.velYaw = 0;
    cameraRef.current.velPitch = 0;
  };

  return (
    <div className="cc-canvas-wrap" data-tv={isTv ? 'true' : undefined}>
      <canvas
        ref={canvasRef}
        className="cc-canvas"
        aria-label="3D 立體方塊群組（可拖曳旋轉觀察）"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onWheel={onWheel}
        onDoubleClick={onDoubleClick}
      />
      {!interacted && !isTv && (
        <span className="cc-orbit-hint" aria-hidden="true">
          <RotateCw size={12} />
          <span>拖曳旋轉視角</span>
        </span>
      )}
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
            roundKey={`tv-${pub.round}-${pub.seedCode ?? ''}`}
            autoOrbit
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

      {/* Center Interactive 3D Golden Voxel Cluster */}
      <div className="cc-arena-body">
        <GoldenVoxelViewport
          heights={pub.heights}
          gridSize={pub.gridSize}
          roundKey={`main-${pub.round}-${pub.seedCode ?? ''}`}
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
