/* Контур — форма заявки. Единый источник данных о форматах и ценах — объект DATA. */

const DATA = {
  formats: {
    hand: { name: 'Лепка руками' },
    wheel: { name: 'Гончарный круг' },
  },
  counts: {
    solo: { label: 'один', price: 80 },
    pair: { label: 'вдвоём', price: 120 },
  },
  currency: 'BYN',
  subject: 'Заявка на занятие по керамике',
};

const MESSAGES = {
  format: 'Выберите формат',
  name: 'Напишите, как к вам обращаться',
  contactEmpty: 'Оставьте телефон или почту',
  contactEmail: 'В адресе почты похоже ошибка — нужен домен с точкой',
  consent: 'Отметьте согласие на обработку данных',
};

const LOCAL_STATUS = 'Поля заполнены. В локальном просмотре заявка не отправляется';

(function init() {
  const form = document.getElementById('apply-form');
  if (!form) return;

  const summary = document.getElementById('summary');
  const statusBox = document.getElementById('status');
  const fields = {
    name: document.getElementById('f-name'),
    contact: document.getElementById('f-contact'),
    consent: document.getElementById('f-consent'),
    email: document.getElementById('f-email'),
  };
  const errors = {
    format: document.getElementById('err-format'),
    name: document.getElementById('err-name'),
    contact: document.getElementById('err-contact'),
    consent: document.getElementById('err-consent'),
  };

  const getChecked = (name) => form.querySelector('input[name="' + name + '"]:checked');

  /* Текущий формат и цена — только из DATA */
  function renderSummary() {
    const f = getChecked('format');
    const c = getChecked('count');
    const formatText = f ? DATA.formats[f.value].name : 'Формат не выбран';
    const count = DATA.counts[c ? c.value : 'solo'];
    summary.textContent = formatText + ' · ' + count.label + ' · ' + count.price + ' ' + DATA.currency;
  }

  function clearStatus() {
    statusBox.classList.remove('is-ok', 'is-err');
    statusBox.replaceChildren();
  }

  function setStatus(kind, text, draft) {
    clearStatus();
    statusBox.classList.add(kind);
    const ok = document.createElement('p');
    ok.className = 'status__ok';
    ok.textContent = text;
    statusBox.append(ok);
    if (draft) {
      const pre = document.createElement('p');
      pre.className = 'status__draft';
      pre.textContent = draft;
      statusBox.append(pre);
    }
  }

  function setError(key, message) {
    errors[key].textContent = message || '';
    if (key === 'format') {
      form.querySelectorAll('input[name="format"]').forEach((r) => {
        if (message) { r.setAttribute('aria-invalid', 'true'); } else { r.removeAttribute('aria-invalid'); }
      });
    } else {
      const el = fields[key];
      if (message) { el.setAttribute('aria-invalid', 'true'); } else { el.removeAttribute('aria-invalid'); }
    }
  }

  function contactError(raw) {
    const v = raw.trim();
    if (!v) return MESSAGES.contactEmpty;
    if (v.includes('@') && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return MESSAGES.contactEmail;
    return '';
  }

  /* Кнопки карточек: задать формат и перейти к форме */
  document.querySelectorAll('[data-format]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const radio = form.querySelector('input[name="format"][value="' + btn.dataset.format + '"]');
      if (!radio) return;
      radio.checked = true;
      setError('format', '');
      clearStatus();
      renderSummary();
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      radio.focus({ preventScroll: true });
      document.getElementById('form').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
    });
  });

  /* Любое изменение полей или выбора сбрасывает прежний статус и свою ошибку */
  ['input', 'change'].forEach((evtName) => {
    form.addEventListener(evtName, (e) => {
      clearStatus();
      const t = e.target;
      if (t.name === 'format') setError('format', '');
      if (t === fields.name) setError('name', '');
      if (t === fields.contact) setError('contact', '');
      if (t === fields.consent) setError('consent', '');
      if (t.name === 'format' || t.name === 'count') renderSummary();
    });
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();

    ['format', 'name', 'contact', 'consent'].forEach((k) => setError(k, ''));
    clearStatus();

    const problems = [];
    if (!getChecked('format')) problems.push({ key: 'format', msg: MESSAGES.format });
    const name = fields.name.value.trim();
    if (!name) problems.push({ key: 'name', msg: MESSAGES.name });
    const cErr = contactError(fields.contact.value);
    if (cErr) problems.push({ key: 'contact', msg: cErr });
    if (!fields.consent.checked) problems.push({ key: 'consent', msg: MESSAGES.consent });

    if (problems.length) {
      problems.forEach((p) => setError(p.key, p.msg));
      const first = problems[0].key;
      const target = first === 'format'
        ? form.querySelector('input[name="format"]')
        : fields[first];
      target.focus();
      return;
    }

    const format = DATA.formats[getChecked('format').value];
    const count = DATA.counts[getChecked('count').value];
    const contact = fields.contact.value.trim();

    /* Почта в контакте → скрытое поле email: в письме сработает «Ответить» */
    if (contact.includes('@') && fields.email) fields.email.value = contact;

    const draft = [
      'Тема: ' + DATA.subject,
      'Формат: ' + format.name + ' — ' + count.price + ' ' + DATA.currency + ' (' + count.label + ')',
      'Имя: ' + name,
      'Контакт: ' + contact,
    ].join('\n');

    /* Локальный просмотр — заявка не отправляется. На живом сайте шлём на data-endpoint,
       а если он пуст (как в исходниках) — на «/», где формы принимает Netlify. */
    const host = window.location.hostname;
    const isLocal = host === 'localhost' || host === '127.0.0.1' || host === '' ||
      window.location.protocol === 'file:';
    const endpoint = (form.dataset.endpoint || '').trim() || (isLocal ? '' : '/');
    if (!endpoint) {
      setStatus('is-ok', LOCAL_STATUS, draft);
      return;
    }

    /* Режим публикации: отправка на data-endpoint (заполним при подключении приёма писем) */
    const body = new URLSearchParams(new FormData(form));
    body.set('subject', DATA.subject);
    const submitBtn = form.querySelector('button[type="submit"]');
    submitBtn.disabled = true;
    fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    })
      .then((res) => {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const done = document.createElement('p');
        done.className = 'form-done';
        done.textContent = 'Заявка принята. Ответим на ваш контакт и предложим время — в течение одного рабочего дня.';
        summary.textContent = '';
        form.replaceChildren(done);
      })
      .catch(() => {
        setStatus('is-err', 'Не удалось отправить заявку. Проверьте связь и попробуйте ещё раз.');
      })
      .finally(() => { submitBtn.disabled = false; });
  });

  renderSummary();
})();
