'use client';
import { useMemo, useState } from 'react';
import {
  Modal, Paper, Box, Typography, Tabs, Tab, IconButton,
  Chip, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, Button, alpha, Tooltip
} from '@mui/material';
import {
  People, Close, Category, ConfirmationNumber,
  CalendarToday, AccessTime, Download as DownloadIcon,
  HelpOutline, Email, Phone, Message, LocationOn,
} from '@mui/icons-material';
import { exportGrupoCTickets } from '../components/exportGrupoCTicketsOp';

// ==========================================
// TIPOS
// ==========================================
export interface TicketDetalle {
  caseNumber: string;
  tipoIncidencia: string;
  networkCategory: string;
  tipoCliente: string;
  status: string;
  escaladoPor: string;
  tiempoAsignadoOperador: number;
  tiempoTotalAsignado: number;
  historialAsignaciones: Array<{
    operador: string;
    desde: string;
    hasta: string;
    duracion: number;
    duracionFormateada: string;
  }>;
  horaInicioFalla: string;
  horaCierre: string;
  duracion: string;
  operadorResponsable: string;
  operadorAsignado: string;
  operadorCierre: string;
  turno: string;
}

interface ModalDetailReportProps {
  open: boolean;
  onClose: () => void;
  operatorName: string | null;
  ticketsDetalle: TicketDetalle[];
}

// ==========================================
// HELPERS
// ==========================================
const formatFecha = (fecha: string | Date): string => {
  if (!fecha) return '-';
  try {
    const d = new Date(fecha);
    if (isNaN(d.getTime())) return String(fecha);
    return d.toLocaleString('es-VE', {
      day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit',
    });
  } catch {
    return String(fecha);
  }
};

const getEstadoColor = (status: string) => {
  const s = (status || '').toUpperCase();
  if (s === 'EN GESTIÓN' || s === 'EN GESTION') return { bgcolor: '#fffbeb', color: '#92400e' };
  if (s === 'CERRADO') return { bgcolor: '#fef2f2', color: '#991b1b' };
  return { bgcolor: '#f0fdf4', color: '#166534' };
};

const MEDIOS_COLORES: Record<string, string> = {
  TELEFONO: '#1976d2', LLAMADA: '#1976d2', EMAIL: '#7b1fa2', CORREO: '#7b1fa2',
  WHATSAPP: '#25D366', CHAT: '#0288d1', PRESENCIAL: '#ef6c00', EN_PERSONA: '#ef6c00',
  TICKET: '#c62828', ZOHO: '#0288d1', GESTORES: '#5e35b1', SISTEMA: '#64748b', OTRO: '#94a3b8',
};
const getMedioColor = (medio: string): string =>
  MEDIOS_COLORES[(medio || '').toUpperCase().trim()] || MEDIOS_COLORES.OTRO;

const getMedioIcon = (medio: string) => {
  const key = (medio || '').toUpperCase().trim();
  if (key === 'TELEFONO' || key === 'LLAMADA') return <Phone sx={{ fontSize: 13 }} />;
  if (key === 'EMAIL' || key === 'CORREO') return <Email sx={{ fontSize: 13 }} />;
  if (key === 'WHATSAPP' || key === 'CHAT') return <Message sx={{ fontSize: 13 }} />;
  if (key === 'PRESENCIAL' || key === 'EN_PERSONA') return <LocationOn sx={{ fontSize: 13 }} />;
  return <HelpOutline sx={{ fontSize: 13 }} />;
};
const formatMinutos = (minutos: number): string => {
  if (!minutos || minutos === 0) return '0m';
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
};

