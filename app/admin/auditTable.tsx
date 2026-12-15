'use client';
import React, { useState } from 'react';
import {
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  Paper, Chip, Typography, Box, TablePagination, Skeleton, Tooltip,
} from '@mui/material';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import AddCircleIcon from '@mui/icons-material/AddCircle';
import LoginIcon from '@mui/icons-material/Login';
import LogoutIcon from '@mui/icons-material/Logout';
import ErrorIcon from '@mui/icons-material/Error';
import HistoryIcon from '@mui/icons-material/History';
import { AuditLog } from '@/lib/types/audit';
import { AuditDetailModal } from './auditDetailModal';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import 'dayjs/locale/es';
import { useIdResolver } from '../hooks/useIdResolver';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import PauseCircleIcon from '@mui/icons-material/PauseCircle';
import PlayCircleIcon from '@mui/icons-material/PlayCircle';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import RefreshIcon from '@mui/icons-material/Refresh';

dayjs.extend(relativeTime);
dayjs.locale('es');

interface Props {
  data: AuditLog[];
  loading: boolean;
  total: number;
  page: number;
  limit: number;
  onPageChange: (page: number) => void;
  onRowsPerPageChange?: (limit: number) => void;
}

const ACTION_CONFIG: Record<string, { 
  label: string; 
  color: 'success' | 'error' | 'warning' | 'info' | 'default'; 
  icon: React.ElementType;
  customBg?: string;
  customColor?: string;
  customBorder?: string;
}> = {
  LOGIN:              { label: 'Login',              color: 'default', icon: LoginIcon,        customBg: '#e8f5e9', customColor: '#2e7d32', customBorder: '#a5d6a7' },
  LOGOUT:             { label: 'Logout',             color: 'default', icon: LogoutIcon,       customBg: '#f5f5f5', customColor: '#616161', customBorder: '#e0e0e0' },
  LOGIN_FAILED:       { label: 'Login fallido',      color: 'default', icon: ErrorIcon,        customBg: '#ffebee', customColor: '#c62828', customBorder: '#ef9a9a' },
  CREATE:             { label: 'Crear',              color: 'default', icon: AddCircleIcon,    customBg: '#e3f2fd', customColor: '#1565c0', customBorder: '#90caf9' },
  UPDATE:             { label: 'Actualizar',         color: 'default', icon: EditIcon,         customBg: '#fff3e0', customColor: '#ef6c00', customBorder: '#ffcc80' },
  DELETE:             { label: 'Eliminar',           color: 'default', icon: DeleteIcon,       customBg: '#ffebee', customColor: '#c62828', customBorder: '#ef9a9a' },
  EXPORT:             { label: 'Exportar',           color: 'default', icon: HistoryIcon,      customBg: '#f3e5f5', customColor: '#6a1b9a', customBorder: '#ce93d8' },
  CAMBIO_CONTRASEÑA:  { label: 'Cambio Contraseña',  color: 'default', icon: LockOutlinedIcon, customBg: '#fff8e1', customColor: '#f57f17', customBorder: '#ffe082' },
  CIERRE_TICKET:      { label: 'Cierre',             color: 'default', icon: CheckCircleIcon,  customBg: '#e0f2f1', customColor: '#00695c', customBorder: '#80cbc4' },
  REAPERTURA_TICKET:  { label: 'Reapertura',         color: 'default', icon: RefreshIcon,      customBg: '#e1f5fe', customColor: '#0277bd', customBorder: '#81d4fa' },
  HOLD_TICKET:        { label: 'Hold',               color: 'default', icon: PauseCircleIcon,  customBg: '#e3f2fd', customColor: '#1565c0', customBorder: '#90caf9' },
  RESUME_TICKET:      { label: 'Reanudar',           color: 'default', icon: PlayCircleIcon,   customBg: '#e8f5e9', customColor: '#2e7d32', customBorder: '#a5d6a7' },
};

const extractRecordName = (log: AuditLog): string | undefined => {
  if (log.oldValue) {
    try {
      const oldValue = typeof log.oldValue === 'string' ? JSON.parse(log.oldValue) : log.oldValue;
      const name = oldValue?.valor || oldValue?.name || oldValue?.nombre || oldValue?.title || oldValue?.label;
      if (name) return name;
    } catch {
    }
  }
  return undefined;
}

const formatModuleName = (moduleId: string | undefined | null): string => {
  if (!moduleId) return '—';
  const modules: Record<string, string> = {
    TICKET: 'Tickets', TICKETS: 'Tickets', MISCELLANEOUS: 'Miscellaneous',
    SERVICE: 'Servicios', SERVICES: 'Servicios', USER: 'Usuarios', USERS: 'Usuarios',
    AUDIT: 'Auditoría', AUTH: 'Autenticación',
  };
  return modules[moduleId.toUpperCase()] || moduleId;
};

const extractTicketNumber = (log: any): string | null => {
  // Intenta extraer de newValue primero, luego de oldValue
  const sources = [log.newValue, log.oldValue];

  for (const source of sources) {
    if (!source) continue;
    try {
      const parsed = typeof source === 'string' ? JSON.parse(source) : source;
      if (parsed?.caseNumber || parsed?.numeroTicket) {
        return parsed.caseNumber || parsed.numeroTicket;
      }
    } catch {
      // Si falla el parseo, continúa con la siguiente fuente
    }
  }
  return null;
};

