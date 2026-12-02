// src/lib/download-receipt.ts
import { authFetch } from './auth-client';

export async function downloadBookingReceipt(bookingId: string) {
  const response = await authFetch(`/bookings/${bookingId}/receipt`, {
    method: 'GET',
  });

  if (!response.ok) {
    throw new Error('Impossible de télécharger le reçu.');
  }

  const blob = await response.blob();
  const url = window.URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `recu-reservation-${bookingId.slice(0, 8)}.pdf`);
  document.body.appendChild(link);
  link.click();

  link.parentNode?.removeChild(link);
  window.URL.revokeObjectURL(url);
}