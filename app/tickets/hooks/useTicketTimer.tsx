'use client';
import { useEffect, useState, useCallback } from 'react';

interface UseTicketTimerProps {
  startDate?: string | Date | null;   // fechaAsignacionOpA o createdAt
  isHold?: boolean;
  holdDate?: string | Date | null;    // fecha en que entró en hold
  enabled?: boolean;
}

interface TimerResult {
  totalSeconds: number;
  totalMinutes: number;
  formatted: string;
  isRunning: boolean; // true = en vivo; false = congelado (hold)
}

/** 'Xd HH:MM:SS' (para header en vivo/congelado) */
export const formatDurationLive = (seconds: number): string => {
  if (!seconds || seconds < 0) return '00:00:00';
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const pad = (n: number) => n.toString().padStart(2, '0');
  const core = `${pad(h)}:${pad(m)}:${pad(s)}`;
  return d > 0 ? `${d}d ${core}` : core;
};

/** 'HH:MM:SS' (para tablas) */
export const formatSeconds = (seconds: number): string => {
  if (!seconds || seconds < 0) return '00:00:00';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
};

export const useTicketTimer = ({
  startDate,
  isHold = false,
  holdDate,
  enabled = true,
}: UseTicketTimerProps): TimerResult => {
  const [elapsed, setElapsed] = useState(0);

  const calculate = useCallback(() => {
    if (!startDate) return 0;
    const start = new Date(startDate).getTime();
    if (isNaN(start)) return 0;

    // 🔑 En HOLD: el conteo de ATENCIÓN se congela en holdDate.
    //    En vivo: corre hasta ahora.
    const end = isHold
      ? (holdDate ? new Date(holdDate).getTime() : start)
      : Date.now();

    return Math.max(0, Math.floor((end - start) / 1000));
  }, [startDate, holdDate, isHold]);

  useEffect(() => {
    if (!enabled) { setElapsed(0); return; }
    setElapsed(calculate());

    // 🔑 Solo hay intervalo cuando NO está en hold (en hold está congelado).
    if (isHold) return;

    const interval = setInterval(() => setElapsed(calculate()), 1000);
    return () => clearInterval(interval);
  }, [enabled, calculate, isHold]);

  return {
    totalSeconds: elapsed,
    totalMinutes: Math.floor(elapsed / 60),
    formatted: formatDurationLive(elapsed),
    isRunning: !isHold && !!startDate,
  };
};