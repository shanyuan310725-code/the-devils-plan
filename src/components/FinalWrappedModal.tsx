import React, { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Check, Crown, Download, RotateCcw, Share2, Sparkles, Swords } from 'lucide-react';
import type { ClientToServerMessage, ProjectedRoomView } from '../../shared/types.ts';
import { soundEngine } from '../audio/soundEngine.ts';
import { AvatarBubble, DpModal, PieceGem } from './DpUiKit.tsx';

interface FinalViewProps {
  room: ProjectedRoomView;
  isHostControl: boolean;
  send: (msg: ClientToServerMessage) => void;
}

export const FinalRankingAndWrapped: React.FC<FinalViewProps> = ({
  room,
  isHostControl,
  send,
}) => {
  const [wrappedUrl, setWrappedUrl] = useState<string | null>(null);
  const [shareCopied, setShareCopied] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const myRow =
    room.finalRankings.find((r) => r.playerId === room.selfId) ?? room.finalRankings[0];
  const myProfile = room.players.find((p) => p.id === myRow?.playerId);

  const shareTextRecap = async () => {
    soundEngine.play('click');
    const lines = [
      `【魔鬼的計謀 THE DEVIL'S PLAN】房號 ${room.roomCode} 終局戰報`,
      `賽制：${room.settings.format === 'QUICK_PLAY' ? '單局對戰' : '多日生存賽'}（${room.players.length} 人）`,
      '',
      ...room.finalRankings.slice(0, 6).map((r) => {
        const pl = room.players.find((p) => p.id === r.playerId);
        return `#${r.rank} ${pl?.name ?? '玩家'} — ◆ ${r.pieces} 皮斯（${r.titleLabel}）`;
      }),
    ];
    const summaryText = lines.join('\n');
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share({
          title: `魔鬼的計謀 — 房間 ${room.roomCode} 戰報`,
          text: summaryText,
        });
        return;
      }
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return;
    }
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(summaryText);
        setShareCopied(true);
        window.setTimeout(() => setShareCopied(false), 2200);
        return;
      }
    } catch {
      // Fallback below
    }
    try {
      const ta = document.createElement('textarea');
      ta.value = summaryText;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setShareCopied(true);
      window.setTimeout(() => setShareCopied(false), 2200);
    } catch {
      // Clipboard unavailable
    }
  };

  const generateWrappedImage = () => {
    if (!myRow || !myProfile) return;
    soundEngine.play('fanfare');
    const canvas = canvasRef.current ?? document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1920;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const grad = ctx.createLinearGradient(0, 0, 0, 1920);
    grad.addColorStop(0, '#13131e');
    grad.addColorStop(0.5, '#0b0b10');
    grad.addColorStop(1, '#08080c');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1080, 1920);

    // Subtle top violet-crimson theatre spotlight
    const glow = ctx.createRadialGradient(540, 220, 40, 540, 260, 620);
    glow.addColorStop(0, 'rgba(139, 92, 246, 0.22)');
    glow.addColorStop(0.55, 'rgba(214, 180, 106, 0.08)');
    glow.addColorStop(1, 'rgba(11, 11, 16, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 1080, 1000);

    ctx.strokeStyle = 'rgba(214, 180, 106, 0.34)';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(56, 56, 968, 1808);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.lineWidth = 1;
    ctx.strokeRect(72, 72, 936, 1776);

    ctx.fillStyle = '#a1a1b5';
    ctx.font = '600 28px "Cinzel", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText("THE DEVIL'S PLAN · FINAL RECAP", 540, 172);

    ctx.fillStyle = '#f5f5f7';
    ctx.font = '700 78px "Noto Serif TC", Georgia, serif';
    ctx.fillText('魔鬼的計謀', 540, 278);

    ctx.beginPath();
    ctx.arc(540, 560, 164, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(23, 23, 32, 0.85)';
    ctx.fill();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = '#d6b46a';
    ctx.stroke();

    ctx.fillStyle = '#f5f5f7';
    ctx.font = '800 128px "JetBrains Mono", monospace';
    ctx.fillText(`#${myRow.rank}`, 540, 604);

    ctx.fillStyle = '#f5f5f7';
    ctx.font = '700 66px "Noto Serif TC", sans-serif';
    ctx.fillText(myProfile.name, 540, 840);

    ctx.fillStyle = '#d6b46a';
    ctx.font = '600 40px "Noto Sans TC", sans-serif';
    ctx.fillText(`◆ ${myRow.titleLabel} ◆`, 540, 922);

    ctx.fillStyle = 'rgba(23, 23, 32, 0.92)';
    ctx.fillRect(126, 1020, 828, 470);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 2;
    ctx.strokeRect(126, 1020, 828, 470);

    const drawStat = (label: string, val: string, y: number) => {
      ctx.textAlign = 'left';
      ctx.fillStyle = '#a1a1b5';
      ctx.font = '500 36px "Noto Sans TC", sans-serif';
      ctx.fillText(label, 186, y);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#f5f5f7';
      ctx.font = '700 42px "JetBrains Mono", monospace';
      ctx.fillText(val, 894, y);
    };

    drawStat('最終持有皮斯', `◆ ${myRow.pieces}`, 1120);
    drawStat('主賽第 1 名次數', `${myProfile.mainWins} 次`, 1216);
    drawStat('監獄賽存活次數', `${myProfile.prisonSurvivals} 次`, 1312);
    drawStat(
      '秘密契約皮斯變動',
      `${myRow.contractPieceDelta >= 0 ? `+${myRow.contractPieceDelta}` : myRow.contractPieceDelta} 皮斯`,
      1408
    );

    ctx.textAlign = 'center';
    ctx.fillStyle = '#d6b46a';
    ctx.font = '600 34px "Noto Sans TC", sans-serif';
    ctx.fillText(`${room.settings.rewardLabel} · 順位 #${myRow.rank}`, 540, 1636);

    ctx.fillStyle = 'rgba(161, 161, 181, 0.5)';
    ctx.font = '500 26px "JetBrains Mono", monospace';
    ctx.fillText(`ROOM ${room.roomCode} · ${room.players.length} PLAYERS`, 540, 1756);

    setWrappedUrl(canvas.toDataURL('image/png'));
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="dp-stone-card"
      style={{
        padding: '26px 20px',
        display: 'flex',
        flexDirection: 'column',
        gap: 18,
      }}
    >
      <canvas ref={canvasRef} style={{ display: 'none' }} />

      <div style={{ textAlign: 'center' }}>
        <div
          style={{
            fontSize: '0.74rem',
            color: 'var(--text-muted)',
            letterSpacing: '0.14em',
            fontWeight: 600,
          }}
        >
          FINAL STANDINGS · {room.settings.rewardLabel}
        </div>
        <h2
          className="font-display"
          style={{
            margin: '8px 0 0',
            fontSize: 'clamp(1.5rem, 4.5vw, 1.95rem)',
            fontWeight: 700,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 10,
          }}
        >
          <Crown size={22} color="var(--gold-300)" />
          <span>最終排名</span>
        </h2>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {room.finalRankings.map((r, idx) => {
          const pl = room.players.find((p) => p.id === r.playerId);
          const isMe = r.playerId === room.selfId;
          return (
            <motion.div
              key={r.playerId}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.05 }}
              style={{
                padding: '11px 14px',
                borderRadius: 12,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                background:
                  r.rank === 1
                    ? 'rgba(214, 180, 106, 0.12)'
                    : isMe
                    ? 'rgba(139, 92, 246, 0.14)'
                    : 'rgba(255, 255, 255, 0.03)',
                border:
                  r.rank === 1
                    ? '1px solid rgba(214, 180, 106, 0.45)'
                    : isMe
                    ? '1px solid rgba(139, 92, 246, 0.4)'
                    : '1px solid rgba(255, 255, 255, 0.06)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                <span
                  className="font-mono"
                  style={{
                    width: 28,
                    fontSize: '1.02rem',
                    fontWeight: 800,
                    color: r.rank === 1 ? 'var(--gold-300)' : 'var(--text-muted)',
                    flexShrink: 0,
                  }}
                >
                  #{r.rank}
                </span>
                {pl && (
                  <AvatarBubble avatar={pl.avatar} name={pl.name} size={34} highlightGold={r.rank === 1} />
                )}
                <div style={{ minWidth: 0 }}>
                  <div
                    style={{
                      fontWeight: 700,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {pl?.name}
                  </div>
                  <div style={{ fontSize: '0.73rem', color: 'var(--gold-300)', marginTop: 1 }}>
                    {r.titleLabel}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
                <PieceGem count={r.pieces} large />
              </div>
            </motion.div>
          );
        })}
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(168px, 1fr))',
          gap: 10,
        }}
      >
        {isHostControl && (
          <button
            id="btn-host-rematch"
            type="button"
            className="btn-dp-gold"
            onClick={() => {
              soundEngine.play('lock');
              send({ type: 'HOST_REMATCH' });
            }}
          >
            <Swords size={16} />
            <span>原班人馬再戰一局</span>
          </button>
        )}
        <button type="button" className="btn-dp-primary" onClick={generateWrappedImage}>
          <Sparkles size={16} />
          <span>產生 9:16 個人戰報圖</span>
        </button>
        <button
          id="btn-share-recap"
          type="button"
          className="btn-dp-secondary"
          onClick={() => {
            void shareTextRecap();
          }}
        >
          {shareCopied ? <Check size={15} color="#4ade80" /> : <Share2 size={15} />}
          <span>{shareCopied ? '已複製戰報摘要' : '分享／複製戰報'}</span>
        </button>
        {isHostControl && (
          <button
            type="button"
            className="btn-dp-secondary"
            onClick={() => {
              soundEngine.play('click');
              send({ type: 'HOST_RESET_LOBBY' });
            }}
          >
            <RotateCcw size={15} />
            <span>返回大廳調整設定</span>
          </button>
        )}
      </div>

      <DpModal
        open={Boolean(wrappedUrl)}
        onClose={() => setWrappedUrl(null)}
        subtitle="9:16 SURVIVAL RECAP"
        title="終局個人戰報卡"
      >
        {wrappedUrl && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
            <img
              src={wrappedUrl}
              alt="9:16 終局戰報卡"
              style={{
                maxHeight: '62dvh',
                maxWidth: '100%',
                borderRadius: 12,
                border: '1px solid var(--border-stone)',
              }}
            />
            <a
              href={wrappedUrl}
              download={`devils-plan-${room.roomCode}.png`}
              className="btn-dp-primary"
              style={{ width: '100%', textDecoration: 'none' }}
            >
              <Download size={16} />
              <span>下載戰報圖片</span>
            </a>
          </div>
        )}
      </DpModal>
    </motion.div>
  );
};
