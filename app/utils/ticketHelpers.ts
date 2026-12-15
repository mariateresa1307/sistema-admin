import dayjs from 'dayjs';
import { TICKET_STATUS } from 'app/utils/constants';

export type ServicioAfectado = { _id: string; name: string; valor?: string; nombre?: string };

export type OperatorField =
  | { _id?: string; primerNombre?: string; primerApellido?: string; username?: string; email?: string }
  | string
  | null
  | undefined;

export interface TicketRecord {
  _id?: string;
  caseNumber?: string;
  incidentType?: string | string[];
  subject?: string;
  networkCategory?: string;
  subcategoria?: string;
  detalle?: string;
  tipoCliente?: string | string[] | { _id: string; valor?: string; name?: string; nombre?: string } | Array<{ _id: string; valor?: string }>;
  serviciosAfectados?: string[] | ServicioAfectado[];
  ciudad?: string;
  estado?: string;
  localidad?: string;
  bitacora?: string;
  nodo?: string;
  abonado?: string;
  nombreCliente?: string;
  afectacion?: boolean;
  horaInicioFalla?: string;
  horaDeteccionNoc?: string;
  horaInicioAtencion?: string;
  horaEscalamiento?: string;
  horaFinAfectacion?: string;
  horaCierreFalla?: string;
  horaCierre?: string;
  requiereEscalamiento?: string;
  escaladoA?: string;
  causaRaiz?: string;
  SolucionCaso?: string;
  turnoAsignado?: string;
  ttZoho?: string;
  ttClienteProveedor?: string;
  operatorResponsable?: OperatorField;
  operatorAsignado?: OperatorField;
  operador?: string;
  severidad?: string;
  nivelSeveridad?: string;
  imputable?: string;
  description?: string;
  status?: string;
  email?: string;
  fechaCreacion?: string;
  fechaAsignacionOpA?: string;
  createdAt?: Date;
  updatedAt?: Date;
  escaladoPor?: string;
  holdDate?: string | Date;
  holdBy?: string;
  holdReason?: string;
  holdCount?: number;
  tiempoEnHold?: number;
  historialHolds?: Array<{
    operadorId: string;
    operadorNombre: string;
    desde: Date;
    hasta?: Date;
    duracionMinutos: number;
    razon: string;
  }>;

}

export interface TicketFormData {
  numeroTicket: string;
  tipoIncidencia: string;
  asunto: string;
  categoria: string;
  subcategoria: string;
  detalle: string;
  tipoCliente: string | string[];
  tiposervicio: string;
  estado: string;
  municipio: string;
  ciudad: string;
  localidad: string;
  nodo: string;
  abonado: string;
  nombreCliente: string;
  operatorResponsable: string;
  operatorAsignado: string;
  ttZoho: string;
  ttClienteProveedor: string;
  horaInicioFalla: string;
  horaDeteccionNoc: string;
  horaInicioAtencion: string;
  horaEscalamiento: string;
  serviciosAfectados: ServicioAfectado[];
  horaFinAfectacion: string;
  horaCierreFalla: string;
  requiereEscalamiento: 'SI' | 'NO';
  escaladoA: string;
  causaRaiz: string;
  SolucionCaso: string;
  estatus: string;
  descripcion: string;
  turnoAsignado: 'DIURNO' | 'NOCTURNO';
  bitacora: string;
  operador: string;
  severidad: string;
  imputable: string;
  afectacion: boolean;
  escaladoPor?: string;
   fechaAsignacionOpA?: string;  
  holdDate?: string;          
  createdAt?: string; 
}

