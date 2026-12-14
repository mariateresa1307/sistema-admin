import axios from 'axios';

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000',
  withCredentials: true,
});

function format(message: Array<string>|string) {
  if(Array.isArray(message)) {
    return message.map(m => `${m}. \n`);
  }
  return message;
}


api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  
  console.log('🔑 [API] Token enviado:', token ? '✅ SÍ' : '❌ NO');
  console.log('📍 [API] URL:', config.url);
  
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  
  return config;
});


api.interceptors.response.use(
  (response) => response,
  (error) => {
    let message = 'Ocurrió un error inesperado. Por favor, intenta de nuevo.';
    
    if (error.response) {
      if (error.response.status === 401) {
         message = 'Sesión expirada o credenciales incorrectas. Por favor, verifica tus datos.';
        
        //NO redirigir si ya estamos en la página de login
        const currentPath = typeof window !== 'undefined' ? window.location.pathname : '';
        if (currentPath !== '/') {
          localStorage.removeItem('token');
          localStorage.removeItem('userData');
          window.location.href = '/';
        }
        
      } else if (error.response.status === 403) {
        message = 'No tienes permisos para realizar esta acción.';
      } else if (error.response.status === 404) {
        message = 'El recurso solicitado no fue encontrado.';
      } else if (error.response.data?.message) {
        const rawMessage = error.response.data.message;
        
     
        if (typeof rawMessage === 'string') {
          if (rawMessage.includes('clave must be longer than or equal to 6 characters')) {
            message = 'La contraseña debe tener al menos 6 caracteres.';
          } else if (rawMessage.includes('email must be an email')) {
            message = 'El formato del correo electrónico no es válido.';
          } else {
            message = rawMessage;
          }
        } else if (Array.isArray(rawMessage)) {
       
          message = rawMessage.map((msg: string) => {
            if (msg.includes('clave must be longer than or equal to 6 characters')) {
              return 'La contraseña debe tener al menos 6 caracteres.';
            }
            if (msg.includes('email must be an email')) {
              return 'El formato del correo electrónico no es válido.';
            }
            return msg;
          }).join(' ');
        }
      }
    } else if (error.request) {
      message = 'Error de red. Verifica tu conexión a internet o que el servidor esté activo.';
    }

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('app-notification', { 
        detail: { message: format(message), severity: 'error' } 
      }));
    }

    return Promise.reject(error);
  }
);
export default api;


// ENDPOINTS DE USUARIOS
export const getUsers = (
  params?: {
    page?: number;
    limit?: number;
    search?: string;
    isActive?: boolean;
  }
) => api.get("/user", { params });
export const createUser = (data: any) => api.post('/user', data);
export const updateUser = (id: string, data: any) => api.put(`/user/${id}`, data);
export const deleteUser = (id: string) => api.delete(`/user/${id}`);
export const toggleStatus = (id: string, status: boolean) =>   api.patch(`/user/${id}/status`, { isActive: status });
export const changePassword = (data: { currentPassword: string; newPassword: string }) => api.post('/user/change-password', data); 


// ENDPOINTS DE AUTENTICACIÓN
export const logout = () => {
  console.log('🚨 [API] logout() fue llamado, token actual:', localStorage.getItem('token') ? '✅ presente' : '❌ AUSENTE');
  return api.post('/auth/logout');
};
// ENDPOINTS DE SERVICIOS
export const getService = (params?: any) => api.get(`/services`, { params });
export const createService = (data: any) => api.post('/services', data);
export const updateService = (data: any, id: string) => api.put(`/services/${id}`, data);
export const deleteService = (id: string) => api.delete(`/services/${id}`);

// ENDPOINTS DE TICKETS
export const saveTicket = (data: any) => api.post('/tickets', data);
export const updateTicket = (id: string, data: any) => api.put(`/tickets/${id}`, data);
export const getTickets = (params: any) => api.get('/tickets', { params });
export const getTicketsStats =  () => api.get('/tickets/stats');
export const closeTicket = (id: string) => api.put(`/tickets/${id}/close`);
export const reopenTicket = (id: string) => api.put(`/tickets/${id}/reopen`);
export const getIncidenciasReport = (params: { mes: string; tipoServicio?: string }) => api.get('/tickets/reporte-incidencias', { params });
export const holdTicket = (id: string, reason: string) =>api.put(`/tickets/${id}/hold`, { reason });
export const resumeTicket = (id: string) =>api.put(`/tickets/${id}/resume`);

// ENDPOINTS DE MISCELLANEOUS
export const getMiscellaneous = (params: any) => api.get('/miscellaneous', { params });
export const getMiscellaneousById = (id: string) => api.get(`/miscellaneous/${id}`);
export const createMiscellaneous = (data: any) => api.post('/miscellaneous', data);
export const updateMiscellaneous = (id: string, data: any) => api.put(`/miscellaneous/${id}`, data);
export const deleteMiscellaneous = (id: string) => api.delete(`/miscellaneous/${id}`);
export const getMiscellaneousWithParent = (id: string) => api.get(`/miscellaneous/${id}/with-parent`);

// ENDPOINTS DE AUDITORÍA
export const getAuditLogs = (params?: any) => api.get('/audit', { params });
export const getAuditStats = (params?: any) => api.get('/audit/stats', { params });
export const createAuditLog = (data: any) => api.post('/audit/log', data);
export const exportAuditExcel = (params?: any) => api.get('/audit/export', {params,responseType: 'blob' });


// ENDPOINTS DE REPORTES
export const getReportPreview = (params: any) => api.get('/reports/preview', { params });

// USER SESSIONS
export const sendHeartbeat = () => api.post('/user-sessions/heartbeat');
export const getOnlineUsers = () => api.get('/user-sessions/online');

// NOTIFICACIONES
export const getNotifications = async () => { const res = await api.get('/notifications'); return res.data;};
export const getUnreadNotificationsCount = async () => { const res = await api.get('/notifications/unread-count'); return res.data;};
export const markNotificationAsRead = async (id: string) => { const res = await api.post(`/notifications/${id}/read`); return res.data;};
export const markAllNotificationsAsRead = async () => {const res = await api.post('/notifications/read-all'); return res.data;};
