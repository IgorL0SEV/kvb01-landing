/* Лендинг веломастерской «Круг»: калькулятор услуг и локальная проверка заявки.
   Все цены заданы в одном месте — объекте SERVICES; из него же берутся
   подписи цен на странице и итоговая сумма. */

const SERVICES = {
  tune: { label: 'Настройка', price: 1200 },
  wash: { label: 'Мойка', price: 600 },
  delivery: { label: 'Доставка', price: 400 },
};

/* Скидка на доставку — 15%, когда доставка заказана вместе с любой услугой */
const DELIVERY_DISCOUNT = 0.15;

const form = document.getElementById('order-form');
const boxes = Array.from(form.querySelectorAll('input[name="service"]'));
const totalEl = document.getElementById('total');
const totalHint = document.getElementById('total-hint');
const discountLine = document.getElementById('discount-line');
const discountOld = document.getElementById('delivery-old-price');
const discountNew = document.getElementById('delivery-new-price');
const statusEl = document.getElementById('status');
const nameInput = document.getElementById('name');
const contactInput = document.getElementById('contact');
const errors = {
  services: document.getElementById('services-error'),
  name: document.getElementById('name-error'),
  contact: document.getElementById('contact-error'),
};

const fmt = (value) => value.toLocaleString('ru-RU') + ' ₽';

/* Подставляем цены из SERVICES во все подписи на странице */
for (const el of document.querySelectorAll('[data-price-for]')) {
  const service = SERVICES[el.dataset.priceFor];
  if (service) el.textContent = fmt(service.price);
}

function calc(selected) {
  const hasDelivery = selected.includes('delivery');
  const discountActive = hasDelivery && selected.length >= 2;
  const deliveryPrice = discountActive
    ? Math.round(SERVICES.delivery.price * (1 - DELIVERY_DISCOUNT))
    : SERVICES.delivery.price;
  let total = hasDelivery ? deliveryPrice : 0;
  for (const id of selected) {
    if (id !== 'delivery') total += SERVICES[id].price;
  }
  return { total, discountActive, deliveryPrice };
}

function renderSummary() {
  const selected = boxes.filter((box) => box.checked).map((box) => box.value);
  const { total, discountActive, deliveryPrice } = calc(selected);
  totalEl.textContent = fmt(total);
  totalHint.hidden = selected.length > 0;
  discountLine.hidden = !discountActive;
  if (discountActive) {
    discountOld.textContent = fmt(SERVICES.delivery.price);
    discountNew.textContent = fmt(deliveryPrice);
  }
}

function showError(key, message) {
  errors[key].textContent = message;
  errors[key].hidden = false;
}

function clearMessages() {
  statusEl.textContent = '';
  for (const el of Object.values(errors)) {
    el.textContent = '';
    el.hidden = true;
  }
}

/* Контакт: email по шаблону «имя@домен», иначе телефон из 10–11 цифр */
function contactProblem(value) {
  if (!value) return 'Введите телефон или email.';
  if (value.includes('@')) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)
      ? ''
      : 'Проверьте email: нужен формат имя@домен.';
  }
  const digits = value.replace(/\D/g, '');
  if (digits.length === 0) return 'Введите телефон или email.';
  return digits.length >= 10 && digits.length <= 11
    ? ''
    : 'Введите телефон из 10–11 цифр или email.';
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  clearMessages();

  const selected = boxes.filter((box) => box.checked).map((box) => box.value);
  const name = nameInput.value.trim();
  const contact = contactInput.value.trim();

  const missed = [];
  if (selected.length === 0) {
    showError('services', 'Выберите хотя бы одну услугу.');
    missed.push('services');
  }
  if (name.length < 2) {
    showError('name', 'Введите имя.');
    missed.push('name');
  }
  const problem = contactProblem(contact);
  if (problem) {
    showError('contact', problem);
    missed.push('contact');
  }

  if (missed.length > 0) {
    if (missed[0] === 'services') boxes[0].focus();
    else if (missed[0] === 'name') nameInput.focus();
    else contactInput.focus();
    return;
  }

  const endpoint = form.dataset.endpoint;
  if (!endpoint) {
    statusEl.textContent = 'Поля заполнены. В локальном просмотре заявка не отправляется';
    return;
  }

  /* Этап публикации: endpoint задаст отправку на почту и в Telegram */
  statusEl.textContent = 'Отправляем заявку…';
  const payload = {
    subject: 'Заявка на обслуживание велосипеда',
    services: selected.map((id) => SERVICES[id].label),
    total: calc(selected).total,
    name: name,
    contact: contact,
  };
  fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
    .then(() => { statusEl.textContent = 'Заявка отправлена. Мы свяжемся с вами.'; })
    .catch(() => { statusEl.textContent = 'Не удалось отправить заявку. Напишите нам в Telegram или на почту.'; });
});

/* Любое изменение выбора или поля очищает прежний статус и ошибки,
   а выбор услуг сразу пересчитывает сумму */
form.addEventListener('change', () => {
  clearMessages();
  renderSummary();
});
form.addEventListener('input', clearMessages);

renderSummary();
