const FinanceDomain = require('./www/finance-domain.js');

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

assert(FinanceDomain.calculateTotal(8000, 18) === 144000, 'El total debe ser cuota semanal × semanas.');
assert(FinanceDomain.calculateTotal(8000, 0) === 0, 'No debe aceptar cero semanas.');

const transferOk = FinanceDomain.validateTransfer({ from: 'efectivo', to: 'cuenta', amount: 12000, fromBalance: 22000 });
assert(transferOk.allowed, 'Debe permitir una transferencia dentro del saldo disponible.');
assert(!FinanceDomain.validateTransfer({ from: 'efectivo', to: 'cuenta', amount: 1, fromBalance: 0 }).allowed, 'Debe bloquear transferencias con saldo cero.');
assert(!FinanceDomain.validateTransfer({ from: 'efectivo', to: 'cuenta', amount: 22001, fromBalance: 22000 }).allowed, 'Debe bloquear montos mayores al saldo.');
assert(!FinanceDomain.validateTransfer({ from: 'cuenta', to: 'cuenta', amount: 1, fromBalance: 100 }).allowed, 'Debe exigir cuentas de origen y destino distintas.');

const advance = FinanceDomain.previewAdvance({ installment: 8000, totalInstallments: 18, paidInstallments: 5, count: 2, available: 16000 });
assert(advance.allowed && advance.cost === 16000 && advance.remainingAfter === 88000 && advance.pending === 13, 'El adelanto debe mostrar costo y saldo pendiente correctos.');
assert(!FinanceDomain.previewAdvance({ installment: 8000, totalInstallments: 18, paidInstallments: 5, count: 2, available: 15999 }).allowed, 'Debe impedir adelantar cuotas sin saldo suficiente.');
assert(FinanceDomain.dueDate('2026-09-05', 5) === '2026-10-10', 'El próximo vencimiento debe avanzar semanas sin desfases de zona horaria.');

console.log('Pruebas financieras: PASS');
