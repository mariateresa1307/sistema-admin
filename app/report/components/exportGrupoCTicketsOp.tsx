import ExcelJS from 'exceljs';
import type { TicketDetalle } from './modalDetailReportC';

// ==========================================
// HELPERS
// ==========================================
const saveAs = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
};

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

// ✅ IMPLEMENTACIÓN REAL (antes estaba como throw new Error)
const formatMinutos = (minutos: number): string => {
    if (!minutos || minutos === 0) return '0m';
    const h = Math.floor(minutos / 60);
    const m = minutos % 60;
    return h > 0 ? `${h}h ${m}m` : `${m}m`;
};

// ==========================================
// EXPORTACIÓN
// ==========================================
export const exportGrupoCTickets = async (
    operatorName: string | null,
    ticketsResponsable: TicketDetalle[],
    ticketsAsignados: TicketDetalle[],
    ticketsCerrados: TicketDetalle[],
): Promise<void> => {
    const total = ticketsResponsable.length + ticketsAsignados.length + ticketsCerrados.length;
    if (total === 0) return;

    const workbook = new ExcelJS.Workbook();

    // ✅ Header corregido: "Tiempo Asignado" (sin "(min)") ya que el formato es "2h 15m"
    const HEADERS = [
        'Caso', 'Tipo Incidencia', 'Tipo Cliente', 'Estado',
        'Escalado Por', 'Tiempo Asignado (este operador)', 'Tiempo Total Asignado',
        'Historial de Asignaciones', 
        'Inicio Falla', 'Hora Cierre',
        'Duración', 'Turno', 'Responsable', 'Asignado', 'Cerrado Por',
    ];

    const headerStyle = {
        font: { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 },
        fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF080769' } },
        alignment: { horizontal: 'center', vertical: 'middle' },
        border: {
            top: { style: 'thin', color: { argb: 'FF06054A' } },
            bottom: { style: 'thin', color: { argb: 'FF06054A' } },
            left: { style: 'thin', color: { argb: 'FF06054A' } },
            right: { style: 'thin', color: { argb: 'FF06054A' } },
        },
    };

    const addSheet = (name: string, tickets: TicketDetalle[]) => {
        const ws = workbook.addWorksheet(name);

        // ✅ Anchos de columna ajustados (13 columnas ahora)
      ws.columns = HEADERS.map((h, i) => ({
  header: h,
  key: `col${i}`,
  width:
    i === 1 ? 25 :    // Tipo Incidencia
    i === 3 ? 12 :    // Estado
    i === 4 ? 18 :    // Escalado
    i === 5 || i === 6 ? 20 :  // Tiempos
    i === 7 ? 40 :    // Historial (más ancho)
    i === 8 || i === 9 ? 20 :  // Fechas
    i === 12 || i === 13 || i === 14 ? 22 :  // Operadores
    15,
}));

        const headerRow = ws.getRow(1);
        headerRow.values = HEADERS;
        headerRow.eachCell((cell) => {
            Object.assign(cell, headerStyle);
        });
        headerRow.height = 22;

        if (tickets.length > 0) {
            tickets.forEach((t) => {
                const row = ws.addRow([
                    t.caseNumber,
                    t.tipoIncidencia || '-',
                    t.tipoCliente || '-',
                    t.status,
                    t.escaladoPor || '-',
                    formatMinutos(t.tiempoAsignadoOperador),  // Tiempo del operador actual
                    formatMinutos(t.tiempoTotalAsignado),     // Total acumulado
                    // Historial formateado como texto
                    t.historialAsignaciones?.length > 0
                        ? t.historialAsignaciones.map(h => `${h.operador}: ${h.duracionFormateada}`).join('\n')
                        : 'Sin historial',
                    formatFecha(t.horaInicioFalla),
                    formatFecha(t.horaCierre),
                    t.duracion,
                    t.turno,
                    t.operadorResponsable,
                    t.operadorAsignado,
                    t.operadorCierre,
                ]);

                row.eachCell((cell, colNumber) => {
  cell.border = {
    top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
    bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
    left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
    right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
  };
  cell.alignment = { vertical: 'middle', wrapText: true };

                    // Columna 4 = Estado (colNumber es 1-based)
                   if (colNumber === 4) {
    const status = String(cell.value || '').toUpperCase();
    if (status === 'CERRADO') {
      cell.font = { color: { argb: 'FF991B1B' }, bold: true };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF2F2' } };
    } else if (status === 'EN GESTIÓN' || status === 'EN GESTION') {
      cell.font = { color: { argb: 'FF92400E' }, bold: true };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFBEB' } };
    } else {
      cell.font = { color: { argb: 'FF166534' }, bold: true };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF0FDF4' } };
    }
  }

                    // ✅ Columna 6 = Tiempo Asignado: centrar y negrita
                  if (colNumber === 6 || colNumber === 7) {
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
    cell.font = { bold: true, size: 11 };
  }
  if (colNumber === 8) {
    cell.alignment = { vertical: 'top', wrapText: true };
  }
});

              
            });
        } else {
            ws.addRow(['Sin tickets en esta categoría']);
        }

        ws.autoFilter = { from: 'A1', to: `${String.fromCharCode(64 + HEADERS.length)}1` };
    };

    addSheet('Responsable', ticketsResponsable);
    addSheet('Asignados', ticketsAsignados);
    addSheet('Cerrados', ticketsCerrados);

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });

    const fecha = new Date().toISOString().slice(0, 10);
    const nombreSeguro = (operatorName || 'operador').replace(/[^a-zA-Z0-9]+/g, '_');
    saveAs(blob, `Tickets_${nombreSeguro}_${fecha}.xlsx`);
};