import { jsPDF } from 'https://esm.sh/jspdf@2.5.2';
import QRCode from 'https://esm.sh/qrcode@1.5.4';
import { formatMatchDate } from './api.js';

function inrText(amount) {
  return 'Rs. ' + Math.round(Number(amount || 0)).toLocaleString('en-IN');
}

/**
 * Generate & download a clean PDF Invoice for a paid booking.
 */
export function downloadInvoicePdf(booking, userEmail = '', userName = '') {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const w = doc.internal.pageSize.getWidth();

  // Header band
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, w, 92, 'F');
  doc.setTextColor(245, 158, 11);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(24);
  doc.text('STADIUM3D INDIA', 40, 44);
  doc.setTextColor(203, 213, 225);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.text('Official Tax / Booking Invoice', 40, 64);

  doc.setTextColor(56, 189, 248);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(String(booking.invoice_number || booking.id.slice(0, 8).toUpperCase()), w - 40, 44, { align: 'right' });
  doc.setTextColor(148, 163, 184);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`Status: ${String(booking.status).toUpperCase()}`, w - 40, 64, { align: 'right' });

  let y = 128;
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('Billed To', 40, y);
  doc.text('Booking Details', 320, y);
  y += 16;

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(51, 65, 85);
  doc.text(userName || 'Cricket Fan', 40, y);
  doc.text(`Booking ID: ${booking.id}`, 320, y);
  y += 15;
  doc.text(userEmail || '-', 40, y);
  const payId = booking.payments?.[0]?.razorpay_payment_id || 'N/A';
  doc.text(`Payment ID: ${payId}`, 320, y);
  y += 15;
  doc.text(`Booked On: ${new Date(booking.created_at).toLocaleDateString('en-IN')}`, 320, y);
  y += 30;

  // Match Box
  const matchTitle = booking.matches?.title || booking.match_id;
  const stadiumText = booking.matches?.stadiums
    ? `${booking.matches.stadiums.name}, ${booking.matches.stadiums.city}`
    : '';
  doc.setFillColor(241, 245, 249);
  doc.roundedRect(40, y, w - 80, 56, 6, 6, 'F');
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(matchTitle, 54, y + 22);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`${stadiumText}  |  ${formatMatchDate(booking.matches?.match_date)}`, 54, y + 42);
  y += 80;

  // Table header
  doc.setFillColor(30, 41, 59);
  doc.rect(40, y, w - 80, 24, 'F');
  doc.setTextColor(248, 250, 252);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('Stand', 52, y + 16);
  doc.text('Row / Seat', 250, y + 16);
  doc.text('Seat ID', 355, y + 16);
  doc.text('Amount', w - 52, y + 16, { align: 'right' });
  y += 30;

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(15, 23, 42);
  for (const s of booking.booked_seats || []) {
    doc.text(String(s.stand_id || '-'), 52, y + 10);
    doc.text(`Row ${s.row_num} / Seat ${s.seat_num}`, 250, y + 10);
    doc.text(String(s.seat_id), 355, y + 10);
    doc.text(inrText(s.price), w - 52, y + 10, { align: 'right' });
    doc.setDrawColor(226, 232, 240);
    doc.line(40, y + 18, w - 40, y + 18);
    y += 26;
  }

  y += 14;
  doc.setFontSize(11);
  doc.text('Subtotal:', w - 180, y);
  doc.text(inrText(booking.subtotal), w - 52, y, { align: 'right' });
  y += 18;
  doc.text('Convenience Fee (5%):', w - 180, y);
  doc.text(inrText(booking.fee), w - 52, y, { align: 'right' });
  y += 22;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('Total Paid:', w - 180, y);
  doc.text(inrText(booking.total), w - 52, y, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(100, 116, 139);
  doc.text('This is a computer-generated invoice for Stadium3D India (Razorpay TEST mode).', 40, 790);

  const fileName = `Stadium3D-Invoice-${booking.invoice_number || booking.id.slice(0, 8)}.pdf`;
  doc.save(fileName);
}

/**
 * Generate & download a stylized PDF E-Ticket with embedded QR code containing booking ID.
 */
export async function downloadETicketPdf(booking, userName = '') {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const w = doc.internal.pageSize.getWidth();

  const qrPayload = JSON.stringify({
    booking_id: booking.id,
    invoice: booking.invoice_number || '',
    match_id: booking.match_id
  });
  const qrDataUrl = await QRCode.toDataURL(qrPayload, {
    width: 240,
    margin: 1,
    color: { dark: '#0f172a', light: '#ffffff' }
  });

  // Ticket card container
  doc.setFillColor(15, 23, 42);
  doc.roundedRect(36, 48, w - 72, 420, 14, 14, 'F');

  doc.setFillColor(245, 158, 11);
  doc.roundedRect(36, 48, w - 72, 16, 14, 14, 'F');
  doc.rect(36, 56, w - 72, 10, 'F');

  doc.setTextColor(56, 189, 248);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('STADIUM3D INDIA  •  OFFICIAL E-TICKET', 62, 102);

  const matchTitle = booking.matches?.title || booking.match_id;
  doc.setTextColor(248, 250, 252);
  doc.setFontSize(22);
  doc.text(matchTitle, 62, 134, { maxWidth: 330 });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(12);
  doc.setTextColor(203, 213, 225);
  const stadiumLine = booking.matches?.stadiums
    ? `${booking.matches.stadiums.name} · ${booking.matches.stadiums.city}`
    : '';
  doc.text(stadiumLine, 62, 188);
  doc.text(formatMatchDate(booking.matches?.match_date), 62, 208);

  doc.setTextColor(148, 163, 184);
  doc.setFontSize(10);
  doc.text('TICKET HOLDER', 62, 248);
  doc.text('BOOKING ID', 220, 248);

  doc.setTextColor(248, 250, 252);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(userName || 'Cricket Fan', 62, 266);
  doc.setFontSize(10);
  doc.text(booking.id, 220, 266);

  doc.setTextColor(148, 163, 184);
  doc.setFontSize(10);
  doc.text('SEATS RESERVED', 62, 304);
  doc.setTextColor(245, 158, 11);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  const seatsList = (booking.booked_seats || [])
    .map((s) => `${s.stand_id} (R${s.row_num}-S${s.seat_num})`)
    .join(', ');
  doc.text(seatsList || '-', 62, 324, { maxWidth: 320 });

  doc.setTextColor(74, 222, 128);
  doc.setFontSize(12);
  doc.text(`TOTAL PAID: ${inrText(booking.total)}`, 62, 412);
  doc.setTextColor(148, 163, 184);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text('Present this QR code at the stadium entry gate.', 62, 434);

  // White QR container on right side
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(w - 206, 122, 146, 178, 10, 10, 'F');
  doc.addImage(qrDataUrl, 'PNG', w - 196, 132, 126, 126);
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text(String(booking.invoice_number || 'SCAN TO VERIFY'), w - 133, 280, { align: 'center' });

  doc.save(`Stadium3D-ETicket-${booking.invoice_number || booking.id.slice(0, 8)}.pdf`);
}
