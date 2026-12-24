// BluePay v9 — донат голды, Battle Pass и Спинов + синхронизация с игрой
console.log('BluePay v9 loaded');

const STORAGE_KEY = 'bluepay_state_v7';
const GAME_SYNC_KEY = 'bluepay_game_sync_v1';
const GAME_URL = '../Case-simulator-/';

const BILLIONAIRE_ACCOUNT = {
  name: 'Аккаунт Миллиардер',
  emoji: '💎',
  account: '40817 810 0 9999 9999999',
};

const BATTLE_PASS_LEVELS = [
  { level: 1, price: 250 },
  { level: 5, price: 1250 },
  { level: 15, price: 3750 },
  { level: 45, price: 11250 },
];

const SPIN_PACKS = [
  { spins: 1, price: 150 },
  { spins: 5, price: 700 },
  { spins: 10, price: 1300 },
  { spins: 25, price: 3000 },
];

const GOLD_RATE = 0.5;

function defaultState() {
  return {
    balance: 1000,
    gold: 0,
    battlePassLevel: 0,
    spins: 0,
    billionaireBalance: 100_000_000_000,
    profile: { name: 'Игрок', emoji: '🎮', account: '40817 810 0 0000 0000000' },
    history: [],
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const base = raw ? { ...defaultState(), ...JSON.parse(raw) } : defaultState();

    const syncRaw = localStorage.getItem(GAME_SYNC_KEY);
    if (syncRaw) {
      const syncData = JSON.parse(syncRaw);
      if (typeof syncData.gold === 'number') base.gold = syncData.gold;
      if (typeof syncData.battlePassLevel === 'number') base.battlePassLevel = syncData.battlePassLevel;
      if (typeof syncData.spins === 'number') base.spins = syncData.spins;
    }
    return base;
  } catch {
    return defaultState();
  }
}

function syncWithGame() {
  try {
    const prevRaw = localStorage.getItem(GAME_SYNC_KEY);
    const prev = prevRaw ? JSON.parse(prevRaw) : {};
    localStorage.setItem(
      GAME_SYNC_KEY,
      JSON.stringify({
        ...prev,
        gold: state.gold,
        battlePassLevel: state.battlePassLevel,
        spins: state.spins || 0,
        updatedAt: Date.now(),
      })
    );
  } catch (e) {
    console.warn('Sync error:', e);
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  syncWithGame();
}

let state = loadState();
syncWithGame();

let currentTab = 'home';
let donateView = 'menu';
let selectedBp = 0;
let selectedSpinPack = 0;

window.addEventListener('storage', (e) => {
  if (e.key === GAME_SYNC_KEY || e.key === STORAGE_KEY) {
    state = loadState();
    render();
  }
});

document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    state = loadState();
    render();
  }
});

const $screen = document.getElementById('screen');
const $toast = document.getElementById('toast');

function toast(msg) {
  $toast.textContent = msg;
  $toast.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => $toast.classList.remove('show'), 2200);
}

function money(n) {
  return Math.round(n).toLocaleString('ru-RU') + ' ₽';
}

function goldStr(n) {
  return Math.round(n).toLocaleString('ru-RU') + ' G';
}

function nowStr() {
  const d = new Date();
  return d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' }) +
    ' ' + d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
}

function addHistory(type, title, amount, sign) {
  state.history.unshift({ type, title, amount, sign, date: nowStr() });
  if (state.history.length > 200) state.history.length = 200;
}

function parseNum(v) {
  const n = Number(String(v).replace(/\s/g, '').replace(',', '.'));
  return isFinite(n) && n > 0 ? Math.round(n) : 0;
}

// ---------- Экраны ----------

function renderHome() {
  return `
    <div class="card">
      <div class="balance-label">Доступно на счёте</div>
      <div class="balance-value">${money(state.balance)}</div>
      <div class="actions">
        <button class="btn btn-primary" id="home-transfer">Перевести</button>
        <button class="btn btn-ghost" id="home-donate">Донат в игру</button>
      </div>
    </div>

    <div class="card">
      <div class="balance-label">Баланс в «Кейс Симулятор»</div>
      <div class="balance-value" style="font-size:26px">${goldStr(state.gold)}</div>
      <div style="font-size:12px;color:var(--muted);margin-top:4px">
        Battle Pass: ${state.battlePassLevel} ур. · Спины: ${state.spins || 0} шт.
      </div>
      <div class="actions" style="margin-top:12px">
        <a class="btn btn-ghost" href="${GAME_URL}" style="text-decoration:none;text-align:center;width:100%">Открыть игру →</a>
      </div>
    </div>

    <div class="card">
      <div class="balance-label">${BILLIONAIRE_ACCOUNT.emoji} ${BILLIONAIRE_ACCOUNT.name}</div>
      <div class="balance-value" style="font-size:22px">${money(state.billionaireBalance)}</div>
      <div style="font-size:11px;color:var(--muted);margin-top:6px">Виртуальный счёт-источник для демо-переводов</div>
    </div>

    <div class="section-title">Последние операции</div>
    <div class="card" id="home-history"></div>
  `;
}

