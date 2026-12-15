'use client';
import React from 'react';
import { Box, Button, Stack } from '@mui/material';
import SaveIcon from '@mui/icons-material/Save';
import ReplayIcon from '@mui/icons-material/Replay';
import CloseIcon from '@mui/icons-material/Close';
import ExitToAppIcon from '@mui/icons-material/ExitToApp';
import PauseIcon from '@mui/icons-material/Pause';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';

const corporateFont = 'Calibri, Arial, sans-serif';

interface TicketActionsProps {
  activeStep: number;
  totalSteps: number;
  isStep0Complete: boolean;
  onBack: () => void;
  onNext: () => void;
  onClose: () => void;
  onSave: () => void;
  onCloseTicket?: () => void;
  onReopenTicket?: () => void;
  onHoldTicket?: () => void;
  onResumeTicket?: () => void;
  isEditMode?: boolean;
  ticketStatus?: string;
  isAdmin?: boolean;
}

export const TicketActions = ({
  activeStep,
  totalSteps,
  isStep0Complete,
  onBack,
  onNext,
  onClose,
  onSave,
  onCloseTicket,
  onReopenTicket,
  onHoldTicket,
  onResumeTicket,
  isEditMode = false,
  ticketStatus = '',
  isAdmin = false,
}: TicketActionsProps) => {
  const isLastStep = activeStep === totalSteps - 1;

  // ✅ Normalización robusta: mayúsculas + espacios/underscores unificados
  const normalizedStatus = (ticketStatus || '')
    .toString()
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '_'); // 'EN HOLD' → 'EN_HOLD', 'en_hold' → 'EN_HOLD'

  const isClosed = normalizedStatus === 'CERRADO';
  const isHold = normalizedStatus === 'EN_HOLD' || normalizedStatus === 'HOLD';
  const isActivo = normalizedStatus === 'ACTIVO';

  return (
    <Box
      sx={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        mt: 4,
        pt: 3,
        borderTop: '1px solid #e0e0e0',
      }}
    >
      {/* Botones de la izquierda */}
      <Box sx={{ display: 'flex', gap: 1 }}>
        {activeStep > 0 && (
          <Button
            variant="outlined"
            onClick={onBack}
            sx={{
              borderRadius: '8px',
              textTransform: 'none',
              fontWeight: 600,
              fontFamily: corporateFont,
              color: '#121227',
              borderColor: '#cbd5e1',
              '&:hover': { borderColor: '#121227', bgcolor: 'rgba(18, 18, 39, 0.04)' },
              '&:disabled': { borderColor: '#e0e0e0', color: '#9e9e9e' }
            }}
          >
            Anterior
          </Button>
        )}
        <Button
          variant="outlined"
          color="error"
          onClick={onClose}
          sx={{
            borderRadius: '8px',
            textTransform: 'none',
            fontWeight: 600,
            fontFamily: corporateFont,
          }}
        >
          Cancelar
        </Button>
      </Box>

      {/* Botones de la derecha */}
      <Box sx={{ display: 'flex', gap: 2, alignItems: 'center' }}>
        <Stack direction="row" spacing={1}>

          {/* ✅ Botón HOLD: SOLO si está en estado ACTIVO */}
          {isEditMode && isActivo && !isClosed && (
            <Button
              variant="contained"
              onClick={onHoldTicket}
              startIcon={<PauseIcon />}
              sx={{
                bgcolor: '#009bf5',
                borderRadius: '8px',
                textTransform: 'none',
                fontWeight: 600,
                '&:hover': { bgcolor: '#0072f5' },
              }}
            >
              Hold
            </Button>
          )}

          {/* ✅ Botón REANUDAR: SOLO si está en estado EN HOLD */}
          {isEditMode && isHold && (
            <Button
              variant="contained"
              onClick={onResumeTicket}
              startIcon={<PlayArrowIcon />}
              sx={{
                bgcolor: '#2e7d32',
                borderRadius: '8px',
                textTransform: 'none',
                fontWeight: 600,
                '&:hover': { bgcolor: '#1b5e20' },
              }}
            >
              Reanudar
            </Button>
          )}

          {/* CASO 1: Último paso (Paso 2) */}
          {isLastStep ? (
            <>
              {/* Botón Activar (Solo si está CERRADO y es Admin) */}
              {isEditMode && onReopenTicket && isClosed && isAdmin && (
                <Button
                  variant="contained"
                  onClick={onReopenTicket}
                  startIcon={<ReplayIcon />}
                  sx={{
                    bgcolor: '#6BB1E2',
                    color: '#FFFFFF',
                    '&:hover': { bgcolor: '#0288d1' },
                    borderRadius: '8px',
                    textTransform: 'none',
                    fontWeight: 700,
                    fontFamily: corporateFont,
                    px: 3,
                  }}
                >
                  Activar Ticket
                </Button>
              )}

              {/* Botón Cerrar (Solo si está ACTIVO, EN_GESTION o EN_HOLD) */}
              {isEditMode && onCloseTicket && !isClosed && (
                normalizedStatus === 'ACTIVO' ||
                normalizedStatus === 'EN_GESTION' ||
                normalizedStatus === 'EN_HOLD'
              ) && (
                <Button
                  variant="contained"
                  onClick={onCloseTicket}
                  startIcon={<CloseIcon />}
                  sx={{
                    bgcolor: '#BE2915',
                    color: '#FFFFFF',
                    '&:hover': { bgcolor: '#9A2111' },
                    borderRadius: '8px',
                    textTransform: 'none',
                    fontWeight: 700,
                    fontFamily: corporateFont,
                    px: 3,
                  }}
                >
                  Cerrar Ticket
                </Button>
              )}

              {/* Botón Guardar (si no está cerrado) */}
              {!isClosed && (
                <Button
                  variant="contained"
                  onClick={onSave}
                  startIcon={<SaveIcon />}
                  sx={{
                    bgcolor: '#121227',
                    color: '#FFFFFF',
                    '&:hover': { bgcolor: '#0a0a1a' },
                    borderRadius: '8px',
                    textTransform: 'none',
                    fontWeight: 700,
                    fontFamily: corporateFont,
                    px: 3,
                  }}
                >
                  Guardar
                </Button>
              )}

              {/* Botón Salir: SOLO si está cerrado */}
              {isClosed && (
                <Button
                  variant="outlined"
                  onClick={onClose}
                  startIcon={<ExitToAppIcon />}
                  sx={{
                    bgcolor: 'transparent',
                    color: '#121227',
                    border: '2px solid #121227',
                    '&:hover': { bgcolor: '#121227', color: '#FFFFFF' },
                    borderRadius: '8px',
                    textTransform: 'none',
                    fontWeight: 700,
                    fontFamily: corporateFont,
                    px: 3,
                  }}
                >
                  Salir
                </Button>
              )}
            </>
          ) : (
            /* CASO 2: Paso 1 (Mostrar solo "Siguiente") */
            <Button
              variant="contained"
              onClick={onNext}
              disabled={!isStep0Complete}
              sx={{
                bgcolor: '#121227',
                color: '#FFFFFF',
                '&:hover': { bgcolor: '#0a0a1a' },
                '&:disabled': { bgcolor: '#9e9e9e', color: '#ffffff' },
                borderRadius: '8px',
                textTransform: 'none',
                fontWeight: 700,
                fontFamily: corporateFont,
                px: 3,
              }}
            >
              Siguiente
            </Button>
          )}
        </Stack>
      </Box>
    </Box>
  );
};