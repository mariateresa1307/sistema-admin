'use client';
import { useMemo, useState } from 'react';
import {
  Paper, Typography, Box, alpha, Chip, Table, TableBody,
  TableCell, TableContainer, TableHead, TableRow,
} from '@mui/material';
import Grid from '@mui/material/Grid';
import { motion } from 'framer-motion';
import {
  TrendingUp, Assessment, People, Phone, Email, Message,
  LocationOn, HelpOutline,
} from '@mui/icons-material';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { ReportePreview } from 'app/utils/types';
import { ModalDetailReport, TicketDetalle } from '../components/modalDetailReportC';

// ==========================================
// KPI CARD
// ==========================================
interface KpiCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  details?: { cerrados?: number; recibidos?: number; distribucion?: number; totalGeneral?: number; };
}

const getCardStyle = (title: string) => {
  const t = (title || '').toLowerCase();
  if (t.includes('rotación') || t.includes('rotacion') || t.includes('diurna')) return { color: '#1976d2', icon: <TrendingUp /> };
  if (t.includes('nocturna')) return { color: '#7b1fa2', icon: <TrendingUp /> };
  if (t.includes('eficiencia') || t.includes('cierre')) return { color: '#ef6c00', icon: <Assessment /> };
  if (t.includes('operador')) return { color: '#0288d1', icon: <People /> };
  return { color: '#080769', icon: <Assessment /> };
};

const KpiItem = ({ title, value, subtitle, details }: KpiCardProps) => {
  const { color, icon } = getCardStyle(title);
  return (
    <motion.div whileHover={{ y: -6 }} whileTap={{ scale: 0.98 }} style={{ width: '100%', height: '100%' }}>
      <Paper elevation={0} sx={{
        width: '100%', p: '24px', borderRadius: '12px', bgcolor: '#ffffff',
        border: `1px solid ${alpha(color, 0.15)}`, position: 'relative', overflow: 'hidden',
        transition: 'all 0.3s ease', height: '100%',
        '&:hover': { boxShadow: `0 12px 24px -8px ${alpha(color, 0.25)}`, borderColor: alpha(color, 0.4) },
      }}>
        <Box sx={{ position: 'absolute', top: -20, right: -20, width: 80, height: 80, borderRadius: '50%', bgcolor: alpha(color, 0.06) }} />
        <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 3 }}>
          <Typography variant="caption" sx={{ fontWeight: 700, color: '#64748b', backgroundColor: alpha(color, 0.1), px: 2, py: 1, borderRadius: '9999px', fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            {title}
          </Typography>
          <Box sx={{ color, display: 'flex', alignItems: 'center', '& svg': { fontSize: '1.2rem' } }}>{icon}</Box>
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1 }}>
          <Typography variant="h3" sx={{ fontWeight: 800, color: '#0f172a', letterSpacing: '-0.02em', fontSize: '2rem' }}>{value}</Typography>
        </Box>
        {subtitle && (
          <Typography variant="body2" sx={{ color: '#8fa6c7', fontWeight: 600, mt: 1.5, display: 'block', fontSize: '1.10rem' }}>{subtitle}</Typography>
        )}
        {details && (
          <Box sx={{ mt: 2, pt: 2, borderTop: `1px solid ${alpha(color, 0.1)}` }}>
            {details.recibidos !== undefined && details.cerrados !== undefined && (
              <Typography variant="caption" sx={{ color: '#64748b', display: 'block', mb: 0.5 }}>{details.cerrados} cerrados de {details.recibidos} recibidos</Typography>
            )}
            {details.distribucion !== undefined && (
              <Typography variant="caption" sx={{ color: '#64748b', display: 'block', mb: 0.5 }}>{details.distribucion.toFixed(2)}% de tickets distribuido a este turno</Typography>
            )}
            {details.totalGeneral !== undefined && (
              <Typography variant="caption" sx={{ color: '#8fa6c7', display: 'block', fontSize: '0.75rem' }}>Total: {details.totalGeneral} tickets</Typography>
            )}
          </Box>
        )}
      </Paper>
    </motion.div>
  );
};

