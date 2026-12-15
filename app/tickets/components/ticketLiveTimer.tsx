'use client';
import React from 'react';
import { Box, Chip, IconButton, Tooltip } from '@mui/material';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import PauseIcon from '@mui/icons-material/Pause';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import { useTicketTimer } from '../hooks/useTicketTimer';

interface TicketLiveTimerProps {
  status?: string;
  startDate?: string | Date | null;
  holdDate?: string | Date | null;
  onHold?: () => void;
  onResume?: () => void;
}

const normalizeStatus = (s: any): string =>
  String(s || '').trim().toUpperCase().replace(/[\s-]+/g, '_');

export const TicketLiveTimer: React.FC<TicketLiveTimerProps> = ({
  status,
  startDate,
  holdDate,
  onHold,
  onResume,
}) => {
  const normalized = normalizeStatus(status);
  const isHold = normalized === 'EN_HOLD';
  const isClosed = normalized === 'CERRADO';

  // El chip SIEMPRE representa el tiempo de ATENCIÓN:
  //  - en vivo si está activo
  //  - congelado en holdDate si está en hold
  const { formatted } = useTicketTimer({
    startDate,
    holdDate,
    isHold,
    enabled: !isClosed && !!startDate,
  });

  if (isClosed) return null;

  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
      {/* Tiempo de atención (vivo o congelado) */}
      <Chip
        icon={
          <AccessTimeIcon
            sx={{ fontSize: 18, color: isHold ? '#c3dbff' : '#475569' }}
          />
        }
        label={formatted}
        size="small"
        sx={{
          bgcolor: isHold ? '#c3dbff' : '#f1f5f9',
          color: isHold ? '#0a041f' : '#1e293b',
          border: `1px solid ${isHold ? '#61a7c8' : '#cbd5e1'}`,
          fontWeight: 700,
          fontFamily: 'monospace',
          fontSize: '0.85rem',
          letterSpacing: '0.5px',
          height: 32,
          '& .MuiChip-label': { px: 1.25 },
          // Solo pulsa si está en vivo; en hold queda estático (congelado)
          '@keyframes pulse': { '0%,100%': { opacity: 1 }, '50%': { opacity: 0.65 } },
          animation: !isHold ? 'pulse 2s ease-in-out infinite' : 'none',
        }}
      />

      {/* Botón pausa / reanudar */}
      {isHold ? (
        <Tooltip title="Reanudar ticket">
          <IconButton
            onClick={onResume}
            size="small"
            sx={{ width: 32, height: 32, bgcolor: '#2e7d32', color: '#fff', '&:hover': { bgcolor: '#1b5e20' } }}
          >
            <PlayArrowIcon sx={{ fontSize: 18 }} />
          </IconButton>
        </Tooltip>
      ) : (
        <Tooltip title="Pausar ticket (Hold)">
          <IconButton
            onClick={onHold}
            size="small"
            sx={{ width: 32, height: 32, bgcolor: '#f57c00', color: '#0a041f', '&:hover': { bgcolor: '#61a7c8' } }}
          >
            <PauseIcon sx={{ fontSize: 18 }} />
          </IconButton>
        </Tooltip>
      )}
    </Box>
  );
};