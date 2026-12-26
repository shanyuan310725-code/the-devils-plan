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

    // Deterministic per-round throw side & spin polarity so consecutive rounds feel organic
    const throwDir = round % 2 === 0 ? 1 : -1;
    const spinDirX = round % 2 === 0 ? 1 : -1;
    const spinDirY = (round + limitNumber) % 2 === 0 ? 1 : -1;
    const spinDirZ = limitNumber % 2 === 0 ? -1 : 1;

    // Bounce contact times (normalized progress 0..1) for gravity arcs, ripples & clack SFX
    const bounceThresholds = [0.16, 0.34, 0.47, 0.56];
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

    const easeInOutCubic = (t: number) =>
      t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

    const renderFrame = (nowPerf: number) => {
      const { w, h, dpr } = resizeIfNeeded();
      const elapsed = initialElapsed + (nowPerf - localStart);
      const u = Math.max(0, Math.min(1, elapsed / totalMs));

      // Audio cues synced to tabletop bounce impacts & winning face lock-in
      bounceThresholds.forEach((th, idx) => {
        if (u >= th && !firedBounces.has(idx)) {
          firedBounces.add(idx);
          if (initialElapsed < th * totalMs) {
            soundEngine.play('dice');
          }
        }
      });
      if (u >= 0.6 && !firedRevealSfx) {
        firedRevealSfx = true;
        if (initialElapsed < 0.6 * totalMs) {
          soundEngine.play('flip');
        }
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      // Timeline segments:
      // 0.00 -> 0.58: Off-center tabletop throw, 4 damped parabolic bounces & friction slide to center
      // 0.58 -> 0.80: Micro-wobble settle dead-flat on winning face + camera focus zoom + lavender halo
      // 0.80 -> 1.00: Smooth glide & scale handoff into the center-top Limit Number triangle
      const rollT = Math.min(1, u / 0.58);
      const spinRemain = Math.pow(1 - rollT, 2.75);
      const slideRemain = Math.pow(1 - rollT, 2.25);

      const handoffT = u > 0.8 ? easeInOutCubic((u - 0.8) / 0.2) : 0;

      // Deep-purple studio vignette backdrop that dissolves cleanly during handoff
      const bgAlpha = 1 - handoffT;
      if (bgAlpha > 0.01) {
        ctx.save();
        ctx.globalAlpha = bgAlpha;
        const bgGrad = ctx.createRadialGradient(
          w * 0.5,
          h * 0.48,
          Math.min(w, h) * 0.06,
          w * 0.5,
          h * 0.5,
          Math.max(w, h) * 0.72
        );
        bgGrad.addColorStop(0, 'rgba(78, 54, 148, 0.94)');
        bgGrad.addColorStop(0.55, 'rgba(40, 26, 86, 0.96)');
        bgGrad.addColorStop(1, 'rgba(15, 11, 32, 0.98)');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
      }

      // Micro settle rock after final tabletop bounce
      const settleRock =
        u > 0.54 && u < 0.78
          ? Math.sin(((u - 0.54) / 0.24) * Math.PI * 2.5) *
            Math.exp(-((u - 0.54) / 0.24) * 4.2) *
            0.13
          : 0;

      const rotX = spinDirX * spinRemain * Math.PI * 5.2 + settleRock * 0.75;
      const rotY = spinDirY * spinRemain * Math.PI * 6.8 - settleRock * 0.9;
      const rotZ = spinDirZ * spinRemain * Math.PI * 2.8 + settleRock * 0.38;

      // Parabolic damped vertical bounce arcs aligned with bounceThresholds [0.16, 0.34, 0.47, 0.56]
      let bounceHeight = 0;
      if (u < 0.16) {
        const bt = u / 0.16;
        bounceHeight = (1 - bt * bt) * 1.18;
      } else if (u < 0.34) {
        const bt = (u - 0.16) / 0.18;
        bounceHeight = Math.sin(bt * Math.PI) * 0.58;
      } else if (u < 0.47) {
        const bt = (u - 0.34) / 0.13;
        bounceHeight = Math.sin(bt * Math.PI) * 0.24;
      } else if (u < 0.56) {
        const bt = (u - 0.47) / 0.09;
        bounceHeight = Math.sin(bt * Math.PI) * 0.08;
      }

      // Focus zoom after landing (1.0 -> 1.12), then shrink cleanly during handoff (1.12 -> 0.34)
      const focusT = u > 0.56 ? Math.min(1, (u - 0.56) / 0.16) : 0;
      const focusEase = 1 - Math.pow(1 - focusT, 3);
      const scaleMul = (1 + focusEase * 0.12) * (1 - handoffT * 0.7);

      const baseScale = Math.min(w, h) * (compact ? 0.34 : 0.28) * scaleMul;
      const fullScale = Math.min(w, h) * (compact ? 0.34 : 0.28);

      // Horizontal tabletop entry & curved drift converging to dead-center
      const startOffsetX = -throwDir * Math.min(w * 0.34, fullScale * 1.65);
      const groundX = w * 0.5 + startOffsetX * slideRemain;
      const restGroundY = h * (compact ? 0.5 : 0.49);
      const driftY = Math.sin(rollT * Math.PI) * fullScale * 0.24 * (round % 3 === 0 ? -1 : 1);
      const targetHandoffY = h * (compact ? 0.46 : 0.32);

      const cx = groundX;
      const groundY = restGroundY + driftY * slideRemain;
      const cy =
        (groundY - bounceHeight * fullScale * 0.72) * (1 - handoffT) +
        targetHandoffY * handoffT;

      // Reveal halo intensity (ramps smoothly at 0.58..0.72, holds, fades with handoff)
      const revealAlpha =
        u < 0.58
          ? 0
          : u < 0.72
          ? (u - 0.58) / 0.14
          : Math.max(0, 1 - handoffT * 1.15);

      const masterAlpha = u > 0.92 ? Math.max(0, 1 - (u - 0.92) / 0.08) : 1;
      ctx.globalAlpha = masterAlpha;

      // Subtle tabletop impact ripple rings at each bounce contact point
      if (handoffT < 0.5) {
        bounceThresholds.forEach((th, idx) => {
          const dt = u - th;
          if (dt > 0 && dt < 0.18) {
            const prog = dt / 0.18;
            const impactSlide = Math.pow(1 - Math.min(1, th / 0.58), 2.25);
            const rxPos = w * 0.5 + startOffsetX * impactSlide;
            const ryPos = restGroundY + fullScale * 0.84;
            const strength = (1 - idx * 0.2) * (1 - prog);
            ctx.save();
            ctx.strokeStyle = `rgba(196, 181, 253, ${(strength * 0.36).toFixed(3)})`;
            ctx.lineWidth = Math.max(1, 2.2 * (1 - prog));
            ctx.beginPath();
            ctx.ellipse(
              rxPos,
              ryPos,
              fullScale * (0.42 + prog * 0.82),
              fullScale * (0.14 + prog * 0.25),
              0,
              0,
              Math.PI * 2
            );
            ctx.stroke();
            ctx.restore();
          }
        });
      }

      // Height-coupled soft ground contact shadow beneath the octahedron
      if (handoffT < 0.75) {
        const shadowY = groundY + baseScale * 0.88;
        const shadowRx = baseScale * Math.max(0.32, 0.92 - bounceHeight * 0.3);
        const shadowRy = baseScale * Math.max(0.11, 0.3 - bounceHeight * 0.09);
        const shadowAlpha = Math.max(0.08, (0.58 - bounceHeight * 0.34) * (1 - handoffT));
        const shGrad = ctx.createRadialGradient(
          cx,
          shadowY,
          shadowRy * 0.12,
          cx,
          shadowY,
          shadowRx
        );
        shGrad.addColorStop(0, `rgba(4, 2, 12, ${shadowAlpha.toFixed(3)})`);
        shGrad.addColorStop(0.58, `rgba(10, 6, 26, ${(shadowAlpha * 0.48).toFixed(3)})`);
        shGrad.addColorStop(1, 'rgba(10, 6, 26, 0)');
        ctx.fillStyle = shGrad;
        ctx.beginPath();
        ctx.ellipse(cx, shadowY, shadowRx, shadowRy, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Radiant lavender/gold back halo when the winning face locks in
      if (revealAlpha > 0.01) {
        const haloR = baseScale * (1.28 + revealAlpha * 0.38);
        const halo = ctx.createRadialGradient(cx, cy, baseScale * 0.08, cx, cy, haloR);
        halo.addColorStop(0, `rgba(255, 250, 240, ${(revealAlpha * 0.5).toFixed(3)})`);
        halo.addColorStop(0.36, `rgba(216, 198, 255, ${(revealAlpha * 0.36).toFixed(3)})`);
        halo.addColorStop(0.7, `rgba(139, 92, 246, ${(revealAlpha * 0.16).toFixed(3)})`);
        halo.addColorStop(1, 'rgba(139, 92, 246, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(cx, cy, haloR, 0, Math.PI * 2);
        ctx.fill();
      }

      // Transform all 6 octahedron vertices into camera space
      const camDist = 4.2;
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

      // Painter's algorithm + backface culling + Blinn-Phong studio lighting
      const keyLight = norm3([-0.38, 0.58, 0.8]);
      const viewDir: Vec3 = [0, 0, 1];
      const halfVec = norm3([
        keyLight[0] + viewDir[0],
        keyLight[1] + viewDir[1],
        keyLight[2] + viewDir[2],
      ]);
      const rimLight = norm3([0.68, -0.32, 0.52]);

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
        const cross2d =
          (p1.x - p0.x) * (p2.y - p0.y) - (p1.y - p0.y) * (p2.x - p0.x);
        if (cross2d >= 0) continue;

        const isWinningFace = face.value === limitNumber;
        const diffKey = Math.max(0, dot3(normal, keyLight));
        const diffRim = Math.max(0, dot3(normal, rimLight));
        const spec = Math.pow(Math.max(0, dot3(normal, halfVec)), 18);

        // Obsidian ceramic shading with subtle warm key & lavender rim + specular sheen
        const lum = Math.round(
          13 + diffKey * 30 + diffRim * 11 + spec * 36 + (isWinningFace ? revealAlpha * 14 : 0)
        );
        const rHi = Math.min(255, lum + 14 + Math.round(diffRim * 6 + spec * 16));
        const gHi = Math.min(255, lum + 12 + Math.round(diffRim * 4 + spec * 14));
        const bHi = Math.min(255, lum + 22 + Math.round(diffRim * 16 + (isWinningFace ? revealAlpha * 24 : 0)));

        const rLo = Math.max(6, lum - 10);
        const gLo = Math.max(6, lum - 11);
        const bLo = Math.max(12, lum - 4 + Math.round(diffRim * 10));

        const faceGrad = ctx.createLinearGradient(p0.x, p0.y, (p1.x + p2.x) * 0.5, (p1.y + p2.y) * 0.5);
        faceGrad.addColorStop(0, `rgb(${rHi}, ${gHi}, ${bHi})`);
        faceGrad.addColorStop(1, `rgb(${rLo}, ${gLo}, ${bLo})`);

        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.closePath();

        ctx.fillStyle = faceGrad;
        ctx.fill();

        // Crisp beveled metallic ridge highlight
        ctx.strokeStyle =
          isWinningFace && revealAlpha > 0.05
            ? `rgba(235, 224, 255, ${(0.62 + revealAlpha * 0.38).toFixed(3)})`
            : `rgba(212, 210, 232, ${(0.24 + diffKey * 0.36 + spec * 0.3).toFixed(3)})`;
        ctx.lineWidth = isWinningFace && revealAlpha > 0.1 ? 2.2 : 1.4;
        ctx.lineJoin = 'round';
        ctx.stroke();

        // 3D Affine-mapped engraved ivory serif numeral onto the triangular face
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

        const textAlpha = Math.max(0.24, Math.min(1, 0.38 + normal[2] * 0.72));
        const label = String(face.value);
        const fontSize = label.length >= 2 ? 52 : 62;
        ctx.font = `700 ${fontSize}px Georgia, "Times New Roman", serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        // Engraved dark recess shadow
        ctx.fillStyle = `rgba(6, 4, 14, ${(textAlpha * 0.65).toFixed(3)})`;
        ctx.fillText(label, 0, 11);

        if (isWinningFace && revealAlpha > 0.05) {
          ctx.shadowColor = `rgba(235, 224, 255, ${(revealAlpha * 0.95).toFixed(3)})`;
          ctx.shadowBlur = 20;
        }
        ctx.fillStyle = `rgba(250, 248, 255, ${textAlpha.toFixed(3)})`;
        ctx.fillText(label, 0, 8);

        // Orientation underline beneath 6 and 9
        if (face.value === 6 || face.value === 9) {
          ctx.fillRect(-15, 39, 30, 4.5);
        }

        ctx.restore();
      }

      // Clean studio caption during reveal hold before handoff
      if (revealAlpha > 0.12 && !compact) {
        ctx.save();
        ctx.globalAlpha = revealAlpha * masterAlpha;
        ctx.font = '600 13px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = 'rgba(235, 224, 255, 0.92)';
        ctx.fillText(`第 ${round} 輪 · 極限數字 ${limitNumber}`, w * 0.5, restGroundY + fullScale * 1.18);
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
