const STORAGE_KEY = 'bluepay_state_v1';

const PACKS = [
  { gold: 100, price: 50 },
  { gold: 500, price: 250 },
  { gold: 1000, price: 500 },
  { gold: 5000, price: 2500 },
];

function defaultState() {
  return {
    balance: 1000,
    gold: 0,
    profile: { name: 'Игрок', emoji: '🎮', account: '40817 810 0 0000 0000000' },
    history: [],
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? { ...defaultState(), ...JSON.parse(raw) } : defaultState();
  } catch {
    return defaultState();
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

let state = loadState();
let currentTab = 'home';
let selectedPack = 0;

const $screen = document.getElementById('screen');
const $toast = document.getElementById('toast');

function toast(msg) {
  $toast.textContent = msg;
  $toast.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => $toast.classList.remove('show'), 2200);
}

function money(n) {
  return n.toLocaleString('ru-RU') + ' ₽';
}

function nowStr() {
  const d = new Date();
  return d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' }) +
    ' ' + d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
}

function addHistory(type, title, amount, sign) {
  state.history.unshift({ type, title, amount, sign, date: nowStr() });
  if (state.history.length > 100) state.history.length = 100;
}

// ---------- Экраны ----------

function renderHome() {
  return `
    <div class="card">
      <div class="balance-label">Доступно на счёте</div>
      <div class="balance-value">${money(state.balance)}</div>
      <div class="actions">
        <button class="btn btn-primary" id="go-donate">Донат в игру</button>
        <button class="btn btn-ghost" id="demo-topup">Демо-пополнить</button>
      </div>
    </div>

    <div class="card">
      <div class="balance-label">Голда в «Кейс Симулятор»</div>
      <div class="balance-value" style="font-size:26px">${state.gold.toLocaleString('ru-RU')} <small>G</small></div>
    </div>

    <div class="section-title">Последние операции</div>
    <div class="card" id="home-history"></div>
  `;
}

function renderDonate() {
  return `
    <div class="section-title">Пополнение «Кейс Симулятор»</div>
    <div class="card">
      <div class="pack-grid">
        ${PACKS.map((p, i) => `
          <div class="pack ${i === selectedPack ? 'selected' : ''}" data-pack="${i}">
            <div class="pack-gold">${p.gold.toLocaleString('ru-RU')} G</div>
            <div class="pack-price">${money(p.price)}</div>
          </div>
        `).join('')}
      </div>
      <button class="btn btn-primary" style="width:100%;margin-top:16px" id="pay-btn">
        Оплатить ${money(PACKS[selectedPack].price)}
      </button>
      <div style="font-size:11px;color:var(--muted);margin-top:10px;text-align:center">
        Демо-операция. Реальные деньги не списываются.
      </div>
    </div>
  `;
}

function renderHistory() {
  const ops = state.history.length
    ? state.history.map(op => `
        <div class="op">
          <div class="op-left">
            <div class="op-title">${op.title}</div>
            <div class="op-date">${op.date}</div>
          </div>
          <div class="op-amount ${op.sign}">${op.sign === 'minus' ? '−' : '+'}${money(op.amount)}</div>
        </div>
      `).join('')
    : `<div class="empty">Пока нет операций</div>`;

  return `
    <div class="section-title">История операций</div>
    <div class="card">${ops}</div>
  `;
}

function renderProfile() {
  return `
    <div class="section-title">Профиль</div>
    <div class="card">
      <div class="profile-row">
        <div class="avatar">${state.profile.emoji}</div>
        <div>
          <div class="profile-name">${state.profile.name}</div>
          <div class="profile-sub">Демо-аккаунт</div>
        </div>
      </div>
      <div class="profile-field"><span>Счёт</span><span>${state.profile.account}</span></div>
      <div class="profile-field"><span>Баланс</span><span>${money(state.balance)}</span></div>
      <div class="profile-field"><span>Голда</span><span>${state.gold.toLocaleString('ru-RU')} G</span></div>
      <div class="profile-field"><span>Операций</span><span>${state.history.length}</span></div>
    </div>
    <div class="card" style="padding:14px">
      <button class="btn btn-ghost" style="width:100%" id="reset-btn">Сбросить демо-данные</button>
    </div>
  `;
}

function renderHomeHistory() {
  const el = document.getElementById('home-history');
  if (!el) return;
  const ops = state.history.slice(0, 3);
  el.innerHTML = ops.length
    ? ops.map(op => `
        <div class="op">
          <div class="op-left">
            <div class="op-title">${op.title}</div>
            <div class="op-date">${op.date}</div>
          </div>
          <div class="op-amount ${op.sign}">${op.sign === 'minus' ? '−' : '+'}${money(op.amount)}</div>
        </div>
      `).join('')
    : `<div class="empty">Пока нет операций</div>`;
}

// ---------- Рендер и события ----------

function render() {
  $screen.innerHTML =
    currentTab === 'home' ? renderHome() :
    currentTab === 'donate' ? renderDonate() :
    currentTab === 'history' ? renderHistory() :
    renderProfile();

  document.querySelectorAll('.tab').forEach(t => {
    t.classList.toggle('active', t.dataset.tab === currentTab);
  });

  if (currentTab === 'home') {
    renderHomeHistory();
    document.getElementById('go-donate').onclick = () => switchTab('donate');
    document.getElementById('demo-topup').onclick = () => {
      state.balance += 1000;
      addHistory('topup', 'Демо-пополнение', 1000, 'plus');
      saveState();
      render();
      toast('Баланс пополнен на 1 000 ₽ (демо)');
    };
  }

  if (currentTab === 'donate') {
    document.querySelectorAll('.pack').forEach(el => {
      el.onclick = () => {
        selectedPack = Number(el.dataset.pack);
        render();
      };
    });
    document.getElementById('pay-btn').onclick = () => {
      const pack = PACKS[selectedPack];
      if (state.balance < pack.price) {
        toast('Недостаточно средств. Нажми «Демо-пополнить»');
        return;
      }
      state.balance -= pack.price;
      state.gold += pack.gold;
      addHistory('donate', `Донат: ${pack.gold.toLocaleString('ru-RU')} G`, pack.price, 'minus');
      saveState();
      render();
      toast(`Зачислено ${pack.gold.toLocaleString('ru-RU')} голды`);
    };
  }

  if (currentTab === 'profile') {
    document.getElementById('reset-btn').onclick = () => {
      if (!confirm('Сбросить все демо-данные?')) return;
      state = defaultState();
      saveState();
      render();
      toast('Данные сброшены');
    };
  }
}

function switchTab(tab) {
  currentTab = tab;
  render();
}

document.querySelectorAll('.tab').forEach(t => {
  t.onclick = () => switchTab(t.dataset.tab);
});

render();