export default function AuditTable({ data, loading, total, page, limit, onPageChange, onRowsPerPageChange }: Props) {
  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null);
  const { resolveText } = useIdResolver();
  const handleRowClick = (log: AuditLog) => setSelectedLog(log);
  const handleCloseModal = () => setSelectedLog(null);

  if (loading && data.length === 0) {
    return (
      <Box sx={{ mt: 3 }}>
        {Array(5).fill(0).map((_, i) => <Skeleton key={i} height={50} />)}
      </Box>
    );
  }

  if (data.length === 0 && !loading) {
    return (
      <Box sx={{ mt: 4, textAlign: 'center', py: 5 }}>
        <Typography color="text.secondary">No se encontraron registros</Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ mt: 3 }}>
      <TableContainer component={Paper} sx={{ borderRadius: '12px', boxShadow: '0 2px 8px rgba(0,0,0,0.05)', border: '1px solid #f1f5f9' }}>
        <Table size="small">
          <TableHead>
            <TableRow sx={{ bgcolor: '#080769' }}>
              {['Fecha / Hora', 'Usuario', 'Acción', 'Módulo', 'IP', 'Detalles'].map((h) => (
                <TableCell key={h} sx={{ color: '#fff', fontWeight: 600 }}>{h}</TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {data.map((log) => {
              const config = ACTION_CONFIG[log.action] || { label: log.action, color: 'default' as const, icon: HistoryIcon };
              const IconComponent = config.icon;
              const dateValue = (log as any).eventDate || (log as any).createdAt || (log as any).timestamp;
              const eventDate = dateValue ? dayjs(dateValue) : null;
              const moduleId = (log as any).moduleId || (log as any).module;
              const moduleName = formatModuleName(moduleId);
              const recordName = log.action === 'DELETE' ? extractRecordName(log) : (log.details || '—');


              return (
                <TableRow key={log._id || Math.random()} hover onClick={() => handleRowClick(log)} sx={{ cursor: 'pointer', '&:hover': { bgcolor: '#f8fafc' }, transition: 'background-color 0.15s ease' }}>
                  <TableCell>
                    {eventDate ? (
                      <Box>
                        <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.85rem' }}>{eventDate.format('DD/MM/YYYY')}</Typography>
                        <Typography variant="caption" sx={{ color: '#64748b', fontSize: '0.75rem' }}>{eventDate.format('HH:mm:ss')}</Typography>
                      </Box>
                    ) : <Typography variant="body2" sx={{ color: '#94a3b8' }}>—</Typography>}
                  </TableCell>
                  <TableCell><Typography variant="body2" sx={{ fontSize: '0.85rem' }}>{log.userEmail || '—'}</Typography></TableCell>
                  <TableCell>
                    <Chip
                      icon={<IconComponent sx={{ fontSize: 16 }} />}
                      label={config.label}
                      size="small"
                      color={config.customBg ? 'default' : config.color}
                      sx={{
                        fontWeight: 600,
                        fontSize: '0.72rem',
                        ...(config.customBg && {
                          bgcolor: config.customBg,
                          color: config.customColor,
                          border: `1px solid ${config.customBorder}`,
                          '& .MuiChip-icon': { color: config.customColor },
                        }),
                      }}
                    />
                  </TableCell>
                  <TableCell>
                    {moduleName !== '—' ? (
                      <Chip label={moduleName} size="small" variant="outlined" sx={{ fontWeight: 600, fontSize: '0.72rem', borderColor: '#e2e8f0' }} />
                    ) : <Typography variant="body2" sx={{ color: '#94a3b8' }}>—</Typography>}
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2" sx={{ fontFamily: 'monospace', fontSize: '0.8rem', color: '#475569', bgcolor: '#f1f5f9', px: 1, py: 0.3, borderRadius: '4px', display: 'inline-block' }}>
                      {log.ipAddress || '—'}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    {(() => {
                      const ticketNumber = extractTicketNumber(log);
                      let displayDetails = resolveText(log.details) || '—';

                      if (ticketNumber && /ID:\s*[a-fA-F0-9]{24}/i.test(displayDetails)) {
                        displayDetails = displayDetails.replace(/ID:\s*[a-fA-F0-9]{24}/i, `Ticket: ${ticketNumber}`);
                      }

                      return (
                        <Tooltip title={displayDetails}>
                          <Typography variant="body2" sx={{ maxWidth: 250, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: '0.8rem', color: '#64748b' }}>
                            {displayDetails}
                          </Typography>
                        </Tooltip>
                      );
                    })()}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableContainer>

      <TablePagination
        component="div"
        count={total}
        page={page - 1}
        rowsPerPage={limit}
        onPageChange={(_, p) => onPageChange(p + 1)}
        onRowsPerPageChange={(event) => {
          if (onRowsPerPageChange) {
            onRowsPerPageChange(parseInt(event.target.value, 10));
          }
        }}
        rowsPerPageOptions={[10, 50, 100]}
        labelRowsPerPage="Registros por página"
        labelDisplayedRows={({ from, to, count }) => `${from}-${to} de ${count}`}
        sx={{ '& .MuiTablePagination-toolbar': { fontSize: '0.85rem' } }}
      />

      <AuditDetailModal open={!!selectedLog} onClose={handleCloseModal} log={selectedLog} />
    </Box>
  );
}