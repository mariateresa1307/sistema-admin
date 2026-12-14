'use client';
import React from 'react';
import {
  Modal, Box, Typography, TextField, Button, Stack,
} from '@mui/material';

interface HoldReasonDialogProps {
  open: boolean;
  reason: string;
  onReasonChange: (reason: string) => void;
  onConfirm: () => void;
  onCancel: () => void;
  loading?: boolean;
}

export const HoldReasonDialog: React.FC<HoldReasonDialogProps> = ({
  open,
  reason,
  onReasonChange,
  onConfirm,
  onCancel,
  loading = false,
}) => {
  return (
    <Modal open={open} onClose={onCancel}>
      <Box
        sx={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          width: { xs: '90%', md: 500 },
          bgcolor: 'background.paper',
          borderRadius: 3,
          boxShadow: 24,
          p: 4,
        }}
      >
        {/* Header */}
        <Typography variant="h6" sx={{ mb: 2, fontWeight: 700, color: '#080769' }}>
          ⏸️ Razón del Hold
        </Typography>
        <Typography variant="body2" sx={{ mb: 2, color: '#64748b' }}>
          Ingresa la justificación para pausar este ticket. Esta información quedará registrada en el historial.
        </Typography>

        {/* Campo de razón */}
        <TextField
          fullWidth
          multiline
          rows={4}
          placeholder="Ej: Esperando respuesta del proveedor..."
          value={reason}
          onChange={(e) => onReasonChange(e.target.value)}
          disabled={loading}
          sx={{ mb: 3 }}
          inputProps={{ maxLength: 500 }}
          helperText={`${reason.length}/500 caracteres`}
        />

        {/* Botones */}
        <Stack direction="row" spacing={1} justifyContent="flex-end">
          <Button
            variant="outlined"
            onClick={onCancel}
            disabled={loading}
            sx={{ textTransform: 'none' }}
          >
            Cancelar
          </Button>
          <Button
            variant="contained"
            onClick={onConfirm}
            disabled={!reason.trim() || loading}
            sx={{
              bgcolor: '#f57c00',
              textTransform: 'none',
              fontWeight: 600,
              '&:hover': { bgcolor: '#e65100' },
              '&:disabled': { bgcolor: '#cbd5e1' },
            }}
          >
            {loading ? 'Procesando...' : 'Confirmar Hold'}
          </Button>
        </Stack>
      </Box>
    </Modal>
  );
};