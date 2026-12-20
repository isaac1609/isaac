(function initializePeluditosFinanceUi() {
  const weekdayNames = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  let credits = [];
  let payments = [];
  const dismissedReminders = new Set();
  const paymentsInFlight = new Set();

  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]));
  }
  function money(value) {
    return Number(value || 0).toLocaleString('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });
  }
  function todayChile() {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago' }).format(new Date());
  }
  function dateForDisplay(value) {
    if (!value) return 'Sin fecha';
    const date = new Date(`${String(value).slice(0, 10)}T12:00:00Z`);
    if (Number.isNaN(date.getTime())) return String(value);
    return new Intl.DateTimeFormat('es-CL', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(date);
  }
  function isAdministrator() {
    return typeof accesoDispositivo !== 'undefined'
      && Boolean(accesoDispositivo?.autorizado)
      && window.PeluditosAccessLevels?.esAdministrador(accesoDispositivo?.nivel) === true;
  }
  function toast(message, type = 'info') {
    if (typeof showToast === 'function') showToast(message, type);
    else console.info(message);
  }
  function localDateWeekday(dateValue) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dateValue || ''))) return -1;
    const date = new Date(`${dateValue}T12:00:00Z`);
    return Number.isNaN(date.getTime()) ? -1 : date.getUTCDay();
  }
  function nextDateForWeekday(weekday) {
    const dateText = todayChile();
    const date = new Date(`${dateText}T12:00:00Z`);
    const daysUntil = (Number(weekday) - date.getUTCDay() + 7) % 7;
    date.setUTCDate(date.getUTCDate() + daysUntil);
    return date.toISOString().slice(0, 10);
  }
  function dueDate(credit) {
    return window.FinanceDomain?.dueDate(credit.first_due_date, Number(credit.paid_installments || 0)) || '';
  }
  function availableBalances() {
    if (typeof calcularSaldosFinanzas !== 'function') return { efectivo: 0, cuenta: 0 };
    const balances = calcularSaldosFinanzas();
    return { efectivo: Number(balances.efectivo) || 0, cuenta: Number(balances.cuenta) || 0 };
  }
  async function securityRequest(payload) {
    if (typeof llamarSeguridadSupabase !== 'function' || typeof obtenerIdDispositivo !== 'function') {
      throw new Error('No se pudo completar la solicitud. Intenta nuevamente.');
    }
    return llamarSeguridadSupabase({ ...payload, device_id: obtenerIdDispositivo() });
  }

  function createCreditPanel() {
    const panel = document.createElement('section');
    panel.id = 'finanzasCreditosAdmin';
    panel.className = 'mt-6 hidden rounded-3xl border border-violet-200 bg-violet-50/50 p-5 shadow-sm sm:p-6';
    panel.innerHTML = `
      <div class="mb-5"><span class="text-xs font-bold uppercase tracking-[0.2em] text-violet-700">Solo administradores</span><h4 class="mt-1 text-xl font-black text-slate-900">Créditos y compromisos semanales</h4><p class="mt-1 text-sm text-slate-600">El total se calcula automáticamente como cuota semanal × número de semanas. Los pagos descuentan el saldo de origen.</p></div>
      <form id="finanzasCreditoForm" class="rounded-2xl border border-violet-200 bg-white p-4">
        <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div><label for="creditoNombre" class="mb-1 block text-sm font-semibold text-slate-700">Nombre del crédito, proveedor o servicio</label><input id="creditoNombre" maxlength="160" class="w-full rounded-xl border border-slate-300 p-3" placeholder="Ej. Crédito semanal o Internet" required></div>
          <div><label for="creditoCategoria" class="mb-1 block text-sm font-semibold text-slate-700">Tipo</label><select id="creditoCategoria" class="w-full rounded-xl border border-slate-300 bg-white p-3"><option value="credito">Crédito</option><option value="proveedor">Proveedor</option><option value="servicios">Servicio</option><option value="otro">Otro compromiso</option></select></div>
          <div><label for="creditoPrincipal" class="mb-1 block text-sm font-semibold text-slate-700">Monto solicitado o acordado</label><input id="creditoPrincipal" type="number" min="1" step="1" class="w-full rounded-xl border border-slate-300 p-3" required></div>
          <div><label for="creditoCuota" class="mb-1 block text-sm font-semibold text-slate-700">Cuota semanal</label><input id="creditoCuota" type="number" min="1" step="1" class="w-full rounded-xl border border-slate-300 p-3" required></div>
          <div><label for="creditoSemanas" class="mb-1 block text-sm font-semibold text-slate-700">Número de semanas</label><input id="creditoSemanas" type="number" min="1" max="520" step="1" value="18" class="w-full rounded-xl border border-slate-300 p-3" required></div>
          <div><label for="creditoDiaSemana" class="mb-1 block text-sm font-semibold text-slate-700">Día habitual de vencimiento</label><select id="creditoDiaSemana" class="w-full rounded-xl border border-slate-300 bg-white p-3"><option value="0">Domingo</option><option value="1">Lunes</option><option value="2">Martes</option><option value="3">Miércoles</option><option value="4">Jueves</option><option value="5">Viernes</option><option value="6" selected>Sábado</option></select></div>
          <div><label for="creditoPrimerVencimiento" class="mb-1 block text-sm font-semibold text-slate-700">Fecha de la primera cuota</label><input id="creditoPrimerVencimiento" type="date" class="w-full rounded-xl border border-slate-300 p-3" required></div>
          <div><label for="creditoCuentaPago" class="mb-1 block text-sm font-semibold text-slate-700">Pagar desde</label><select id="creditoCuentaPago" class="w-full rounded-xl border border-slate-300 bg-white p-3"><option value="efectivo">Efectivo</option><option value="cuenta">Cuenta</option></select></div>
        </div>
        <div class="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3"><div class="rounded-xl bg-violet-50 p-3"><span class="block text-xs font-semibold text-violet-700">Total a pagar</span><strong id="creditoTotalCalculado" class="text-lg text-violet-900">$ 0</strong></div><div class="rounded-xl bg-slate-50 p-3"><span class="block text-xs font-semibold text-slate-600">Diferencia sobre lo solicitado</span><strong id="creditoCostoTotal" class="text-lg text-slate-900">$ 0</strong></div><p id="creditoFechaAyuda" class="self-center text-sm text-slate-600" aria-live="polite">La primera fecha debe coincidir con el día elegido.</p></div>
        <button type="submit" class="mt-4 w-full rounded-xl bg-violet-700 px-5 py-3 font-bold text-white hover:bg-violet-800">Guardar compromiso</button>
      </form>
      <div class="mt-6"><h5 class="text-lg font-bold text-slate-900">Compromisos registrados</h5><div id="finanzasCreditosLista" class="mt-3 space-y-3"><p class="rounded-xl border border-dashed border-violet-200 p-5 text-center text-sm text-slate-500">Todavía no hay compromisos registrados.</p></div></div>`;
    return panel;
  }

  function ensureElements() {
    const paymentsView = document.getElementById('finanzasPagosContenido');
    if (paymentsView && !document.getElementById('finanzasCreditosAdmin')) paymentsView.append(createCreditPanel());

    const movementForm = document.getElementById('finanzasMovimientoForm');
    if (movementForm && !document.getElementById('movimientoSaldoInfo')) {
      const info = document.createElement('p');
      info.id = 'movimientoSaldoInfo';
      info.className = 'mt-3 rounded-xl border border-cyan-200 bg-cyan-50 p-3 text-sm font-semibold text-cyan-900';
      info.setAttribute('aria-live', 'polite');
      movementForm.insertAdjacentElement('afterend', info);
    }

    if (!document.getElementById('creditosVencimientosModal')) {
      const modal = document.createElement('div');
      modal.id = 'creditosVencimientosModal';
      modal.className = 'fixed inset-0 z-50 hidden items-center justify-center bg-slate-950/70 p-4';
      modal.style.zIndex = '1000';
      modal.setAttribute('role', 'dialog');
      modal.setAttribute('aria-modal', 'true');
      modal.setAttribute('aria-labelledby', 'creditosVencimientosTitulo');
      modal.innerHTML = `<section class="max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl"><span class="text-xs font-bold uppercase tracking-[0.2em] text-amber-600">Aviso administrativo</span><h2 id="creditosVencimientosTitulo" class="mt-2 text-2xl font-black text-slate-900">Compromisos con vencimiento</h2><p class="mt-1 text-sm text-slate-600">¿Ya pagaste la cuota? Si confirmas, el pago se registrará y se descontará del saldo disponible.</p><div id="creditosVencimientosLista" class="mt-5 space-y-3"></div></section>`;
      document.body.append(modal);
    }
  }

  function updateCreditTotal() {
    const installment = Number(document.getElementById('creditoCuota')?.value || 0);
    const weeks = Number(document.getElementById('creditoSemanas')?.value || 0);
    const principal = Number(document.getElementById('creditoPrincipal')?.value || 0);
    const total = window.FinanceDomain?.calculateTotal(installment, weeks) || 0;
    const totalNode = document.getElementById('creditoTotalCalculado');
    const costNode = document.getElementById('creditoCostoTotal');
    if (totalNode) totalNode.textContent = money(total);
    if (costNode) costNode.textContent = money(total - principal);
  }

  function alignFirstDueDate() {
    const weekday = Number(document.getElementById('creditoDiaSemana')?.value ?? 6);
    const input = document.getElementById('creditoPrimerVencimiento');
    if (!input) return;
    if (localDateWeekday(input.value) !== weekday) input.value = nextDateForWeekday(weekday);
    const help = document.getElementById('creditoFechaAyuda');
    if (help) help.textContent = `Primer vencimiento: ${weekdayNames[weekday]} ${dateForDisplay(input.value)}.`;
  }

  function creditCardHtml(credit) {
    const id = escapeHtml(credit.id);
    const paidCount = Number(credit.paid_installments || 0);
    const totalCount = Number(credit.total_installments || 0);
    const pending = Math.max(0, totalCount - paidCount);
    const amount = Number(credit.installment_amount || 0);
    const total = Number(credit.total_amount || amount * totalCount);
    const paid = Number(credit.paid_amount || amount * paidCount);
    const remaining = Math.max(0, total - paid);
    const nextDue = pending ? dueDate(credit) : '';
    const status = pending === 0 ? 'Pagado' : paidCount ? 'En curso' : 'Pendiente';
    const history = payments.filter(payment => String(payment.credit_id) === String(credit.id)).slice(0, 6);
    const historyHtml = history.length ? history.map(payment => `<li class="border-b border-slate-100 py-2 text-sm text-slate-600">${escapeHtml(payment.installments_count)} cuota(s) · ${money(payment.amount)} · ${payment.payment_kind === 'advance' ? 'adelanto' : 'pago'} · ${escapeHtml(dateForDisplay(payment.payment_date))}</li>`).join('') : '<li class="py-2 text-sm text-slate-500">Todavía no hay pagos registrados.</li>';
    const category = { credito: 'Crédito', proveedor: 'Proveedor', servicios: 'Servicio', otro: 'Otro' }[credit.category] || 'Compromiso';
    return `<article class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm" data-credit-card="${id}">
      <div class="flex flex-wrap items-start justify-between gap-2"><div><span class="rounded-full bg-violet-100 px-2 py-1 text-xs font-bold text-violet-800">${category}</span><h6 class="mt-2 text-lg font-bold text-slate-900">${escapeHtml(credit.name)}</h6><p class="text-sm text-slate-500">${money(amount)} por semana · ${paidCount} de ${totalCount} cuotas pagadas · ${escapeHtml(status)}</p></div><span class="rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800">${pending ? `Vence ${escapeHtml(dateForDisplay(nextDue))}` : 'Sin saldo pendiente'}</span></div>
      <details class="mt-3 rounded-xl bg-slate-50 p-3"><summary class="cursor-pointer font-semibold text-slate-700">Ver total, pagos y adelantar cuotas</summary>
        <div class="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4"><div class="rounded-lg bg-white p-2"><span class="block text-xs text-slate-500">Monto acordado</span><strong>${money(credit.principal_amount)}</strong></div><div class="rounded-lg bg-white p-2"><span class="block text-xs text-slate-500">Total a pagar</span><strong>${money(total)}</strong></div><div class="rounded-lg bg-white p-2"><span class="block text-xs text-slate-500">Pagado</span><strong>${money(paid)}</strong></div><div class="rounded-lg bg-white p-2"><span class="block text-xs text-slate-500">Pendiente</span><strong>${money(remaining)}</strong></div></div>
        <div class="mt-3"><h6 class="font-semibold text-slate-700">Historial</h6><ul class="mt-1">${historyHtml}</ul></div>
        ${pending ? `<div class="mt-4 rounded-xl border border-violet-100 bg-violet-50 p-3"><h6 class="font-semibold text-violet-900">Adelantar cuotas</h6><div class="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3 sm:items-end"><label class="text-sm font-medium text-slate-700">Cuotas a adelantar<input type="number" min="1" max="${pending}" value="1" data-advance-count class="mt-1 w-full rounded-lg border border-slate-300 p-2"></label><p class="text-sm text-slate-700">Costo: <strong data-advance-cost>${money(amount)}</strong><br>Quedará pendiente: <strong data-advance-remaining>${money(Math.max(0, remaining - amount))}</strong></p><button type="button" data-credit-advance class="rounded-lg bg-violet-700 px-3 py-2 text-sm font-bold text-white disabled:opacity-50">Registrar adelanto</button></div><p data-advance-note class="mt-2 text-xs text-slate-600"></p><button type="button" data-credit-pay class="mt-3 w-full rounded-lg bg-emerald-700 px-3 py-2 text-sm font-bold text-white">Registrar pago de una cuota · ${money(amount)}</button></div>` : '<p class="mt-3 rounded-lg bg-emerald-50 p-3 text-sm font-semibold text-emerald-800">Este compromiso está pagado.</p>'}
      </details>
    </article>`;
  }

  function updateAdvanceControls(card) {
    const credit = credits.find(item => String(item.id) === String(card?.dataset.creditCard || ''));
    if (!credit) return;
    const input = card.querySelector('[data-advance-count]');
    const costNode = card.querySelector('[data-advance-cost]');
    const remainingNode = card.querySelector('[data-advance-remaining]');
    const note = card.querySelector('[data-advance-note]');
    const button = card.querySelector('[data-credit-advance]');
    if (!input || !button) return;
    const available = Number(availableBalances()[credit.pay_from]) || 0;
    const estimate = window.FinanceDomain.previewAdvance({
      installment: credit.installment_amount,
      totalInstallments: credit.total_installments,
      paidInstallments: credit.paid_installments,
      count: input.value,
      available
    });
    if (costNode) costNode.textContent = money(estimate.cost);
    if (remainingNode) remainingNode.textContent = money(estimate.remainingAfter);
    button.disabled = !estimate.allowed;
    button.textContent = `Registrar adelanto · ${money(estimate.cost)}`;
    if (note) note.textContent = estimate.allowed
      ? `Disponible en ${credit.pay_from === 'efectivo' ? 'efectivo' : 'cuenta'}: ${money(available)}.`
      : `${estimate.reason} Disponible en ${credit.pay_from === 'efectivo' ? 'efectivo' : 'cuenta'}: ${money(available)}.`;
  }

  function renderCreditList() {
    const list = document.getElementById('finanzasCreditosLista');
    if (!list) return;
    list.innerHTML = credits.length
      ? credits.map(creditCardHtml).join('')
      : '<p class="rounded-xl border border-dashed border-violet-200 p-5 text-center text-sm text-slate-500">Todavía no hay compromisos registrados.</p>';
    list.querySelectorAll('[data-credit-card]').forEach(updateAdvanceControls);
  }

  function renderReminders() {
    const modal = document.getElementById('creditosVencimientosModal');
    const list = document.getElementById('creditosVencimientosLista');
    if (!modal || !list) return;
    if (!isAdministrator()) {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
      return;
    }
    const today = todayChile();
    const dueCredits = credits.filter(credit => {
      const remaining = Number(credit.total_amount || 0) - Number(credit.paid_amount || 0);
      const due = dueDate(credit);
      return remaining > 0 && due && due <= today && !dismissedReminders.has(`${credit.id}:${due}`);
    });
    list.innerHTML = dueCredits.map(credit => {
      const due = dueDate(credit);
      const dueLabel = due === today
        ? `Debes pagar hoy ${weekdayNames[Number(credit.due_weekday)] || ''}`
        : `Cuota vencida desde ${dateForDisplay(due)}`;
      return `<article class="rounded-2xl border border-amber-200 bg-amber-50 p-4" data-reminder-card="${escapeHtml(credit.id)}"><p class="text-sm font-bold text-amber-900">${escapeHtml(dueLabel)}: ${money(credit.installment_amount)}</p><p class="mt-1 font-semibold text-slate-800">${escapeHtml(credit.name)}</p><p class="text-sm text-slate-600">Vencimiento: ${escapeHtml(dateForDisplay(due))} · Desde ${credit.pay_from === 'efectivo' ? 'efectivo' : 'cuenta'}</p><div class="mt-3 flex gap-2"><button type="button" data-reminder-pay="${escapeHtml(credit.id)}" class="flex-1 rounded-xl bg-emerald-700 px-3 py-2 font-bold text-white">Sí, registrar pago</button><button type="button" data-reminder-no="${escapeHtml(credit.id)}" class="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 font-bold text-slate-700">No, sigue pendiente</button></div></article>`;
    }).join('');
    const visible = dueCredits.length > 0;
    modal.classList.toggle('hidden', !visible);
    modal.classList.toggle('flex', visible);
  }

  function refreshMovementBalance() {
    const info = document.getElementById('movimientoSaldoInfo');
    const type = document.getElementById('movimientoTipo')?.value;
    const origin = document.getElementById('movimientoOrigen')?.value;
    const destination = document.getElementById('movimientoDestino')?.value;
    const amount = Number(document.getElementById('movimientoMonto')?.value || 0);
    const balances = availableBalances();
    const available = Math.max(0, Number(balances[origin]) || 0);
    if (info) info.textContent = `Disponible en ${origin === 'efectivo' ? 'efectivo' : 'cuenta'}: ${money(available)}${type === 'transferencia' ? ` · Saldo actual en destino: ${money(Math.max(0, balances[destination] || 0))}` : ''}.`;
    const button = document.querySelector('#finanzasMovimientoForm button[type="submit"]');
    if (button && type === 'transferencia') {
      const check = window.FinanceDomain.validateTransfer({ from: origin, to: destination, amount, fromBalance: available });
      button.disabled = !check.allowed;
      button.title = check.allowed ? '' : check.reason;
    } else if (button) {
      button.disabled = false;
      button.title = '';
    }
    document.querySelectorAll('[data-credit-card]').forEach(updateAdvanceControls);
  }

  function validateMovement(type, origin, destination, amount) {
    const balances = availableBalances();
    const available = Math.max(0, Number(balances[origin]) || 0);
    if (type === 'transferencia') {
      const result = window.FinanceDomain.validateTransfer({ from: origin, to: destination, amount, fromBalance: available });
      if (!result.allowed) toast(result.reason, 'error');
      return result.allowed;
    }
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) {
      toast('Ingresa un monto válido.', 'error');
      return false;
    }
    if (value > available) {
      toast(`Saldo insuficiente en ${origin === 'efectivo' ? 'efectivo' : 'cuenta'}. Disponible: ${money(available)}.`, 'error');
      return false;
    }
    return true;
  }

  async function loadCredits() {
    const panel = document.getElementById('finanzasCreditosAdmin');
    if (!panel) return;
    if (!isAdministrator()) {
      panel.classList.add('hidden');
      return;
    }
    panel.classList.remove('hidden');
    try {
      const result = await securityRequest({ action: 'credits_list' });
      credits = Array.isArray(result.credits) ? result.credits : [];
      payments = Array.isArray(result.payments) ? result.payments : [];
      renderCreditList();
      renderReminders();
      refreshMovementBalance();
    } catch (error) {
      console.warn('No se pudieron cargar los compromisos financieros:', error);
      const list = document.getElementById('finanzasCreditosLista');
      if (list) list.innerHTML = '<p class="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">No se pudieron cargar los compromisos en este momento.</p>';
    }
  }

  async function createCredit(event) {
    event.preventDefault();
    if (!isAdministrator()) return toast('Solo un administrador puede registrar compromisos.', 'error');
    const name = document.getElementById('creditoNombre')?.value.trim() || '';
    const category = document.getElementById('creditoCategoria')?.value || 'credito';
    const principal = Number(document.getElementById('creditoPrincipal')?.value || 0);
    const installment = Number(document.getElementById('creditoCuota')?.value || 0);
    const count = Number(document.getElementById('creditoSemanas')?.value || 0);
    const weekday = Number(document.getElementById('creditoDiaSemana')?.value);
    const firstDue = document.getElementById('creditoPrimerVencimiento')?.value || '';
    const payFrom = document.getElementById('creditoCuentaPago')?.value || '';
    if (!name || principal <= 0 || installment <= 0 || !Number.isInteger(count) || count < 1 || count > 520
        || localDateWeekday(firstDue) !== weekday || !['efectivo', 'cuenta'].includes(payFrom)) {
      return toast('Revisa los datos y confirma que la primera fecha coincida con el día elegido.', 'error');
    }
    const button = event.currentTarget.querySelector('button[type="submit"]');
    if (button) { button.disabled = true; button.textContent = 'Guardando…'; }
    try {
      await securityRequest({
        action: 'credit_create', name, category, principal_amount: principal,
        installment_amount: installment, total_installments: count,
        due_weekday: weekday, first_due_date: firstDue, pay_from: payFrom
      });
      event.currentTarget.reset();
      document.getElementById('creditoSemanas').value = '18';
      document.getElementById('creditoDiaSemana').value = '6';
      alignFirstDueDate();
      updateCreditTotal();
      await loadCredits();
      toast('Compromiso guardado.', 'success');
    } catch (error) {
      toast(error?.message || 'No se pudo guardar el compromiso.', 'error');
    } finally {
      if (button) { button.disabled = false; button.textContent = 'Guardar compromiso'; }
    }
  }

  async function recordPayment(creditId, count, isAdvance) {
    if (!isAdministrator()) return toast('Solo un administrador puede registrar pagos de créditos.', 'error');
    const paymentKey = String(creditId);
    if (paymentsInFlight.has(paymentKey)) return;
    const credit = credits.find(item => String(item.id) === String(creditId));
    if (!credit) return;
    paymentsInFlight.add(paymentKey);
    try {
      const estimate = window.FinanceDomain.previewAdvance({
        installment: credit.installment_amount,
        totalInstallments: credit.total_installments,
        paidInstallments: credit.paid_installments,
        count,
        available: availableBalances()[credit.pay_from]
      });
      if (!estimate.allowed) { toast(estimate.reason, 'error'); return; }
      const description = `${money(estimate.cost)} desde ${credit.pay_from === 'efectivo' ? 'efectivo' : 'cuenta'} por ${count} cuota(s) de ${credit.name}.`;
      if (typeof customConfirm === 'function') {
        const accepted = await customConfirm(isAdvance ? 'Confirmar adelanto' : 'Confirmar pago', `Se registrará ${description} ¿Continuar?`);
        if (!accepted) return;
      }
      await securityRequest({ action: 'credit_payment', credit_id: credit.id, installments_count: Number(count), is_advance: Boolean(isAdvance) });
      await Promise.all([loadCredits(), cargarMovimientosFinanzasSupabase()]);
      toast(isAdvance ? 'Adelanto registrado.' : 'Pago registrado.', 'success');
    } catch (error) {
      toast(error?.message || 'No se pudo registrar el pago.', 'error');
      await loadCredits();
    } finally {
      paymentsInFlight.delete(paymentKey);
    }
  }

  function bindEvents() {
    const creditForm = document.getElementById('finanzasCreditoForm');
    creditForm?.addEventListener('submit', createCredit);
    ['creditoPrincipal', 'creditoCuota', 'creditoSemanas'].forEach(id => document.getElementById(id)?.addEventListener('input', updateCreditTotal));
    document.getElementById('creditoDiaSemana')?.addEventListener('change', alignFirstDueDate);
    document.getElementById('creditoPrimerVencimiento')?.addEventListener('change', () => {
      const weekday = Number(document.getElementById('creditoDiaSemana')?.value);
      const help = document.getElementById('creditoFechaAyuda');
      if (help) help.textContent = localDateWeekday(document.getElementById('creditoPrimerVencimiento')?.value) === weekday
        ? `Primer vencimiento: ${weekdayNames[weekday]} ${dateForDisplay(document.getElementById('creditoPrimerVencimiento')?.value)}.`
        : 'La fecha elegida no coincide con el día habitual.';
    });
    document.getElementById('finanzasCreditosLista')?.addEventListener('input', event => {
      const card = event.target.closest('[data-credit-card]');
      if (card && event.target.matches('[data-advance-count]')) updateAdvanceControls(card);
    });
    document.getElementById('finanzasCreditosLista')?.addEventListener('click', event => {
      const card = event.target.closest('[data-credit-card]');
      if (!card) return;
      if (event.target.closest('[data-credit-advance]')) return recordPayment(card.dataset.creditCard, Number(card.querySelector('[data-advance-count]')?.value || 0), true);
      if (event.target.closest('[data-credit-pay]')) return recordPayment(card.dataset.creditCard, 1, false);
    });
    document.getElementById('creditosVencimientosLista')?.addEventListener('click', event => {
      const yes = event.target.closest('[data-reminder-pay]');
      if (yes) return recordPayment(yes.dataset.reminderPay, 1, false);
      const no = event.target.closest('[data-reminder-no]');
      if (no) {
        const credit = credits.find(item => String(item.id) === String(no.dataset.reminderNo));
        if (credit) dismissedReminders.add(`${credit.id}:${dueDate(credit)}`);
        renderReminders();
      }
    });
    ['movimientoTipo', 'movimientoOrigen', 'movimientoDestino'].forEach(id => document.getElementById(id)?.addEventListener('change', refreshMovementBalance));
    document.getElementById('movimientoMonto')?.addEventListener('input', refreshMovementBalance);
  }

  function initialize() {
    ensureElements();
    bindEvents();
    alignFirstDueDate();
    updateCreditTotal();
    refreshMovementBalance();
  }

  window.FinanceUi = { initialize, loadCredits, renderCreditList, refreshMovementBalance, validateMovement };
  initialize();
  if (window.__peluditosAccesoAutorizado) loadCredits();
})();
