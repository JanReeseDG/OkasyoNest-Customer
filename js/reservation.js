(() => {
  'use strict';

  const form = document.getElementById('reservationForm');
  if (!form) return;

  const $ = (id) => document.getElementById(id);
  const peso = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' });

  /* Supabase Project Database, same as from admin website */
  const SUPABASE_URL      = 'https://tfciczhabvklbhnvudup.supabase.co';
  const SUPABASE_ANON_KEY = 'sb_publishable_VB_AmsUxHvU9TXLCATw2tg_hDZWmI2S';
  const supabaseClient    = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

  /* Promotion applied to this reservation. It is worked out automatically from the
     customer's email (see refreshPromo): 'repeat' if that email already has a
     confirmed reservation, otherwise 'first-time'. */
  let promoKey = 'first-time';

  /* Fields that can show an error, in the order they appear on the page. */
  const FIELD_ORDER = ['fullName', 'email', 'hall', 'eventDate', 'timeSlot', 'guests', 'catering', 'cashArrangement', 'paymentRef'];

  const submitBtn = $('submitBtn');
  const submitLabel = submitBtn.textContent;

  /* Reading the Form */
  function getFormValues() {
    const f = form.elements;
    const guestsRaw = f.guests.value.trim();
    const guestsNum = Number(guestsRaw);
    return {
      fullName: f.fullName.value.trim(),
      email: f.email.value.trim(),
      eventType: f.eventType.value,
      hallKey: f.hall.value,
      eventDate: f.eventDate.value,
      timeSlot: f.timeSlot.value,
      guestsRaw,
      guests: guestsRaw !== '' && Number.isInteger(guestsNum) ? guestsNum : null,
      packageKey: f.catering.value,
      promoKey: promoKey,
      notes: f.notes.value.trim(),
      paymentMode: f.paymentMode.value,
      cashArrangement: f.cashArrangement.value,
      onlineChannel: f.onlineChannel.value,
      paymentRef: f.paymentRef.value.trim()
    };
  }

  /* Price Calculation */
  function calculateReservationTotal(values) {
    const hall = HALLS[values.hallKey];
    const pkg = PACKAGES[values.packageKey];
    const promo = PROMOS[values.promoKey];
    const guestsValid = values.guests !== null && values.guests > 0 && (!hall || values.guests <= hall.capacity);

    const result = {
      hallRate: hall ? hall.rate : null,
      pricePerHead: pkg ? pkg.pricePerHead : null,
      discountPercent: promo ? promo.percent : 0,
      cateringSubtotal: null,
      baseTotal: null,
      discount: null,
      estimatedTotal: null,
      remainingBalance: null,
      deposit: values.paymentMode === 'cash' ? null : DEPOSIT_AMOUNT,
      amountDueAtOffice: null
    };
    if (!hall || !pkg || !guestsValid) return result;

    result.cateringSubtotal = values.guests * pkg.pricePerHead;
    result.baseTotal = hall.rate + result.cateringSubtotal;
    result.discount = (result.baseTotal * result.discountPercent) / 100;
    result.estimatedTotal = result.baseTotal - result.discount;
    if (values.paymentMode === 'cash') {
      result.amountDueAtOffice = result.estimatedTotal; /* whole payment at the office */
    } else {
      result.remainingBalance = Math.max(result.estimatedTotal - DEPOSIT_AMOUNT, 0);
    }
    return result;
  }

  /* Live Reservation Summary */
  const money = (n) => (n === null || n === undefined ? '—' : peso.format(n));
  const setText = (id, text) => { $(id).textContent = text; };

  function formatDate(iso) {
    if (!iso) return 'Pick a date';
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('en-PH', { year: 'numeric', month: 'short', day: 'numeric' });
  }

  function paymentLabel(values) {
    if (values.paymentMode === 'online') {
      const names = { gcash: 'GCash', maya: 'Maya', bank: 'Bank Transfer' };
      return 'Online Payment • ' + (names[values.onlineChannel] || '');
    }
    return 'Cash Payment';
  }

  function updateReservationSummary() {
    const values = getFormValues();
    const calc = calculateReservationTotal(values);
    const hall = HALLS[values.hallKey];
    const pkg = PACKAGES[values.packageKey];
    const promo = PROMOS[values.promoKey];

    setText('sumHall', hall ? `${hall.name} (${hall.rate.toLocaleString('en-PH')})` : '—');
    setText('sumHallRate', money(calc.hallRate));
    setText('sumDateSlot', `${formatDate(values.eventDate)} • ${SLOTS[values.timeSlot] || 'Select a slot'}`);
    setText('sumGuests', values.guests !== null && values.guests > 0 ? `${values.guests} Guests` : '—');
    setText('sumPackage', pkg ? pkg.name : '—');
    setText('sumPerHead', calc.pricePerHead !== null ? `${money(calc.pricePerHead)} / head` : '—');
    setText('sumCatering', money(calc.cateringSubtotal));
    setText('sumPromo', promo && promo.percent > 0 ? promo.name : 'None');
    setText('sumDiscount', calc.discount === null ? '—' : `−${money(calc.discount)} (${calc.discountPercent}%)`);
    setText('sumPayment', paymentLabel(values));
    setText('sumTotal', money(calc.estimatedTotal));
    if (values.paymentMode === 'cash') {
      /* proceed to the office for the whole payment */
      setText('sumDepositLabel', 'Proceed to Office for Whole Payment');
      setText('sumDeposit', money(calc.amountDueAtOffice));
      setText('sumDepositNote', 'Pay the whole amount in cash at the OkasyoNest office. Our OkasyoNest coordinator will send your itemized quotation within 2 hours.');
      $('sumBalanceRow').hidden = true;
    } else {
      setText('sumDepositLabel', 'Reservation Deposit to Lock Date');
      setText('sumDeposit', money(DEPOSIT_AMOUNT));
      setText('sumDepositNote', 'Deductible from your total package bill. Our OkasyoNest coordinator will send your itemized quotation within 2 hours.');
      setText('sumBalance', money(calc.remainingBalance));
      $('sumBalanceRow').hidden = false;
    }

    const note = $('sumNote');
    if (calc.estimatedTotal !== null) {
      note.textContent = 'Estimated amounts only. The final amounts appear in the itemized quotation from our coordinator.';
    } else if (hall && values.guests !== null && values.guests > hall.capacity) {
      note.textContent = `Guest count is above the ${hall.capacity}-guest capacity of ${hall.name}.`;
    } else {
      note.textContent = 'Enter a valid guest count to see your estimated total. Final amounts appear in the itemized quotation.';
    }
  }

  /* Hall Capacity Control */
  function updateCapacityHint() {
    const hall = HALLS[form.elements.hall.value];
    const hint = $('capacityHint');
    const guestsInput = form.elements.guests;
    if (!hall) { hint.textContent = ''; return; }

    guestsInput.max = hall.capacity;
    const raw = guestsInput.value.trim();
    const over = raw !== '' && Number(raw) > hall.capacity;
    hint.classList.toggle('is-over', over);
    hint.textContent = over
      ? `${hall.name} holds up to ${hall.capacity} guests. Please lower your guest count.`
      : `Maximum capacity: ${hall.capacity} guests.`;
  }

  /* Check Availability */
  async function getBookedSlots(hallKey, date) {
    const { data, error } = await supabaseClient.rpc('get_booked_slots', { p_hall: hallKey, p_date: date });
    if (error) throw error;
    return data || [];
  }

  async function checkAvailability(hallKey, date, slot) {
    const booked = await getBookedSlots(hallKey, date);
    if (booked.includes(slot)) {
      return {
        available: false,
        message: `Sorry, ${HALLS[hallKey].name} is already reserved on ${formatDate(date)} (${SLOTS[slot]}). Please choose another date or time slot.`
      };
    }
    return {
      available: true,
      message: `${HALLS[hallKey].name} is available on ${formatDate(date)} (${SLOTS[slot]}). Submit your reservation to request it.`
    };
  }

  async function handleCheckAvailability() {
    const values = getFormValues();
    const msg = $('availabilityMsg');
    if (!HALLS[values.hallKey] || !values.eventDate || !values.timeSlot) {
      msg.textContent = 'Choose a hall, an event date, and a time slot first.';
      return;
    }
    if (values.eventDate < todayISO()) {
      msg.textContent = 'Please choose today or a future date.';
      return;
    }
    try {
      const result = await checkAvailability(values.hallKey, values.eventDate, values.timeSlot);
      msg.textContent = result.message;
    } catch (err) {
      console.error('Availability check failed:', err);
      msg.textContent = 'Could not check availability right now. Please try again.';
    }
  }

  /* Disable the time slots that are already reserved for the chosen hall + date. */
  let slotCheckId = 0;
  async function updateSlotAvailability() {
    const myId = ++slotCheckId;
    const values = getFormValues();
    const slotSelect = form.elements.timeSlot;
    let booked = [];
    if (HALLS[values.hallKey] && values.eventDate && values.eventDate >= todayISO()) {
      try {
        booked = await getBookedSlots(values.hallKey, values.eventDate);
      } catch (err) {
        console.error('Could not load booked slots:', err);
      }
    }
    if (myId !== slotCheckId) return; 

    [...slotSelect.options].forEach((opt) => {
      if (!opt.value) return;
      const isBooked = booked.includes(opt.value);
      opt.disabled = isBooked;
      opt.textContent = SLOTS[opt.value] + (isBooked ? ' (Already reserved)' : '');
    });
    if (booked.includes(slotSelect.value)) {
      slotSelect.value = '';
      updateReservationSummary();
    }
    if (booked.length) {
      const allBooked = Object.keys(SLOTS).every((k) => booked.includes(k));
      $('availabilityMsg').textContent = allBooked
        ? `All time slots are already reserved for ${HALLS[values.hallKey].name} on ${formatDate(values.eventDate)}. Please pick another date.`
        : 'Some time slots are already reserved on this date and are disabled in the list.';
    }
  }

  /* Checks Email for the Promos */
  let promoCheckId = 0;
  async function refreshPromo() {
    const myId = ++promoCheckId;
    const email = form.elements.email.value.trim();
    let key = 'first-time';
    if (email && isValidEmail(email)) {
      try {
        const { data, error } = await supabaseClient.rpc('promo_for_email', { p_email: email });
        if (!error && (data === 'repeat' || data === 'first-time')) key = data;
      } catch (err) {
        console.warn('Could not check the promo for this email:', err);
      }
    }
    if (myId !== promoCheckId) return; /* a newer check is running */
    promoKey = key;
    updateReservationSummary();
  }

  /* Payment User Interface */
  function renderOnlineChannel() {
    const channel = form.elements.onlineChannel.value;
    const account = PAYMENT_ACCOUNTS[channel];
    if (!account) return;
    setText('accTitle', account.title);
    setText('accName', account.accountName);
    setText('accNumber', account.accountNumber);
    setText('accBank', account.bankName);
    $('accBankRow').hidden = !account.bankName;
    form.elements.paymentRef.placeholder = account.refPlaceholder;
  }

  function syncPaymentUI() {
    const mode = form.elements.paymentMode.value;
    $('cashPanel').hidden = mode !== 'cash';
    $('onlinePanel').hidden = mode !== 'online';
    form.querySelectorAll('.pay-option, .radio-chip').forEach((label) => {
      label.classList.toggle('is-selected', label.querySelector('input').checked);
    });
    renderOnlineChannel();
  }

  async function copyAccountNumber() {
    const btn = $('copyNumberBtn');
    const text = $('accNumber').textContent.trim();
    let copied = false;
    try {
      await navigator.clipboard.writeText(text);
      copied = true;
    } catch (err) {
      /* Fallback for browsers that block the Clipboard API. */
      const helper = document.createElement('textarea');
      helper.value = text;
      helper.setAttribute('readonly', '');
      helper.style.position = 'fixed';
      helper.style.opacity = '0';
      document.body.appendChild(helper);
      helper.select();
      try { copied = document.execCommand('copy'); } catch (e) { copied = false; }
      helper.remove();
    }
    btn.textContent = copied ? 'Copied!' : 'Copy failed';
    setTimeout(() => { btn.textContent = 'Copy Number'; }, 1800);
  }

  /* Validations for Form */
  function todayISO() {
    const d = new Date();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${m}-${day}`;
  }

  function isValidEmail(value) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
  }

  function validateReservationForm(values) {
    const errors = {};
    const hall = HALLS[values.hallKey];

    if (!values.fullName) errors.fullName = 'Enter your full name.';
    else if (!/^[\p{L}][\p{L}\s.'-]{1,}$/u.test(values.fullName)) errors.fullName = 'Use letters only (spaces, periods, hyphens, and apostrophes are fine).';

    if (!values.email) errors.email = 'Enter your email address.';
    else if (!isValidEmail(values.email)) errors.email = 'Use a valid email like name@example.com.';

    if (!hall) errors.hall = 'Choose a hall.';
    if (!PACKAGES[values.packageKey]) errors.catering = 'Choose a catering package.';

    if (!values.eventDate) errors.eventDate = 'Pick an event date.';
    else if (values.eventDate < todayISO()) errors.eventDate = 'Choose today or a future date.';

    if (!SLOTS[values.timeSlot]) errors.timeSlot = 'Choose a time slot.';

    if (values.guestsRaw === '') errors.guests = 'Enter your estimated number of guests.';
    else if (values.guests === null || values.guests < 1) errors.guests = 'Enter a whole number of 1 or more.';
    else if (hall && values.guests > hall.capacity) errors.guests = `${hall.name} holds up to ${hall.capacity} guests.`;

    if (values.paymentMode === 'cash') {
      if (!values.cashArrangement) errors.cashArrangement = 'Choose a cash payment arrangement.';
    } else {
      if (!values.paymentRef) errors.paymentRef = 'Enter the payment reference number from your receipt.';
      else if (!/^[A-Za-z0-9 #\-_]{6,40}$/.test(values.paymentRef)) errors.paymentRef = 'Use 6–40 letters or numbers (no special symbols).';
    }
    return errors;
  }

  function showErrors(errors) {
    FIELD_ORDER.forEach((name) => {
      const box = $('err-' + name);
      const field = form.elements[name];
      if (box) box.textContent = errors[name] || '';
      if (field && field.tagName) field.setAttribute('aria-invalid', errors[name] ? 'true' : 'false');
    });
    const hasErrors = Object.keys(errors).length > 0;
    setText('formStatus', hasErrors ? 'Please fix the highlighted fields before confirming.' : '');
  }

  function focusFirstError(errors) {
    const first = FIELD_ORDER.find((name) => errors[name]);
    if (!first) return;
    const field = form.elements[first];
    const target = field && field.tagName ? field : (field && field[0]) || null;
    if (target) target.focus();
  }

  function clearFieldError(name) {
    const box = $('err-' + name);
    const field = form.elements[name];
    if (box) box.textContent = '';
    if (field && field.tagName) field.setAttribute('aria-invalid', 'false');
  }

  /* Submission */
  function generateReservationReference() {
    const d = new Date();
    const stamp = String(d.getFullYear()).slice(2) + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
    const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
    return `ON-${stamp}-${rand}`;
  }

  async function submitReservation(payload) {
    const v = payload.values;
    const t = payload.totals;
    const reference = generateReservationReference();

    /* Column names from table in Supabase */
    const { error } = await supabaseClient.from('reservations').insert({
      reference: reference,
      full_name: v.fullName,
      email: v.email,
      event_type: v.eventType,
      hall_key: v.hallKey,
      event_date: v.eventDate,
      time_slot: v.timeSlot,
      guests: v.guests,
      package_key: v.packageKey,
      promo_key: v.promoKey,
      notes: v.notes,
      payment_mode: v.paymentMode,
      cash_arrangement: v.paymentMode === 'cash' ? v.cashArrangement : null,
      online_channel: v.paymentMode === 'online' ? v.onlineChannel : null,
      payment_ref: v.paymentMode === 'online' ? v.paymentRef : null,
      estimated_total: t.estimatedTotal,
      deposit: t.deposit,
      status: 'pending'
    });
    if (error) {
      if (error.code === '23505' && /double_booking/.test(error.message || '')) throw new Error('SLOT_TAKEN');
      throw error;
    }

    return {
      ...payload,
      reference: reference,
      status: 'PENDING REVIEW',
      submittedAt: new Date().toISOString()
    };
  }

  function addRow(list, label, value) {
    const row = document.createElement('div');
    const dt = document.createElement('dt');
    const dd = document.createElement('dd');
    dt.textContent = label;
    dd.textContent = value; 
    row.append(dt, dd);
    list.appendChild(row);
  }

  function showConfirmation(record) {
    const v = record.values;
    const c = record.totals;
    const list = $('confirmList');
    list.replaceChildren();

    setText('confirmRef', record.reference);
    addRow(list, 'Name', v.fullName);
    addRow(list, 'Email', v.email);
    addRow(list, 'Event type', v.eventType);
    addRow(list, 'Hall', HALLS[v.hallKey].name);
    addRow(list, 'Date & slot', `${formatDate(v.eventDate)} • ${SLOTS[v.timeSlot]}`);
    addRow(list, 'Guests', String(v.guests));
    addRow(list, 'Catering package', PACKAGES[v.packageKey].name);
    addRow(list, 'Promotion', PROMOS[v.promoKey] && PROMOS[v.promoKey].percent > 0 ? `${PROMOS[v.promoKey].name} (${PROMOS[v.promoKey].percent}%)` : 'None');
    addRow(list, 'Payment', paymentLabel(v));
    if (v.paymentMode === 'online') addRow(list, 'Payment reference', v.paymentRef);
    addRow(list, 'Estimated total', money(c.estimatedTotal));
    if (v.paymentMode === 'cash') {
      addRow(list, 'Whole payment at office', money(c.amountDueAtOffice));
    } else {
      addRow(list, 'Reservation deposit', money(c.deposit));
      addRow(list, 'Remaining balance', money(c.remainingBalance));
    }

    /* Payment status Banner: online = "Paid Successfully", cash = whole payment still due at the office */
    const statusBox = $('confirmStatus');
    if (v.paymentMode === 'online') {
      statusBox.dataset.state = 'paid';
      setText('confirmCheck', '✓');
      setText('confirmStatusText', 'Paid Successfully');
    } else {
      statusBox.dataset.state = 'due';
      setText('confirmCheck', '₱');
      setText('confirmStatusText', 'Proceed to Office for Whole Payment');
    }

    setText('confirmNote', v.paymentMode === 'cash'
      ? 'Your resevation is on a 48-hour hold until the whole payment is made at the office.'
      : '');

    OkasyoUI.openModal('confirmModal');
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const values = getFormValues();
    const errors = validateReservationForm(values);
    showErrors(errors);
    if (Object.keys(errors).length) {
      focusFirstError(errors);
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Submitting…';
    try {
      await refreshPromo(); 
      const finalValues = getFormValues();
      const record = await submitReservation({ values: finalValues, totals: calculateReservationTotal(finalValues) });
      showConfirmation(record);
    } catch (err) {
      if (err.message === 'SLOT_TAKEN') {
        showErrors({ timeSlot: 'This date and time slot was just reserved by someone else. Please choose another.' });
        updateSlotAvailability();
      } else {
        console.error('Reservation submit failed:', err);
        setText('formStatus', 'Something went wrong while submitting. Please try again.' + (err && err.message ? ' (' + err.message + ')' : ''));
      }
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = submitLabel;
    }
  }

  function resetReservationForm() {
    form.reset();
    promoKey = 'first-time';
    showErrors({});
    syncPaymentUI();
    updateCapacityHint();
    updateReservationSummary();
    setText('availabilityMsg', 'Pick a hall and date to see which time slots are still open. Reserved slots are disabled.');
    updateSlotAvailability();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /* Preselection from landing page */
  function applyUrlPreselection() {
    const params = new URLSearchParams(window.location.search);
    const hall = params.get('hall');
    const pkg = params.get('package');
    if (hall && HALLS[hall]) form.elements.hall.value = hall;
    if (pkg && PACKAGES[pkg]) form.elements.catering.value = pkg;
  }

  /* Reservation Form */
  function init() {
    form.elements.eventDate.min = todayISO(); /* no past dates */
    applyUrlPreselection();

    form.addEventListener('input', (e) => {
      if (e.target.name) clearFieldError(e.target.name);
      updateCapacityHint();
      updateReservationSummary();
    });
    form.addEventListener('change', (e) => {
      syncPaymentUI();
      updateCapacityHint();
      updateReservationSummary();
      if (e.target.name === 'hall' || e.target.name === 'eventDate') updateSlotAvailability();
      if (e.target.name === 'email') refreshPromo();
    });
    form.addEventListener('submit', handleSubmit);
    $('copyNumberBtn').addEventListener('click', copyAccountNumber);
    $('checkAvailabilityBtn').addEventListener('click', handleCheckAvailability);
    $('newReservationBtn').addEventListener('click', resetReservationForm);
    window.addEventListener('pricing-updated', () => { updateCapacityHint(); updateReservationSummary(); });

    syncPaymentUI();
    updateCapacityHint();
    updateReservationSummary();
  }

  init();
})();
