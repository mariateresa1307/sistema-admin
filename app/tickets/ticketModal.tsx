'use client';
import React, { useEffect, useMemo, useCallback, useRef, useState } from 'react';
import { Modal, Box, Divider } from '@mui/material';
import { FormStepper } from '../components/formStepper';
import { saveTicket, updateTicket, closeTicket, reopenTicket } from '@/lib/api';
import { TICKET_STATUS, TIPO_INCIDENCIA } from 'app/utils/constants';
import { TicketModalProps } from '../utils/types';
import { isEditTicket, mapTicketToFormData, mapFormToUpdatePayload } from '../utils/ticketHelpers';
import { useTicketData } from './hooks/useTicketData';
import { useTicketForm } from './hooks/useTicketForm';
import { TicketHeader } from '../components/ticketHeader';
import { TicketStep1 } from '../components/ticketStep1';
import { TicketStep2 } from '../components/ticketStep2';
import { TicketActions } from '../components/ticketActions';
import { ConfirmDialog } from '../components/confirmDialog';
import { HoldReasonDialog } from './hooks/holdReasonDialog';


const modalStyle = {
  position: 'absolute' as const,
  top: '50%',
  left: '50%',
  transform: 'translate(-50%, -50%)',
  width: { xs: '95%', md: 1050 },
  maxHeight: '92vh',
  bgcolor: 'background.paper',
  boxShadow: 24,
  p: 4.5,
  borderRadius: 3,
  overflow: 'hidden',
  overflowY: 'auto',
};

const PASOS = ['Clasificación e Infraestructura', 'Tiempos y Cierre Operativo'];

