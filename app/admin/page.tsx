'use client';
import React, { useState, useEffect, useCallback } from 'react';
import {
  Box, Typography, Card, CardContent, CardActionArea,
  Grid, CircularProgress, Chip,
} from '@mui/material';
import {
  Edit as EditIcon, Delete as DeleteIcon, Person as PersonIcon,
  CalendarToday as CalendarIcon,
} from '@mui/icons-material';
import AuditFilters from './auditFilters';
import { ContainerBox } from '../components/containerBox';
import { getAuditStats } from '@/lib/api';
import { AuditStats } from '@/lib/types/audit';
import { alpha } from '@mui/material/styles';

interface CardConfig {
  id: string;
  title: string;
  description: string;
  icon: React.ReactElement<{ sx?: any }>;
  statKey: keyof AuditStats;
  actionFilter?: string;
  color: string;
  chipBg: string;
}

const cardsConfig: CardConfig[] = [
  {
    id: 'ediciones',
    title: 'Ediciones',
    description: 'Registros actualizados',
    icon: <EditIcon />,
    statKey: 'ediciones',
    actionFilter: 'UPDATE',
    color: '#7c3aed',
    chipBg: '#ede9fe',
  },
  {
    id: 'eliminados',
    title: 'Eliminados',
    description: 'Registros borrados',
    icon: <DeleteIcon />,
    statKey: 'eliminados',
    actionFilter: 'DELETE',
    color: '#ef4444',
    chipBg: '#fee2e2',
  },
  {
    id: 'usuarios',
    title: 'Usuarios Activos',
    description: 'Sesiones iniciadas',
    icon: <PersonIcon />,
    statKey: 'usuarios',
    actionFilter: 'LOGIN',
    color: '#10b981',
    chipBg: '#d1fae5',
  },
  {
    id: 'historial',
    title: 'Acciones del Día',
    description: 'Registros hoy',
    icon: <CalendarIcon />,
    statKey: 'historial',
    color: '#3b82f6',
    chipBg: '#dbeafe',
  },
];

export default function AdminPage() {
  const [selectedCard, setSelectedCard] = useState<string | null>(null);
  const [stats, setStats] = useState<AuditStats | null>(null);
  const [loading, setLoading] = useState(true);

  const loadStats = useCallback(async () => {
    try {
      setLoading(true);
      const response = await getAuditStats();
      setStats(response.data);
    } catch (error) {
      console.error('Error loading stats:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  const handleCardClick = useCallback((id: string) => {
    setSelectedCard((prev) => (prev === id ? null : id));
    const card = cardsConfig.find((c) => c.id === id);
    if (card?.actionFilter) {
      window.dispatchEvent(new CustomEvent('audit-filter-action', {
        detail: { action: card.actionFilter },
      }));
    } else if (id === 'historial') {
      window.dispatchEvent(new CustomEvent('audit-filter-action', {
        detail: { action: null },
      }));
    }
  }, []);

  return (
    <ContainerBox title="Panel de Auditoría" subtitle="Resumen de actividad del sistema">
      <Grid container spacing={2.5} sx={{ mb: 4 }}>
        {cardsConfig.map((card) => {
          const isSelected = selectedCard === card.id;
          const count = stats?.[card.statKey] ?? 0;

          return (
            <Grid key={card.id} size={{ xs: 12, sm: 6, md: 3 }}>
              <Card
                elevation={0}
                sx={{
                  width: '100%',
                  p: '24px',
                  borderRadius: '18px',
                  bgcolor: '#ffffff',
                  border: `1px solid ${alpha(card.color, 0.15)}`,
                  position: 'relative',
                  overflow: 'hidden',
                  transition: 'all 0.3s ease',
                  cursor: 'pointer',
                  '&:hover': {
                    boxShadow: `0 12px 24px -8px ${alpha(card.color, 0.3)}`,
                    borderColor: alpha(card.color, 0.4),
                  },
                }}
              >
                {/* Acento circular sutil */}
                <Box
                  sx={{
                    position: 'absolute',
                    top: -20,
                    right: -20,
                    width: 80,
                    height: 80,
                    borderRadius: '50%',
                    bgcolor: alpha(card.color, 0.06),
                    transition: '0.3s',
                  }}
                />

                <CardActionArea
                  onClick={() => handleCardClick(card.id)}
                  title={card.description}
                  sx={{ height: '100%', p: 0 }}
                >
                  <CardContent sx={{ p: 0 }}>
                    {/* Fila superior: chip (texto GRIS) + icono (con fondo CUADRADO pastel) */}
                    <Box
                      sx={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        mb: 3,
                      }}
                    >
                      <Chip
                        label={card.title}
                        size="small"
                        sx={{
                          bgcolor: card.chipBg,
                          color: '#475569', // ✅ CAMBIO 1: texto gris, no color fuerte
                          fontWeight: 700,
                          fontSize: '0.78rem',
                          height: '28px',
                          borderRadius: '9999px',
                          px: 0.5,
                          '& .MuiChip-label': { px: 1.5 },
                        }}
                      />
                      {/* ✅ CAMBIO 2: icono dentro de cuadrado redondeado con fondo pastel */}
                      <Box
                        sx={{
                          width: 40,
                          height: 40,
                          borderRadius: '10px',
                          bgcolor: card.chipBg,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: card.color,
                          flexShrink: 0,
                        }}
                      >
                        {React.cloneElement(card.icon, { sx: { fontSize: '1.2rem' } })}
                      </Box>
                    </Box>

                    {/* Fila inferior: número + sufijo */}
                    <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1 }}>
                      {loading ? (
                        <CircularProgress size={30} sx={{ color: card.color }} />
                      ) : (
                        <>
                          <Typography
                            variant="h4"
                            sx={{
                              fontWeight: 800,
                              color: '#0f172a',
                              letterSpacing: '-0.02em',
                              lineHeight: 1,
                            }}
                          >
                            {count.toLocaleString('es-VE')}
                          </Typography>
                          <Typography
                            variant="body2"
                            sx={{
                              color: '#8fa6c7',
                              fontWeight: 500,
                              fontSize: '0.9rem',
                            }}
                          >
                            casos
                          </Typography>
                        </>
                      )}
                    </Box>
                  </CardContent>
                </CardActionArea>
              </Card>
            </Grid>
          );
        })}
      </Grid>

      <AuditFilters />
    </ContainerBox>
  );
}