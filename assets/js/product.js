(() => {
  'use strict';

  const ready = (fn) => {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn, { once: true });
    else fn();
  };

  ready(() => {
    const TT = window.TT;
    if (!TT) return;

    const mount = document.querySelector('[data-pdp]');
    const crumb = document.querySelector('[data-pdp-breadcrumb]');
    const relatedSection = document.querySelector('[data-related-section]');
    if (!mount) return;

    const params = new URLSearchParams(window.location.search);
    const p = TT.product(params.get('id'));

    const setMeta = (name, content) => {
      let tag = document.querySelector(`meta[name="${name}"]`);
      if (!tag) {
        tag = document.createElement('meta');
        tag.setAttribute('name', name);
        document.head.appendChild(tag);
      }
      tag.setAttribute('content', content);
    };

    if (!p) {
      document.title = 'Product not found — Trendy Tees';
      if (crumb) {
        crumb.innerHTML = `
          <a href="index.html">Home</a><span class="sep" aria-hidden="true">/</span>
          <a href="shop.html">Shop</a><span class="sep" aria-hidden="true">/</span>
          <span aria-current="page">Not found</span>`;
      }
      mount.innerHTML = `
        <div class="empty-state" style="grid-column:1/-1">
          <p class="eyebrow">404 — Off the rail</p>
          <h2>We couldn't find that tee.</h2>
          <p>It may have sold out, or the link is a little off. The rest of the drop is still here.</p>
          <a class="btn btn--primary" href="shop.html">Shop all tees</a>
        </div>`;
      if (relatedSection) relatedSection.hidden = true;
      return;
    }

    document.title = `${p.name} — Trendy Tees`;
    setMeta('description', p.blurb);

    if (crumb) {
      const primaryCollection = p.collections[0] || 'all';
      crumb.innerHTML = `
        <a href="index.html">Home</a><span class="sep" aria-hidden="true">/</span>
        <a href="shop.html">Shop</a><span class="sep" aria-hidden="true">/</span>
        <a href="shop.html?collection=${encodeURIComponent(primaryCollection)}">${TT.escapeHTML(p.collection)}</a>
        <span class="sep" aria-hidden="true">/</span>
        <span aria-current="page">${TT.escapeHTML(p.name)}</span>`;
    }

    const state = {
      color: p.colorName || p.colors?.[0]?.name || 'Original',
      size: null,
      qty: 1,
      image: 0,
    };

    const saved = TT.isSaved(p.id);
    const badge = p.badge
      ? `<span class="badge ${p.badge === 'New' ? 'badge--pink' : ''}">${TT.escapeHTML(p.badge)}</span>`
      : '';

    mount.innerHTML = `
      <div class="pdp-gallery">
        <div class="pdp-thumbs" role="group" aria-label="Product images">
          ${p.images.map((image, index) => `
            <button class="pdp-thumb" type="button" data-thumb="${index}"
              aria-current="${index === 0 ? 'true' : 'false'}"
              aria-label="View image ${index + 1} of ${p.images.length}">
              <img src="${TT.photo(image.id, 180, 225, 70)}" alt="" width="180" height="225" loading="lazy" decoding="async">
            </button>`).join('')}
        </div>
        <div class="pdp-stage">
          ${badge}
          <img data-stage-img src="${TT.photo(p.images[0].id, 900, 1125, 82)}"
            alt="${TT.escapeHTML(p.images[0].alt || p.name)}" width="900" height="1125" fetchpriority="high" decoding="async">
        </div>
      </div>

      <div class="pdp-info">
        <p class="pdp-kicker">
          <span>${TT.escapeHTML(p.collection)}</span>
          <span class="dot" aria-hidden="true"></span>
          <span>${p.badge ? TT.escapeHTML(p.badge) : 'Small batch'}</span>
        </p>
        <h1 class="pdp-title">${TT.escapeHTML(p.name)}</h1>
        <div class="pdp-price-row">
          <p class="pdp-price">${TT.money(p.price)}</p>
          ${p.compareAt ? `<span class="pdp-compare">${TT.money(p.compareAt)}</span>` : ''}
        </div>
        <p class="pdp-blurb">${TT.escapeHTML(p.blurb)}</p>

        <div class="pdp-divider"></div>

        <div class="option-block">
          <div class="option-head">
            <span class="option-label" id="colour-label">Colour</span>
            <span class="option-value" data-color-label>${TT.escapeHTML(state.color)}</span>
          </div>
          <div class="swatches" role="group" aria-labelledby="colour-label">
            ${p.colors.map((color) => `
              <button class="swatch" type="button" data-color="${TT.escapeHTML(color.name)}"
                aria-pressed="${color.name === state.color}" aria-label="Colour: ${TT.escapeHTML(color.name)}"
                title="${TT.escapeHTML(color.name)}">
                <span style="background:${color.hex}"></span>
              </button>`).join('')}
          </div>
        </div>

        <div class="option-block">
          <div class="option-head">
            <span class="option-label" id="size-label">Size</span>
            <button class="size-guide-btn" type="button" data-size-guide>Size guide</button>
          </div>
          <div class="size-grid" role="group" aria-labelledby="size-label">
            ${p.sizes.map((size) => {
              const out = (p.soldOut || []).includes(size);
              return `<button class="size-btn" type="button" data-size="${size}" aria-pressed="false"
                ${out ? 'disabled aria-disabled="true" aria-label="Size ' + size + ' — sold out"' : `aria-label="Size ${size}"`}>${size}</button>`;
            }).join('')}
          </div>
        </div>

        <div class="pdp-buy-row">
          <div class="pdp-qty" role="group" aria-label="Quantity">
            <button type="button" data-qty-dec aria-label="Decrease quantity">−</button>
            <span data-qty aria-live="polite">1</span>
            <button type="button" data-qty-inc aria-label="Increase quantity">+</button>
          </div>
          <button class="btn btn--primary pdp-add" type="button" data-pdp-add>Add to bag — ${TT.money(p.price)}</button>
          <button class="pdp-wish${saved ? ' is-saved' : ''}" type="button" data-wish="${p.id}"
            data-wish-label="${TT.escapeHTML(p.name)}" aria-pressed="${saved}"
            aria-label="${saved ? 'Remove' : 'Save'} ${TT.escapeHTML(p.name)} ${saved ? 'from' : 'to'} wishlist">
            ${TT.icons.heart}
          </button>
        </div>
        <p class="pdp-feedback" data-pdp-feedback aria-live="polite"></p>

        <ul class="trust-list">
          <li>
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 7h11v9H3zM14 10h4l3 3v3h-7z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><circle cx="7" cy="18" r="1.6" fill="none" stroke="currentColor" stroke-width="1.4"/><circle cx="17.5" cy="18" r="1.6" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>
            Free shipping over $75 · ships in 48 hours
          </li>
          <li>
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 10a8 8 0 1 1 2.3 8.6M4 10V5.5M4 10h4.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
            30-day easy returns, no questions asked
          </li>
          <li>
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 21c4.2-2.4 7-6.3 7-11V5.4L12 3 5 5.4V10c0 4.7 2.8 8.6 7 11Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>
            100% organic cotton · hand-pulled print
          </li>
        </ul>

        <div class="accordion">
          <details class="acc" open>
            <summary>Details</summary>
            <div class="acc-body">
              <p>${TT.escapeHTML(p.description)}</p>
              <ul>${p.details.map((item) => `<li>${TT.escapeHTML(item)}</li>`).join('')}</ul>
            </div>
          </details>
          <details class="acc">
            <summary>Fabric &amp; care</summary>
            <div class="acc-body">
              <p>${TT.escapeHTML(p.fabric)}</p>
              <p>${TT.escapeHTML(p.care)}</p>
            </div>
          </details>
          <details class="acc">
            <summary>Shipping &amp; returns</summary>
            <div class="acc-body">
              <p>Standard shipping is free on orders over $75, otherwise $6.95. Express shipping is $12. Orders leave the studio within 48 hours, Monday to Friday.</p>
              <p>Changed your mind? Return unworn tees within 30 days for a full refund or exchange. Start a return from the contact page.</p>
            </div>
          </details>
        </div>
      </div>`;

    const feedback = mount.querySelector('[data-pdp-feedback]');
    const qtyEl = mount.querySelector('[data-qty]');
    const stageImg = mount.querySelector('[data-stage-img]');
    const colorLabel = mount.querySelector('[data-color-label]');

    const setFeedback = (message, ok = false) => {
      if (!feedback) return;
      feedback.textContent = message;
      feedback.classList.toggle('is-ok', ok);
    };

    const updateQty = () => {
      if (qtyEl) qtyEl.textContent = state.qty;
    };

    const selectImage = (index) => {
      if (index < 0 || index >= p.images.length) return;
      state.image = index;
      if (stageImg) {
        stageImg.src = TT.photo(p.images[index].id, 900, 1125, 82);
        stageImg.alt = p.images[index].alt || p.name;
      }
      mount.querySelectorAll('[data-thumb]').forEach((thumb) => {
        thumb.setAttribute('aria-current', String(Number(thumb.dataset.thumb) === index));
      });
    };

    mount.addEventListener('click', (event) => {
      const thumb = event.target.closest('[data-thumb]');
      if (thumb) {
        selectImage(Number(thumb.dataset.thumb));
        return;
      }

      const colorBtn = event.target.closest('[data-color]');
      if (colorBtn) {
        state.color = colorBtn.dataset.color;
        if (colorLabel) colorLabel.textContent = state.color;
        mount.querySelectorAll('[data-color]').forEach((btn) => {
          btn.setAttribute('aria-pressed', String(btn === colorBtn));
        });
        setFeedback('');
        return;
      }

      const sizeBtn = event.target.closest('[data-size]');
      if (sizeBtn && !sizeBtn.disabled) {
        state.size = sizeBtn.dataset.size;
        mount.querySelectorAll('[data-size]').forEach((btn) => {
          btn.setAttribute('aria-pressed', String(btn === sizeBtn));
        });
        setFeedback('');
        return;
      }

      if (event.target.closest('[data-qty-inc]')) {
        state.qty = Math.min(10, state.qty + 1);
        updateQty();
        return;
      }

      if (event.target.closest('[data-qty-dec]')) {
        state.qty = Math.max(1, state.qty - 1);
        updateQty();
        return;
      }

      if (event.target.closest('[data-pdp-add]')) {
        if (!state.size) {
          setFeedback('Choose a size to add this tee to your bag.');
          const firstSize = mount.querySelector('[data-size]:not([disabled])');
          firstSize?.focus();
          return;
        }
        TT.addToCart(p, { color: state.color, size: state.size, qty: state.qty });
        setFeedback(`Added to bag — ${state.color} / ${state.size}.`, true);
        TT.openDrawer();
        return;
      }

      if (event.target.closest('[data-size-guide]')) {
        openSizeGuide();
      }
    });

    const ensureSizeGuide = () => {
      let dialog = document.querySelector('[data-size-dialog]');
      if (dialog) return dialog;
      dialog = document.createElement('dialog');
      dialog.className = 'size-dialog';
      dialog.setAttribute('data-size-dialog', '');
      dialog.setAttribute('aria-labelledby', 'size-dialog-title');
      dialog.innerHTML = `
        <div class="size-dialog-head">
          <div>
            <p class="eyebrow">Fit notes</p>
            <h2 id="size-dialog-title">Size guide</h2>
          </div>
          <button class="icon-btn" type="button" data-size-close aria-label="Close size guide">
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m6 6 12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>
          </button>
        </div>
        <p class="size-dialog-lede">Measurements are taken flat, in inches. Our tees are garment-washed and pre-shrunk.</p>
        <div class="size-table-wrap">
          <table class="size-table">
            <thead><tr><th>Size</th><th>Chest</th><th>Length</th><th>Shoulder</th></tr></thead>
            <tbody>
              <tr><td>XS</td><td>34–36</td><td>27</td><td>17</td></tr>
              <tr><td>S</td><td>36–38</td><td>28</td><td>18</td></tr>
              <tr><td>M</td><td>38–40</td><td>29</td><td>19</td></tr>
              <tr><td>L</td><td>40–42</td><td>30</td><td>20</td></tr>
              <tr><td>XL</td><td>42–44</td><td>31</td><td>21</td></tr>
              <tr><td>XXL</td><td>44–46</td><td>32</td><td>22</td></tr>
            </tbody>
          </table>
        </div>
        <p class="size-dialog-note">Oversized styles run roomy — size down for a closer fit. Between sizes? Take the larger one.</p>`;
      document.body.appendChild(dialog);
      dialog.addEventListener('click', (event) => {
        if (event.target === dialog || event.target.closest('[data-size-close]')) dialog.close();
      });
      return dialog;
    };

    const openSizeGuide = () => {
      const dialog = ensureSizeGuide();
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open', '');
    };

    if (relatedSection) {
      const related = (p.related || []).map((id) => TT.product(id)).filter(Boolean).slice(0, 4);
      if (related.length) {
        relatedSection.hidden = false;
        TT.renderProductGrid('[data-related]', related);
      }
    }

    const schema = {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: p.name,
      image: p.images.map((image) => TT.photo(image.id, 900, 1125, 82)),
      description: p.description,
      brand: { '@type': 'Brand', name: 'Trendy Tees' },
      sku: p.id.toUpperCase(),
      offers: {
        '@type': 'Offer',
        priceCurrency: 'USD',
        price: p.price,
        availability: 'https://schema.org/InStock',
        itemCondition: 'https://schema.org/NewCondition',
      },
    };
    const ld = document.createElement('script');
    ld.type = 'application/ld+json';
    ld.textContent = JSON.stringify(schema);
    document.head.appendChild(ld);

    TT.observeReveals(mount);
  });
})();
