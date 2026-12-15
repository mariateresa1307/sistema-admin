'use client';
import React from 'react';
import { Chip } from '@mui/material';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import PauseCircleIcon from '@mui/icons-material/PauseCircle';

interface TicketTimerProps {
  formatted: string;
  isHold: boolean;
  isRunning: boolean;
}

export const TicketTimer: React.FC<TicketTimerProps> = ({ formatted, isHold, isRunning }) => {
  if (!isRunning && !isHold) return null;

  const config = isHold
    ? {
        icon: <PauseCircleIcon sx={{ fontSize: 16 }} />,
        label: `En Hold: ${formatted}`,
        bgcolor: '#fff3e0',
        color: '#e65100',
        border: '#ffcc80',
      }
    : {
        icon: <AccessTimeIcon sx={{ fontSize: 16 }} />,
        label: `Tiempo: ${formatted}`,
        bgcolor: '#e3f2fd',
        color: '#1565c0',
        border: '#90caf9',
      };

  return (
    <Chip
      icon={config.icon}
      label={config.label}
      size="small"
      sx={{
        bgcolor: config.bgcolor,
        color: config.color,
        border: `1px solid ${config.border}`,
        fontWeight: 700,
        fontSize: '0.78rem',
        fontFamily: 'monospace',
        letterSpacing: '0.5px',
        height: '28px',
        '& .MuiChip-label': { px: 1.2 },
        '@keyframes pulse': { '0%,100%': { opacity: 1 }, '50%': { opacity: 0.65 } },
        animation: isRunning && !isHold ? 'pulse 2s ease-in-out infinite' : 'none',
      }}
    />
  );
};