'use client';
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Modal, Paper, Box, Typography, IconButton, Divider, Chip, Tooltip } from '@mui/material';
import Grid from '@mui/material/Grid';
import { motion, AnimatePresence } from 'framer-motion';
import CloseIcon from '@mui/icons-material/Close';
import ConfirmationNumberIcon from '@mui/icons-material/ConfirmationNumber';
import EditIcon from '@mui/icons-material/Edit';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import PersonIcon from '@mui/icons-material/Person';
import LocationOnIcon from '@mui/icons-material/LocationOn';
import NetworkCheckIcon from '@mui/icons-material/NetworkCheck';
import ScheduleIcon from '@mui/icons-material/Schedule';
import DescriptionIcon from '@mui/icons-material/Description';
import SettingsEthernet from '@mui/icons-material/SettingsEthernet';
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward';
import PauseIcon from '@mui/icons-material/Pause';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import { TicketRecord, formatTTZoho, normalizeDescripcionFechas } from "app/utils/ticketHelpers";
import { getNivelSeveridadConfig } from "app/utils/auxiliares";
import { getUsers, getMiscellaneous, holdTicket, resumeTicket } from "@/lib/api";
import { TicketHoldDialog } from './components/ticketHoldDialog';
import { useTicketTimer, formatDurationLive } from './hooks/useTicketTimer';
import { TICKET_STATUS } from 'app/utils/constants';



type OperatorInfo = {
  _id?: string;
  primerNombre?: string;
  primerApellido?: string;
  username?: string;
  email?: string;
};

type OperatorField = OperatorInfo | string | null | undefined;

interface TicketDetailModalProps {
  open: boolean;
  onClose: () => void;
  ticket: TicketRecord | null;
  onEditClick?: (ticket: TicketRecord) => void;
  onRefresh?: (ticketId: string) => void;
}

type NodoInfo = {
  valor: string;
  origen: 'nodo' | 'nodoOLT' | 'nodoA' | 'nodoB';
};

const TICKET_THEMES = {
  ACTIVO: {
    primary: '#22c55e', light: '#e8f5e9', dark: '#2e7d32', border: '#c8e6c9',
    label: 'ACTIVO', icon: <CheckCircleIcon fontSize="small" />,
  },
  EN_GESTION: {
    primary: '#eab308', light: '#fff9c4', dark: '#f57f17', border: '#ffecb3',
    label: 'EN GESTIÓN', icon: <AccessTimeIcon fontSize="small" />,
  },
  CERRADO: {
    primary: '#ef4444', light: '#ffebee', dark: '#c62828', border: '#ffcdd2',
    label: 'CERRADO', icon: <CloseIcon fontSize="small" />,
  },
} as const;

type ThemeKey = keyof typeof TICKET_THEMES;

const getTheme = (status: string) => {
  const key = status?.toUpperCase().replace(' ', '_') as ThemeKey;
  return TICKET_THEMES[key] || TICKET_THEMES.EN_GESTION;
};

const formatDateTime = (value?: string | Date): string => {
  if (!value) return '-';
  try {
    const date = new Date(value);
    return isNaN(date.getTime()) ? String(value) : date.toLocaleString('es-VE', {
      year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
    });
  } catch {
    return String(value);
  }
};

const formatDuration = (minutes?: number): string => {
  if (!minutes || minutes <= 0) return '-';
  const d = Math.floor(minutes / 1440);
  const h = Math.floor((minutes % 1440) / 60);
  const m = minutes % 60;
  const parts: string[] = [];
  if (d > 0) parts.push(`${d}d`);
  if (h > 0) parts.push(`${h}h`);
  parts.push(`${m}min`);
  return parts.join(' ');
};

const getColorByTipoIncidencia = (tipoIncidencia: string): string => {
  const tipoUpper = (tipoIncidencia || '').toUpperCase();
  if (tipoUpper.includes('PUNTUAL')) return '#67a6d9';
  if (tipoUpper.includes('MASIVA')) return '#b52323';
  if (tipoUpper.includes('MANTENIMIENTO')) return '#1565c0';
  return '#1976d2';
};
// ✅ Mapa de colores por nivelSeveridad (coherente con el formulario)
const SEVERIDAD_CHIP_COLORS: Record<string, { bg: string; text: string; dot: string }> = {
  ALTO: { bg: '#FFEBEE', text: '#C62828', dot: '#E53935' },
  MEDIO: { bg: '#FFF3E0', text: '#E65100', dot: '#FB8C00' },
  MODERADO: { bg: '#FFF3E0', text: '#E65100', dot: '#FB8C00' },
  BAJO: { bg: '#E8F5E9', text: '#2E7D32', dot: '#43A047' },
  DEFAULT: { bg: '#EEF0F7', text: '#475569', dot: '#94A3B8' },
};

const getSeveridadChipColor = (nivelSeveridad?: string) => {
  const key = (nivelSeveridad || '').toString().toUpperCase().trim();
  return SEVERIDAD_CHIP_COLORS[key] || SEVERIDAD_CHIP_COLORS.DEFAULT;
};

