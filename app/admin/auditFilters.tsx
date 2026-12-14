'use client';
import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Typography, Card, CardContent, Grid, TextField, MenuItem, Button,
  Stack, CircularProgress, Alert, Chip, InputAdornment, Box,
} from '@mui/material';
import {
  FilterList as FilterIcon, RestartAlt as ResetIcon, Download as DownloadIcon,
  Search as SearchIcon, Person as PersonIcon, ConfirmationNumber as TicketIcon,
  Bolt as BoltIcon,
} from '@mui/icons-material';
import { LocalizationProvider, DatePicker } from '@mui/x-date-pickers';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import dayjs, { Dayjs } from 'dayjs';
import { getAuditLogs, getUsers, exportAuditExcel } from '@/lib/api';
import { AuditLog } from '@/lib/types/audit';
import AuditTable from './auditTable';

const ACTIONS = [
  { value: 'LOGIN', label: 'Inicio de Sesión' },
  { value: 'LOGOUT', label: 'Cierre de Sesión' },
  { value: 'LOGIN_FAILED', label: 'Login Fallido' },
  { value: 'CREATE', label: 'Creación' },
  { value: 'UPDATE', label: 'Actualización' },
  { value: 'DELETE', label: 'Eliminación' },
  { value: 'EXPORT', label: 'Exportación' },
  { value: 'CAMBIO_CONTRASEÑA', label: 'Cambio de Contraseña' },
  { value: 'CIERRE_TICKET', label: 'Cierre de Ticket' },
  { value: 'REAPERTURA_TICKET', label: 'Reapertura de Ticket' },
];

// ✅ Configuración de iconos por campo (evita repetir InputAdornment)
const FIELD_ICONS = {
  userId: <PersonIcon sx={{ color: '#64748b', fontSize: 20 }} />,
  action: <BoltIcon sx={{ color: '#64748b', fontSize: 20 }} />,
  ticket: <TicketIcon sx={{ color: '#64748b', fontSize: 20 }} />,
};

const startAdornment = (icon: React.ReactNode) => (
  <InputAdornment position="start">{icon}</InputAdornment>
);