function renderTransfer() {
  return `
    <div class="section-title">Перевод между счетами</div>
    <div class="section-sub">Счёт-источник → ваш счёт</div>

    <div class="source-card">
      <div class="source-icon">${BILLIONAIRE_ACCOUNT.emoji}</div>
      <div style="flex:1">
        <div class="source-name">${BILLIONAIRE_ACCOUNT.name}</div>
        <div class="source-balance">${BILLIONAIRE_ACCOUNT.account} · ${money(state.billionaireBalance)}</div>
      </div>
    </div>

    <div class="card">
      <div class="field">
        <label>Сумма перевода, ₽</label>
        <input class="input" id="transfer-amount" type="number" inputmode="numeric" min="1" placeholder="Введи сумму" />
        <div class="quick-row">
          <button class="quick" data-amt="1000">1 000</button>
          <button class="quick" data-amt="10000">10 000</button>
          <button class="quick" data-amt="100000">100 000</button>
          <button class="quick" data-amt="1000000">1 000 000</button>
        </div>
      </div>
      <button class="btn btn-primary" style="width:100%" id="transfer-next">Перевести</button>
      <div style="font-size:11px;color:var(--muted);margin-top:10px;text-align:center">
        Демо-операция. Реальные деньги не списываются.
      </div>
    </div>
  `;
}

function renderDonateMenu() {
  return `
    <div class="section-title">Донат в «Кейс Симулятор»</div>
    <div class="section-sub">Выбери, что хочешь приобрести</div>

    <div class="donate-cat" id="cat-gold">
      <div class="donate-cat-icon">🪙</div>
      <div class="donate-cat-info">
        <div class="donate-cat-name">Голда</div>
        <div class="donate-cat-desc">Любое количество · 1 G = 0.5 ₽</div>
      </div>
      <div class="donate-cat-arrow">›</div>
    </div>

    <div class="donate-cat" id="cat-spins">
      <div class="donate-cat-icon">🎡</div>
      <div class="donate-cat-info">
        <div class="donate-cat-name">Спины (PARANOIA SPIN)</div>
        <div class="donate-cat-desc">Покупка спинов: 1, 5, 10 или 25</div>
      </div>
      <div class="donate-cat-arrow">›</div>
    </div>

    <div class="donate-cat" id="cat-bp">
      <div class="donate-cat-icon">🎫</div>
      <div class="donate-cat-info">
        <div class="donate-cat-name">Battle Pass</div>
        <div class="donate-cat-desc">Покупка уровней: 1, 5, 15 или 45</div>
      </div>
      <div class="donate-cat-arrow">›</div>
    </div>
  `;
}

function renderDonateSpins() {
  return `
    <button class="back-btn" id="donate-back">‹ Назад</button>
    <div class="section-title">PARANOIA SPIN</div>
    <div class="section-sub">Выбери набор спинов для рулетки</div>

    <div class="card">
      <div class="bp-grid">
        ${SPIN_PACKS.map((sp, i) => `
          <div class="bp-option ${i === selectedSpinPack ? 'selected' : ''}" data-spin="${i}">
            <div class="bp-level">${sp.spins} ${sp.spins === 1 ? 'спин' : sp.spins < 5 ? 'спина' : 'спинов'}</div>
            <div class="bp-price">${money(sp.price)}</div>
          </div>
        `).join('')}
      </div>
      <button class="btn btn-primary" style="width:100%;margin-top:16px" id="spin-buy">
        Купить за ${money(SPIN_PACKS[selectedSpinPack].price)}
      </button>
      <div style="font-size:11px;color:var(--muted);margin-top:10px;text-align:center">
        Доступно спинов в игре: ${state.spins || 0}
      </div>
    </div>
  `;
}

function renderDonateBp() {
  return `
    <button class="back-btn" id="donate-back">‹ Назад</button>
    <div class="section-title">Battle Pass</div>
    <div class="section-sub">Выбери, сколько уровней купить</div>

    <div class="card">
      <div class="bp-grid">
        ${BATTLE_PASS_LEVELS.map((bp, i) => `
          <div class="bp-option ${i === selectedBp ? 'selected' : ''}" data-bp="${i}">
            <div class="bp-level">${bp.level} ${bp.level === 1 ? 'уровень' : 'уровней'}</div>
            <div class="bp-price">${money(bp.price)}</div>
          </div>
        `).join('')}
      </div>
      <button class="btn btn-primary" style="width:100%;margin-top:16px" id="bp-buy">
        Купить за ${money(BATTLE_PASS_LEVELS[selectedBp].price)}
      </button>
      <div style="font-size:11px;color:var(--muted);margin-top:10px;text-align:center">
        Текущий уровень: ${state.battlePassLevel}
      </div>
    </div>
  `;
}