// ==========================================
// COMPONENTE
// ==========================================
export const ModalDetailReport = ({ open, onClose, operatorName, ticketsDetalle }: ModalDetailReportProps) => {
  const [ticketTab, setTicketTab] = useState(0);

  const norm = (s: string | undefined | null): string =>
    (s || '').toString().trim().toUpperCase();

  const operatorTickets = useMemo(() => {
    if (!operatorName) return [];
    const target = norm(operatorName);
    return ticketsDetalle.filter((t) =>
      norm(t.operadorResponsable) === target ||
      norm(t.operadorAsignado) === target ||
      norm(t.operadorCierre) === target
    );
  }, [operatorName, ticketsDetalle]);

  const ticketsResponsable = useMemo(() => {
    const target = norm(operatorName);
    return operatorTickets.filter(t => norm(t.operadorResponsable) === target);
  }, [operatorTickets, operatorName]);

  const ticketsAsignados = useMemo(() => {
    const target = norm(operatorName);
    return operatorTickets.filter(t =>
      norm(t.operadorAsignado) === target &&
      norm(t.operadorResponsable) !== target
    );
  }, [operatorTickets, operatorName]);

  const ticketsCerrados = useMemo(() => {
    const target = norm(operatorName);
    return operatorTickets.filter(t => norm(t.operadorCierre) === target);
  }, [operatorTickets, operatorName]);

  // ✅ Exportación delegada al módulo separado
  const handleExport = async () => {
    await exportGrupoCTickets(operatorName, ticketsResponsable, ticketsAsignados, ticketsCerrados);
  };

  // ==========================================
  // RENDER DE TABLA
  // ==========================================
  const renderTable = (
    tickets: TicketDetalle[],
    colorIcono: string,
    mostrarCierre = false,
    emptyMsg = 'Sin tickets'
  ) => {
    if (tickets.length === 0) {
      return (
        <Box sx={{ p: 6, textAlign: 'center' }}>
          <Category sx={{ fontSize: 64, color: '#cbd5e1', mb: 2 }} />
          <Typography color="text.secondary">{emptyMsg}</Typography>
        </Box>
      );
    }

    return (
      <TableContainer sx={{ maxHeight: 500 }}>
        <Table size="small" stickyHeader>
          <TableHead>
            <TableRow>
              <TableCell sx={{ bgcolor: '#f1f5f9', fontWeight: 700, minWidth: 120 }}>Caso</TableCell>
              <TableCell sx={{ bgcolor: '#f1f5f9', fontWeight: 700 }}>Tipo / Cliente</TableCell>
              <TableCell sx={{ bgcolor: '#f1f5f9', fontWeight: 700, minWidth: 100 }}>Estado</TableCell>
              <TableCell sx={{ bgcolor: '#f1f5f9', fontWeight: 700, minWidth: 110 }}>Escalado</TableCell>
              <TableCell sx={{ bgcolor: '#f1f5f9', fontWeight: 700, minWidth: 100 }}>Tiempo Asig.</TableCell>
              <TableCell sx={{ bgcolor: '#f1f5f9', fontWeight: 700, minWidth: 150 }}>Inicio</TableCell>
              {mostrarCierre && (
                <TableCell sx={{ bgcolor: '#f1f5f9', fontWeight: 700, minWidth: 150 }}>Cierre</TableCell>
              )}
              <TableCell sx={{ bgcolor: '#f1f5f9', fontWeight: 700, minWidth: 90 }}>Duración</TableCell>
              <TableCell sx={{ bgcolor: '#f1f5f9', fontWeight: 700, minWidth: 120 }}>Turno</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {tickets.map((ticket, i) => {
              const estado = getEstadoColor(ticket.status);
              return (
                <TableRow key={i} sx={{ '&:hover': { bgcolor: '#f8fafc' } }}>
                  <TableCell>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <ConfirmationNumber sx={{ fontSize: 16, color: colorIcono }} />
                      <Typography sx={{ fontWeight: 700, fontSize: '0.85rem', color: '#0f172a' }}>
                        {ticket.caseNumber}
                      </Typography>
                    </Box>
                  </TableCell>
                  <TableCell>
                    <Typography sx={{ fontSize: '0.8rem', color: '#334155', fontWeight: 500 }}>
                      {ticket.tipoIncidencia || 'Sin tipo'}
                    </Typography>
                    <Typography sx={{ fontSize: '0.7rem', color: '#94a3b8' }}>
                      {ticket.tipoCliente || '-'}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={ticket.status}
                      size="small"
                      sx={{
                        bgcolor: estado.bgcolor, color: estado.color,
                        fontWeight: 700, fontSize: '0.7rem', height: 22,
                      }}
                    />
                  </TableCell>
                  <TableCell>
                    {ticket.escaladoPor ? (
                      <Chip
                        icon={getMedioIcon(ticket.escaladoPor)}
                        label={ticket.escaladoPor.toUpperCase()}
                        size="small"
                        sx={{
                          bgcolor: alpha(getMedioColor(ticket.escaladoPor), 0.12),
                          color: getMedioColor(ticket.escaladoPor),
                          fontWeight: 700,
                          fontSize: '0.65rem',
                          height: 22,
                          '& .MuiChip-icon': { color: getMedioColor(ticket.escaladoPor), fontSize: 14 },
                        }}
                      />
                    ) : (
                      <Typography sx={{ fontSize: '0.7rem', color: '#cbd5e1' }}>—</Typography>
                    )}
                  </TableCell>
                  {/* ✅ COLUMNA: Tiempo Asignado con tooltip de historial */}
                  <TableCell>
                    <Tooltip
                      title={
                        <Box sx={{ p: 1 }}>
                          <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>
                            Historial de Asignaciones:
                          </Typography>
                          {ticket.historialAsignaciones?.length > 0 ? (
                            ticket.historialAsignaciones.map((h, idx) => (
                              <Typography key={idx} variant="caption" sx={{ display: 'block', fontSize: '0.7rem' }}>
                                • {h.operador}: {h.duracionFormateada}
                              </Typography>
                            ))
                          ) : (
                            <Typography variant="caption" sx={{ fontSize: '0.7rem' }}>
                              Sin historial
                            </Typography>
                          )}
                          <Typography variant="caption" sx={{ display: 'block', mt: 0.5, fontWeight: 700 }}>
                            Total: {formatMinutos(ticket.tiempoTotalAsignado)}
                          </Typography>
                        </Box>
                      }
                      arrow
                    >
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, cursor: 'help' }}>
                        <Typography sx={{ fontSize: '0.75rem', color: '#475569', fontWeight: 600 }}>
                          {formatMinutos(ticket.tiempoAsignadoOperador)}
                        </Typography>
                        {ticket.historialAsignaciones?.length > 1 && (
                          <Typography sx={{ fontSize: '0.6rem', color: '#94a3b8' }}>
                            ({ticket.historialAsignaciones.length} ops)
                          </Typography>
                        )}
                      </Box>
                    </Tooltip>
                  </TableCell>
                  <TableCell>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                      <CalendarToday sx={{ fontSize: 14, color: '#64748b' }} />
                      <Typography sx={{ fontSize: '0.75rem', color: '#475569' }}>
                        {formatFecha(ticket.horaInicioFalla)}
                      </Typography>
                    </Box>
                  </TableCell>
                  {mostrarCierre && (
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                        <AccessTime sx={{ fontSize: 14, color: '#2e7d32' }} />
                        <Typography sx={{ fontSize: '0.75rem', color: '#2e7d32', fontWeight: 600 }}>
                          {formatFecha(ticket.horaCierre)}
                        </Typography>
                      </Box>
                    </TableCell>
                  )}
                  <TableCell>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                      <AccessTime sx={{ fontSize: 14, color: '#64748b' }} />
                      <Typography sx={{ fontSize: '0.75rem', color: '#475569', fontWeight: 600 }}>
                        {ticket.duracion}
                      </Typography>
                    </Box>
                  </TableCell>
                  <TableCell>
                    <Typography sx={{ fontSize: '0.7rem', color: '#64748b' }}>{ticket.turno}</Typography>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableContainer>
    );
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', p: 2 }}
    >
      <Paper
        sx={{
          maxWidth: 1000,
          width: '100%',
          maxHeight: '90vh',
          borderRadius: 3,
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {/* Header */}
        <Box sx={{ p: 3, bgcolor: '#080769', color: '#fff', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Box sx={{ p: 1, borderRadius: 2, bgcolor: 'rgba(255,255,255,0.15)', display: 'flex' }}>
              <People sx={{ fontSize: '1.5rem' }} />
            </Box>
            <Box>
              <Typography variant="h6" sx={{ fontWeight: 700, lineHeight: 1.2 }}>
                {operatorName}
              </Typography>
              <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.7)' }}>
                {ticketsResponsable.length + ticketsAsignados.length} tickets en total
              </Typography>
            </Box>
          </Box>

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Button
              variant="contained"
              startIcon={<DownloadIcon />}
              onClick={handleExport}
              disabled={operatorTickets.length === 0}
              sx={{
                bgcolor: '#2e7d32',
                color: '#fff',
                textTransform: 'none',
                fontWeight: 600,
                '&:hover': { bgcolor: '#1b5e20' },
                '&:disabled': { bgcolor: 'rgba(255,255,255,0.2)', color: 'rgba(255,255,255,0.5)' },
              }}
            >
              Exportar Excel
            </Button>
            <IconButton onClick={onClose} sx={{ color: '#fff' }}>
              <Close />
            </IconButton>
          </Box>
        </Box>

        {/* Tabs */}
        <Tabs
          value={ticketTab}
          onChange={(_, newValue) => setTicketTab(newValue)}
          sx={{
            bgcolor: '#f8fafc',
            borderBottom: '1px solid #e2e8f0',
            '& .MuiTab-root': { textTransform: 'none', fontWeight: 600, minHeight: 56 },
          }}
        >
          <Tab label={
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Category sx={{ fontSize: 18, color: '#0288d1' }} />
              Como Responsable
              <Chip label={ticketsResponsable.length} size="small" sx={{ bgcolor: '#0288d1', color: '#fff', fontWeight: 700, height: 20, fontSize: '0.7rem' }} />
            </Box>
          } />
          <Tab label={
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Category sx={{ fontSize: 18, color: '#7b1fa2' }} />
              Asignados
              <Chip label={ticketsAsignados.length} size="small" sx={{ bgcolor: '#7b1fa2', color: '#fff', fontWeight: 700, height: 20, fontSize: '0.7rem' }} />
            </Box>
          } />
          <Tab label={
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Category sx={{ fontSize: 18, color: '#2e7d32' }} />
              Cerrados
              <Chip label={ticketsCerrados.length} size="small" sx={{ bgcolor: '#2e7d32', color: '#fff', fontWeight: 700, height: 20, fontSize: '0.7rem' }} />
            </Box>
          } />
        </Tabs>

        {/* Contenido */}
        <Box sx={{ overflow: 'auto', flex: 1, p: 2 }}>
          {ticketTab === 0 && renderTable(ticketsResponsable, '#0288d1', false, 'Sin tickets como responsable')}
          {ticketTab === 1 && renderTable(ticketsAsignados, '#7b1fa2', false, 'Sin tickets asignados')}
          {ticketTab === 2 && renderTable(ticketsCerrados, '#2e7d32', true, 'Sin tickets cerrados')}
        </Box>
      </Paper>
    </Modal>
  );
};