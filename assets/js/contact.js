(() => {
  'use strict';

  const ready = (fn) => {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn, { once: true });
    else fn();
  };

  ready(() => {
    const TT = window.TT;
    const form = document.querySelector('[data-contact-form]');
    const success = document.querySelector('[data-contact-success]');
    const reset = document.querySelector('[data-contact-reset]');
    if (!form || !success) return;

    const getInput = (id) => document.getElementById(id);
    const getError = (id) => document.getElementById(`${id}-error`);

    const fields = [
      { id: 'contact-name', message: 'Tell us your name.' },
      { id: 'contact-email', message: 'Enter a valid email address.' },
      { id: 'contact-topic', message: 'Choose a topic so we can route your note.' },
      { id: 'contact-message', message: 'Add a little more detail (at least 10 characters).' },
    ];

    const setError = (id, message) => {
      const input = getInput(id);
      const error = getError(id);
      if (input) input.setAttribute('aria-invalid', message ? 'true' : 'false');
      if (error) error.textContent = message || '';
    };

    const validate = () => {
      let firstInvalid = null;

      fields.forEach(({ id, message }) => {
        const input = getInput(id);
        if (!input) return;
        const value = input.value.trim();
        let ok = value.length > 0;

        if (id === 'contact-email') ok = TT.validEmail(value);
        if (id === 'contact-message') ok = value.length >= 10;

        setError(id, ok ? '' : message);
        if (!ok && !firstInvalid) firstInvalid = input;
      });

      return firstInvalid;
    };

    form.addEventListener('input', (event) => {
      if (event.target.id) setError(event.target.id, '');
    });

    form.addEventListener('change', (event) => {
      if (event.target.id) setError(event.target.id, '');
    });

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const firstInvalid = validate();

      if (firstInvalid) {
        firstInvalid.focus();
        firstInvalid.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }

      const name = getInput('contact-name').value.trim();
      const email = getInput('contact-email').value.trim();

      const heading = success.querySelector('h3');
      const copy = success.querySelector('p');
      if (heading) {
        heading.textContent = `Thanks, ${name.split(' ')[0]}.`;
        heading.setAttribute('tabindex', '-1');
      }
      if (copy) {
        copy.textContent = `Your note is in the studio inbox (well, in this demo it lives right here). We'd normally reply to ${email} within one business day.`;
      }

      form.hidden = true;
      success.hidden = false;
      if (heading) heading.focus();
      TT.toast('Message sent — thanks for writing in.');
    });

    reset?.addEventListener('click', () => {
      form.reset();
      form.hidden = false;
      success.hidden = true;
      fields.forEach(({ id }) => setError(id, ''));
      getInput('contact-name')?.focus();
    });
  });
})();
