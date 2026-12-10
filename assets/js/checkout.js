(() => {
  'use strict';

  const ready = (fn) => {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn, { once: true });
    else fn();
  };

  ready(() => {
    const TT = window.TT;
    if (!TT) return;

    const form = document.querySelector('[data-checkout-form]');
    const layout = document.querySelector('[data-checkout-layout]');
    const empty = document.querySelector('[data-checkout-empty]');
    const itemsEl = document.querySelector('[data-checkout-items]');
    const rowsEl = document.querySelector('[data-checkout-rows]');
    const totalEl = document.querySelector('[data-checkout-total]');
    const placeBtn = document.querySelector('[data-place-order]');
    const standardPriceEl = document.querySelector('[data-standard-price]');
    const billingSame = document.getElementById('billing-same');
    const billingBlock = document.querySelector('[data-billing-block]');
    if (!form || !layout) return;

    let shippingMethod = 'standard';
    let completed = false;

    const getInput = (id) => document.getElementById(id);
    const getError = (id) => document.getElementById(`${id}-error`);

    const setError = (id, message) => {
      const input = getInput(id);
      const error = getError(id);
      if (input) input.setAttribute('aria-invalid', message ? 'true' : 'false');
      if (error) error.textContent = message || '';
    };

    const messageFor = (key) => {
      const labels = {
        email: 'Enter a valid email address.',
        'first-name': 'Enter your first name.',
        'last-name': 'Enter your last name.',
        address1: 'Enter your street address.',
        city: 'Enter your city.',
        state: 'Enter your state or region.',
        zip: 'Enter a valid postal code.',
        'card-name': 'Enter the name on your card.',
        'card-number': 'Enter a valid card number (13–19 digits).',
        'card-expiry': 'Use MM / YY with a future date.',
        'card-cvc': 'Enter the 3 or 4 digit CVC.',
        'billing-address1': 'Enter your billing address.',
        'billing-city': 'Enter your billing city.',
        'billing-state': 'Enter your billing state or region.',
        'billing-zip': 'Enter a valid billing postal code.',
      };
      return labels[key] || 'Please check this field.';
    };

    const requiredRule = (id) => ({
      id,
      test: (value) => value.trim().length > 0,
    });

    const getRules = () => {
      const rules = [
        { id: 'email', test: (value) => TT.validEmail(value) },
        requiredRule('first-name'),
        requiredRule('last-name'),
        requiredRule('address1'),
        requiredRule('city'),
        requiredRule('state'),
        { id: 'zip', test: (value) => /^[A-Za-z0-9][A-Za-z0-9\s-]{2,9}$/.test(value.trim()) },
        requiredRule('card-name'),
        { id: 'card-number', test: (value) => /^\d{13,19}$/.test(value.replace(/\s/g, '')) },
        {
          id: 'card-expiry',
          test: (value) => {
            const match = value.match(/^(0[1-9]|1[0-2])\s*\/\s*(\d{2})$/);
            if (!match) return false;
            const month = Number(match[1]);
            const year = 2000 + Number(match[2]);
            const now = new Date();
            const currentYear = now.getFullYear();
            const currentMonth = now.getMonth() + 1;
            if (year < currentYear) return false;
            if (year === currentYear && month < currentMonth) return false;
            return year <= currentYear + 12;
          },
        },
        { id: 'card-cvc', test: (value) => /^\d{3,4}$/.test(value.trim()) },
      ];

      if (billingSame && !billingSame.checked) {
        rules.push(
          requiredRule('billing-address1'),
          requiredRule('billing-city'),
          requiredRule('billing-state'),
          { id: 'billing-zip', test: (value) => /^[A-Za-z0-9][A-Za-z0-9\s-]{2,9}$/.test(value.trim()) }
        );
      }

      return rules;
    };

    const validateAll = () => {
      let firstInvalid = null;
      getRules().forEach((rule) => {
        const input = getInput(rule.id);
        if (!input) return;
        const ok = rule.test(input.value || '');
        setError(rule.id, ok ? '' : messageFor(rule.id));
        if (!ok && !firstInvalid) firstInvalid = input;
      });
      return firstInvalid;
    };

    const syncBilling = () => {
      if (!billingSame || !billingBlock) return;
      billingBlock.hidden = billingSame.checked;
    };

    const renderSummary = () => {
      if (completed) return;
      const totals = TT.computeTotals({ shippingMethod });
      const standard = TT.computeTotals({ shippingMethod: 'standard' });

      if (!totals.cart.length) {
        layout.hidden = true;
        if (empty) empty.hidden = false;
        return;
      }

      layout.hidden = false;
      if (empty) empty.hidden = true;

      if (itemsEl) {
        itemsEl.innerHTML = totals.cart.map((item) => `
          <article class="checkout-item">
            <div class="checkout-item-media">
              <img src="${TT.photo(item.imageId, 120, 150, 65)}" alt="" width="120" height="150" loading="lazy" decoding="async">
              <span class="checkout-item-qty">${item.qty}</span>
            </div>
            <div>
              <p class="checkout-item-name">${TT.escapeHTML(item.name)}</p>
              <p class="checkout-item-meta">${TT.escapeHTML(item.color)} / ${TT.escapeHTML(item.size)}</p>
            </div>
            <span class="checkout-item-price">${TT.money(item.price * item.qty)}</span>
          </article>
        `).join('');
      }

      if (rowsEl) {
        rowsEl.innerHTML = `
          <div class="summary-row">
            <span>Subtotal</span>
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
      if (placeBtn) {
        placeBtn.textContent = `Place order — ${TT.money(totals.total)}`;
        placeBtn.disabled = false;
      }
      if (standardPriceEl) {
        standardPriceEl.textContent = standard.shipping ? TT.money(standard.shipping) : 'Free';
      }
    };

    syncBilling();
    renderSummary();

    form.addEventListener('input', (event) => {
      const input = event.target;
      if (input.id) setError(input.id, '');
    });

    form.addEventListener('change', (event) => {
      if (event.target.name === 'shipping') {
        shippingMethod = event.target.value;
        renderSummary();
      }
      if (event.target === billingSame) {
        syncBilling();
        if (billingSame.checked) {
          ['billing-address1', 'billing-city', 'billing-state', 'billing-zip', 'billing-country'].forEach((id) => setError(id, ''));
        }
      }
    });

    const cardNumber = getInput('card-number');
    cardNumber?.addEventListener('input', () => {
      const digits = cardNumber.value.replace(/\D/g, '').slice(0, 19);
      cardNumber.value = digits.replace(/(.{4})/g, '$1 ').trim();
    });

    const cardExpiry = getInput('card-expiry');
    cardExpiry?.addEventListener('input', () => {
      const digits = cardExpiry.value.replace(/\D/g, '').slice(0, 4);
      cardExpiry.value = digits.length > 2 ? `${digits.slice(0, 2)} / ${digits.slice(2)}` : digits;
    });

    const cardCvc = getInput('card-cvc');
    cardCvc?.addEventListener('input', () => {
      cardCvc.value = cardCvc.value.replace(/\D/g, '').slice(0, 4);
    });

    document.addEventListener('tt:cart-change', renderSummary);
    document.addEventListener('tt:promo-change', renderSummary);

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      if (completed) return;
      if (!TT.computeTotals({ shippingMethod }).cart.length) return;

      const firstInvalid = validateAll();
      if (firstInvalid) {
        firstInvalid.focus();
        firstInvalid.scrollIntoView({ behavior: 'smooth', block: 'center' });
        TT.toast('Check the highlighted fields to continue.');
        return;
      }

      const data = Object.fromEntries(new FormData(form).entries());
      const totals = TT.computeTotals({ shippingMethod });
      const now = new Date();
      const last4 = String(data.cardNumber || '').replace(/\D/g, '').slice(-4);
      const random = Math.random().toString(36).slice(2, 6).toUpperCase();
      const deliveryDays = shippingMethod === 'express' ? 3 : 6;
      const eta = new Date(now);
      eta.setDate(eta.getDate() + deliveryDays);

      const order = {
        id: `TT-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}-${random}`,
        createdAt: now.toISOString(),
        email: data.email,
        name: `${data.firstName} ${data.lastName}`.trim(),
        address: {
          address1: data.address1,
          address2: data.address2 || '',
          city: data.city,
          state: data.state,
          zip: data.zip,
          country: data.country,
        },
        shippingMethod,
        estimatedDelivery: eta.toISOString(),
        paymentLast4: last4 || '4242',
        items: totals.cart.map((item) => ({ ...item })),
        totals: {
          subtotal: totals.subtotal,
          discount: totals.discount,
          shipping: totals.shipping,
          tax: totals.tax,
          total: totals.total,
          promoCode: totals.promo?.code || '',
        },
      };

      completed = true;
      placeBtn.disabled = true;
      placeBtn.textContent = 'Placing your order…';
      form.querySelectorAll('input, select, button').forEach((el) => { el.disabled = true; });

      window.setTimeout(() => {
        TT.saveOrder(order);
        TT.clearCart();
        TT.clearPromo();
        window.location.href = 'order.html';
      }, 950);
    });
  });
})();
