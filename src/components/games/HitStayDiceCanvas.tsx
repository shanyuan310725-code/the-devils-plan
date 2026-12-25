import React, { useEffect, useRef } from 'react';
import { soundEngine } from '../../audio/soundEngine.ts';

interface HitStayDiceCanvasProps {
  round: number;
  limitNumber: number;
  phaseStartedAt?: number;
  phaseEndsAt: number;
  compact?: boolean;
}

type Vec3 = [number, number, number];

// Regular octahedron unit vertices
const OCTA_VERTS: Vec3[] = [
  [0, 1, 0], // 0: +Y
  [0, -1, 0], // 1: -Y
  [1, 0, 0], // 2: +X
  [-1, 0, 0], // 3: -X
  [0, 0, 1], // 4: +Z
  [0, 0, -1], // 5: -Z
];

interface OctaFace {
  verts: [number, number, number]; // [apex, bottom-left, bottom-right] in CCW outward order
  value: number;
}

// 8 triangular faces labeled 5..12 (opposite faces sum to 17)
const OCTA_FACES: OctaFace[] = [
  { verts: [0, 4, 2], value: 12 },
  { verts: [0, 2, 5], value: 7 },
  { verts: [0, 5, 3], value: 6 },
  { verts: [0, 3, 4], value: 9 },
  { verts: [1, 2, 4], value: 8 },
  { verts: [1, 5, 2], value: 10 },
  { verts: [1, 3, 5], value: 11 },
  { verts: [1, 4, 3], value: 5 },
];