function renderDonateGold() {
  return `
    <button class="back-btn" id="donate-back">‹ Назад</button>
    <div class="section-title">Покупка голды</div>
    <div class="section-sub">Введи любое количество</div>

    <div class="card">
      <div class="field">
        <label>Сколько голды, G</label>
        <input class="input" id="donate-gold" type="number" inputmode="numeric" min="1" placeholder="Например, 2500" />
        <div class="quick-row">
          <button class="quick" data-gold="100">100</button>
          <button class="quick" data-gold="500">500</button>
          <button class="quick" data-gold="1000">1 000</button>
          <button class="quick" data-gold="5000">5 000</button>
          <button class="quick" data-gold="10000">10 000</button>
        </div>
      </div>
      <div class="field">
        <label>К оплате (1 G = 0.5 ₽)</label>
        <input class="input" id="donate-cost" type="text" readonly value="0 ₽" />
      </div>
      <button class="btn btn-primary" style="width:100%" id="donate-next">Оплатить</button>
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
          <div class="op-amount ${op.sign}">${op.sign === 'minus' ? '−' : '+'}${op.type === 'donate' ? goldStr(op.amount) : money(op.amount)}</div>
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
      <div class="profile-field"><span>Голда</span><span>${goldStr(state.gold)}</span></div>
      <div class="profile-field"><span>Спины</span><span>${state.spins || 0} шт.</span></div>
      <div class="profile-field"><span>Battle Pass</span><span>${state.battlePassLevel} ур.</span></div>
      <div class="profile-field"><span>Счёт-источник</span><span>${BILLIONAIRE_ACCOUNT.name}</span></div>
      <div class="profile-field"><span>Баланс источника</span><span>${money(state.billionaireBalance)}</span></div>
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
          <div class="op-amount ${op.sign}">${op.sign === 'minus' ? '−' : '+'}${op.type === 'donate' ? goldStr(op.amount) : money(op.amount)}</div>
        </div>
      `).join('')
    : `<div class="empty">Пока нет операций</div>`;
}

// ---------- Успех и действия ----------

function showSuccess({ title, subtitle, amount, detail, showReturnGame = false }) {
  const overlay = document.createElement('div');
  overlay.className = 'success-overlay';
  overlay.innerHTML = `
    <div class="success-check">✓</div>
    <div class="success-title">${title}</div>
    <div class="success-sub">${subtitle}</div>
    <div class="success-amount">${amount}</div>
    <div class="success-sub">${detail}</div>
    ${showReturnGame ? `<a class="success-btn" href="${GAME_URL}" style="text-decoration:none;display:inline-block;margin-bottom:10px">Вернуться в игру</a>` : ''}
    <button class="success-btn" id="success-ok" style="${showReturnGame ? 'background:rgba(255,255,255,0.2);color:#fff;' : ''}">Готово</button>
  `;
  document.body.appendChild(overlay);
  overlay.querySelector('#success-ok').onclick = () => {
    overlay.remove();
    render();
  };
}

function doTransfer(amount) {
  if (amount > state.billionaireBalance) {
    toast('На счёте Миллиардера недостаточно средств');
    return;
  }
  state.billionaireBalance -= amount;
  state.balance += amount;
  addHistory('transfer', 'Перевод с «Миллиардер»', amount, 'plus');
  saveState();
  showSuccess({
    title: 'Перевод выполнен',
    subtitle: 'Средства зачислены на ваш счёт',
    amount: '+' + money(amount),
    detail: `${BILLIONAIRE_ACCOUNT.name} → ${state.profile.name}`,
  });
}

function doDonateGold(gold) {
  const cost = gold * GOLD_RATE;
  if (state.balance < cost) {
    toast('Недостаточно средств. Пополни баланс через перевод.');
    return;
  }
  state.balance -= cost;
  state.gold += gold;
  addHistory('donate', 'Покупка голды', gold, 'minus');
  saveState();
  showSuccess({
    title: 'Оплата выполнена',
    subtitle: 'Голда зачислена в «Кейс Симулятор»',
    amount: '+' + goldStr(gold),
    detail: `Списано ${money(cost)}`,
    showReturnGame: true,
  });
}