//  HELPER ROBUSTO: Extrae el string del ID sin importar si es String, ObjectId o Objeto
const extractIdString = (val: any): string => {
  if (!val) return '';
  if (typeof val === 'string') return val.trim();
  if (typeof val === 'object' && val !== null) {
    if (val._id) return String(val._id).trim();
    if (val.id) return String(val.id).trim();
    // ObjectId nativo de MongoDB: su toString() a veces devuelve "ObjectId('...')"
    if (typeof val.toString === 'function') {
      const str = val.toString();
      const match = str.match(/ObjectId\(['"]?([0-9a-fA-F]{24})['"]?\)/);
      return match ? match[1] : str;
    }
  }
  return String(val).trim();
};
// ✅ Normaliza tipoCliente a array de objetos { valor, nivelSeveridad }
const normalizeTipoClienteToChips = (
  raw: any,
  tipoClienteCatalog: any[] = []
): Array<{ _id: string; valor: string; nivelSeveridad: string }> => {
  if (!raw) return [];

  const items = Array.isArray(raw) ? raw : [raw];

  // Pre-construir un mapa del catálogo para búsqueda instantánea
  const catalogMap = new Map<string, any>();
  (tipoClienteCatalog || []).forEach((tc: any) => {
    const idKey = extractIdString(tc._id);
    if (idKey) catalogMap.set(idKey, tc);
  });

  return items
    .map((item: any) => {
      // Caso 1: Ya viene poblado como objeto con valor
      if (typeof item === 'object' && item !== null && (item.valor || item.name || item.nombre)) {
        return {
          _id: extractIdString(item._id || item.id),
          valor: item.valor || item.name || item.nombre || 'Sin nombre',
          nivelSeveridad: item.nivelSeveridad || item.severidad || '',
        };
      }

      // Caso 2: Es un string (ObjectId) → buscar en catálogo
      const idStr = String(item);
      const found = tipoClienteCatalog.find((tc: any) => String(tc._id) === idStr);
      if (found) {
        return {
          _id: idStr,
          valor: found.valor || 'Sin nombre',
          nivelSeveridad: found.nivelSeveridad || '',
        };
      }

      // Caso 3: No se encontró → mostrar el ID truncado
      return {
        _id: idStr,
        valor: idStr.length > 8 ? `${idStr.substring(0, 8)}...` : idStr,
        nivelSeveridad: '',
      };
    })
    .filter((c) => c.valor && c.valor !== 'undefined' && c.valor !== 'null');
};


const getSeveridadValue = (ticket: NonNullable<TicketDetailModalProps['ticket']>): string => {
  return ticket?.nivelSeveridad || ticket?.severidad || '';
};

const formatOperatorName = (operador: OperatorField): string => {
  if (!operador) return '-';
  if (typeof operador === 'string') return operador || '-';
  const nombre = [operador.primerNombre, operador.primerApellido].filter(Boolean).join(' ').trim();
  return nombre || operador.username || operador.email || '-';
};
// ✅ Resuelve un ID de operador a nombre visible usando la lista cargada
const resolveOperatorName = (raw: string | undefined, list: Array<OperatorInfo & { _id: string }>): string => {
  if (!raw) return '-';
  const clean = String(raw).trim();

  // Si ya es un nombre legible (no un ObjectId de 24 hex), devolverlo tal cual
  if (!/^[0-9a-fA-F]{24}$/.test(clean)) return clean;

  const found = list.find((u) => String(u._id) === clean);
  if (found) {
    const nombre = [found.primerNombre, found.primerApellido].filter(Boolean).join(' ').trim();
    return nombre || found.username || found.email || clean;
  }
  return clean; // si no está en la lista, mostrar el ID (fallback)
};
const SectionCard = ({ title, icon, children, noBorder = false }: { title: string; icon: React.ReactNode; children: React.ReactNode; noBorder?: boolean }) => (
  <Box sx={{ mb: 2, pb: 2, borderBottom: noBorder ? 'none' : '1px solid #f1f5f9' }}>
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mb: 1.25 }}>
      <Box sx={{ color: '#64748b', display: 'flex', alignItems: 'center' }}>{icon}</Box>
      <Typography sx={{ fontWeight: 600, color: '#475569', textTransform: 'uppercase', fontSize: '0.7rem', letterSpacing: '0.5px' }}>
        {title}
      </Typography>
    </Box>
    {children}
  </Box>
);

const InfoItem = ({ label, value, icon }: { label: string; value: React.ReactNode; icon?: React.ReactNode }) => (
  <Box>
    <Typography sx={{ color: '#94a3b8', fontWeight: 500, fontSize: '0.65rem', textTransform: 'uppercase', letterSpacing: '0.5px', display: 'flex', alignItems: 'center', gap: 0.4, mb: 0.4 }}>
      {icon}{label}
    </Typography>
    <Box>{value}</Box>
  </Box>
);

const extractData = (response: any): any[] => {
  if (!response) return [];
  if (Array.isArray(response)) return response;
  if (Array.isArray(response.data)) return response.data;
  if (response.data && Array.isArray(response.data.data)) return response.data.data;
  return [];
};

export function TicketDetailModal({ open, onClose, ticket: ticketProp, onEditClick, onRefresh }: TicketDetailModalProps) {
  const [operadores, setOperadores] = useState<Array<OperatorInfo & { _id: string }>>([]);
  const [causasRaizList, setCausasRaizList] = useState<any[]>([]);
  const [solucionesCasoList, setSolucionesCasoList] = useState<any[]>([]);
  const [grupoDestinoList, setGrupoDestinoList] = useState<any[]>([]);
  const [tipoClienteCatalog, setTipoClienteCatalog] = useState<any[]>([]);
  const [holdDialog, setHoldDialog] = useState({ open: false, reason: '' });
  const [holdLoading, setHoldLoading] = useState(false);
  const [localTicket, setLocalTicket] = useState<TicketRecord | null>(ticketProp);

  useEffect(() => {
    setLocalTicket(ticketProp);
  }, [ticketProp]);

  const ticket = localTicket;

  useEffect(() => {
    if (!open) return;
    Promise.all([
      getUsers(),
      getMiscellaneous({ categoria: 'CAUSA_RAIZ', limit: 999 }),
      getMiscellaneous({ categoria: 'SOLUCION_CASO', limit: 999 }),
      getMiscellaneous({ categoria: 'GRUPO_DESTINO', limit: 999 }),
      getMiscellaneous({ categoria: 'TIPO_CLIENTE', limit: 999 }),
    ]).then(([usersRes, causasRes, solucionesRes, grupoDestinoRes, tipoClienteRes]) => {
      const data = Array.isArray(usersRes.data) ? usersRes.data : [];
      setOperadores(data.filter((u: any) => u.isActive !== false).map((u: any) => ({
        _id: u._id, primerNombre: u.primerNombre, primerApellido: u.primerApellido, username: u.username, email: u.email,
      })));
      setCausasRaizList(extractData(causasRes));
      setSolucionesCasoList(extractData(solucionesRes));
      setGrupoDestinoList(extractData(grupoDestinoRes));
      setTipoClienteCatalog(extractData(tipoClienteRes));
    }).catch((err) => console.error("❌ Error al obtener datos para el modal:", err));
  }, [open]);

  // ✅ LÓGICA CORREGIDA: Recopila TODOS los nodos existentes (OLT, A, B) sin excluirse entre sí.
  const nodosUnicos = useMemo((): NodoInfo[] => {
    if (!localTicket) return [];
    const todosLosNodos: NodoInfo[] = [];
    if (localTicket.nodo && String(localTicket.nodo).trim() !== '') {
      todosLosNodos.push({ valor: String(localTicket.nodo).trim(), origen: 'nodo' });
    }
    if (Array.isArray(localTicket.serviciosAfectados) && localTicket.serviciosAfectados.length > 0) {
      const serviciosValidos = localTicket.serviciosAfectados.filter(
        (s: any) => s !== null && s !== undefined && typeof s === 'object'
      );
      serviciosValidos.forEach((s: any) => {
        if (s.nodoOLT && String(s.nodoOLT).trim() !== '') todosLosNodos.push({ valor: String(s.nodoOLT).trim(), origen: 'nodoOLT' });
        if (s.nodoA && String(s.nodoA).trim() !== '') todosLosNodos.push({ valor: String(s.nodoA).trim(), origen: 'nodoA' });
        if (s.nodoB && String(s.nodoB).trim() !== '') todosLosNodos.push({ valor: String(s.nodoB).trim(), origen: 'nodoB' });
        if (!s.nodoOLT && !s.nodoA && !s.nodoB && s.nodo && String(s.nodo).trim() !== '') {
          todosLosNodos.push({ valor: String(s.nodo).trim(), origen: 'nodo' });
        }
      });
    }
    const seen = new Set<string>();
    return todosLosNodos.filter(n => {
      if (seen.has(n.valor)) return false;
      seen.add(n.valor);
      return true;
    });
  }, [localTicket?.nodo, localTicket?.serviciosAfectados]);


  const handleHoldClick = useCallback(() => {
    if (!localTicket?._id) return;
    setHoldDialog({ open: true, reason: '' });
  }, [localTicket?._id]);

  const handleConfirmHold = useCallback(async () => {
    if (!holdDialog.reason.trim() || !ticket?._id) return;
    setHoldLoading(true);
    try {
      const res = await holdTicket(String(ticket._id), holdDialog.reason.trim());
      const updated = res?.data;

      // ✅ Actualiza la vista inmediatamente (sin cerrar el modal)
      setLocalTicket(prev => prev ? {
        ...prev,
        status: updated?.status ?? 'EN_HOLD',
        holdDate: updated?.holdDate ?? new Date().toISOString(),
        holdReason: updated?.holdReason ?? holdDialog.reason.trim(),
        holdCount: updated?.holdCount ?? ((prev as any).holdCount || 0) + 1,
        updatedAt: updated?.updatedAt ?? new Date().toISOString(),
      } : prev);

      setHoldDialog({ open: false, reason: '' });
      window.dispatchEvent(new CustomEvent('app-notification', {
        detail: { message: 'Ticket pausado exitosamente', severity: 'success' },
      }));
      onRefresh?.(String(ticket._id)); // refresca la tabla del padre
    } catch (err: any) {
      window.dispatchEvent(new CustomEvent('app-notification', {
        detail: { message: err?.response?.data?.message || 'Error al pausar ticket', severity: 'error' },
      }));
    } finally {
      setHoldLoading(false);
    }
  }, [holdDialog.reason, ticket?._id, onRefresh]);

  const handleResumeClick = useCallback(async () => {
    if (!ticket?._id) return;
    try {
      const res = await resumeTicket(String(ticket._id));
      const updated = res?.data;

      // ✅ Actualiza la vista inmediatamente
      setLocalTicket(prev => prev ? {
        ...prev,
        status: updated?.status ?? 'ACTIVO',
        holdDate: undefined,
        holdReason: undefined,
        holdBy: undefined,
        tiempoEnHold: updated?.tiempoEnHold ?? (prev as any).tiempoEnHold,
        updatedAt: updated?.updatedAt ?? new Date().toISOString(),
      } : prev);

      window.dispatchEvent(new CustomEvent('app-notification', {
        detail: { message: 'Ticket reanudado exitosamente', severity: 'success' },
      }));
      onRefresh?.(String(ticket._id));
    } catch (err: any) {
      window.dispatchEvent(new CustomEvent('app-notification', {
        detail: { message: err?.response?.data?.message || 'Error al reanudar ticket', severity: 'error' },
      }));
    }
  }, [ticket?._id, onRefresh]);

  // ✅ DESPUÉS (hook ANTES del return, con valores por defecto):
  const normalizedStatus = (localTicket?.status || '').toString().trim().toUpperCase().replace(/[\s-]+/g, '_');
  const isHoldState = normalizedStatus === 'EN_HOLD';
  const isClosed = normalizedStatus === 'CERRADO';

  const { formatted: formattedTime } = useTicketTimer({
    startDate: localTicket?.createdAt,
    holdDate: localTicket?.holdDate,
    isHold: isHoldState,
    enabled: !isClosed && !!localTicket?.createdAt,
  });

      // ✅ Historial de hold: registros cerrados + hold actual (si está en pausa)
  const holdHistory = useMemo(() => {
    const closed: Array<{
      razon: string;
      operador: string;
      desde?: string | Date;
      hasta?: string | Date;
      duracionMinutos?: number;
      enCurso: boolean;
    }> = (localTicket?.historialHolds || []).map((h: any) => ({
      razon: h.razon || 'Sin razón especificada',
      operador: resolveOperatorName(h.operadorNombre || h.operadorId, operadores),
      desde: h.desde,
      hasta: h.hasta,
      duracionMinutos: h.duracionMinutos,
      enCurso: false,
    }));

    if (isHoldState && localTicket?.holdDate) {
      closed.push({
        razon: localTicket.holdReason || 'Sin razón especificada',
        operador: resolveOperatorName(localTicket.holdBy, operadores),
        desde: localTicket.holdDate,
        hasta: undefined,
        duracionMinutos: undefined,
        enCurso: true,
      });
    }

    return closed.sort((a, b) => {
      const ta = new Date((a.enCurso ? a.desde : a.hasta) || 0).getTime();
      const tb = new Date((b.enCurso ? b.desde : b.hasta) || 0).getTime();
      return tb - ta;
    });
  }, [localTicket?.historialHolds, localTicket?.holdDate, localTicket?.holdReason, localTicket?.holdBy, isHoldState, operadores]);

  if (!localTicket) return null;

  const theme = getTheme(localTicket.status || '');
  const severidadValue = getSeveridadValue(localTicket);
  const nivelSeveridadConfig = (() => {
    try {
      const config = getNivelSeveridadConfig(severidadValue);
      if (config && config.label && config.label !== '-') return config;
    } catch (error) { console.warn('Error al obtener config de severidad:', error); }
    return { icon: '', label: severidadValue || '-', bgcolor: '#f1f5f9', color: '#64748b' };
  })();

  const incidentTypes = Array.isArray(localTicket.incidentType) ? localTicket.incidentType : (localTicket.incidentType ? [localTicket.incidentType] : []);
  const operatorAsignadoName = formatOperatorName(localTicket.operatorAsignado);
  const operatorResponsableName = formatOperatorName(localTicket.operatorResponsable);

  const getValorFromId = (idOrObj: any, lista: any[]) => {
    if (!idOrObj) return 'Sin especificar';
    if (typeof idOrObj === 'object' && idOrObj !== null) return idOrObj.valor || idOrObj.name || idOrObj.nombre || idOrObj._id || 'Sin especificar';
    if (!Array.isArray(lista)) return idOrObj;
    const encontrado = lista.find((item: any) => String(item._id) === String(idOrObj));
    return encontrado ? encontrado.valor : idOrObj;
  };

  const causaRaizValor = getValorFromId(localTicket.causaRaiz, causasRaizList);
  const solucionCasoRaw = (localTicket as any).SolucionCaso || (localTicket as any).solucionCaso || '';
  const solucionCasoValor = getValorFromId(solucionCasoRaw, solucionesCasoList);
  const escaladoAValor = getValorFromId(localTicket.escaladoA, grupoDestinoList);
  const mostrarNodos = nodosUnicos.length > 0;
  const requiereEscalamiento = localTicket.requiereEscalamiento === 'SI';




  return (
    <AnimatePresence>
      {open && (
        <>
          <Modal open={open} onClose={onClose} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', p: 2 }}>
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              transition={{ type: 'spring', duration: 0.35 }}
              style={{ width: '100%', maxWidth: '850px', maxHeight: 'calc(100vh - 40px)', outline: 'none', display: 'flex' }}
            >
              <Paper
                elevation={0}
                sx={{
                  p: 2.5, borderRadius: '12px', border: `1px solid ${theme.border}`, boxShadow: '0px 8px 30px rgba(0,0,0,0.08)',
                  bgcolor: '#ffffff', position: 'relative', overflow: 'hidden', maxHeight: '100%', width: '100%', display: 'flex', flexDirection: 'column',
                }}
              >
                <Box sx={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '6px', bgcolor: theme.primary }} />
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2, flexShrink: 0, flexWrap: 'wrap', gap: 1 }}>
                  {/* ===== IZQUIERDA: título + caseNumber (SIN timer) ===== */}
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
                    <Box sx={{ bgcolor: theme.light, p: 0.75, borderRadius: '8px', display: 'flex', alignItems: 'center' }}>
                      <ConfirmationNumberIcon sx={{ color: theme.dark, fontSize: '1.1rem' }} />
                    </Box>

                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                      <Typography sx={{ fontWeight: 700, color: '#0f172a', fontSize: '1rem' }}>
                        Ficha Técnica del Caso
                      </Typography>

                      <Box sx={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        px: 1.25,
                        py: 0.3,
                        borderRadius: '6px',
                        bgcolor: theme.light,
                        border: `1px solid ${theme.border}`,
                      }}>
                        <Typography sx={{ fontWeight: 700, color: theme.dark, fontSize: '0.85rem', letterSpacing: '0.03em' }}>
                          {localTicket.caseNumber}
                        </Typography>
                      </Box>
                    </Box>
                  </Box>

                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                    {/* ✅ Timer: ahora en el grupo de acciones, ANTES del botón Hold */}
                    {!isClosed && (
                      <Chip
                        icon={<AccessTimeIcon sx={{ fontSize: 16 }} />}
                        label={formattedTime}
                        size="small"
                        sx={{
                          bgcolor: '#f1f5f9',
                          color: '#1e293b',
                          border: '1px solid #cbd5e1',
                          fontWeight: 700,
                          fontFamily: 'monospace',
                          fontSize: '0.85rem',
                          letterSpacing: '0.5px',
                          height: 34,
                          '& .MuiChip-label': { px: 1.25 },
                          '& .MuiChip-icon': { color: '#475569' },
                        }}
                      />
                    )}

                    {!isClosed && (
                      <>
                        {/* ✅ Botón Hold/Reanudar: círculo tonal, inmediatamente después del timer */}
                        {/* ✅ Botón Hold: SOLO si está ACTIVO */}
                        {normalizedStatus === 'ACTIVO' && (
                          <Tooltip title="Pausar ticket (Hold)">
                            <IconButton
                              onClick={handleHoldClick}
                              size="small"
                              sx={{
                                width: 34,
                                height: 34,
                                borderRadius: '50%',
                                bgcolor: '#fff3e0',
                                color: '#f57c00',
                                border: '1px solid #ffe0b2',
                                '&:hover': { bgcolor: '#ffe0b2' },
                                transition: 'all 0.2s ease',
                              }}
                            >
                              <PauseIcon sx={{ fontSize: 18, color: '#f57c00' }} />
                            </IconButton>
                          </Tooltip>
                        )}

                        {/* ✅ Botón Reanudar: SOLO si está EN HOLD */}
                        {isHoldState && (
                          <Tooltip title="Reanudar ticket">
                            <IconButton
                              onClick={handleResumeClick}
                              size="small"
                              sx={{
                                width: 34,
                                height: 34,
                                borderRadius: '50%',
                                bgcolor: '#e8f5e9',
                                color: '#2e7d32',
                                border: '1px solid #c8e6c9',
                                '&:hover': { bgcolor: '#c8e6c9' },
                                transition: 'all 0.2s ease',
                              }}
                            >
                              <PlayArrowIcon sx={{ fontSize: 18, color: '#2e7d32' }} />
                            </IconButton>
                          </Tooltip>
                        )}


                        <Tooltip title="Editar">
                          <IconButton onClick={() => onEditClick?.(localTicket)} size="small" sx={{ color: '#64748b', '&:hover': { bgcolor: theme.light, color: theme.dark } }}>
                            <EditIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </>
                    )}

                    {/* Botón Cerrar */}
                    <IconButton onClick={onClose} size="small" sx={{ color: '#64748b', '&:hover': { bgcolor: '#f1f5f9' } }}>
                      <CloseIcon fontSize="small" />
                    </IconButton>
                  </Box>
                </Box>



                <Divider sx={{ mb: 2, borderColor: '#e2e8f0', flexShrink: 0 }} />

                <Box sx={{ overflowY: 'auto', flex: 1, minHeight: 0, pr: 0.5 }}>

                  <Box sx={{ mb: 2.5, pb: 2, borderBottom: '1px solid #f1f5f9' }}>
                    <Typography sx={{ textTransform: 'uppercase', color: '#94a3b8', fontWeight: 600, fontSize: '0.65rem', letterSpacing: '0.5px', mb: 0.5 }}>Asunto de Caso</Typography>
                    <Typography sx={{ fontWeight: 600, color: '#0f172a', lineHeight: 1.4, fontSize: '1rem' }}>{localTicket.subject}</Typography>
                  </Box>

                  <Grid container spacing={2.5}>

                    {/* COLUMNA IZQUIERDA */}
                    <Grid size={{ xs: 12, md: 6 }}>
                      <SectionCard title="Información General" icon={<ConfirmationNumberIcon sx={{ fontSize: '0.95rem' }} />}>
                        <Grid container spacing={1.5}>
                          <Grid size={6}>
                            <InfoItem label="Estado" value={<Chip icon={theme.icon} label={theme.label} size="small" sx={{ fontWeight: 600, borderRadius: '6px', fontSize: '0.7rem', height: '22px', bgcolor: theme.light, color: theme.dark }} />} />
                          </Grid>
                          <Grid size={6}>
                            <InfoItem label="Afectación" value={<Chip label={localTicket.afectacion === true ? 'Sí' : 'No'} size="small" sx={{ fontWeight: 600, borderRadius: '6px', fontSize: '0.7rem', height: '22px', bgcolor: localTicket.afectacion === true ? '#e8f5e9' : '#ffebee', color: localTicket.afectacion === true ? '#2e7d32' : '#c62828' }} />} />
                          </Grid>
                          <Grid size={6}>
                            <InfoItem label="Localidad" icon={<LocationOnIcon sx={{ fontSize: 12 }} />} value={<Typography sx={{ fontWeight: 600, color: '#334155', fontSize: '12px' }}>{localTicket.localidad || '-'}</Typography>} />
                          </Grid>
                          {localTicket.ttZoho && (
                            <Grid size={6}>
                              <InfoItem label="TT Zoho" value={<Typography sx={{ fontWeight: 600, color: '#1e293b', fontSize: '0.85rem' }}>{formatTTZoho(localTicket.ttZoho)}</Typography>} />
                            </Grid>
                          )}
                          {localTicket.ttClienteProveedor && (
                            <Grid size={6}>
                              <InfoItem label="TT Cliente" value={<Typography sx={{ fontWeight: 600, color: '#1e293b', fontSize: '0.85rem' }}>{localTicket.ttClienteProveedor}</Typography>} />
                            </Grid>
                          )}
                        </Grid>
                      </SectionCard>

                      {!isClosed && (
                        <SectionCard title="Timeline" icon={<ScheduleIcon sx={{ fontSize: '0.95rem' }} />}>
                          <Grid container spacing={1.5}>
                            <Grid size={6}><InfoItem label="Inicio Falla" value={<Typography sx={{ fontWeight: 600, color: '#334155', fontSize: '0.8rem' }}>{formatDateTime(localTicket.horaInicioFalla)}</Typography>} /></Grid>
                            <Grid size={6}><InfoItem label="Apertura NOC" value={<Typography sx={{ fontWeight: 600, color: '#334155', fontSize: '0.8rem' }}>{formatDateTime(localTicket.horaDeteccionNoc)}</Typography>} /></Grid>
                            <Grid size={6}><InfoItem label="Inicio Atención" value={<Typography sx={{ fontWeight: 600, color: '#334155', fontSize: '0.8rem' }}>{formatDateTime(localTicket.horaInicioAtencion)}</Typography>} /></Grid>
                            <Grid size={6}><InfoItem label="Fin Afectación" value={<Typography sx={{ fontWeight: 600, color: '#334155', fontSize: '0.8rem' }}>{formatDateTime(localTicket.horaFinAfectacion)}</Typography>} /></Grid>
                          </Grid>
                        </SectionCard>
                      )}

                      {/* ✅ NUEVA SECCIÓN: ESCALAMIENTO */}
                      <SectionCard title="Escalamiento" icon={<ArrowUpwardIcon sx={{ fontSize: '0.95rem' }} />} noBorder>
                        <Grid container spacing={1.5}>
                          <Grid size={12}>
                            <InfoItem
                              label="Caso escalado "
                              value={
                                <Chip
                                  label={requiereEscalamiento ? 'Sí' : 'No'}
                                  size="small"
                                  sx={{
                                    fontWeight: 600,
                                    borderRadius: '6px',
                                    fontSize: '0.7rem',
                                    height: '22px',
                                    bgcolor: requiereEscalamiento ? '#fef3c7' : '#f0fdf4',
                                    color: requiereEscalamiento ? '#d97706' : '#059669'
                                  }}
                                />
                              }
                            />
                          </Grid>

                          {requiereEscalamiento && (
                            <>
                              <Grid size={12}>
                                <InfoItem
                                  label="Grupo Destino"
                                  value={
                                    <Typography sx={{ fontWeight: 600, color: escaladoAValor !== 'Sin especificar' ? '#0f172a' : '#94a3b8', fontSize: '12px' }}>
                                      {escaladoAValor}
                                    </Typography>
                                  }
                                />
                              </Grid>

                              {localTicket.horaEscalamiento && (
                                <Grid size={12}>
                                  <InfoItem
                                    label="Fecha de Escalamiento"
                                    icon={<AccessTimeIcon sx={{ fontSize: 12 }} />}
                                    value={<Typography sx={{ fontWeight: 600, color: '#334155', fontSize: '0.8rem' }}>{formatDateTime(localTicket.horaEscalamiento)}</Typography>}
                                  />
                                </Grid>
                              )}

                              {localTicket.escaladoPor && (
                                <Grid size={12}>
                                  <InfoItem
                                    label="Escalado Por"
                                    value={
                                      <Chip
                                        label={localTicket.escaladoPor}
                                        size="small"
                                        sx={{
                                          fontWeight: 600,
                                          borderRadius: '6px',
                                          fontSize: '0.7rem',
                                          height: '22px',
                                          bgcolor: '#e0e7ff',
                                          color: '#4f46e5'
                                        }}
                                      />
                                    }
                                  />
                                </Grid>
                              )}
                            </>
                          )}

                          {!requiereEscalamiento && (
                            <Grid size={12}>
                              <Typography sx={{ color: '#94a3b8', fontSize: '0.8rem', fontStyle: 'italic' }}>
                                Este ticket no ha sido escalado a ninguna unidad.
                              </Typography>
                            </Grid>
                          )}
                        </Grid>
                      </SectionCard>

                      <Divider sx={{ mb: 2, borderColor: '#f5f6f7', flexShrink: 0 }} />
                      <SectionCard title="Operadores" icon={<PersonIcon sx={{ fontSize: '0.95rem' }} />} noBorder>
                        <Grid container spacing={1.5}>
                          {/* Operador Responsable - Siempre se muestra */}
                          {localTicket.operatorResponsable && (
                            <Grid size={localTicket.operatorAsignado && localTicket.operatorAsignado !== localTicket.operatorResponsable ? 6 : 12}>
                              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                <Box sx={{ bgcolor: '#f0fdf4', p: 0.6, borderRadius: '50%' }}>
                                  <PersonIcon sx={{ color: '#059669', fontSize: '1rem' }} />
                                </Box>
                                <Box>
                                  <Typography sx={{ color: '#94a3b8', fontWeight: 500, fontSize: '0.6rem', textTransform: 'uppercase', display: 'block' }}>
                                    Responsable
                                  </Typography>
                                  <Typography sx={{ fontWeight: 600, color: '#1e293b', fontSize: '0.8rem' }}>
                                    {operatorResponsableName}
                                  </Typography>
                                  {localTicket.fechaCreacion && (
                                    <Typography sx={{ fontSize: '0.7rem', color: '#64748b', mt: 0.2 }}>
                                      {formatDateTime(localTicket.fechaCreacion)}
                                    </Typography>
                                  )}
                                </Box>
                              </Box>
                            </Grid>
                          )}

                          {/* Operador Asignado - Solo si existe y es diferente del responsable */}
                          {localTicket.operatorAsignado && localTicket.operatorAsignado !== localTicket.operatorResponsable && (
                            <Grid size={6}>
                              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                <Box sx={{ bgcolor: '#eef2ff', p: 0.6, borderRadius: '50%' }}>
                                  <PersonIcon sx={{ color: '#4f46e5', fontSize: '1rem' }} />
                                </Box>
                                <Box>
                                  <Typography sx={{ color: '#94a3b8', fontWeight: 500, fontSize: '0.6rem', textTransform: 'uppercase', display: 'block' }}>
                                    Asignado
                                  </Typography>
                                  <Typography sx={{ fontWeight: 600, color: '#1e293b', fontSize: '0.8rem' }}>
                                    {operatorAsignadoName}
                                  </Typography>
                                  {/* Fecha de asignación */}
                                  {localTicket.fechaAsignacionOpA && (
                                    <Typography sx={{ fontSize: '0.7rem', color: '#64748b', mt: 0.2 }}>
                                      Asignado: {formatDateTime(localTicket.fechaAsignacionOpA)}
                                    </Typography>
                                  )}
                                </Box>
                              </Box>
                            </Grid>
                          )}
                        </Grid>
                      </SectionCard>

                      <SectionCard title={isClosed ? 'Detalles' : 'Bitácora'} icon={<DescriptionIcon sx={{ fontSize: '0.95rem', color: isClosed ? '#c62828' : '#64748b' }} />} noBorder>
                        <Box sx={{ p: 1.25, bgcolor: isClosed ? '#f8fafc' : '#fafbfc', borderRadius: '6px', border: `1px solid ${isClosed ? '#e2e8f0' : '#f1f5f9'}`, maxHeight: '200px', overflowY: 'auto' }}>
                          <Typography sx={{ color: isClosed ? '#334155' : '#475569', lineHeight: 1.5, whiteSpace: 'pre-wrap', fontSize: '0.8rem' }}>
                            {isClosed ? (normalizeDescripcionFechas(localTicket.description || '') || 'Sin detalles') : (localTicket.bitacora || '-')}
                          </Typography>
                        </Box>
                      </SectionCard>

                    </Grid>

                    {/* COLUMNA DERECHA */}
                    <Grid size={{ xs: 12, md: 6 }}>
                      <SectionCard title="Infraestructura" icon={<NetworkCheckIcon sx={{ fontSize: '0.95rem' }} />}>
                        <Grid container spacing={1.5}>
                          <Grid size={12}>
                            <InfoItem label="Severidad" value={<Chip label={`${nivelSeveridadConfig.icon ? nivelSeveridadConfig.icon + ' ' : ''}${nivelSeveridadConfig.label}`} size="small" sx={{ fontWeight: 600, borderRadius: '6px', fontSize: '0.7rem', height: '22px', bgcolor: nivelSeveridadConfig.bgcolor, color: nivelSeveridadConfig.color }} />} />
                          </Grid>
                          <Grid size={12}>
                            <InfoItem label="Tipo de Incidencia" value={
                              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mt: 0.3 }}>
                                {incidentTypes.length > 0 ? incidentTypes.map((tipo) => (<Chip key={tipo} label={tipo} size="small" sx={{ bgcolor: getColorByTipoIncidencia(tipo), color: 'white', fontWeight: 600, borderRadius: '6px', fontSize: '0.68rem', height: '22px' }} />)) : <Typography sx={{ fontWeight: 500, color: '#94a3b8', fontSize: '0.8rem' }}>-</Typography>}
                              </Box>
                            } />
                          </Grid>
                          <Grid size={12}>
                            {/* ✅ NUEVA SECCIÓN: TIPO DE CLIENTE (solo MASIVA / VENTANA) */}
                            {(() => {
                              const rawIncidentType = localTicket.incidentType;
                              const firstIncidentType = Array.isArray(rawIncidentType)
                                ? (rawIncidentType[0] || '')
                                : (rawIncidentType || '');

                              const tipoUpper = firstIncidentType.toString().toUpperCase();
                              const esMultiseleccion = tipoUpper.includes('MASIVA') || tipoUpper.includes('VENTANA') || tipoUpper.includes('MANTENIMIENTO');

                              if (!esMultiseleccion) return null;

                              const chips = normalizeTipoClienteToChips(localTicket.tipoCliente, tipoClienteCatalog);
                              if (chips.length === 0) return null;

                              return (
                                <Grid size={12}>
                                  <InfoItem
                                    label="Tipo de Cliente"
                                    value={
                                      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mt: 0.3 }}>
                                        {chips.map((chip) => {
                                          const color = getSeveridadChipColor(chip.nivelSeveridad);
                                          return (
                                            <Chip
                                              key={chip._id}
                                              label={
                                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.6 }}>
                                                  <Box component="span" sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: color.dot, flexShrink: 0, boxShadow: `0 0 0 2px ${color.dot}22` }} />
                                                  <span>{chip.valor}</span>
                                                  {chip.nivelSeveridad && (
                                                    <Box component="span" sx={{ ml: 0.5, px: 0.6, py: 0.1, borderRadius: '3px', bgcolor: `${color.dot}15`, color: color.text, fontSize: '0.6rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                                                      {chip.nivelSeveridad}
                                                    </Box>
                                                  )}
                                                </Box>
                                              }
                                              size="small"
                                              sx={{
                                                height: '24px', bgcolor: color.bg, color: color.text, fontWeight: 600, fontSize: '0.72rem',
                                                borderRadius: '6px', border: `1px solid ${color.dot}55`, '& .MuiChip-label': { px: 1 },
                                              }}
                                            />
                                          );
                                        })}
                                      </Box>
                                    }
                                  />
                                </Grid>
                              );
                            })()}

                          </Grid>

                          {/* ✅ NODOS AFECTADOS: Renderizado independiente por tipo de nodo */}
                          {localTicket.afectacion === true && mostrarNodos && (
                            <Grid size={12}>
                              <Typography sx={{ color: '#94a3b8', fontWeight: 500, fontSize: '0.65rem', textTransform: 'uppercase', letterSpacing: '0.5px', mb: 1 }}>
                                Nodos Afectados
                              </Typography>
                              <Grid container spacing={1.5}>

                                {/* SECCIÓN OLT (Se muestra si existe al menos un nodo OLT) */}
                                {nodosUnicos.some(n => n.origen === 'nodoOLT') && (
                                  <Grid size={12}>
                                    <Box sx={{ p: 1.25, bgcolor: '#fafbfc', borderRadius: '8px', border: '1px solid #f5f8fb', minHeight: '60px' }}>
                                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 0.75 }}>
                                        <Box sx={{ width: 24, height: 24, borderRadius: '50%', bgcolor: '#0284c7', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.65rem', fontWeight: 700 }}>OLT</Box>
                                        <Typography sx={{ color: '#075985', fontWeight: 600, fontSize: '0.75rem', textTransform: 'uppercase' }}>Nodo OLT</Typography>
                                      </Box>
                                      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                                        {nodosUnicos.filter(n => n.origen === 'nodoOLT').map((nodoInfo, index) => (
                                          <Chip key={index} label={nodoInfo.valor} size="small" sx={{ bgcolor: '#ffffff', color: '#000', fontWeight: 600, borderRadius: '6px', fontSize: '0.75rem', height: '26px', border: '1px solid #fafbfc', justifyContent: 'flex-start', '& .MuiChip-label': { pl: 1, pr: 1 } }} />
                                        ))}
                                      </Box>
                                    </Box>
                                  </Grid>
                                )}

                                {/* SECCIÓN NODO A (Se muestra si existe al menos un nodo A) */}
                                {nodosUnicos.some(n => n.origen === 'nodoA') && (
                                  <Grid size={12}>
                                    <Box sx={{ p: 1.25, bgcolor: '#fafbfc', borderRadius: '8px', border: '1px solid #fafbfc', minHeight: '60px' }}>
                                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 0.75 }}>
                                        <Box sx={{ width: 20, height: 20, borderRadius: '50%', bgcolor: '#67a6d9', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.7rem', fontWeight: 700 }}>A</Box>
                                        <Typography sx={{ color: '#566375', fontWeight: 600, fontSize: '0.7rem', textTransform: 'uppercase' }}>Nodo A (Origen)</Typography>
                                      </Box>
                                      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                                        {nodosUnicos.filter(n => n.origen === 'nodoA').map((nodoInfo, index) => (
                                          <Chip key={index} label={nodoInfo.valor} size="small" sx={{ bgcolor: '#fafbfc', color: '#000', fontWeight: 600, borderRadius: '6px', fontSize: '0.7rem', height: '24px', border: '1px solid #fafbfc', justifyContent: 'flex-start', '& .MuiChip-label': { pl: 1, pr: 1 } }} />
                                        ))}
                                      </Box>
                                    </Box>
                                  </Grid>
                                )}

                                {/* SECCIÓN NODO B (Se muestra si existe al menos un nodo B) */}
                                {nodosUnicos.some(n => n.origen === 'nodoB') && (
                                  <Grid size={6}>
                                    <Box sx={{ p: 1.25, bgcolor: '#fafbfc', borderRadius: '8px', border: '1px solid #e9eef3', minHeight: '60px' }}>
                                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 0.75 }}>
                                        <Box sx={{ width: 20, height: 20, borderRadius: '50%', bgcolor: '#322ba4', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.7rem', fontWeight: 700 }}>B</Box>
                                        <Typography sx={{ color: '#566375', fontWeight: 600, fontSize: '0.7rem', textTransform: 'uppercase' }}>Nodo B (Destino)</Typography>
                                      </Box>
                                      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                                        {nodosUnicos.filter(n => n.origen === 'nodoB').map((nodoInfo, index) => (
                                          <Chip key={index} label={nodoInfo.valor} size="small" sx={{ bgcolor: '#f3e8ff', color: '#6b21a8', fontWeight: 600, borderRadius: '6px', fontSize: '0.7rem', height: '24px', border: '1px solid #e9d5ff', justifyContent: 'flex-start', '& .MuiChip-label': { pl: 1, pr: 1 } }} />
                                        ))}
                                      </Box>
                                    </Box>
                                  </Grid>
                                )}

                                {/* SECCIÓN NODO GENÉRICO (Fallback si no hay A, B ni OLT) */}
                                {nodosUnicos.some(n => n.origen === 'nodo') && (
                                  <Grid size={12}>
                                    <Box sx={{ p: 1.25, bgcolor: '#dcfce7', borderRadius: '8px', border: '1px solid #bbf7d0', minHeight: '60px' }}>
                                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 0.75 }}>
                                        <Box sx={{ width: 20, height: 20, borderRadius: '50%', bgcolor: '#166534', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.7rem', fontWeight: 700 }}>N</Box>
                                        <Typography sx={{ color: '#166534', fontWeight: 600, fontSize: '0.7rem', textTransform: 'uppercase' }}>Nodo General</Typography>
                                      </Box>
                                      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                                        {nodosUnicos.filter(n => n.origen === 'nodo').map((nodoInfo, index) => (
                                          <Chip key={index} label={nodoInfo.valor} size="small" sx={{ bgcolor: '#ffffff', color: '#166534', fontWeight: 600, borderRadius: '6px', fontSize: '0.7rem', height: '24px', border: '1px solid #bbf7d0', justifyContent: 'flex-start', '& .MuiChip-label': { pl: 1, pr: 1 } }} />
                                        ))}
                                      </Box>
                                    </Box>
                                  </Grid>
                                )}

                              </Grid>
                            </Grid>
                          )}
                        </Grid>
                      </SectionCard>

                      {/*  SERVICIOS AFECTADOS */}
                      {/* ✅ SECCIÓN: SERVICIOS AFECTADOS CON SCROLL */}
                      {Array.isArray(localTicket.serviciosAfectados) && localTicket.serviciosAfectados.length > 0 && (
                        <SectionCard title="Servicios Afectados" icon={<SettingsEthernet sx={{ fontSize: '0.95rem' }} />} noBorder>
                          <Box
                            sx={{
                              maxHeight: '220px', // Altura máxima antes de activar el scroll
                              overflowY: 'auto',
                              pr: 0.5, // Espacio para que el scroll no tape el contenido
                              display: 'flex',
                              flexDirection: 'column',
                              gap: 0.75,
                              // ✅ Estilos personalizados para el scrollbar (Webkit)
                              '&::-webkit-scrollbar': {
                                width: '6px',
                              },
                              '&::-webkit-scrollbar-track': {
                                background: '#f1f5f9',
                                borderRadius: '3px',
                              },
                              '&::-webkit-scrollbar-thumb': {
                                background: '#cbd5e1',
                                borderRadius: '3px',
                                '&:hover': {
                                  background: '#94a3b8',
                                },
                              },
                            }}
                          >
                            {localTicket.serviciosAfectados.map((servicio: any, index: number) => {
                              const nombre = typeof servicio === 'object' ? (servicio.name || servicio.id_circuito || 'Servicio sin nombre') : String(servicio);
                              const tipo = typeof servicio === 'object' ? (servicio.tipoServicio || 'N/A') : 'N/A';
                              const circuito = typeof servicio === 'object' ? (servicio.id_circuito || '') : '';

                              return (
                                <Box
                                  key={typeof servicio === 'object' ? servicio._id : index}
                                  sx={{
                                    p: 1.25,
                                    bgcolor: '#ffffff',
                                    borderRadius: '6px',
                                    border: '1px solid #e2e8f0',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 1,
                                    transition: 'all 0.2s ease',
                                    '&:hover': {
                                      borderColor: '#080769',
                                      boxShadow: '0 1px 4px rgba(8, 7, 105, 0.08)'
                                    }
                                  }}
                                >
                                  <Box sx={{
                                    width: 28,
                                    height: 28,
                                    borderRadius: '6px',
                                    bgcolor: '#e0e7ff',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    flexShrink: 0
                                  }}>
                                    <SettingsEthernet sx={{ fontSize: '0.9rem', color: '#080769' }} />
                                  </Box>

                                  <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 0.15 }}>
                                    <Typography
                                      sx={{
                                        fontSize: '0.8rem',
                                        fontWeight: 600,
                                        color: '#0f172a',
                                        lineHeight: 1.2,
                                        whiteSpace: 'nowrap',
                                        overflow: 'hidden',
                                        textOverflow: 'ellipsis'
                                      }}
                                    >
                                      {nombre}
                                    </Typography>
                                    {circuito && (
                                      <Typography
                                        sx={{
                                          fontSize: '0.7rem',
                                          color: '#64748b',
                                          fontWeight: 500
                                        }}
                                      >
                                        {circuito}
                                      </Typography>
                                    )}
                                  </Box>

                                  <Chip
                                    label={tipo}
                                    size="small"
                                    sx={{
                                      fontSize: '0.65rem',
                                      fontWeight: 600,
                                      height: '20px',
                                      bgcolor: '#f8fafc',
                                      color: '#475569',
                                      border: '1px solid #e2e8f0',
                                      flexShrink: 0,
                                      '& .MuiChip-label': { px: 1 }
                                    }}
                                  />
                                </Box>
                              );
                            })}
                          </Box>
                        </SectionCard>
                      )}
 {/* ✅ SECCIÓN: HISTORIAL DE HOLD (solo si hay registros) */}
{holdHistory.length > 0 && (
  <SectionCard title="Historial de Hold" icon={<PauseIcon sx={{ fontSize: '0.95rem' }} />} noBorder>
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      {holdHistory.map((h, index) => (
        <Box
          key={index}
          sx={{
            p: 1.25,
            bgcolor: h.enCurso ? '#fff8e1' : '#fafbfc',
            borderRadius: '8px',
            borderLeft: `3px solid ${h.enCurso ? '#f57c00' : '#fcd34d'}`,
            border: `1px solid ${h.enCurso ? '#ffe0b2' : '#f1f5f9'}`,
            transition: 'all 0.2s ease',
            '&:hover': { boxShadow: '0 1px 4px rgba(245, 124, 0, 0.12)' },
          }}
        >
          {/* Header: estado + duración */}
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.75 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
              <Box sx={{
                width: 22, height: 22, borderRadius: '50%',
                bgcolor: h.enCurso ? '#f57c00' : '#fef3c7',
                color: h.enCurso ? '#fff' : '#b45309',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
                <PauseIcon sx={{ fontSize: 13 }} />
              </Box>
              <Typography sx={{ fontWeight: 700, fontSize: '0.72rem', color: '#0f172a', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                {h.enCurso ? 'En curso' : 'Finalizado'}
              </Typography>
            </Box>
            <Chip
              label={h.enCurso ? 'Activo' : formatDuration(h.duracionMinutos)}
              size="small"
              sx={{
                fontSize: '0.68rem',
                fontWeight: 700,
                height: 22,
                bgcolor: h.enCurso ? '#f57c00' : '#fef3c7',
                color: h.enCurso ? '#fff' : '#b45309',
                '& .MuiChip-label': { px: 1 },
              }}
            />
          </Box>

          {/* Motivo */}
          <Typography sx={{ color: '#334155', fontSize: '0.82rem', lineHeight: 1.4, mb: 0.75, fontWeight: 500 }}>
            {h.razon}
          </Typography>

          {/* Metadatos: operador + rango */}
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, alignItems: 'center' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.4 }}>
              <PersonIcon sx={{ fontSize: 12, color: '#94a3b8' }} />
              <Typography sx={{ fontSize: '0.7rem', color: '#64748b', fontWeight: 600 }}>
                {h.operador}
              </Typography>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.4 }}>
              <AccessTimeIcon sx={{ fontSize: 12, color: '#94a3b8' }} />
              <Typography sx={{ fontSize: '0.7rem', color: '#64748b' }}>
                {formatDateTime(h.desde)} {h.enCurso ? '→ ahora' : `→ ${formatDateTime(h.hasta)}`}
              </Typography>
            </Box>
          </Box>
        </Box>
      ))}
    </Box>
  </SectionCard>
)}
                    </Grid>
                  </Grid>

                  <Divider sx={{ mb: 2, borderColor: '#f5f6f7', flexShrink: 0 }} />
                  <Box sx={{ mt: 1 }}>
                    <SectionCard title="Registro" icon={<AccessTimeIcon sx={{ fontSize: '0.95rem' }} />} noBorder>
                      <Grid container spacing={1.5}>
                        <Grid size={6}>
                          <Box sx={{ p: 1.25, bgcolor: '#f8fafc', borderRadius: '6px', border: '1px solid #f1f5f9', textAlign: 'center' }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 0.5, mb: 0.4 }}>
                              <AccessTimeIcon sx={{ fontSize: '0.9rem', color: '#94a3b8' }} />
                              <Typography sx={{ color: '#94a3b8', fontWeight: 600, fontSize: '0.62rem', textTransform: 'uppercase' }}>Creado</Typography>
                            </Box>
                            <Typography sx={{ fontWeight: 600, color: '#1e293b', fontSize: '0.85rem' }}>
                              {localTicket.createdAt ? new Date(localTicket.createdAt).toLocaleDateString('es-VE', { day: '2-digit', month: 'short', year: 'numeric' }) : 'N/A'}
                            </Typography>
                            {localTicket.createdAt && (
                              <Typography sx={{ fontSize: '0.72rem', color: '#64748b', mt: 0.1 }}>
                                {new Date(localTicket.createdAt).toLocaleTimeString('es-VE', { hour: '2-digit', minute: '2-digit' })}
                              </Typography>
                            )}
                          </Box>
                        </Grid>
                        <Grid size={6}>
                          <Box sx={{ p: 1.25, bgcolor: '#f0f9ff', borderRadius: '6px', border: '1px solid #e0f2fe', textAlign: 'center' }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 0.5, mb: 0.4 }}>
                              <AccessTimeIcon sx={{ fontSize: '0.9rem', color: '#0284c7' }} />
                              <Typography sx={{ color: '#94a3b8', fontWeight: 600, fontSize: '0.62rem', textTransform: 'uppercase' }}>Actualizado</Typography>
                            </Box>
                            <Typography sx={{ fontWeight: 600, color: '#1e293b', fontSize: '0.85rem' }}>
                              {localTicket.updatedAt ? new Date(localTicket.updatedAt).toLocaleDateString('es-VE', { day: '2-digit', month: 'short', year: 'numeric' }) : 'N/A'}
                            </Typography>
                            {localTicket.updatedAt && (
                              <Typography sx={{ fontSize: '0.72rem', color: '#64748b', mt: 0.1 }}>
                                {new Date(localTicket.updatedAt).toLocaleTimeString('es-VE', { hour: '2-digit', minute: '2-digit' })}
                              </Typography>
                            )}
                          </Box>
                        </Grid>
                      </Grid>
                    </SectionCard>
                   
                  </Box>
                </Box>
              </Paper>
            </motion.div>
          </Modal>
          <TicketHoldDialog
            open={holdDialog.open}
            caseNumber={localTicket?.caseNumber}
            reason={holdDialog.reason}
            loading={holdLoading}
            onReasonChange={(reason) => setHoldDialog((prev) => ({ ...prev, reason }))}
            onConfirm={handleConfirmHold}
            onCancel={() => setHoldDialog({ open: false, reason: '' })}
          />
        </>
      )
      }
    </AnimatePresence >
  );
}