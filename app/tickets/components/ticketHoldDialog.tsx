'use client';
import React from 'react';
import {
  Modal, Box, Typography, TextField, Button, Stack, Chip,
} from '@mui/material';
import PauseIcon from '@mui/icons-material/Pause';

interface TicketHoldDialogProps {
  open: boolean;
  caseNumber?: string;
  reason: string;
  loading?: boolean;
  onReasonChange: (reason: string) => void;
  onConfirm: () => void;
  onCancel: () => void;
}

const MAX_CHARS = 500;

export const TicketHoldDialog: React.FC<TicketHoldDialogProps> = ({
  open,
  caseNumber,
  reason,
  loading = false,
  onReasonChange,
  onConfirm,
  onCancel,
}) => {
  return (
    <Modal open={open} onClose={loading ? undefined : onCancel}>
      <Box
        sx={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          width: { xs: '92%', md: 560 },
          bgcolor: 'background.paper',
          borderRadius: '16px',
          boxShadow: '0 20px 60px rgba(0,0,0,0.25)',
          p: 3.5,
        }}
      >
        {/* Header */}
        <Stack direction="row" spacing={1.25} alignItems="center" sx={{ mb: 2 }}>
          <Box sx={{
            width: 36, height: 36, borderRadius: '10px',
            bgcolor: '#fff3e0', display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <PauseIcon sx={{ color: '#f57c00', fontSize: 20 }} />
          </Box>
          <Typography sx={{ fontWeight: 700, color: '#0f172a', fontSize: '1.1rem' }}>
            Pausar ticket{caseNumber ? ` — ${caseNumber}` : ''}
          </Typography>
        </Stack>

        {/* ✅ Descripción con chips: separamos texto y chips en un Box (no dentro de Typography) */}
        <Box sx={{
          color: '#475569', fontSize: '0.9rem', lineHeight: 1.8, mb: 2,
          display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 0.75,
        }}>
          <Typography component="span" sx={{ color: 'inherit', fontSize: 'inherit', lineHeight: 'inherit' }}>
            Al pausar, el tiempo en vivo se detiene y el estado del ticket cambia de
          </Typography>

          <Chip
            label="ACTIVO"
            size="small"
            sx={{
              bgcolor: '#f0fdf4', color: '#166534', border: '1px solid #bbf7d0',
              fontWeight: 700, fontSize: '0.72rem', height: 24,
            }}
          />

          <Typography component="span" sx={{ color: 'inherit', fontSize: 'inherit' }}>
            a
          </Typography>

          <Chip
            label="EN HOLD ⏸"
            size="small"
            sx={{
              bgcolor: '#c3dbff', color: '#0a041f', border: '1px solid #61a7c8',
              fontWeight: 700, fontSize: '0.72rem', height: 24,
            }}
          />

          <Typography component="span" sx={{ color: 'inherit', fontSize: 'inherit' }}>
            . Describe el motivo de la pausa:
          </Typography>
        </Box>

        {/* Textarea */}
        <TextField
          fullWidth
          multiline
          rows={4}
          placeholder="Ej: Esperando respuesta del proveedor / Mantenimiento programado..."
          value={reason}
          onChange={(e) => onReasonChange(e.target.value)}
          disabled={loading}
          inputProps={{ maxLength: MAX_CHARS }}
          sx={{
            mb: 0.5,
            '& .MuiOutlinedInput-root': {
              bgcolor: '#e9e9e9',
              '& fieldset': { borderColor: '#e2e8f0' },
              '&:hover fieldset': { borderColor: '#61a7c8' },
              '&.Mui-focused fieldset': { borderColor: '#61a7c8' },
            },
          }}
        />
        <Stack direction="row" justifyContent="space-between" sx={{ mb: 2.5 }}>
          <Typography sx={{ fontSize: '0.75rem', color: '#94a3b8' }}>Obligatorio</Typography>
          <Typography sx={{ fontSize: '0.75rem', color: reason.length >= MAX_CHARS ? '#61a7c8' : '#94a3b8' }}>
            {reason.length}/{MAX_CHARS}
          </Typography>
        </Stack>

        {/* Acciones */}
        <Stack direction="row" spacing={1.5} justifyContent="flex-end">
          <Button
            variant="text"
            onClick={onCancel}
            disabled={loading}
            sx={{ textTransform: 'none', fontWeight: 600, color: '#475569' }}
          >
            CANCELAR
          </Button>
          <Button
            variant="contained"
            onClick={onConfirm}
            disabled={!reason.trim() || loading}
            startIcon={<PauseIcon />}
            sx={{
              bgcolor: '#c3dbff',
              textTransform: 'none',
              fontWeight: 700,
              color: '#0a041f',
              borderRadius: '8px',
              px: 2.5,
              '&:hover': { bgcolor: '#61a7c8' },
              '&:disabled': { bgcolor: '#cbd5e1' },
            }}
          >
            {loading ? 'Pausando...' : 'PAUSAR TICKET'}
          </Button>
        </Stack>
      </Box>
    </Modal>
  );
};