export const initialFormState: TicketFormData = {
  numeroTicket: '',
  tipoIncidencia: '',
  asunto: '',
  categoria: '',
  subcategoria: '',
  detalle: '',
  tipoCliente: '', 
  tiposervicio: '',
  estado: '',
  municipio: '',
  ciudad: '',
  localidad: '',
  nodo: '',
  abonado: '',
  nombreCliente: '',
  operatorResponsable: '',
  operatorAsignado: '',
  ttZoho: '',
  ttClienteProveedor: '',
  horaInicioFalla: '',
  horaDeteccionNoc: '',
  horaInicioAtencion: '',
  horaEscalamiento: '',
  serviciosAfectados: [],
  horaFinAfectacion: '',
  horaCierreFalla: '',
  requiereEscalamiento: 'NO',
  escaladoA: '',
  causaRaiz: '',
  SolucionCaso: '',
  estatus: 'PRELIMINAR',
  descripcion: '',
  turnoAsignado: 'DIURNO',
  bitacora: '',
  operador: '',
  severidad: '',
  imputable: '',
  afectacion: false,
  escaladoPor: '',
  fechaAsignacionOpA: '',
  holdDate: '',
  createdAt: '',
};

export const getLocalDateTimeString = (date = new Date()): string => {
  const tzOffset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - tzOffset).toISOString().slice(0, 16);
};

export const formatTTZoho = (value: string | undefined | null): string => {
  if (!value) return '-';
  const str = String(value).trim();
  return str.startsWith('#') ? str : `#${str}`;
};

const parseFechaLegacy = (value: string): dayjs.Dayjs | null => {
  const m = value.match(/(\d{1,2})\/(\d{1,2})\/(\d{4}),?\s+(\d{1,2}):(\d{2})\s*(a\.?\s*m\.?|p\.?\s*m\.?)?/i);
  if (!m) return null;
  const [, d, mo, y, h, mi, meridiem] = m;
  let hour = parseInt(h, 10);
  if (meridiem) {
    if (/p\.?\s*m\.?/i.test(meridiem) && hour < 12) hour += 12;
    if (/a\.?\s*m\.?/i.test(meridiem) && hour === 12) hour = 0;
  }
  const result = dayjs(new Date(+y, +mo - 1, +d, hour, +mi));
  return result.isValid() ? result : null;
};

export const formatToHumanDate = (dateTimeStr: string): string => {
  if (!dateTimeStr) return '';
  let d = dayjs(dateTimeStr);
  if (!d.isValid()) {
    d = parseFechaLegacy(dateTimeStr) ?? dayjs(NaN);
  }
  if (!d.isValid()) return dateTimeStr;
  return d.format('DD/MM/YYYY HH:mm');
};

export const diffMin = (start: string, end: string): number => {
  if (!start || !end) return 0;
  const diff = new Date(end).getTime() - new Date(start).getTime();
  return diff > 0 ? Math.round(diff / 1000 / 60) : 0;
};

export const generarNumeroTicket = (prefijo: string = 'TCKT', actual?: string): string => {
  if (actual && /^[A-Z]{4}-\d{6}$/.test(actual)) {
    return actual;
  }
  const numeroAleatorio = Math.floor(100000 + Math.random() * 900000).toString();
  return `${prefijo}-${numeroAleatorio}`;
};

export const isValidCaseNumber = (caseNumber: string): boolean => {
  return /^[A-Z]{4}-\d{6}$/.test(caseNumber);
};

export const calcularTurno = (horaDeteccionNoc: string): 'DIURNO' | 'NOCTURNO' => {
  if (!horaDeteccionNoc) return 'DIURNO';
  const hora = new Date(horaDeteccionNoc).getHours();
  return hora >= 19 || hora < 7 ? 'NOCTURNO' : 'DIURNO';
};

export const isEditTicket = (ticket?: TicketRecord | null): ticket is TicketRecord & { _id: string } => Boolean(ticket?._id);

const extractOperatorId = (field: OperatorField): string => {
  if (!field) return '';
  if (typeof field === 'string') return field;
  return field._id || '';
};

const toDateTimeLocal = (value?: string): string => {
  if (!value) return '';
  try {
    const date = new Date(value);
    if (!isNaN(date.getTime())) {
      return getLocalDateTimeString(date);
    }
    if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/.test(value)) {
      return value.slice(0, 16).replace(' ', 'T');
    }
  } catch {
    return value;
  }
  return value;
};