const KpiCardGrid = (props: KpiCardProps) => (
  <Grid size={{ xs: 12, sm: 6, md: 4 }}><KpiItem {...props} /></Grid>
);

// ==========================================
// TIPOS
// ==========================================
interface TicketPorOperador {
  name: string;
  cantidad: number;
  total: number;
  comoResponsable: number;
  comoAsignado: number;
  cerrados?: number;
  porMedioEscalamiento?: Record<string, number>;
}

interface GrupoCReportPreview extends ReportePreview {
  ticketsPorOperador?: TicketPorOperador[];
  promedioPorOperador?: number;
  cantidadOperadores?: number;
  totalTicketsCerrados?: number;
  totalTicketsActivos?: number;
  totalTicketsGeneral?: number;
  ticketsDia?: number;
  ticketsNoche?: number;
  ticketsDetalle?: TicketDetalle[];
}

interface Props { reportPreview: ReportePreview; }

// ==========================================
// HELPERS
// ==========================================
const COLORES_BARRA = ['#1976d2', '#7b1fa2', '#388e3c', '#ef6c00', '#c62828', '#0288d1', '#0277bd', '#f57c00', '#d32f2f', '#5e35b1'];
const MEDIOS_COLORES: Record<string, string> = {
  TELEFONO: '#1976d2', LLAMADA: '#1976d2', EMAIL: '#7b1fa2', CORREO: '#7b1fa2',
  WHATSAPP: '#25D366', CHAT: '#0288d1', PRESENCIAL: '#ef6c00', EN_PERSONA: '#ef6c00',
  TICKET: '#c62828', ZOHO: '#0288d1', GESTORES: '#5e35b1', SISTEMA: '#64748b', OTRO: '#94a3b8',
};
const getMedioColor = (medio: string): string => MEDIOS_COLORES[medio.toUpperCase().trim()] || MEDIOS_COLORES.OTRO;
const getMedioIcon = (medio: string) => {
  const key = medio.toUpperCase().trim();
  if (key === 'TELEFONO' || key === 'LLAMADA') return <Phone sx={{ fontSize: 14 }} />;
  if (key === 'EMAIL' || key === 'CORREO') return <Email sx={{ fontSize: 14 }} />;
  if (key === 'WHATSAPP' || key === 'CHAT') return <Message sx={{ fontSize: 14 }} />;
  if (key === 'PRESENCIAL' || key === 'EN_PERSONA') return <LocationOn sx={{ fontSize: 14 }} />;
  return <HelpOutline sx={{ fontSize: 14 }} />;
};