function dot3(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function sub3(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function cross3(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function norm3(v: Vec3): Vec3 {
  const len = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / len, v[1] / len, v[2] / len];
}

/** Build proper orthonormal rotation matrix M (rows rx, uy, nz) mapping winning face to upright +Z */
function buildTargetBasis(face: OctaFace): [Vec3, Vec3, Vec3] {
  const a = OCTA_VERTS[face.verts[0]];
  const b = OCTA_VERTS[face.verts[1]];
  const c = OCTA_VERTS[face.verts[2]];
  const nz = norm3([a[0] + b[0] + c[0], a[1] + b[1] + c[1], a[2] + b[2] + c[2]]);
  const mid: Vec3 = [(b[0] + c[0]) * 0.5, (b[1] + c[1]) * 0.5, (b[2] + c[2]) * 0.5];
  const uy = norm3(sub3(a, mid));
  const rx = norm3(cross3(uy, nz));
  return [rx, uy, nz];
}

function applyBasis(v: Vec3, basis: [Vec3, Vec3, Vec3]): Vec3 {
  return [dot3(v, basis[0]), dot3(v, basis[1]), dot3(v, basis[2])];
}

function rotateEuler(v: Vec3, rx: number, ry: number, rz: number): Vec3 {
  // Rotate around Z
  const cz = Math.cos(rz);
  const sz = Math.sin(rz);
  const x1 = v[0] * cz - v[1] * sz;
  const y1 = v[0] * sz + v[1] * cz;
  const z1 = v[2];
  // Rotate around Y
  const cy = Math.cos(ry);
  const sy = Math.sin(ry);
  const x2 = x1 * cy + z1 * sy;
  const y2 = y1;
  const z2 = -x1 * sy + z1 * cy;
  // Rotate around X
  const cx = Math.cos(rx);
  const sx = Math.sin(rx);
  const x3 = x2;
  const y3 = y2 * cx - z2 * sx;
  const z3 = y2 * sx + z2 * cx;
  return [x3, y3, z3];
}

/**
 * 3D Regular Octahedron (d8, faces 5–12) Dice-Roll Canvas
 * Mirrors devilsplan.jaehan.blog's matte charcoal beveled octahedron with serif numerals
 * (underlined 6 & 9), bounce-tumble physics, soft ground shadow, and reveal lavender halo.
 */
export const HitStayDiceCanvas: React.FC<HitStayDiceCanvasProps> = ({
  round,
  limitNumber,
  phaseStartedAt,
  phaseEndsAt,
  compact = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const winningFace =
      OCTA_FACES.find((f) => f.value === limitNumber) ?? OCTA_FACES[0];
    const targetBasis = buildTargetBasis(winningFace);

    const totalMs = Math.max(
      2400,
      phaseStartedAt ? phaseEndsAt - phaseStartedAt : 4200
    );
    const localStart = performance.now();
    // Sync elapsed offset if client joined mid-roll
    const initialElapsed = phaseStartedAt
      ? Math.max(0, Math.min(totalMs - 600, Date.now() - phaseStartedAt))
      : 0;

    // Deterministic per-round spin polarity so consecutive rounds feel organic
    const spinDirX = round % 2 === 0 ? 1 : -1;
    const spinDirY = (round + limitNumber) % 2 === 0 ? 1 : -1;
    const spinDirZ = limitNumber % 2 === 0 ? -1 : 1;

    // Bounce clack triggers (normalized progress 0..1)
    const bounceThresholds = [0.06, 0.25, 0.44, 0.58];
    const firedBounces = new Set<number>();
    let firedRevealSfx = false;

    let rafId = 0;

    const resizeIfNeeded = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const targetW = Math.max(1, Math.round(rect.width * dpr));
      const targetH = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      return { w: rect.width, h: rect.height, dpr };
    };

    const renderFrame = (nowPerf: number) => {
      const { w, h, dpr } = resizeIfNeeded();
      const elapsed = initialElapsed + (nowPerf - localStart);
      const u = Math.max(0, Math.min(1, elapsed / totalMs));

      // Audio cues synced to bounce contacts & winning face lock-in
      bounceThresholds.forEach((th, idx) => {
        if (u >= th && !firedBounces.has(idx)) {
          firedBounces.add(idx);
          if (initialElapsed < th * totalMs) {
            soundEngine.play('dice');
          }
        }
      });
      if (u >= 0.68 && !firedRevealSfx) {
        firedRevealSfx = true;
        if (initialElapsed < 0.68 * totalMs) {
          soundEngine.play('flip');
        }
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      // Deep-purple studio vignette backdrop matching devilsplan.jaehan.blog
      const bgGrad = ctx.createRadialGradient(
        w * 0.5,
        h * 0.48,
        Math.min(w, h) * 0.06,
        w * 0.5,
        h * 0.5,
        Math.max(w, h) * 0.72
      );
      bgGrad.addColorStop(0, 'rgba(84, 58, 158, 0.96)');
      bgGrad.addColorStop(0.55, 'rgba(46, 30, 96, 0.97)');
      bgGrad.addColorStop(1, 'rgba(18, 13, 38, 0.98)');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      // Timeline segments:
      // 0.00 -> 0.64: multi-axis 3D tumble + 3 damped bounces
      // 0.64 -> 0.72: subtle damped rock settling dead-flat on winning face
      // 0.66 -> 1.00: radiant white/lavender reveal halo around winning face
      const tumbleT = Math.min(1, u / 0.65);
      const easeOut = 1 - Math.pow(1 - tumbleT, 3.2);
      const remain = 1 - easeOut;

      // Micro settle rock after landing
      const settleRock =
        u > 0.58 && u < 0.82
          ? Math.sin(((u - 0.58) / 0.24) * Math.PI * 2.5) *
            Math.exp(-((u - 0.58) / 0.24) * 3.8) *
            0.14
          : 0;

      const rotX = spinDirX * remain * Math.PI * 4.5 + settleRock * 0.7;
      const rotY = spinDirY * remain * Math.PI * 6.0 - settleRock * 0.9;
      const rotZ = spinDirZ * remain * Math.PI * 2.5 + settleRock * 0.4;

      // Parabolic damped vertical bounce arcs (height in world units 0..0.95)
      let bounceHeight = 0;
      if (u < 0.25) {
        const bt = u / 0.25;
        bounceHeight = (1 - bt * bt) * 0.85;
      } else if (u < 0.44) {
        const bt = (u - 0.25) / 0.19;
        bounceHeight = Math.sin(bt * Math.PI) * 0.46;
      } else if (u < 0.58) {
        const bt = (u - 0.44) / 0.14;
        bounceHeight = Math.sin(bt * Math.PI) * 0.19;
      } else if (u < 0.66) {
        const bt = (u - 0.58) / 0.08;
        bounceHeight = Math.sin(bt * Math.PI) * 0.05;
      }

      // Gentle horizontal sweep converging to center
      const sweepX = spinDirY * remain * 0.65 * Math.sin(tumbleT * Math.PI);

      // Reveal halo intensity (ramps smoothly at 0.66..0.78, holds, eases out at 0.93..1.0)
      const revealAlpha =
        u < 0.65
          ? 0
          : u < 0.76
          ? (u - 0.65) / 0.11
          : u < 0.92
          ? 1
          : Math.max(0, 1 - (u - 0.92) / 0.08);

      // Fade-out transition at very end (0.93..1.0)
      const masterAlpha = u > 0.93 ? Math.max(0, 1 - (u - 0.93) / 0.07) : 1;
      ctx.globalAlpha = masterAlpha;

      const baseScale = Math.min(w, h) * (compact ? 0.36 : 0.29);
      const cx = w * 0.5 + sweepX * baseScale * 0.9;
      const cy = h * (compact ? 0.5 : 0.49) - bounceHeight * baseScale * 0.65;

      // Soft ground contact shadow beneath the octahedron
      const shadowY = h * (compact ? 0.5 : 0.49) + baseScale * 0.88;
      const shadowRx = baseScale * (0.86 - bounceHeight * 0.28);
      const shadowRy = baseScale * (0.28 - bounceHeight * 0.08);
      const shadowAlpha = Math.max(0.14, 0.52 - bounceHeight * 0.32);
      const shGrad = ctx.createRadialGradient(
        cx,
        shadowY,
        shadowRy * 0.15,
        cx,
        shadowY,
        shadowRx
      );
      shGrad.addColorStop(0, `rgba(6, 4, 16, ${shadowAlpha.toFixed(3)})`);
      shGrad.addColorStop(0.6, `rgba(10, 6, 26, ${(shadowAlpha * 0.5).toFixed(3)})`);
      shGrad.addColorStop(1, 'rgba(10, 6, 26, 0)');
      ctx.fillStyle = shGrad;
      ctx.beginPath();
      ctx.ellipse(cx, shadowY, shadowRx, shadowRy, 0, 0, Math.PI * 2);
      ctx.fill();

      // Radiant lavender/white back halo when the winning face locks in
      if (revealAlpha > 0.01) {
        const haloR = baseScale * (1.25 + revealAlpha * 0.35);
        const halo = ctx.createRadialGradient(cx, cy, baseScale * 0.1, cx, cy, haloR);
        halo.addColorStop(0, `rgba(245, 243, 255, ${(revealAlpha * 0.52).toFixed(3)})`);
        halo.addColorStop(0.38, `rgba(196, 181, 253, ${(revealAlpha * 0.38).toFixed(3)})`);
        halo.addColorStop(0.72, `rgba(139, 92, 246, ${(revealAlpha * 0.16).toFixed(3)})`);
        halo.addColorStop(1, 'rgba(139, 92, 246, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(cx, cy, haloR, 0, Math.PI * 2);
        ctx.fill();
      }

      // Transform all 6 octahedron vertices into camera space
      const camDist = 4.3;
      const worldVerts: Vec3[] = OCTA_VERTS.map((v) => {
        const aligned = applyBasis(v, targetBasis);
        return rotateEuler(aligned, rotX, rotY, rotZ);
      });

      const projVerts = worldVerts.map((v) => {
        const persp = camDist / (camDist - v[2]);
        return {
          x: cx + v[0] * baseScale * persp,
          y: cy - v[1] * baseScale * persp,
          z: v[2],
        };
      });

      // Painter's algorithm + backface culling
      const keyLight = norm3([-0.35, 0.55, 0.82]);
      const rimLight = norm3([0.65, -0.3, 0.55]);

      const visibleFaces = OCTA_FACES.map((face) => {
        const [i0, i1, i2] = face.verts;
        const v0 = worldVerts[i0];
        const v1 = worldVerts[i1];
        const v2 = worldVerts[i2];
        const e1 = sub3(v1, v0);
        const e2 = sub3(v2, v0);
        const normal = norm3(cross3(e1, e2));
        const depth = (v0[2] + v1[2] + v2[2]) / 3;
        return { face, normal, depth, p0: projVerts[i0], p1: projVerts[i1], p2: projVerts[i2] };
      })
        .filter((f) => f.normal[2] > -0.05)
        .sort((a, b) => a.depth - b.depth);

      const SQRT3_HALF = Math.sqrt(3) / 2;

      for (const item of visibleFaces) {
        const { face, normal, p0, p1, p2 } = item;
        // Skip true back-facing polygons after perspective check
        const cross2d =
          (p1.x - p0.x) * (p2.y - p0.y) - (p1.y - p0.y) * (p2.x - p0.x);
        if (cross2d >= 0) continue;

        const isWinningFace = face.value === limitNumber;
        const diffKey = Math.max(0, dot3(normal, keyLight));
        const diffRim = Math.max(0, dot3(normal, rimLight));

        // Matte charcoal / obsidian ceramic shading with subtle lavender rim sheen
        const lum = Math.round(14 + diffKey * 28 + diffRim * 10 + (isWinningFace ? revealAlpha * 14 : 0));
        const rCol = Math.min(255, lum + Math.round(diffRim * 6 + (isWinningFace ? revealAlpha * 10 : 0)));
        const gCol = Math.min(255, lum + Math.round(diffRim * 4 + (isWinningFace ? revealAlpha * 6 : 0)));
        const bCol = Math.min(255, lum + Math.round(diffRim * 14 + (isWinningFace ? revealAlpha * 24 : 0)));

        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.closePath();

        ctx.fillStyle = `rgb(${rCol}, ${gCol}, ${bCol})`;
        ctx.fill();

        // Crisp beveled light-gray / luminous lavender edges
        ctx.strokeStyle =
          isWinningFace && revealAlpha > 0.05
            ? `rgba(224, 214, 255, ${(0.55 + revealAlpha * 0.45).toFixed(3)})`
            : `rgba(196, 194, 214, ${(0.28 + diffKey * 0.34).toFixed(3)})`;
        ctx.lineWidth = isWinningFace && revealAlpha > 0.1 ? 2.1 : 1.35;
        ctx.lineJoin = 'round';
        ctx.stroke();

        // 3D Affine-mapped crisp white serif numeral onto the triangular face
        // Canonical equilateral triangle scaled x100: T0=(0,-100), T1=(-86.6,50), T2=(86.6,50)
        const a = (p2.x - p1.x) / (2 * SQRT3_HALF * 100);
        const b = (p2.y - p1.y) / (2 * SQRT3_HALF * 100);
        const c = ((p1.x + p2.x) * 0.5 - p0.x) / 150;
        const d = ((p1.y + p2.y) * 0.5 - p0.y) / 150;
        const e = (p0.x + p1.x + p2.x) / 3;
        const f = (p0.y + p1.y + p2.y) / 3;

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.closePath();
        ctx.clip();

        ctx.transform(a, b, c, d, e, f);

        const textAlpha = Math.max(0.22, Math.min(1, 0.35 + normal[2] * 0.72));
        if (isWinningFace && revealAlpha > 0.05) {
          ctx.shadowColor = `rgba(221, 214, 254, ${(revealAlpha * 0.95).toFixed(3)})`;
          ctx.shadowBlur = 18;
        }

        const label = String(face.value);
        const fontSize = label.length >= 2 ? 52 : 62;
        ctx.font = `700 ${fontSize}px Georgia, "Times New Roman", serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = `rgba(248, 247, 255, ${textAlpha.toFixed(3)})`;
        ctx.fillText(label, 0, 8);

        // Orientation underline beneath 6 and 9 (matching devilsplan.jaehan.blog d8!)
        if (face.value === 6 || face.value === 9) {
          ctx.fillRect(-15, 39, 30, 4.5);
        }

        ctx.restore();
      }

      ctx.globalAlpha = 1;

      if (u < 1) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    rafId = window.requestAnimationFrame(renderFrame);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [round, limitNumber, phaseStartedAt, phaseEndsAt, compact]);

  return (
    <canvas
      ref={canvasRef}
      className={compact ? 'hs-dice-canvas hs-dice-canvas-compact' : 'hs-dice-canvas'}
      aria-label={`第 ${round} 輪八面骰擲骰動畫`}
    />
  );
};
