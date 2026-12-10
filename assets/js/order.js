(() => {
  'use strict';

  const ready = (fn) => {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn, { once: true });
    else fn();
  };

  ready(() => {
    const TT = window.TT;
    if (!TT) return;
    const mount = document.querySelector('[data-order]');
    if (!mount) return;

    const countries = {
      US: 'United States',
      CA: 'Canada',
      GB: 'United Kingdom',
      AU: 'Australia',
      NZ: 'New Zealand',
      DE: 'Germany',
      FR: 'France',
      NL: 'Netherlands',
    };

    const money = TT.money;
    const order = TT.getLastOrder();

    document.addEventListener('click', (event) => {
      if (event.target.closest('[data-print]')) window.print();
    });

    if (!order) {
      document.title = 'Order lookup — Trendy Tees';
      mount.innerHTML = `
        <div class="order-hero">
          <p class="eyebrow">Order lookup</p>
          <h1 class="order-title">No recent <em>order.</em></h1>
          <p class="order-lede">This device doesn't have an order saved yet. Place a demo order to see the full confirmation flow, or head back to the shop.</p>
        </div>
        <div class="order-actions">
          <a class="btn btn--primary" href="shop.html">Shop the drop</a>
          <a class="btn btn--ghost" href="contact.html">Need help?</a>
        </div>`;
      return;
    }

    document.title = `Order ${order.id} — Trendy Tees`;

    const firstName = String(order.name || '').split(' ')[0] || 'friend';
    const orderDate = new Date(order.createdAt);
    const etaDate = new Date(order.estimatedDelivery);
    const dateFmt = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    const etaFmt = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    const methodLabel = order.shippingMethod === 'express' ? 'Express delivery · 2–3 business days' : 'Standard delivery · 4–6 business days';

    const address = order.address || {};
    const addressLines = [
      order.name,
      address.address1,
      address.address2,
      `${address.city}, ${address.state} ${address.zip}`.trim(),
      countries[address.country] || address.country,
    ].filter(Boolean).map((line) => TT.escapeHTML(String(line))).join('<br>');

    const items = (order.items || []).map((item) => `
      <div class="order-item">
        <img src="${TT.photo(item.imageId, 140, 175, 65)}" alt="" width="140" height="175" loading="lazy" decoding="async">
        <div>
          <p class="order-item-name">${TT.escapeHTML(item.name)}</p>
          <p class="order-item-meta">${TT.escapeHTML(item.color)} / ${TT.escapeHTML(item.size)} · Qty ${item.qty}</p>
        </div>
        <span class="order-item-price">${money(item.price * item.qty)}</span>
      </div>
    `).join('');

    const totals = order.totals || {};

    mount.innerHTML = `
      <div class="order-hero">
        <span class="order-check" aria-hidden="true">
          <svg viewBox="0 0 24 24" focusable="false"><path d="m5 12.5 4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </span>
        <p class="eyebrow">Order confirmed</p>
        <h1 class="order-title">Thanks, <em>${TT.escapeHTML(firstName)}.</em></h1>
        <p class="order-lede">Order <strong>${TT.escapeHTML(order.id)}</strong> is in the studio queue. In a live store, your receipt would land at <strong>${TT.escapeHTML(order.email || 'your email')}</strong>.</p>
      </div>

      <div class="order-card">
        <div class="order-meta-grid">
          <div>
            <p class="order-meta-label">Order</p>
            <p class="order-meta-value">${TT.escapeHTML(order.id)}</p>
          </div>
          <div>
            <p class="order-meta-label">Placed</p>
            <p class="order-meta-value">${dateFmt.format(orderDate)}</p>
          </div>
          <div>
            <p class="order-meta-label">Delivery</p>
            <p class="order-meta-value">${methodLabel}</p>
          </div>
          <div>
            <p class="order-meta-label">Estimated arrival</p>
            <p class="order-meta-value">${etaFmt.format(etaDate)}</p>
          </div>
        </div>

        <div class="order-items">${items}</div>

        <div class="order-address">
          <div>
            <p class="order-meta-label">Shipping to</p>
            <p class="order-address-lines">${addressLines}</p>
          </div>
          <div>
            <p class="order-meta-label">Payment</p>
            <p class="order-address-lines">Card ending •••• ${TT.escapeHTML(order.paymentLast4 || '4242')}<br>${TT.escapeHTML(order.email || '')}</p>
          </div>
        </div>

        <div class="order-totals">
          <div class="summary-row"><span>Subtotal</span><span>${money(totals.subtotal || 0)}</span></div>
          ${totals.discount ? `<div class="summary-row is-discount"><span>Discount (${TT.escapeHTML(totals.promoCode || '')})</span><span>−${money(totals.discount)}</span></div>` : ''}
          <div class="summary-row"><span>Shipping</span><span>${totals.shipping ? money(totals.shipping) : 'Free'}</span></div>
          <div class="summary-row"><span>Estimated tax</span><span>${money(totals.tax || 0)}</span></div>
          <div class="summary-total"><span>Total paid</span><strong>${money(totals.total || 0)}</strong></div>
        </div>
      </div>

      <div class="order-actions">
        <a class="btn btn--primary" href="shop.html">Continue shopping</a>
        <button class="btn btn--ghost" type="button" data-print>Print receipt</button>
      </div>
      <p class="summary-note" style="text-align:center;margin-top:1rem">Demo storefront — no payment was captured and nothing will ship. Order details are saved on this device only.</p>`;

    TT.observeReveals(mount);
  });
})();