// ==========================================
// COMPONENTE PRINCIPAL
// ==========================================
export const GrupoC = ({ reportPreview }: Props) => {
  const [selectedOperator, setSelectedOperator] = useState<string | null>(null);

  if (!reportPreview) {
    return (
      <Box sx={{ p: 4, textAlign: 'center', color: 'text.secondary', minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Typography variant="h6">Cargando datos del reporte...</Typography>
      </Box>
    );
  }

  const data = reportPreview as GrupoCReportPreview;
  const { ticketsPorOperador = [], promedioPorOperador = 0, cantidadOperadores = 0, ticketsDetalle = [] } = data;

  const cardDiurna = reportPreview.cards?.find(c => (c.title.toLowerCase().includes('rotación') || c.title.toLowerCase().includes('rotacion')) && c.title.toLowerCase().includes('diurna'));
  const cardNocturna = reportPreview.cards?.find(c => (c.title.toLowerCase().includes('rotación') || c.title.toLowerCase().includes('rotacion')) && c.title.toLowerCase().includes('nocturna'));
  const cardEficiencia = reportPreview.cards?.find(c => c.title.toLowerCase().includes('eficiencia') && c.title.toLowerCase().includes('cierre'));

  const tasaRotacionDiurna = cardDiurna?.value || '0%';
  const tasaRotacionNocturna = cardNocturna?.value || '0%';
  const eficienciaCierre = cardEficiencia?.value || '0%';

  const extraerNumeroDelSubtitle = (subtitle: string | undefined): number => {
    if (!subtitle) return 0;
    const match = subtitle.match(/total\s+(\d+)\s+tickets/i);
    return match ? parseInt(match[1], 10) : 0;
  };

  const recibidosDia = extraerNumeroDelSubtitle(cardDiurna?.subtitle) || data.ticketsDia || 0;
  const recibidosNoche = extraerNumeroDelSubtitle(cardNocturna?.subtitle) || data.ticketsNoche || 0;
  const totalGeneral = data.totalTicketsGeneral || (recibidosDia + recibidosNoche);
  const cerradosDia = Math.round((parseFloat(tasaRotacionDiurna) / 100) * recibidosDia);
  const cerradosNoche = Math.round((parseFloat(tasaRotacionNocturna) / 100) * recibidosNoche);
  const distribucionDia = totalGeneral > 0 ? (recibidosDia / totalGeneral) * 100 : 0;
  const distribucionNoche = totalGeneral > 0 ? (recibidosNoche / totalGeneral) * 100 : 0;

  const operadoresOrdenados = useMemo(() => [...ticketsPorOperador].sort((a, b) => b.total - a.total), [ticketsPorOperador]);
  const chartData = operadoresOrdenados.map((op, index) => ({ name: op.name, cantidad: op.total, color: COLORES_BARRA[index % COLORES_BARRA.length] }));

  const { mediosOrdenados } = useMemo(() => {
    const medios = new Set<string>();
    ticketsPorOperador.forEach((op) => {
      if (op.porMedioEscalamiento) {
        Object.entries(op.porMedioEscalamiento).forEach(([medio]) => {
          if (medio && medio.trim()) medios.add(medio.toUpperCase());
        });
      }
    });
    return { mediosOrdenados: Array.from(medios).sort() };
  }, [ticketsPorOperador]);

  return (
    <Box sx={{ p: { xs: 2, md: 3 }, bgcolor: '#f8fafc', minHeight: '100%' }}>
      {/* KPIs */}
      <Grid container spacing={3} sx={{ mb: 5 }}>
        <KpiCardGrid title="Tasa Rotación Diurna" value={tasaRotacionDiurna} subtitle="Turno 7am-7pm" details={{ recibidos: recibidosDia, cerrados: cerradosDia, distribucion: distribucionDia }} />
        <KpiCardGrid title="Tasa Rotación Nocturna" value={tasaRotacionNocturna} subtitle="Turno 7pm-7am" details={{ recibidos: recibidosNoche, cerrados: cerradosNoche, distribucion: distribucionNoche }} />
        <KpiCardGrid title="Eficiencia de Cierre" value={eficienciaCierre} subtitle="Tickets cerrados/recibidos" details={{ recibidos: totalGeneral, cerrados: data.totalTicketsCerrados || 0 }} />
      </Grid>

      {/* Gráfica */}
      <Box sx={{ mb: 5 }}>
        <Typography variant="h6" sx={{ fontWeight: 700, mb: 3, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Box sx={{ p: 1, borderRadius: 2, bgcolor: alpha('#0288d1', 0.1), display: 'flex' }}><People sx={{ color: '#0288d1', fontSize: '1.2rem' }} /></Box>
          Distribución de Tickets por Operador
        </Typography>
        <Paper sx={{ p: 3, borderRadius: 3, boxShadow: '0 2px 8px rgba(0,0,0,0.04)', border: '1px solid #e2e8f0', bgcolor: '#ffffff' }}>
          <Box sx={{ height: 400 }}>
            {chartData.length === 0 ? (
              <Box sx={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 2, p: 3 }}>
                <People sx={{ fontSize: 64, color: '#cbd5e1' }} />
                <Typography color="text.secondary">No hay datos de tickets por operador disponibles.</Typography>
              </Box>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 60 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="name" angle={-45} textAnchor="end" height={80} tick={{ fontSize: 11, fill: '#334155', fontWeight: 500 }} interval={0} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <Tooltip cursor={{ fill: alpha('#0288d1', 0.05) }} contentStyle={{ backgroundColor: '#fff', border: '1px solid #e2e8f0', borderRadius: '8px', boxShadow: '0 4px 12px rgba(0,0,0,0.08)', padding: '10px 14px' }} formatter={(value) => [`${value ?? 0} tickets`, 'Cantidad']} />
                  <Bar dataKey="cantidad" radius={[6, 6, 0, 0]} barSize={40}>
                    {chartData.map((entry, index) => (<Cell key={`cell-${index}`} fill={entry.color} />))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </Box>
        </Paper>
      </Box>

      {/* Tabla con click */}
      <Box sx={{ mb: 5 }}>
        <Typography variant="h6" sx={{ fontWeight: 700, mb: 3, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Box sx={{ p: 1, borderRadius: 2, bgcolor: alpha('#ef6c00', 0.1), display: 'flex' }}><Assessment sx={{ color: '#ef6c00', fontSize: '1.2rem' }} /></Box>
          Detalle por Operador y Medio de Escalamiento
          <Typography variant="caption" sx={{ ml: 1, color: '#94a3b8', fontWeight: 500, fontStyle: 'italic' }}>(Click en un operador para ver sus tickets)</Typography>
        </Typography>
        <Paper sx={{ borderRadius: 3, boxShadow: '0 2px 8px rgba(0,0,0,0.04)', border: '1px solid #e2e8f0', overflow: 'hidden' }}>
          <TableContainer sx={{ maxHeight: 600, overflow: 'auto' }}>
            <Table stickyHeader size="small">
              <TableHead>
                <TableRow>
                  <TableCell sx={{ bgcolor: '#080769', color: '#fff', fontWeight: 700, position: 'sticky', left: 0, zIndex: 2, minWidth: 220 }}>Operador</TableCell>
                  <TableCell align="center" sx={{ bgcolor: '#080769', color: '#fff', fontWeight: 700, minWidth: 70 }}>Resp.</TableCell>
                  <TableCell align="center" sx={{ bgcolor: '#080769', color: '#fff', fontWeight: 700, minWidth: 70 }}>Asig.</TableCell>
                  <TableCell align="center" sx={{ bgcolor: '#080769', color: '#fff', fontWeight: 700, minWidth: 70 }}>Cerr.</TableCell>
                  {mediosOrdenados.map(medio => (
                    <TableCell key={medio} align="center" sx={{ bgcolor: '#080769', color: '#fff', fontWeight: 700, minWidth: 90 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 0.5 }}>
                        {getMedioIcon(medio)}
                        <Typography sx={{ fontSize: '0.65rem', fontWeight: 700, textTransform: 'uppercase', lineHeight: 1 }}>{medio}</Typography>
                      </Box>
                    </TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {operadoresOrdenados.map((op, i) => (
                  <TableRow
                    key={i}
                    onClick={() => setSelectedOperator(op.name)}
                    sx={{ '&:hover': { bgcolor: '#eef2ff', cursor: 'pointer' }, '&:nth-of-type(even)': { bgcolor: '#fafbfc' }, '&:nth-of-type(even):hover': { bgcolor: '#eef2ff' } }}
                  >
                    <TableCell sx={{ fontWeight: 600, color: '#1e293b', position: 'sticky', left: 0, bgcolor: '#fff', zIndex: 1, borderBottom: '1px solid #e2e8f0' }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Box sx={{ width: 24, height: 24, borderRadius: '50%', bgcolor: alpha(COLORES_BARRA[i % COLORES_BARRA.length], 0.15), color: COLORES_BARRA[i % COLORES_BARRA.length], display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '0.7rem', flexShrink: 0 }}>{i + 1}</Box>
                        {op.name}
                      </Box>
                    </TableCell>
                    <TableCell align="center" sx={{ color: '#0288d1', fontWeight: 600 }}>{op.comoResponsable}</TableCell>
                    <TableCell align="center" sx={{ color: '#7b1fa2', fontWeight: 600 }}>{op.comoAsignado}</TableCell>
                    <TableCell align="center" sx={{ color: '#2e7d32', fontWeight: 700 }}>{op.cerrados || 0}</TableCell>
                    {mediosOrdenados.map(medio => {
                      const cantidad = op.porMedioEscalamiento?.[medio] || op.porMedioEscalamiento?.[medio.toLowerCase()] || 0;
                      return (
                        <TableCell key={medio} align="center">
                          {cantidad > 0 ? (
                            <Chip label={cantidad} size="small" sx={{ bgcolor: alpha(getMedioColor(medio), 0.12), color: getMedioColor(medio), fontWeight: 700, fontSize: '0.75rem', height: '24px', minWidth: '32px' }} />
                          ) : (
                            <Typography sx={{ color: '#cbd5e1', fontSize: '0.75rem' }}>-</Typography>
                          )}
                        </TableCell>
                      );
                    })}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      </Box>

      {/* Métricas generales */}
      <Box>
        <Typography variant="h6" sx={{ fontWeight: 700, mb: 3, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Box sx={{ p: 1, borderRadius: 2, bgcolor: alpha('#7b1fa2', 0.1), display: 'flex' }}><Assessment sx={{ color: '#7b1fa2', fontSize: '1.2rem' }} /></Box>
          Métricas Generales
        </Typography>
        <Paper sx={{ p: 4, borderRadius: 3, boxShadow: '0 2px 8px rgba(0,0,0,0.04)', border: '1px solid #e2e8f0', bgcolor: '#ffffff' }}>
          <Grid container spacing={3}>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <Box sx={{ textAlign: 'center', p: 3.5, bgcolor: alpha('#0288d1', 0.04), borderRadius: 3, border: `1px solid ${alpha('#0288d1', 0.15)}`, height: '100%' }}>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5, fontSize: '0.85rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Total Operadores</Typography>
                <Typography variant="h2" sx={{ fontWeight: 800, color: '#0288d1', fontSize: '3rem', lineHeight: 1 }}>{cantidadOperadores}</Typography>
                <Typography variant="caption" sx={{ color: '#8fa6c7', fontWeight: 500, mt: 1, display: 'block' }}>Operadores únicos</Typography>
              </Box>
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <Box sx={{ textAlign: 'center', p: 3.5, bgcolor: alpha('#7b1fa2', 0.04), borderRadius: 3, border: `1px solid ${alpha('#7b1fa2', 0.15)}`, height: '100%' }}>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5, fontSize: '0.85rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Promedio por Operador</Typography>
                <Typography variant="h2" sx={{ fontWeight: 800, color: '#7b1fa2', fontSize: '3rem', lineHeight: 1 }}>{promedioPorOperador}%</Typography>
                <Typography variant="caption" sx={{ color: '#8fa6c7', fontWeight: 500, mt: 1, display: 'block' }}>Tickets por operador</Typography>
              </Box>
            </Grid>
            <Grid size={{ xs: 12, md: 4 }}>
              <Box sx={{ textAlign: 'center', p: 3.5, bgcolor: alpha('#ef6c00', 0.04), borderRadius: 3, border: `1px solid ${alpha('#ef6c00', 0.15)}`, height: '100%' }}>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5, fontSize: '0.85rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Total Tickets</Typography>
                <Typography variant="h2" sx={{ fontWeight: 800, color: '#ef6c00', fontSize: '3rem', lineHeight: 1 }}>{totalGeneral}</Typography>
                <Typography variant="caption" sx={{ color: '#8fa6c7', fontWeight: 500, mt: 1, display: 'block' }}>{data.totalTicketsActivos || 0} Activos | {data.totalTicketsCerrados || 0} Cerrados</Typography>
              </Box>
            </Grid>
          </Grid>
        </Paper>
      </Box>

      {/* ✅ MODAL SEPARADO */}
      <ModalDetailReport
        open={!!selectedOperator}
        onClose={() => setSelectedOperator(null)}
        operatorName={selectedOperator}
        ticketsDetalle={ticketsDetalle}
      />
    </Box>
  );
};