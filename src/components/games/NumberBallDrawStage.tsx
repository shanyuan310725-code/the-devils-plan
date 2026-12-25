import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import type { PlayerProfile } from '../../../shared/types.ts';
import { soundEngine } from '../../audio/soundEngine.ts';

export interface PublicDrawPouchView {
  stage: 'PICKING' | 'REVEAL';
  drawnIds: string[];
  startedAt: number;
  endsAt: number;
  revealedBalls: Record<string, number> | null;
}

interface NumberBallDrawStageProps {
  title: string;
  revealHeadline: string;
  accentTheme?: 'violet' | 'obsidian';
  seatIds: string[];
  players: PlayerProfile[];
  selfId: string | null;
  isTv: boolean;
  canAct: boolean;
  controllerOnly?: boolean;
  pouch: PublicDrawPouchView;
  myBall: number | null;
  onDraw: () => void;
}

const TEAM_COLORS = [
  '#ef4444',
  '#f97316',
  '#facc15',
  '#22c55e',
  '#3b82f6',
  '#ec4899',
];

/** Vector Deep-Purple Drawstring Pouch matching devilsplan.jaehan.blog (wallgo-pouch) */
const DrawPouchSvg: React.FC<{ active: boolean; large?: boolean }> = ({
  active,
  large = false,
}) => (
  <svg
    viewBox="0 0 140 152"
    className={large ? 'dp-pouch-svg dp-pouch-svg-lg' : 'dp-pouch-svg'}
    data-active={active ? 'true' : 'false'}
    aria-hidden="true"
  >
    <defs>
      <radialGradient id="dpPouchBody" cx="38%" cy="38%" r="65%">
        <stop offset="0%" stopColor="#6d4fc2" />
        <stop offset="56%" stopColor="#4c3296" />
        <stop offset="100%" stopColor="#2c1b62" />
      </radialGradient>
      <linearGradient id="dpPouchTop" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#7c5cd4" />
        <stop offset="100%" stopColor="#3c267a" />
      </linearGradient>
      <linearGradient id="dpPouchGold" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#fde68a" />
        <stop offset="55%" stopColor="#eab308" />
        <stop offset="100%" stopColor="#a16207" />
      </linearGradient>
    </defs>

    {/* Ground shadow */}
    <ellipse cx="70" cy="141" rx="44" ry="8" fill="rgba(5, 4, 14, 0.56)" />

    {/* Ruffled top mouth of drawstring bag */}
    <path
      d="M 46 38 C 43 22, 53 14, 62 20 C 67 12, 74 12, 79 20 C 88 14, 98 22, 94 38 Z"
      fill="url(#dpPouchTop)"
      stroke="rgba(196, 181, 253, 0.28)"
      strokeWidth="1.2"
    />

    {/* Main rounded pouch body */}
    <path
      d="M 48 44 C 24 62, 18 106, 36 126 C 48 139, 92 139, 104 126 C 122 106, 116 62, 92 44 Z"
      fill="url(#dpPouchBody)"
      stroke="rgba(196, 181, 253, 0.25)"
      strokeWidth="1.4"
    />

    {/* Right-side deep crease shadow */}
    <path
      d="M 86 48 C 103 68, 106 104, 92 124 C 106 112, 116 86, 104 60 C 99 50, 92 46, 86 48 Z"
      fill="rgba(16, 10, 42, 0.36)"
    />

    {/* Left subtle velvet highlight */}
    <path
      d="M 44 62 C 34 78, 34 102, 45 116"
      fill="none"
      stroke="rgba(221, 214, 254, 0.26)"
      strokeWidth="4.5"
      strokeLinecap="round"
    />

    {/* Gold drawstring collar band */}
    <rect x="44" y="37" width="52" height="9.5" rx="4.75" fill="url(#dpPouchGold)" />

    {/* Hanging gold cords */}
    <path
      d="M 65 45 C 58 58, 52 67, 48 76"
      fill="none"
      stroke="#facc15"
      strokeWidth="3.2"
      strokeLinecap="round"
    />
    <path
      d="M 75 45 C 82 58, 88 67, 92 76"
      fill="none"
      stroke="#eab308"
      strokeWidth="3.2"
      strokeLinecap="round"
    />

    {/* Central gold knot bead & tassels */}
    <circle cx="70" cy="42" r="5.2" fill="#fef08a" stroke="#a16207" strokeWidth="1.3" />
    <circle cx="48" cy="77" r="3.4" fill="#fde047" />
    <circle cx="92" cy="77" r="3.4" fill="#eab308" />
  </svg>
);

/** Glossy 3D Gold Numbered Ball matching devilsplan.jaehan.blog (wallgo-ball) */
const GoldNumberBall: React.FC<{
  label: string;
  size?: 'md' | 'lg' | 'xl';
  revealed?: boolean;
}> = ({ label, size = 'md', revealed = false }) => (
  <motion.span
    key={label}
    initial={revealed ? { rotateY: 90, scale: 0.85 } : { scale: 0.4, opacity: 0 }}
    animate={{ rotateY: 0, scale: 1, opacity: 1 }}
    transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
    className={`dp-gold-ball dp-gold-ball-${size} font-display tabular`}
    aria-label={label === '?' ? '已抽球待揭曉' : `${label} 號球`}
  >
    {label}
  </motion.span>
);