export default function AuditFilters() {
  const [filters, setFilters] = useState({
    userId: '', ticket: '', action: '',
    startDate: null as Dayjs | null, endDate: null as Dayjs | null,
  });
  const [users, setUsers] = useState<any[]>([]);
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0 });

  const loadUsers = useCallback(async () => {
    try {
      const result = await getUsers();
      setUsers(result.data || []);
    } catch (err) {
      console.error('Error loading users:', err);
    }
  }, []);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params: any = { page: pagination.page, limit: pagination.limit };

      if (filters.userId) params.userId = filters.userId;
      if (filters.action) params.action = filters.action;
      if (filters.ticket) params.ticket = filters.ticket;
      if (filters.startDate) {
        params.startDate = dayjs(filters.startDate).startOf('day').toISOString();
      }
      if (filters.endDate) {
        params.endDate = dayjs(filters.endDate).endOf('day').toISOString();
      }

      const response = await getAuditLogs(params);
      setLogs(response.data.data || []);
      setPagination((prev) => ({
        ...prev,
        total: response.data.total || 0,
        totalPages: response.data.totalPages || 0
      }));
    } catch (err) {
      console.error('❌ [Frontend] Error:', err);
      setError('Error al cargar los registros de auditoría');
    } finally {
      setLoading(false);
    }
  }, [filters, pagination.page, pagination.limit]);

  useEffect(() => { loadUsers(); }, [loadUsers]);
  useEffect(() => { loadLogs(); }, [loadLogs]);

  const handleFilterChange = useCallback((field: string, value: any) => {
    setFilters((prev) => ({ ...prev, [field]: value }));
    setPagination((prev) => ({ ...prev, page: 1 }));
  }, []);

  const handleReset = useCallback(() => {
    setFilters({ userId: '', action: '', ticket: '', startDate: null, endDate: null });
    setPagination((prev) => ({ ...prev, page: 1 }));
  }, []);

  const handleRowsPerPageChange = useCallback((newLimit: number) => {
    setPagination((prev) => ({ ...prev, limit: newLimit, page: 1 }));
  }, []);

  const handlePageChange = useCallback((newPage: number) => {
    setPagination((prev) => ({ ...prev, page: newPage }));
  }, []);

  const handleExport = useCallback(async () => {
    try {
      const params: any = {};
      if (filters.userId) params.userId = filters.userId;
      if (filters.action) params.action = filters.action;
      if (filters.ticket) params.ticket = filters.ticket;
      if (filters.startDate) params.startDate = dayjs(filters.startDate).startOf('day').toISOString();
      if (filters.endDate) params.endDate = dayjs(filters.endDate).endOf('day').toISOString();

      const response = await exportAuditExcel(params);
      const blob =
        response.data instanceof Blob
          ? response.data
          : new Blob([response.data], {
              type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            });

      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `auditoria-${dayjs().format('YYYY-MM-DD')}.xlsx`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('❌ [AuditFilters] Error exportando:', err);
      setError('Error al exportar el reporte de auditoría');
    }
  }, [filters]);

  const hasActiveFilters = useMemo(
    () => filters.userId || filters.action || filters.ticket || filters.startDate || filters.endDate,
    [filters],
  );

  return (
    <LocalizationProvider dateAdapter={AdapterDayjs}>
      <Card elevation={0} sx={{ borderRadius: '16px', border: '1px solid', borderColor: 'divider' }}>
        <CardContent sx={{ p: 3 }}>
          {/* Header */}
          <Stack direction="row" spacing={1} alignItems="center" mb={2.5}>
            <FilterIcon sx={{ color: '#080769' }} fontSize="small" />
            <Typography variant="subtitle1" sx={{ fontWeight: 700, color: '#080769' }}>
              Filtros de Auditoría
            </Typography>
            {hasActiveFilters && (
              <Chip label="Filtros activos" size="small" color="primary" sx={{ ml: 'auto' }} />
            )}
          </Stack>

          {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>{error}</Alert>}

          {/* ✅ Contenedor visual de filtros con fondo sutil */}
          <Box
            sx={{
              p: 2.5,
              bgcolor: '#f8fafc',
              borderRadius: '12px',
              border: '1px solid #e2e8f0',
              mb: 2,
            }}
          >
            {/* Fila 1: Usuario + Acción + Ticket (3 columnas iguales) */}
            <Grid container spacing={2} sx={{ mb: 2 }}>
              <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                <TextField
                  select fullWidth size="small" label="Usuario"
                  value={filters.userId}
                  onChange={(e) => handleFilterChange('userId', e.target.value)}
                  InputProps={{ startAdornment: startAdornment(FIELD_ICONS.userId) }}
                  sx={{ bgcolor: '#fff' }}
                >
                  <MenuItem value="">Todos</MenuItem>
                  {users.map((user) => (
                    <MenuItem key={user._id} value={user._id}>
                      {user.primerNombre} {user.primerApellido}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>

              <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                <TextField
                  select fullWidth size="small" label="Acción"
                  value={filters.action}
                  onChange={(e) => handleFilterChange('action', e.target.value)}
                  InputProps={{ startAdornment: startAdornment(FIELD_ICONS.action) }}
                  sx={{ bgcolor: '#fff' }}
                >
                  <MenuItem value="">Todas</MenuItem>
                  {ACTIONS.map((action) => (
                    <MenuItem key={action.value} value={action.value}>{action.label}</MenuItem>
                  ))}
                </TextField>
              </Grid>

              <Grid size={{ xs: 12, sm: 12, md: 4 }}>
                <TextField
                  fullWidth size="small" label="Ticket"
                  placeholder="Ej: DIST-883705"
                  value={filters.ticket}
                  onChange={(e) => handleFilterChange('ticket', e.target.value.toUpperCase())}
                  InputProps={{
                    startAdornment: startAdornment(FIELD_ICONS.ticket),
                    sx: { bgcolor: '#fff', '& input': { fontFamily: 'monospace', fontWeight: 600, letterSpacing: '0.5px' } },
                  }}
                />
              </Grid>
            </Grid>

            {/* Fila 2: Fechas + Botones (3 columnas simétricas) */}
            <Grid container spacing={2} alignItems="center">
              <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                <DatePicker
                  label="Fecha de inicio" value={filters.startDate}
                  onChange={(newValue) => handleFilterChange('startDate', newValue)}
                  slotProps={{
                    textField: {
                      size: 'small', fullWidth: true,
                      sx: { bgcolor: '#fff', '& .MuiOutlinedInput-root': { bgcolor: '#fff' } },
                    },
                  }}
                />
              </Grid>

              <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                <DatePicker
                  label="Fecha final" value={filters.endDate}
                  onChange={(newValue) => handleFilterChange('endDate', newValue)}
                  slotProps={{
                    textField: {
                      size: 'small', fullWidth: true,
                      sx: { bgcolor: '#fff', '& .MuiOutlinedInput-root': { bgcolor: '#fff' } },
                    },
                  }}
                />
              </Grid>

              {/* ✅ Botones en su propia columna, alineados a la derecha */}
              <Grid size={{ xs: 12, md: 4 }}>
                <Stack
                  direction="row"
                  spacing={1}
                  justifyContent={{ xs: 'stretch', md: 'flex-end' }}
                  sx={{ width: '100%' }}
                >
                  <Button
                    variant="contained" onClick={loadLogs} disabled={loading}
                    startIcon={loading ? <CircularProgress size={16} color="inherit" /> : <SearchIcon />}
                    sx={{
                      bgcolor: '#080769', borderRadius: '8px', textTransform: 'none',
                      fontWeight: 600, px: 2, minWidth: 'auto',
                      '&:hover': { bgcolor: '#0a0980' },
                    }}
                  >
                    Buscar
                  </Button>
                  <Button
                    variant="outlined" color="inherit" onClick={handleReset}
                    startIcon={<ResetIcon />}
                    sx={{
                      borderRadius: '8px', textTransform: 'none', px: 2,
                      borderColor: '#cbd5e1', color: '#475569',
                      '&:hover': { borderColor: '#080769', color: '#080769', bgcolor: '#f8fafc' },
                    }}
                  >
                    Limpiar
                  </Button>
                  <Button
                    variant="contained" onClick={handleExport}
                    startIcon={<DownloadIcon />}
                    sx={{
                      bgcolor: '#2e7d32', borderRadius: '8px', textTransform: 'none',
                      fontWeight: 600, px: 2,
                      '&:hover': { bgcolor: '#1b5e20' },
                    }}
                  >
                    Excel
                  </Button>
                </Stack>
              </Grid>
            </Grid>
          </Box>

          <AuditTable
            data={logs}
            loading={loading}
            total={pagination.total}
            page={pagination.page}
            limit={pagination.limit}
            onPageChange={handlePageChange}
            onRowsPerPageChange={handleRowsPerPageChange}
          />
        </CardContent>
      </Card>
    </LocalizationProvider>
  );
}