export default function TicketModal({ open, onClose, onSave, ticketToEdit }: TicketModalProps) {
  const sessionOperatorId = useRef('');
  const isSaving = useRef(false);
  const localidadCargadaRef = useRef<string | null>(null);

  const [confirmDialog, setConfirmDialog] = useState({
    open: false,
    title: '',
    message: '',
    onConfirm: () => { },
    type: 'info' as 'warning' | 'info' | 'success',
  });

  useEffect(() => {
    const stored = localStorage.getItem('userData');
    if (!stored) return;
    try {
      const userData = JSON.parse(stored);
      if (userData._id) sessionOperatorId.current = userData._id;
    } catch (err) {
      console.error('Error parsing userData:', err);
    }
  }, []);

  const ticketData = useTicketData(open);
  const ticketForm = useTicketForm({
    sessionOperatorId: sessionOperatorId.current,
    causasRaiz: ticketData.causasRaiz || [],
    solucionesCaso: ticketData.solucionesCaso || []
  });

  useEffect(() => {
    if (!open) return;
    const tipoCliente = ticketForm.form.tipoCliente;

    if (!tipoCliente || (Array.isArray(tipoCliente) && tipoCliente.length === 0)) {
      ticketData.clearServiciosAfectados();
      return;
    }

    if (ticketData.tipoCliente.length === 0) return;

    const tipoClienteIds = Array.isArray(tipoCliente) ? tipoCliente : [tipoCliente];

    // ✅ Verificar si ALGUNO es RESIDENCIAL (en ese caso no cargar servicios)
    const isResidencial = tipoClienteIds.some(id => {
      const tc = ticketData.tipoCliente.find(t => t._id === id);
      return tc?.valor?.toUpperCase() === 'RESIDENCIAL';
    });

    if (isResidencial) {
      ticketData.clearServiciosAfectados();
      return;
    }

    // ✅ Filtrar IDs no residenciales y cargar servicios de TODOS juntos
    const idsValidos = tipoClienteIds.filter(id => {
      const tc = ticketData.tipoCliente.find(t => t._id === id);
      return tc?.valor?.toUpperCase() !== 'RESIDENCIAL';
    });

    if (idsValidos.length > 0) {
      ticketData.loadServiciosAfectados(idsValidos); // ✅ Pasa el array completo
    } else {
      ticketData.clearServiciosAfectados();
    }
  }, [
    open,
    JSON.stringify(ticketForm.form.tipoCliente),
    ticketData.tipoCliente.length,
    ticketData.clearServiciosAfectados,
    ticketData.loadServiciosAfectados
  ]);

  useEffect(() => {
    if (open && !isEditTicket(ticketToEdit)) {
      ticketData.loadInitialData();
      const descripcionInicial = [
        'Fecha y Hora apertura Ticket: ',
        'Fecha y Hora Inicio Afectación: ',
        'Fecha y hora de fin de Afectación: ',
        'Fecha y hora de cierre ticket: ',
        'Causa: ',
        'Solución: ',
      ].join('\n');
      ticketForm.updateField('descripcion', descripcionInicial);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, ticketToEdit?._id]);

  useEffect(() => {
    if (!open || !isEditTicket(ticketToEdit)) return;

    let isMounted = true;

    const initEditMode = async () => {
      try {
        await ticketData.loadInitialData();
        const formData = mapTicketToFormData(ticketToEdit, sessionOperatorId.current, sessionOperatorId.current);
        ticketForm.loadFromTicket(formData, ticketToEdit._id);

        const { tipoIncidencia, categoria, subcategoria, causaRaiz } = formData;

        if (tipoIncidencia) {
          await ticketData.loadCategoriasRed(tipoIncidencia);
          await ticketData.loadTipoCliente();

        }
        if (categoria) await ticketData.loadSubcategorias(categoria);
        if (subcategoria) await ticketData.loadDetalle(subcategoria);

        // ✅ Localidad: se carga vía effect separado (ver abajo) para evitar race conditions
        if (causaRaiz) {
          await ticketData.loadCausasRaiz();
          await ticketData.loadSolucionesCaso(causaRaiz);
        } else {
          await ticketData.loadCausasRaiz();
        }

        await ticketData.loadGrupoDestino();
      } catch (error) {
        console.error("Error initializing edit mode:", error);
      }
    };

    if (isMounted) {
      initEditMode();
    }

    return () => {
      isMounted = false;
    };
  }, [open, ticketToEdit?._id]);

  // ✅ FIX LOCALIDAD: fuente única de verdad para carga de localidades
  //    - Solo corre en modo edición
  //    - Espera a que el catálogo de ciudades esté listo
  //    - Deduplica con useRef para evitar re-ejecuciones redundantes
  //    - Resetea el ref al cerrar el modal
  useEffect(() => {
    if (!open || !ticketForm.isEditMode) {
      localidadCargadaRef.current = null;
      return;
    }

    const ciudad = ticketForm.form.ciudad;
    const ciudadesListas = ticketData.ciudadesOptions.length > 0;

    if (!ciudad || !ciudadesListas) return;

    // Guard de deduplicación: mismo par ciudad+ciudades no recarga
    const cacheKey = `${ciudad}|${ticketData.ciudadesOptions.length}`;
    if (localidadCargadaRef.current === cacheKey) return;

    localidadCargadaRef.current = cacheKey;
    ticketData.loadLocalidades(ciudad);
  }, [open, ticketForm.isEditMode, ticketForm.form.ciudad, ticketData.ciudadesOptions.length, ticketData.loadLocalidades]);

  useEffect(() => {
    if (ticketForm.isEditMode) return;
    if (ticketForm.activeStep > 0 && !ticketForm.preSaved && !isSaving.current) {
      if (!ticketForm.form.tipoIncidencia || !ticketForm.form.asunto?.trim()) return;


      const rebuildCaseNumberPrefix = (currentCaseNumber: string, newPrefix: string): string => {
        const digits = currentCaseNumber?.match(/(\d{6})/)?.[1];
        if (!digits) return currentCaseNumber; // no hay número, no tocar
        return `${newPrefix}-${digits}`;
      };
      const executePreSave = async () => {
        isSaving.current = true;
        try {
          // ✅ PREVENCIÓN: Validar y corregir el número de caso antes de enviar
          let caseNumberToSend = ticketForm.form.numeroTicket;

          if (!caseNumberToSend || !/^[A-Z]{4}-\d{6}$/.test(caseNumberToSend)) {
            // Extraer el prefijo si existe (ej: "COMP" de "COMP-"), sino usar "TCKT"
            const prefix = (caseNumberToSend && caseNumberToSend.includes('-'))
              ? caseNumberToSend.split('-')[0].toUpperCase().substring(0, 4)
              : 'TCKT';

            caseNumberToSend = `${prefix}-${Math.floor(100000 + Math.random() * 900000)}`;
            ticketForm.updateField('numeroTicket', caseNumberToSend);
          }

          const payload = {
            caseNumber: caseNumberToSend, // ✅ Usar el número validado/corregido
            incidentType: ticketForm.form.tipoIncidencia,
            subject: ticketForm.form.asunto,
            networkCategory: ticketForm.form.categoria,
            status: TICKET_STATUS.EN_GESTION,
            subcategoria: ticketForm.form.subcategoria,
            detalle: ticketForm.form.detalle,
            tipoCliente: ticketForm.form.tipoCliente,
            serviciosAfectados: (ticketForm.form.serviciosAfectados || []).map((sa: any) => sa._id),
            ciudad: ticketForm.form.ciudad,
            estado: ticketForm.form.estado,
            localidad: ticketForm.form.localidad,
            bitacora: ticketForm.form.bitacora,
            nodo: ticketForm.form.nodo,
            abonado: ticketForm.form.abonado,
            nombreCliente: ticketForm.form.nombreCliente,
            afectacion: ticketForm.form.afectacion,
          };

          const result = await saveTicket(payload);
          ticketForm.setPreSaved(result.data._id);

          // ✅ Si el backend tuvo que cambiar el número por colisión, actualizamos el frontend
          if (result.data.caseNumber && result.data.caseNumber !== ticketForm.form.numeroTicket) {
            ticketForm.updateField('numeroTicket', result.data.caseNumber);
          }

          window.dispatchEvent(new CustomEvent('app-notification', { detail: { message: 'Ticket creado exitosamente en gestión', severity: 'success' } }));
        } catch (err: any) {
          window.dispatchEvent(new CustomEvent('app-notification', { detail: { message: err?.response?.data?.message || 'Error al crear el ticket', severity: 'error' } }));
        } finally {
          isSaving.current = false;
        }
      };

      executePreSave();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    ticketForm.activeStep,
    ticketForm.preSaved,
    ticketForm.isEditMode,
    ticketForm.form.tipoIncidencia,
    ticketForm.form.asunto
  ]);

  const handleTipoIncidenciaChange = useCallback(async (tipoIncidencia: string) => {
    const isEditing = ticketForm.isEditMode;
    const esMulti = ['MASIVA', 'VENTANA', 'MANTENIMIENTO'].some(k =>
      (tipoIncidencia || '').toUpperCase().includes(k)
    );

    ticketForm.updateField('categoria', '');
    ticketForm.updateField('subcategoria', '');
    ticketForm.updateField('detalle', '');
    ticketForm.updateField('tipoCliente', esMulti ? [] : '');
    ticketForm.updateField('serviciosAfectados', []);

    if (isEditing) {
      ticketForm.updateField('tipoIncidencia', tipoIncidencia);
    } else {
      ticketForm.handleTipoIncidenciaChange(tipoIncidencia);
    }

    ticketData.clearCategoriaRed();
    ticketData.clearSubcategorias();
    ticketData.clearDetalle();
    ticketData.clearLocalidades();
    ticketData.clearServiciosAfectados();
    ticketData.clearTipoCliente();

    await ticketData.loadTipoCliente();
    if (tipoIncidencia) {
      await ticketData.loadCategoriasRed(tipoIncidencia);
    }
  }, [ticketForm, ticketData]);

  const handleCategoriaChange = useCallback(async (categoriaId: string) => {
    const categoria = ticketData.categoriaRed.find((c) => c._id === categoriaId);
    if (!categoria) return;

    if (ticketForm.isEditMode) {
      //  1. Cambiar SOLO el prefijo, preservando los 6 dígitos
      const newPrefix = (categoria.valor || '')
        .split(/[\s-]+/)[0]
        .toUpperCase()
        .substring(0, 4);
      const rebuilt = rebuildCaseNumberPrefix(ticketForm.form.numeroTicket, newPrefix);
      ticketForm.updateField('numeroTicket', rebuilt);

      //  2. CRÍTICO (faltaba): guardar la categoría seleccionada
      ticketForm.updateField('categoria', categoriaId);
    } else {
      // Creación: el hook maneja prefijo + número nuevo
      ticketForm.handleCategoriaChange(categoria, ticketForm.form.numeroTicket);
    }

    // ✅ 3. Limpiar también los VALORES del form (no solo los catálogos)
    ticketData.clearSubcategorias();
    ticketData.clearDetalle();
    ticketForm.updateField('subcategoria', '');   // ← faltaba
    ticketForm.updateField('detalle', '');        // ← faltaba
    ticketForm.updateField('causaRaiz', '');
    ticketForm.updateField('SolucionCaso', '');

    // ✅ 4. Recargar subcategorías de la nueva categoría
    if (categoriaId) {
      await ticketData.loadSubcategorias(categoriaId);
    }
  }, [ticketForm, ticketData]);

  const handleSubcategoriaChange = useCallback(async (subcategoriaId: string) => {
    ticketForm.updateField('subcategoria', subcategoriaId);
    ticketData.clearDetalle();
    if (subcategoriaId) {
      await ticketData.loadDetalle(subcategoriaId);
    }
  }, [ticketForm, ticketData]);
  const handleTipoClienteChange = useCallback((tipoClienteId: string | string[]) => {
    const esMulti = ['MASIVA', 'VENTANA', 'MANTENIMIENTO'].some(k =>
      (ticketForm.form.tipoIncidencia || '').toUpperCase().includes(k)
    );

    // ✅ Normalizar: PUNTUAL → string, MASIVA/VENTANA → array
    const normalized = esMulti
      ? (Array.isArray(tipoClienteId) ? tipoClienteId : [tipoClienteId])
      : (Array.isArray(tipoClienteId) ? (tipoClienteId[0] || '') : tipoClienteId);

    ticketForm.updateField('tipoCliente', normalized);

    // El efecto de servicios ya reacciona a form.tipoCliente
  }, [ticketForm]);


  const handleCiudadChange = useCallback(async (ciudadValue: string) => {
    ticketData.clearLocalidades();
    localidadCargadaRef.current = null; // Reset para permitir recarga
    const selected = ticketData.ciudadesOptions.find((c: any) => c.valor === ciudadValue || c._id === ciudadValue);
    ticketForm.handleCiudadChange(selected?.valor || ciudadValue, selected?.padreNombre || '');

    if (ciudadValue) {
      await ticketData.loadLocalidades(ciudadValue);
    }
  }, [ticketForm, ticketData.ciudadesOptions, ticketData]);

  const handleCausaRaizChange = useCallback(async (causaRaizValue: string) => {
    ticketForm.updateField('causaRaiz', causaRaizValue);
    if (causaRaizValue) {
      await ticketData.loadSolucionesCaso(causaRaizValue);
    }
  }, [ticketForm, ticketData]);

  const handleFullSave = useCallback(async () => {
    if (!ticketForm.preSaved) return;
    try {
      const finalData = ticketForm.prepareFinalData();

      // ✅ 1. Primero creamos el payload en una variable
      const payload = mapFormToUpdatePayload(finalData);

      // ✅ 2. Luego hacemos el console.log sobre la variable 'payload', no sobre la función 'updateTicket'
      console.log('📤 [TicketModal] Payload exacto enviado al backend:', {
        id: ticketForm.preSaved,
        description: payload.description,

      });

      // ✅ 3. Finalmente enviamos el payload
      await updateTicket(ticketForm.preSaved, payload);

      window.dispatchEvent(new CustomEvent('app-notification', {
        detail: {
          message: ticketForm.isEditMode
            ? 'Ticket actualizado exitosamente'
            : 'Ticket guardado exitosamente',
          severity: 'success',
        },
      }));

      onSave(finalData);
      ticketForm.resetForm();
      onClose();
    } catch (err: any) {
      window.dispatchEvent(new CustomEvent('app-notification', { detail: { message: err?.response?.data?.message || 'Error al guardar', severity: 'error' } }));
    }
  }, [ticketForm, onSave, onClose]);

  const handleNext = useCallback(() => {
    if (ticketForm.activeStep === 0 && !ticketForm.isStep0Complete) {
      window.dispatchEvent(new CustomEvent('app-notification', { detail: { message: 'Completa todos los campos requeridos', severity: 'warning' } }));
      return;
    }
    ticketForm.advanceStep();
  }, [ticketForm]);

  const handleBack = useCallback(() => ticketForm.setActiveStep((prev) => prev - 1), [ticketForm]);
  const handleClose = useCallback(() => {
    localidadCargadaRef.current = null; // Reset al cerrar
    ticketForm.resetForm();
    onClose();
  }, [ticketForm, onClose]);

  const requestCloseTicket = useCallback(() => {
    if (!ticketForm.preSaved) return;

    const camposFaltantes: string[] = [];
    if (!ticketForm.form.horaInicioFalla || String(ticketForm.form.horaInicioFalla).trim() === '') camposFaltantes.push('Hora de Inicio de Falla');
    if (!ticketForm.form.horaInicioAtencion || String(ticketForm.form.horaInicioAtencion).trim() === '') camposFaltantes.push('Hora de Inicio de Atención');
    if (!ticketForm.form.horaFinAfectacion || String(ticketForm.form.horaFinAfectacion).trim() === '') camposFaltantes.push('Hora de Fin de Afectación');
    if (!ticketForm.form.causaRaiz || String(ticketForm.form.causaRaiz).trim() === '') camposFaltantes.push('Causa Raíz');
    if (!ticketForm.form.SolucionCaso || String(ticketForm.form.SolucionCaso).trim() === '') camposFaltantes.push('Solución al Caso');
    if (!ticketForm.form.escaladoPor || String(ticketForm.form.escaladoPor).trim() === '') camposFaltantes.push('Escalado por');
    if (!ticketForm.form.imputable || String(ticketForm.form.imputable).trim() === '') camposFaltantes.push('Imputable a');
    if (camposFaltantes.length > 0) {
      window.dispatchEvent(new CustomEvent('app-notification', { detail: { message: `No se puede cerrar el ticket. Debe completar: ${camposFaltantes.join(', ')}`, severity: 'warning' } }));
      return;
    }

    setConfirmDialog({
      open: true,
      title: 'Cerrar Ticket',
      message: '¿Estás seguro de que deseas guardar los cambios y cerrar este ticket? Esta acción cambiará su estado a CERRADO y registrará la hora de cierre.',
      type: 'warning',
      onConfirm: async () => {
        setConfirmDialog(prev => ({ ...prev, open: false }));

        if (isSaving.current) return;
        isSaving.current = true;

        try {
          const ahora = new Date().toISOString();
          ticketForm.updateField('horaCierreFalla', ahora);

          await new Promise(resolve => setTimeout(resolve, 100));
          const finalData = ticketForm.prepareFinalData();
          await updateTicket(ticketForm.preSaved!, mapFormToUpdatePayload(finalData));

          const result = await closeTicket(ticketForm.preSaved!);

          window.dispatchEvent(new CustomEvent('app-notification', { detail: { message: 'Ticket guardado y cerrado exitosamente', severity: 'success' } }));
          onSave(result.data);
          ticketForm.resetForm();
          onClose();
        } catch (err: any) {
          const errorMsg = err?.response?.data?.message || 'Error al guardar y cerrar el ticket';
          window.dispatchEvent(new CustomEvent('app-notification', { detail: { message: errorMsg, severity: 'error' } }));
        } finally {
          isSaving.current = false;
        }
      }
    });
  }, [ticketForm.preSaved, ticketForm.form, ticketForm.prepareFinalData, ticketForm.updateField, onSave, onClose]);

  const requestReopenTicket = useCallback(async () => {
    if (!ticketForm.preSaved) return;

    setConfirmDialog({
      open: true,
      title: 'Reabrir Ticket',
      message: '¿Estás seguro de que deseas reabrir este ticket? Su estado volverá a ACTIVO.',
      type: 'info',
      onConfirm: async () => {
        setConfirmDialog(prev => ({ ...prev, open: false }));
        try {
          const result = await reopenTicket(ticketForm.preSaved!);

          // ✅ CRUCIAL: Actualizar el estado local del formulario inmediatamente
          // Esto asegura que isClosed sea false y las validaciones se activen
          ticketForm.updateField('estatus', 'ACTIVO');

          window.dispatchEvent(new CustomEvent('app-notification', {
            detail: { message: 'Ticket reabierto exitosamente', severity: 'success' }
          }));

          onSave(result.data);
          // No cerramos el modal ni reseteamos el form, solo actualizamos el estado
        } catch (err: any) {
          window.dispatchEvent(new CustomEvent('app-notification', {
            detail: { message: err.response?.data?.message || 'Error al reabrir', severity: 'error' }
          }));
        }
      }
    });
  }, [ticketForm.preSaved, ticketForm, onSave]);

  const isAdmin = useMemo(() => {
    if (typeof window === 'undefined') return false;
    try {
      const user = JSON.parse(localStorage.getItem('userData') || '{}');
      return user.role === 'admin';
    } catch {
      return false;
    }
  }, []);

  // ✅ NUEVO: Handlers para Hold/Resume
  const [holdDialog, setHoldDialog] = useState({ open: false, reason: '' });
  const [holdLoading, setHoldLoading] = useState(false);

  const requestHoldTicket = useCallback(() => {
    if (!ticketForm.preSaved) return;
    setHoldDialog({ open: true, reason: '' });  // ✅ Abre el modal directamente
  }, [ticketForm.preSaved]);


  const confirmHoldTicket = useCallback(async () => {
    if (!holdDialog.reason.trim()) return;

    setHoldLoading(true);
    try {
      const { holdTicket } = await import('@/lib/api');
      await holdTicket(ticketForm.preSaved!, holdDialog.reason.trim());

      ticketForm.updateField('estatus', TICKET_STATUS.HOLD);
      window.dispatchEvent(new CustomEvent('app-notification', {
        detail: { message: 'Ticket pausado exitosamente', severity: 'success' },
      }));
      setHoldDialog({ open: false, reason: '' });
      onSave(ticketForm.prepareFinalData());
    } catch (err: any) {
      window.dispatchEvent(new CustomEvent('app-notification', {
        detail: { message: err?.response?.data?.message || 'Error al pausar ticket', severity: 'error' },
      }));
    } finally {
      setHoldLoading(false);
    }
  }, [holdDialog.reason, ticketForm.preSaved, onSave]);

  const requestResumeTicket = useCallback(() => {
    if (!ticketForm.preSaved) return;

    setConfirmDialog({
      open: true,
      title: 'Reanudar Ticket',
      message: '¿Estás seguro de reanudar este ticket? El conteo de tiempo continuará.',
      type: 'info',
      onConfirm: async () => {
        setConfirmDialog(prev => ({ ...prev, open: false }));
        try {
          const { resumeTicket } = await import('@/lib/api');
          const result = await resumeTicket(ticketForm.preSaved!);

          ticketForm.updateField('estatus', TICKET_STATUS.ACTIVO);
          window.dispatchEvent(new CustomEvent('app-notification', {
            detail: { message: 'Ticket reanudado exitosamente', severity: 'success' },
          }));
          onSave(result.data);
        } catch (err: any) {
          window.dispatchEvent(new CustomEvent('app-notification', {
            detail: { message: err?.response?.data?.message || 'Error al reanudar', severity: 'error' },
          }));
        }
      },
    });
  }, [ticketForm.preSaved, onSave]);

  return (
    <>
      <Modal open={open} onClose={handleClose}>
        <Box sx={modalStyle}>
          <TicketHeader
            severidad={ticketForm.form.severidad}
            isEditMode={ticketForm.isEditMode}
            onClose={handleClose}
            numeroTicket={ticketForm.form.numeroTicket}
            ticketStatus={ticketForm.form.estatus}
            startDate={ticketForm.form.fechaAsignacionOpA || ticketForm.form.createdAt}
            holdDate={ticketForm.form.holdDate}
          />

          <FormStepper activeStep={ticketForm.activeStep} steps={PASOS} />
          <Divider sx={{ mb: 3 }} />

          {ticketForm.activeStep === 0 ? (
            <TicketStep1
              form={ticketForm.form}
              data={ticketData}
              operatorDisplayName=""
              onFieldChange={ticketForm.updateField}
              onTipoIncidenciaChange={handleTipoIncidenciaChange}
              onCategoriaChange={handleCategoriaChange}
              onSubcategoriaChange={handleSubcategoriaChange}
              onTipoClienteChange={handleTipoClienteChange}
              onCiudadChange={handleCiudadChange}
              onServiciosAfectadosChange={ticketForm.handleServiciosAfectadosChange}
            />
          ) : (
            <TicketStep2
              form={ticketForm.form}
              tiempos={ticketForm.tiemposCalculados}
              operadores={ticketData.operadores}
              causasRaiz={ticketData.getCausasRaizPorCategoria(ticketForm.form.categoria)}
              solucionesCaso={ticketData.solucionesCaso}
              grupoDestino={ticketData.grupoDestino || []}
              onFieldChange={ticketForm.updateField}
              onCausaRaizChange={handleCausaRaizChange}

            />
          )}

          <TicketActions
            activeStep={ticketForm.activeStep}
            totalSteps={PASOS.length}
            isStep0Complete={ticketForm.isStep0Complete}
            onBack={handleBack}
            onNext={handleNext}
            onClose={handleClose}
            onSave={handleFullSave}
            onCloseTicket={requestCloseTicket}
            onReopenTicket={requestReopenTicket}
            onHoldTicket={requestHoldTicket}
            onResumeTicket={requestResumeTicket}
            isEditMode={ticketForm.isEditMode}
            ticketStatus={ticketForm.form.estatus}
            isAdmin={isAdmin}
          />
        </Box>
      </Modal>

      <ConfirmDialog
        open={confirmDialog.open}
        title={confirmDialog.title}
        message={confirmDialog.message}
        type={confirmDialog.type}
        onConfirm={confirmDialog.onConfirm}
        onCancel={() => setConfirmDialog(prev => ({ ...prev, open: false }))}
        confirmText={confirmDialog.type === 'warning' ? 'Sí, guardar y cerrar' : 'Sí, reabrir'}
        cancelText="Cancelar"
      />
      <HoldReasonDialog
        open={holdDialog.open}
        reason={holdDialog.reason}
        onReasonChange={(reason) => setHoldDialog(prev => ({ ...prev, reason }))}
        onConfirm={confirmHoldTicket}
        onCancel={() => setHoldDialog({ open: false, reason: '' })}
        loading={holdLoading}
      />
    </>


  );
}

function rebuildCaseNumberPrefix(numeroTicket: string, newPrefix: string): string {
  const digits = numeroTicket?.match(/(\d{6})/)?.[1];
  if (!digits || !newPrefix?.trim()) return numeroTicket;
  return `${newPrefix.trim().toUpperCase()}-${digits}`;
}