const normalizeIncidentType = (value?: string | string[]): string => {
  if (Array.isArray(value)) return value[0] || '';
  return value || '';
};

const normalizeServiciosAfectados = (value?: string[] | ServicioAfectado[]): ServicioAfectado[] => {
  if (!value?.length) return [];
  if (typeof value[0] === 'string') {
    return (value as string[]).map((id) => ({ _id: id as string, name: id as string }));
  }
  return value as ServicioAfectado[];
};

// ✅ NUEVA FUNCIÓN: Normaliza tipoCliente a string[] limpio
const normalizeTipoCliente = (raw: any): string[] => {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw
      .map((item: any) => {
        if (typeof item === 'string') return item;
        if (typeof item === 'object' && item !== null) return String(item._id || item.id || '');
        return String(item);
      })
      .filter((id: string) => id && id !== 'undefined' && id !== 'null');
  }
  if (typeof raw === 'object' && raw !== null) return [String((raw as any)._id || (raw as any).id || '')].filter(Boolean);
  return [String(raw)].filter(Boolean);
};

export const mapTicketToFormData = (
  ticket: TicketRecord,
  sessionOperatorId = '',
  currentUserId: string
): TicketFormData => {
  const tipoIncidencia = normalizeIncidentType(ticket.incidentType);
  const horaCierre = ticket.horaCierreFalla || ticket.horaCierre;

  let descripcion = ticket.description || '';
  const isClosed = ticket.status === TICKET_STATUS.CERRADO || ticket.status === 'CERRADO';

  if (isClosed && horaCierre) {
    const fechaCierreLocal = toDateTimeLocal(horaCierre);
    const fechaCierreFormateada = fechaCierreLocal ? formatToHumanDate(fechaCierreLocal) : formatToHumanDate(horaCierre);

    if (!descripcion.includes('Fecha y hora de cierre ticket:')) {
      descripcion = (descripcion.trim() ? descripcion.trim() + '\n' : '') + `Fecha y hora de cierre ticket: ${fechaCierreFormateada}`;
    } else {
      const regex = /Fecha y hora de cierre ticket:\s*.*/g;
      descripcion = descripcion.replace(regex, `Fecha y hora de cierre ticket: ${fechaCierreFormateada}`);
    }
  }

  return {
    ...initialFormState,
    numeroTicket: ticket.caseNumber || '',
    tipoIncidencia,
    asunto: ticket.subject || '',
    categoria: ticket.networkCategory || '',
    subcategoria: ticket.subcategoria || '',
    detalle: ticket.detalle || '',
    // ✅ Usa la nueva función de normalización
    tipoCliente: normalizeTipoCliente(ticket.tipoCliente),
    ciudad: ticket.ciudad || '',
    estado: ticket.estado || '',
    localidad: ticket.localidad || '',
    nodo: ticket.nodo || '',
    abonado: ticket.abonado || '',
    nombreCliente: ticket.nombreCliente || '',
    bitacora: ticket.bitacora || '',
    afectacion: ticket.afectacion ?? false,
    serviciosAfectados: normalizeServiciosAfectados(ticket.serviciosAfectados),
    operatorResponsable: extractOperatorId(ticket.operatorResponsable) || sessionOperatorId,
    operatorAsignado: extractOperatorId(ticket.operatorAsignado),
    ttZoho: ticket.ttZoho || '',
    ttClienteProveedor: ticket.ttClienteProveedor || '',
    horaInicioFalla: toDateTimeLocal(ticket.horaInicioFalla),
    horaDeteccionNoc: toDateTimeLocal(ticket.horaDeteccionNoc),
    horaInicioAtencion: toDateTimeLocal(ticket.horaInicioAtencion),
    horaEscalamiento: toDateTimeLocal(ticket.horaEscalamiento),
    horaFinAfectacion: toDateTimeLocal(ticket.horaFinAfectacion),
    horaCierreFalla: toDateTimeLocal(horaCierre),
    requiereEscalamiento: ticket.requiereEscalamiento === 'SI' ? 'SI' : 'NO',
    escaladoA: ticket.escaladoA || '',
    causaRaiz: ticket.causaRaiz || '',
    SolucionCaso: ticket.SolucionCaso || '',
    severidad: ticket.severidad || ticket.nivelSeveridad || '',
    imputable: ticket.imputable || '',
    descripcion: descripcion,
    estatus: ticket.status || '',
    turnoAsignado: ticket.turnoAsignado === 'NOCTURNO' ? 'NOCTURNO' : 'DIURNO',
    operador: ticket.operador || '',
    escaladoPor: ticket.escaladoPor || '',
  };
};

