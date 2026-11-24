
/* Current Hall Rates, Catering Prices and Promotions from Supabase To Update the Customers' Website */

(function () {
  'use strict';

  var SUPABASE_URL = 'https://tfciczhabvklbhnvudup.supabase.co';
  var SUPABASE_ANON_KEY = 'sb_publishable_VB_AmsUxHvU9TXLCATw2tg_hDZWmI2S';

  if (!window.supabase || typeof HALLS === 'undefined') return;
  var db = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  var promoRows = {};

  function money(n) { return '\u20B1' + Number(n).toLocaleString('en-PH'); }

  /* Update every price / promo shown on the page. */
  function paint() {
    document.querySelectorAll('[data-hall-rate]').forEach(function (el) {
      var hall = HALLS[el.dataset.hallRate];
      if (hall) el.textContent = money(hall.rate) + (el.dataset.suffix || '');
    });
    document.querySelectorAll('[data-package-price]').forEach(function (el) {
      var pkg = PACKAGES[el.dataset.packagePrice];
      if (pkg) el.textContent = money(pkg.pricePerHead);
    });

    /* Promo Cards on the landing page */
    document.querySelectorAll('[data-promo-percent]').forEach(function (el) {
      var p = promoRows[el.dataset.promoPercent];
      if (!p) return;
      el.textContent = p.percent + '% OFF';
      var card = el.closest('.promo-card');
      if (card) card.style.display = p.active ? '' : 'none';
    });
  }

  Promise.all([
    db.from('halls').select('key, rate'),
    db.from('packages').select('key, price_per_head'),
    db.from('promos').select('key, name, percent, active')
  ]).then(function (res) {
    var err = res[0].error || res[1].error || res[2].error;
    if (err) throw err;
    res[0].data.forEach(function (h) {
      if (HALLS[h.key]) HALLS[h.key].rate = Number(h.rate);
    });
    res[1].data.forEach(function (p) {
      if (PACKAGES[p.key]) PACKAGES[p.key].pricePerHead = Number(p.price_per_head);
    });
    res[2].data.forEach(function (p) {
      promoRows[p.key] = { name: p.name, percent: Number(p.percent), active: p.active };
      if (PROMOS[p.key]) {
        PROMOS[p.key].name = p.name;
        PROMOS[p.key].percent = p.active ? Number(p.percent) : 0; /* switched off = no discount */
      }
    });
    paint();
    window.dispatchEvent(new Event('pricing-updated')); /* reservation.js ----- its totals */
  }).catch(function (err) {
    console.warn('Using the built-in prices (could not load them from Supabase):', err);
  });
})();