function doBuySpins(pack) {
  if (state.balance < pack.price) {
    toast('Недостаточно средств. Пополни баланс через перевод.');
    return;
  }
  state.balance -= pack.price;
  state.spins = (state.spins || 0) + pack.spins;
  addHistory('spins', `PARANOIA SPIN: +${pack.spins} шт.`, pack.price, 'minus');
  saveState();
  showSuccess({
    title: 'Оплата выполнена',
    subtitle: `Зачислено ${pack.spins} ${pack.spins === 1 ? 'спин' : pack.spins < 5 ? 'спина' : 'спинов'}`,
    amount: '−' + money(pack.price),
    detail: `Всего спинов: ${state.spins}`,
    showReturnGame: true,
  });
}

function doBuyBattlePass(bp) {
  if (state.balance < bp.price) {
    toast('Недостаточно средств. Пополни баланс через перевод.');
    return;
  }
  state.balance -= bp.price;
  state.battlePassLevel += bp.level;
  addHistory('bp', `Battle Pass: +${bp.level} ур.`, bp.price, 'minus');
  saveState();
  showSuccess({
    title: 'Оплата выполнена',
    subtitle: `Battle Pass: +${bp.level} ${bp.level === 1 ? 'уровень' : 'уровней'}`,
    amount: '−' + money(bp.price),
    detail: `Текущий уровень: ${state.battlePassLevel}`,
    showReturnGame: true,
  });
}

// ---------- Рендер и события ----------

function renderDonate() {
  if (donateView === 'bp') return renderDonateBp();
  if (donateView === 'gold') return renderDonateGold();
  if (donateView === 'spins') return renderDonateSpins();
  return renderDonateMenu();
}

function render() {
  $screen.innerHTML =
    currentTab === 'home' ? renderHome() :
    currentTab === 'transfer' ? renderTransfer() :
    currentTab === 'donate' ? renderDonate() :
    currentTab === 'history' ? renderHistory() :
    renderProfile();

  document.querySelectorAll('.tab').forEach(t => {
    t.classList.toggle('active', t.dataset.tab === currentTab);
  });

  if (currentTab === 'home') {
    renderHomeHistory();
    document.getElementById('home-transfer').onclick = () => switchTab('transfer');
    document.getElementById('home-donate').onclick = () => {
      donateView = 'menu';
      switchTab('donate');
    };
  }

  if (currentTab === 'transfer') {
    document.querySelectorAll('.quick').forEach(b => {
      b.onclick = () => {
        document.getElementById('transfer-amount').value = b.dataset.amt;
      };
    });
    document.getElementById('transfer-next').onclick = () => {
      const amount = parseNum(document.getElementById('transfer-amount').value);
      if (amount <= 0) { toast('Введи сумму больше нуля'); return; }
      doTransfer(amount);
    };
  }

  if (currentTab === 'donate') {
    if (donateView === 'menu') {
      document.getElementById('cat-gold').onclick = () => { donateView = 'gold'; render(); };
      document.getElementById('cat-spins').onclick = () => { donateView = 'spins'; render(); };
      document.getElementById('cat-bp').onclick = () => { donateView = 'bp'; render(); };
    }

    if (donateView === 'spins') {
      document.getElementById('donate-back').onclick = () => { donateView = 'menu'; render(); };
      document.querySelectorAll('[data-spin]').forEach(el => {
        el.onclick = () => { selectedSpinPack = Number(el.dataset.spin); render(); };
      });
      document.getElementById('spin-buy').onclick = () => doBuySpins(SPIN_PACKS[selectedSpinPack]);
    }

    if (donateView === 'bp') {
      document.getElementById('donate-back').onclick = () => { donateView = 'menu'; render(); };
      document.querySelectorAll('.bp-option').forEach(el => {
        el.onclick = () => { selectedBp = Number(el.dataset.bp); render(); };
      });
      document.getElementById('bp-buy').onclick = () => doBuyBattlePass(BATTLE_PASS_LEVELS[selectedBp]);
    }

    if (donateView === 'gold') {
      document.getElementById('donate-back').onclick = () => { donateView = 'menu'; render(); };
      const goldInput = document.getElementById('donate-gold');
      const costInput = document.getElementById('donate-cost');
      const updateCost = () => {
        const g = parseNum(goldInput.value);
        costInput.value = g > 0 ? money(g * GOLD_RATE) : '0 ₽';
      };
      goldInput.oninput = updateCost;
      document.querySelectorAll('.quick').forEach(b => {
        b.onclick = () => {
          goldInput.value = b.dataset.gold;
          updateCost();
        };
      });
      document.getElementById('donate-next').onclick = () => {
        const gold = parseNum(goldInput.value);
        if (gold <= 0) { toast('Введи количество голды'); return; }
        doDonateGold(gold);
      };
    }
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
  if (tab === 'donate') donateView = 'menu';
  render();
}

document.querySelectorAll('.tab').forEach(t => {
  t.onclick = () => switchTab(t.dataset.tab);
});

render();
