
export const getTicketNumberFromNotification = (notif: {
  ticketNumber?: string;
  message?: string;
}): string | null => {
  if (notif.ticketNumber?.trim()) return notif.ticketNumber.trim();

  const match = notif.message?.match(/\b[A-Z]{4}-\d{6}\b/);
  return match ? match[0] : null;
};