export const NumberBallDrawStage: React.FC<NumberBallDrawStageProps> = ({
  title,
  revealHeadline,
  accentTheme = 'violet',
  seatIds,
  players,
  selfId,
  isTv,
  canAct,
  controllerOnly = false,
  pouch,
  myBall,
  onDraw,
}) => {
  const [nowTs, setNowTs] = useState(() => Date.now());
  const [pouchTapped, setPouchTapped] = useState(false);
  const prevStageRef = useRef<string>(pouch.stage);
  const playedSortRef = useRef<boolean>(false);

  useEffect(() => {
    const id = window.setInterval(() => setNowTs(Date.now()), 80);
    return () => window.clearInterval(id);
  }, []);

  const revealElapsedMs =
    pouch.stage === 'REVEAL' ? Math.max(0, nowTs - pouch.startedAt) : 0;
  const isSortedPhase = pouch.stage === 'REVEAL' && revealElapsedMs >= 1650;

  useEffect(() => {
    if (prevStageRef.current !== 'REVEAL' && pouch.stage === 'REVEAL') {
      soundEngine.play('flip');
      playedSortRef.current = false;
    }
    prevStageRef.current = pouch.stage;
  }, [pouch.stage]);

  useEffect(() => {
    if (isSortedPhase && !playedSortRef.current) {
      playedSortRef.current = true;
      soundEngine.play('success');
    }
  }, [isSortedPhase]);

  const playerMap = useMemo(() => {
    const map: Record<string, PlayerProfile> = {};
    for (const p of players) map[p.id] = p;
    return map;
  }, [players]);

  const colorByPid = useMemo(() => {
    const map: Record<string, string> = {};
    seatIds.forEach((pid, idx) => {
      map[pid] = TEAM_COLORS[idx % TEAM_COLORS.length];
    });
    return map;
  }, [seatIds]);

  const hasSelfDrawn = Boolean(selfId && pouch.drawnIds.includes(selfId));
  const canSelfDraw = Boolean(
    !isTv && canAct && selfId && seatIds.includes(selfId) && pouch.stage === 'PICKING' && !hasSelfDrawn
  );

  // Order cards ascending 1 -> N during final 3s reveal phase
  const displaySeatIds = useMemo(() => {
    if (!isSortedPhase || !pouch.revealedBalls) return seatIds;
    return [...seatIds].sort(
      (a, b) => (pouch.revealedBalls?.[a] ?? 99) - (pouch.revealedBalls?.[b] ?? 99)
    );
  }, [isSortedPhase, pouch.revealedBalls, seatIds]);

  const pickDuration = Math.max(1000, pouch.endsAt - pouch.startedAt);
  const remainMs = Math.max(0, pouch.endsAt - nowTs);
  const timerPct = Math.max(0, Math.min(100, (remainMs / pickDuration) * 100));

  const promptText =
    pouch.stage === 'PICKING'
      ? isTv
        ? `各參賽者正從布袋抽取號碼球（${pouch.drawnIds.length} / ${seatIds.length}）`
        : hasSelfDrawn
        ? `已抽出號碼球，等待其他玩家（${pouch.drawnIds.length} / ${seatIds.length}）…`
        : '點擊布袋抽出號碼球。'
      : isSortedPhase
      ? revealHeadline
      : '號碼球揭曉';

  const handlePouchClick = () => {
    if (!canSelfDraw) return;
    soundEngine.play('dice');
    setPouchTapped(true);
    window.setTimeout(() => setPouchTapped(false), 320);
    onDraw();
  };

  // Dedicated Handheld Controller View (TV_AND_MOBILE /r/:code)
  if (controllerOnly && !isTv) {
    return (
      <div className="dp-draw-controller">
        <div className="dp-draw-ctrl-head">
          <span className="dp-draw-title">{title}</span>
          <span className="dp-draw-progress tabular">
            {pouch.drawnIds.length} / {seatIds.length}
          </span>
        </div>

        <div className="dp-draw-ctrl-card" data-theme={accentTheme}>
          {pouch.stage === 'PICKING' && !hasSelfDrawn ? (
            <>
              <button
                type="button"
                className="dp-pouch-btn"
                aria-label="抽籤布袋"
                disabled={!canSelfDraw}
                data-tapped={pouchTapped ? 'true' : undefined}
                onClick={handlePouchClick}
              >
                <DrawPouchSvg active={canSelfDraw} />
              </button>
              <div className="dp-draw-prompt">{promptText}</div>
            </>
          ) : pouch.stage === 'PICKING' && hasSelfDrawn ? (
            <div className="dp-draw-ctrl-picked">
              <div className="dp-draw-ctrl-ball-wrap">
                <GoldNumberBall label={myBall !== null ? String(myBall) : '?'} size="xl" revealed />
              </div>
              <strong className="dp-draw-ctrl-ball-title">
                你抽到了 {myBall ?? '?'} 號球
              </strong>
              <span className="dp-draw-ctrl-ball-sub">
                {myBall === 1
                  ? '本局先手！等待全員抽完後於大螢幕揭曉。'
                  : `等待其餘玩家抽球（${pouch.drawnIds.length} / ${seatIds.length}）…`}
              </span>
            </div>
          ) : (
            <div className="dp-draw-ctrl-reveal">
              <div className="dp-draw-prompt dp-draw-prompt-highlight">{promptText}</div>
              <div className="dp-draw-ctrl-list">
                {displaySeatIds.map((pid) => {
                  const pl = playerMap[pid];
                  const ballNum = pouch.revealedBalls?.[pid];
                  const isFirst = isSortedPhase && ballNum === 1;
                  const isMe = pid === selfId;
                  return (
                    <motion.div
                      layout
                      key={pid}
                      className="dp-draw-ctrl-row"
                      data-self={isMe ? 'true' : undefined}
                      data-first={isFirst ? 'true' : undefined}
                    >
                      <span
                        className="dp-draw-dot"
                        style={{ background: colorByPid[pid] ?? '#a5a3b3' }}
                      />
                      <span className="dp-draw-name">
                        {pl?.name ?? '玩家'}
                        {isMe ? '（我）' : ''}
                      </span>
                      <span className="dp-draw-ctrl-row-right">
                        {isFirst && <span className="dp-draw-first-inline font-display">先</span>}
                        <GoldNumberBall label={ballNum ? String(ballNum) : '?'} size="md" revealed />
                      </span>
                    </motion.div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {pouch.stage === 'PICKING' && (
          <div className="dp-draw-timer-track" role="timer" aria-label="剩餘時間">
            <div className="dp-draw-timer-fill" style={{ width: `${timerPct}%` }} />
          </div>
        )}
      </div>
    );
  }

  // Full Stage View: ALL_MOBILE (Desktop 1440x900 & Mobile 390x844) AND TV Projector (/tv/:code)
  return (
    <div
      className="dp-draw-stage"
      data-tv={isTv ? 'true' : undefined}
      data-theme={accentTheme}
    >
      <div className="dp-draw-top-label">{title}</div>

      <div className="dp-draw-table">
        <div className="dp-draw-pouch-zone">
          {canSelfDraw ? (
            <button
              type="button"
              className="dp-pouch-btn"
              aria-label="抽籤布袋"
              data-tapped={pouchTapped ? 'true' : undefined}
              onClick={handlePouchClick}
            >
              <DrawPouchSvg active large={isTv} />
            </button>
          ) : (
            <div className="dp-pouch-static" aria-label="抽籤布袋">
              <DrawPouchSvg active={pouch.stage === 'PICKING'} large={isTv} />
            </div>
          )}

          <div
            className="dp-draw-prompt"
            data-highlight={pouch.stage === 'REVEAL' ? 'true' : undefined}
          >
            {promptText}
          </div>
        </div>

        {/* Player Cards Grid (3 cols desktop/TV, 2 cols narrow mobile) */}
        <div className="dp-draw-grid" data-count={seatIds.length}>
          {displaySeatIds.map((pid) => {
            const pl = playerMap[pid];
            const isMe = !isTv && pid === selfId;
            const drawn = pouch.drawnIds.includes(pid);
            const revealedNum = pouch.revealedBalls?.[pid] ?? null;
            const shownNum =
              pouch.stage === 'REVEAL'
                ? revealedNum
                : isMe && drawn
                ? myBall
                : null;
            const isFirst = isSortedPhase && revealedNum === 1;

            return (
              <motion.div
                layout
                transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
                key={pid}
                className="dp-draw-card"
                data-self={isMe ? 'true' : undefined}
                data-first={isFirst ? 'true' : undefined}
              >
                <div className="dp-draw-card-head">
                  <span
                    className="dp-draw-dot"
                    style={{ background: colorByPid[pid] ?? '#a5a3b3' }}
                    aria-hidden="true"
                  />
                  <span className="dp-draw-name">{pl?.name ?? '玩家'}</span>
                </div>

                <div className="dp-draw-ball-slot">
                  {drawn ? (
                    <GoldNumberBall
                      label={shownNum !== null ? String(shownNum) : '?'}
                      size={isTv ? 'lg' : 'md'}
                      revealed={shownNum !== null}
                    />
                  ) : (
                    <span className="dp-draw-empty-circle" aria-label="尚未抽球" />
                  )}
                </div>

                {isFirst && (
                  <span className="dp-draw-first-token font-display" aria-label="先手">
                    先
                  </span>
                )}
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* Bottom Countdown Bar (visible strictly during PICKING, matching devilsplan.jaehan.blog) */}
      {pouch.stage === 'PICKING' && (
        <div className="dp-draw-timer-track" role="timer" aria-label="剩餘時間">
          <div className="dp-draw-timer-fill" style={{ width: `${timerPct}%` }} />
        </div>
      )}
    </div>
  );
};
