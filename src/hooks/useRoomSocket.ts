import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  ClientToServerMessage,
  EmoteEvent,
  ProjectedRoomView,
  ServerToClientMessage,
} from '../../shared/types.ts';
import { soundEngine } from '../audio/soundEngine.ts';

export interface StoredPlayerSession {
  playerId: string;
  name: string;
  avatar: string;
}

const BACKOFF_STEPS_MS = [900, 1600, 2800, 4500];

export function loadStoredSession(roomCode: string): StoredPlayerSession | null {
  try {
    const raw = localStorage.getItem(`tdp-session:${roomCode.toUpperCase()}`);
    if (!raw) return null;
    return JSON.parse(raw) as StoredPlayerSession;
  } catch {
    return null;
  }
}

export function saveStoredSession(roomCode: string, session: StoredPlayerSession): void {
  try {
    localStorage.setItem(`tdp-session:${roomCode.toUpperCase()}`, JSON.stringify(session));
  } catch {
    // Ignore storage quota errors
  }
}

function loadSpectatorName(roomCode: string): string | null {
  try {
    return sessionStorage.getItem(`tdp-spectator:${roomCode.toUpperCase()}`);
  } catch {
    return null;
  }
}

function saveSpectatorName(roomCode: string, name: string | null): void {
  try {
    const key = `tdp-spectator:${roomCode.toUpperCase()}`;
    if (name) {
      sessionStorage.setItem(key, name);
    } else {
      sessionStorage.removeItem(key);
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function useRoomSocket(roomCode: string, mode: 'PLAYER' | 'TV') {
  const [roomState, setRoomState] = useState<ProjectedRoomView | null>(null);
  const [connected, setConnected] = useState(false);
  const [reconnectAttempt, setReconnectAttempt] = useState(0);
  const [rttMs, setRttMs] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [standbyReason, setStandbyReason] = useState<string | null>(null);
  const [serverOffsetMs, setServerOffsetMs] = useState(0);
  const [liveEmotes, setLiveEmotes] = useState<EmoteEvent[]>([]);

  const wsRef = useRef<WebSocket | null>(null);
  const lastAnnouncementRef = useRef<string | null>(null);
  const lastPhaseRef = useRef<ProjectedRoomView['phase'] | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const pingTimerRef = useRef<number | null>(null);
  const standbyRef = useRef(false);
  const attemptRef = useRef(0);
  const connectRef = useRef<() => void>(() => {});

  const lastSentRef = useRef<{ sig: string; ts: number }>({ sig: '', ts: 0 });

  const send = useCallback((msg: ClientToServerMessage) => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;

    const isIdempotentTracked =
      msg.type === 'GAME_ACTION' ||
      msg.type === 'ADD_BOT' ||
      msg.type === 'HOST_NEXT_STEP' ||
      msg.type === 'HOST_FORCE_TIMEOUT' ||
      msg.type === 'TOGGLE_PHASE_READY' ||
      msg.type === 'HOST_TOGGLE_PAUSE' ||
      msg.type === 'CHANCE_BET' ||
      msg.type === 'CHANCE_PICK_CARD' ||
      msg.type === 'HOST_REMATCH';

    if (isIdempotentTracked) {
      const sig = JSON.stringify(msg);
      const now = Date.now();
      if (sig === lastSentRef.current.sig && now - lastSentRef.current.ts < 350) {
        return;
      }
      lastSentRef.current = { sig, ts: now };
      const payload: ClientToServerMessage = msg.reqId
        ? msg
        : { ...msg, reqId: crypto.randomUUID() };
      ws.send(JSON.stringify(payload));
      return;
    }

    ws.send(JSON.stringify(msg));
  }, []);

  const clearTimers = () => {
    if (reconnectTimerRef.current !== null) {
      window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    if (pingTimerRef.current !== null) {
      window.clearInterval(pingTimerRef.current);
      pingTimerRef.current = null;
    }
  };

  const connect = useCallback(() => {
    if (!roomCode) return;
    clearTimers();
    standbyRef.current = false;
    setStandbyReason(null);

    const existing = wsRef.current;
    if (existing && (existing.readyState === WebSocket.OPEN || existing.readyState === WebSocket.CONNECTING)) {
      try {
        existing.onclose = null;
        existing.close();
      } catch {
        // Ignore close errors
      }
    }

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${proto}//${window.location.host}/api/room/${roomCode.toUpperCase()}/ws`;
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      attemptRef.current = 0;
      setReconnectAttempt(0);
      setConnected(true);
      setErrorMsg(null);
      ws.send(JSON.stringify({ type: 'PING', clientTs: Date.now() }));

      if (mode === 'TV') {
        ws.send(JSON.stringify({ type: 'JOIN_TV' }));
      } else {
        const stored = loadStoredSession(roomCode);
        const specName = loadSpectatorName(roomCode);
        if (stored) {
          ws.send(
            JSON.stringify({
              type: 'JOIN_PLAYER',
              playerId: stored.playerId,
              name: stored.name,
              avatar: stored.avatar,
            })
          );
        } else if (specName) {
          ws.send(JSON.stringify({ type: 'JOIN_SPECTATOR', name: specName }));
        }
      }

      // Periodic lightweight heartbeat & clock-offset refresh (every 25s)
      pingTimerRef.current = window.setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'PING', clientTs: Date.now() }));
        }
      }, 25_000);
    };

    ws.onmessage = (ev) => {
      let msg: ServerToClientMessage;
      try {
        msg = JSON.parse(String(ev.data)) as ServerToClientMessage;
      } catch {
        return;
      }

      if (msg.type === 'PONG') {
        const rtt = Math.max(0, Date.now() - msg.clientTs);
        setRttMs(rtt);
        const estimatedServerNow = msg.serverTs + rtt / 2;
        setServerOffsetMs(estimatedServerNow - Date.now());
        return;
      }

      if (msg.type === 'ERROR') {
        setErrorMsg(msg.message);
        soundEngine.play('error');
        return;
      }

      if (msg.type === 'STANDBY_LOCKED') {
        standbyRef.current = true;
        clearTimers();
        setStandbyReason(msg.reason);
        ws.close();
        return;
      }

      if (msg.type === 'EMOTE_BROADCAST') {
        setLiveEmotes((prev) => [...prev.slice(-8), msg.event]);
        return;
      }

      if (msg.type === 'STATE_SYNC') {
        setRoomState(msg.state);
        if (msg.state.selfId) {
          saveSpectatorName(roomCode, null);
          const me = msg.state.players.find((p) => p.id === msg.state.selfId);
          if (me) {
            saveStoredSession(roomCode, {
              playerId: me.id,
              name: me.name,
              avatar: me.avatar,
            });
          }
        }
        const prevPhase = lastPhaseRef.current;
        if (prevPhase !== msg.state.phase) {
          lastPhaseRef.current = msg.state.phase;
          if (msg.state.phase === 'MATCH_PLAY' || msg.state.phase === 'LOBBY') {
            soundEngine.stopSpeaking();
          }
        }
        // Speak new announcements on TV or in All-Mobile mode (never re-speak after entering active gameplay)
        if (
          msg.state.phase !== 'MATCH_PLAY' &&
          msg.state.announcement &&
          msg.state.announcement !== lastAnnouncementRef.current
        ) {
          lastAnnouncementRef.current = msg.state.announcement;
          if (
            mode === 'TV' ||
            (msg.state.settings.displayMode === 'ALL_MOBILE' &&
              msg.state.selfId === msg.state.hostId)
          ) {
            soundEngine.announce(msg.state.announcement);
          }
        }
      }
    };

    ws.onclose = () => {
      if (pingTimerRef.current !== null) {
        window.clearInterval(pingTimerRef.current);
        pingTimerRef.current = null;
      }
      setConnected(false);
      if (!standbyRef.current) {
        const nextAttempt = attemptRef.current + 1;
        attemptRef.current = nextAttempt;
        setReconnectAttempt(nextAttempt);
        const delayMs =
          BACKOFF_STEPS_MS[Math.min(nextAttempt - 1, BACKOFF_STEPS_MS.length - 1)];
        reconnectTimerRef.current = window.setTimeout(() => {
          connectRef.current();
        }, delayMs);
      }
    };
  }, [roomCode, mode]);

  useEffect(() => {
    connectRef.current = connect;
  }, [connect]);

  useEffect(() => {
    connect();

    // Instant mobile wake-up & network recovery listener
    const handleWakeOrOnline = () => {
      if (standbyRef.current) return;
      if (document.visibilityState && document.visibilityState !== 'visible') return;
      const ws = wsRef.current;
      if (!ws || ws.readyState === WebSocket.CLOSED || ws.readyState === WebSocket.CLOSING) {
        attemptRef.current = 0;
        connectRef.current();
      } else if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'PING', clientTs: Date.now() }));
      }
    };

    window.addEventListener('online', handleWakeOrOnline);
    document.addEventListener('visibilitychange', handleWakeOrOnline);

    return () => {
      window.removeEventListener('online', handleWakeOrOnline);
      document.removeEventListener('visibilitychange', handleWakeOrOnline);
      clearTimers();
      standbyRef.current = true;
      wsRef.current?.close();
    };
  }, [connect]);

  const joinAsPlayer = useCallback(
    (name: string, avatar: string) => {
      const stored = loadStoredSession(roomCode);
      const pid = stored?.playerId ?? crypto.randomUUID();
      saveSpectatorName(roomCode, null);
      saveStoredSession(roomCode, { playerId: pid, name, avatar });
      soundEngine.play('join');
      void soundEngine.requestWakeLock();
      send({
        type: 'JOIN_PLAYER',
        playerId: pid,
        name,
        avatar,
      });
    },
    [roomCode, send]
  );

  const joinAsSpectator = useCallback(
    (name: string) => {
      const clean = name.trim().slice(0, 10) || '觀戰觀眾';
      saveSpectatorName(roomCode, clean);
      soundEngine.play('join');
      void soundEngine.requestWakeLock();
      setErrorMsg(null);
      send({
        type: 'JOIN_SPECTATOR',
        name: clean,
      });
    },
    [roomCode, send]
  );

  const reconnectNow = useCallback(() => {
    attemptRef.current = 0;
    setReconnectAttempt(0);
    connectRef.current();
  }, []);

  return {
    roomState,
    connected,
    reconnectAttempt,
    rttMs,
    errorMsg,
    standbyReason,
    serverOffsetMs,
    liveEmotes,
    send,
    joinAsPlayer,
    joinAsSpectator,
    takeoverSession: reconnectNow,
    reconnectNow,
  };
}
