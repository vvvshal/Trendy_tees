(() => {
  'use strict';

  const ready = (fn) => {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn, { once: true });
    else fn();
  };

  ready(() => {
    const TT = window.TT;
    if (!TT) return;

    const layout = document.querySelector('[data-cart-layout]');
    const empty = document.querySelector('[data-cart-empty]');
    const list = document.querySelector('[data-cart-list]');
    const rows = document.querySelector('[data-summary-rows]');
    const totalEl = document.querySelector('[data-summary-total]');
    const promoArea = document.querySelector('[data-promo-area]');
    const meterFill = document.querySelector('[data-cart-meter-fill]');
    const meterNote = document.querySelector('[data-cart-meter-note]');
    const heroCount = document.querySelector('[data-cart-hero-count]');
    if (!list || !layout) return;

    let relatedSig = '';

    const promoHTML = (totals) => {
      if (totals.promo?.valid) {
        return `
          <div class="promo-applied">
            <span><strong>${TT.escapeHTML(totals.promo.code)}</strong> applied — ${TT.escapeHTML(totals.promo.label)}</span>
            <button type="button" data-promo-remove>Remove</button>
          </div>`;
      }
      return `
        <form class="promo-form" data-promo-form novalidate>
          <label class="sr-only" for="promo-code">Promo code</label>
          <input id="promo-code" name="promo" type="text" placeholder="Promo code" autocomplete="off" spellcheck="false">
          <button class="btn btn--ghost" type="submit">Apply</button>
        </form>
        <p class="promo-note" data-promo-note aria-live="polite">Try <strong>PINK10</strong> for 10% off your first order.</p>`;
    };

    const renderRelated = (totals) => {
      const signature = totals.cart.map((item) => item.id).sort().join(',');
      if (signature === relatedSig) return;
      relatedSig = signature;
      const inBag = new Set(totals.cart.map((item) => item.id));
      const suggestions = TT.products.filter((p) => !inBag.has(p.id)).slice(0, 4);
      if (suggestions.length) TT.renderProductGrid('[data-cart-related]', suggestions);
    };

    const render = () => {
      const totals = TT.computeTotals();
      const hasItems = totals.cart.length > 0;

      layout.hidden = !hasItems;
      if (empty) empty.hidden = hasItems;
      if (heroCount) heroCount.textContent = `${totals.count} ${totals.count === 1 ? 'item' : 'items'}`;

      if (!hasItems) {
        if (promoArea) promoArea.innerHTML = '';
        renderRelated(totals);
        return;
      }

      list.innerHTML = totals.cart.map((item) => TT.lineHTML(item)).join('');

      if (promoArea) promoArea.innerHTML = promoHTML(totals);

      if (rows) {
        rows.innerHTML = `
          <div class="summary-row">
            <span>Subtotal (${totals.count} ${totals.count === 1 ? 'item' : 'items'})</span>
            <span>${TT.money(totals.subtotal)}</span>
          </div>
          ${totals.discount ? `
            <div class="summary-row is-discount">
              <span>Discount (${TT.escapeHTML(totals.promo?.code || '')})</span>
              <span>−${TT.money(totals.discount)}</span>
            </div>` : ''}
          <div class="summary-row">
            <span>Shipping</span>
            <span>${totals.shipping ? TT.money(totals.shipping) : 'Free'}</span>
          </div>
          <div class="summary-row">
            <span>Estimated tax</span>
            <span>${TT.money(totals.tax)}</span>
          </div>`;
      }

      if (totalEl) totalEl.textContent = TT.money(totals.total);

      if (meterFill) {
        const pct = Math.min(100, (totals.subtotal - totals.discount) / TT.FREE_SHIP_THRESHOLD * 100);
        meterFill.style.width = `${Math.max(0, pct)}%`;
        meterFill.classList.toggle('is-complete', totals.freeAchieved);
      }
      if (meterNote) {
        meterNote.textContent = totals.freeAchieved
          ? 'You unlocked free standard shipping.'
          : `You're ${TT.money(totals.freeRemaining)} away from free standard shipping.`;
      }

      renderRelated(totals);
    };

    document.addEventListener('tt:cart-change', render);
    document.addEventListener('tt:promo-change', render);

    document.addEventListener('submit', (event) => {
      const form = event.target.closest('[data-promo-form]');
      if (!form) return;
      event.preventDefault();
      const input = form.querySelector('input');
      const result = TT.applyPromo(input ? input.value : '');
      if (result.ok) {
        TT.toast(result.message);
      } else {
        const note = form.parentElement.querySelector('[data-promo-note]');
        if (note) {
          note.textContent = result.message;
          note.classList.add('is-error');
        }
        input?.focus();
      }
    });

    document.addEventListener('click', (event) => {
      if (event.target.closest('[data-promo-remove]')) {
        TT.clearPromo();
        TT.toast('Promo code removed');
      }
    });

    render();
  });
})();
