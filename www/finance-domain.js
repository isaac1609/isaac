(function attachFinanceDomain(root) {
  function calculateTotal(installment, weeks) {
    const amount = Number(installment);
    const count = Number(weeks);
    if (!Number.isFinite(amount) || !Number.isInteger(count) || amount <= 0 || count <= 0) return 0;
    return amount * count;
  }

  function validateTransfer({ from, to, amount, fromBalance }) {
    const value = Number(amount);
    const available = Number(fromBalance);
    if (from === to) return { allowed: false, reason: 'Selecciona dos cuentas distintas.' };
    if (!Number.isFinite(available) || available <= 0) {
      return { allowed: false, reason: `No puedes transferir: ${from === 'efectivo' ? 'Efectivo' : 'Cuenta'} tiene saldo disponible de $0.` };
    }
    if (!Number.isFinite(value) || value <= 0) return { allowed: false, reason: 'Ingresa un monto válido.' };
    if (value > available) return { allowed: false, reason: `El monto supera el saldo de origen. Puedes transferir hasta $${Math.round(available).toLocaleString('es-CL')}.` };
    return { allowed: true, reason: '' };
  }

  function previewAdvance({ installment, totalInstallments, paidInstallments, count, available }) {
    const perInstallment = Number(installment);
    const totalCount = Number(totalInstallments);
    const paidCount = Number(paidInstallments);
    const quantity = Number(count);
    const availableAmount = Number(available);
    const pending = Math.max(0, totalCount - paidCount);
    const cost = Number.isFinite(perInstallment) && Number.isFinite(quantity) ? perInstallment * quantity : 0;
    const remainingBefore = Math.max(0, perInstallment * pending);
    const remainingAfter = Math.max(0, remainingBefore - cost);

    if (!Number.isInteger(quantity) || quantity < 1) return { allowed: false, reason: 'Elige al menos una cuota.', cost, remainingAfter, pending };
    if (pending < 1) return { allowed: false, reason: 'No quedan cuotas pendientes.', cost: 0, remainingAfter: 0, pending };
    if (quantity > pending) return { allowed: false, reason: `Solo quedan ${pending} cuotas pendientes.`, cost, remainingAfter: 0, pending };
    if (!Number.isFinite(availableAmount) || availableAmount < cost) return { allowed: false, reason: 'El saldo disponible no alcanza para ese adelanto.', cost, remainingAfter, pending };
    return { allowed: true, reason: '', cost, remainingAfter, pending };
  }

  function dueDate(firstDueDate, paidInstallments) {
    const dateText = String(firstDueDate || '').slice(0, 10);
    const weeks = Number(paidInstallments);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateText) || !Number.isInteger(weeks) || weeks < 0) return '';
    const [year, month, day] = dateText.split('-').map(Number);
    const date = new Date(Date.UTC(year, month - 1, day + weeks * 7, 12));
    if (date.getUTCFullYear() < 1000) return '';
    return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`;
  }

  const api = Object.freeze({ calculateTotal, validateTransfer, previewAdvance, dueDate });
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root && typeof root === 'object') root.FinanceDomain = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