export const mapFormToUpdatePayload = (form: TicketFormData & Record<string, unknown>) => ({
  caseNumber: form.numeroTicket,
  incidentType: form.tipoIncidencia,
  subject: form.asunto,
  networkCategory: form.categoria,
  description: form.descripcion,
  subcategoria: form.subcategoria,
  detalle: form.detalle,
  // ✅ Envía el array tal cual (o string si es selección única)
  tipoCliente: form.tipoCliente, 
  serviciosAfectados: (form.serviciosAfectados || []).map((sa) => sa._id),
  ciudad: form.ciudad,
  estado: form.estado,
  localidad: form.localidad,
  bitacora: form.bitacora,
  nodo: form.nodo,
  abonado: form.abonado,
  nombreCliente: form.nombreCliente,
  afectacion: form.afectacion,
  horaInicioFalla: form.horaInicioFalla,
  horaDeteccionNoc: form.horaDeteccionNoc,
  horaInicioAtencion: form.horaInicioAtencion,
  horaEscalamiento: form.horaEscalamiento,
  horaFinAfectacion: form.horaFinAfectacion,
  horaCierreFalla: form.horaCierreFalla,
  requiereEscalamiento: form.requiereEscalamiento,
  escaladoA: form.escaladoA,
  causaRaiz: form.causaRaiz,
  SolucionCaso: form.SolucionCaso,
  turnoAsignado: form.turnoAsignado,
  ttZoho: form.ttZoho,
  ttClienteProveedor: form.ttClienteProveedor,
  operatorResponsable: form.operatorResponsable,
  operatorAsignado: form.operatorAsignado,
  operador: form.operador,
  severidad: form.severidad,
  imputable: form.imputable,
  escaladoPor: form.escaladoPor,
  tDeteccion: form.tDeteccion as number | undefined,
  tAtencion: form.tAtencion as number | undefined,
  tEscalado: form.tEscalado as number | undefined,
  cCierreSoporte: form.cCierreSoporte as number | undefined,
  mttrTotal: form.mttrTotal as number | undefined,
  status: form.estatus,
});

export const calcularTiempos = (form: TicketFormData) => {
  const ahora = getLocalDateTimeString();
  const cierreFalla = form.horaCierreFalla || ahora;

  return {
    tDeteccion: diffMin(form.horaInicioFalla, form.horaDeteccionNoc),
    tAtencion: diffMin(form.horaDeteccionNoc, form.horaInicioAtencion),
    tEscalado: form.requiereEscalamiento === 'SI' ? diffMin(form.horaInicioFalla, form.horaEscalamiento) : 0,
    cCierreSoporte: diffMin(form.horaInicioAtencion, cierreFalla),
    mttrTotal: diffMin(form.horaInicioFalla, cierreFalla),
    turnoAsignado: calcularTurno(form.horaDeteccionNoc),
  };
};

export const normalizeDescripcionFechas = (descripcion: string): string => {
  if (!descripcion) return descripcion;

  return descripcion.replace(
    /((?:Fecha y Hora apertura Ticket|Fecha y Hora Inicio Afectación|Fecha y hora de fin de Afectación|Fecha y hora de cierre ticket)\s*:\s*)([^\n]+)/gi,
    (_match, prefix: string, value: string) => {
      const clean = (value || '').trim();
      if (!clean) return prefix + clean;
      if (/^\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}$/.test(clean)) return prefix + clean;
      return prefix + formatToHumanDate(clean);
    }
  );
};