const STORAGE_KEY = 'bluepay_state_v2';
const PIN = '12345';

const BILLIONAIRE_ACCOUNT = {
  name: 'Аккаунт Миллиардер',
  emoji: '💎',
  account: '40817 810 0 9999 9999999',
};

function defaultState() {
  return {
    balance: 1000,
    gold: 0,
    billionaireBalance: 100_000_000_000, // 100 млрд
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

// временные данные для перевода / доната
let pendingAction = null; // { kind: 'topup'|'donate', amount, gold? }
let pinBuffer = '';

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
        <button class="btn btn-primary" id="go-topup">Пополнить</button>
        <button class="btn btn-ghost" id="go-donate">Донат в игру</button>
      </div>
    </div>

    <div class="card">
      <div class="balance-label">Голда в «Кейс Симулятор»</div>
      <div class="balance-value" style="font-size:26px">${goldStr(state.gold)}</div>
    </div>

    <div class="card">
      <div class="balance-label">${BILLIONAIRE_ACCOUNT.emoji} ${BILLIONAIRE_ACCOUNT.name}</div>
      <div class="balance-value" style="font-size:22px">${money(state.billionaireBalance)}</div>
      <div style="font-size:11px;color:var(--muted);margin-top:6px">Виртуальный счёт-источник для демо-пополнений</div>
    </div>

    <div class="section-title">Последние операции</div>
    <div class="card" id="home-history"></div>
  `;
}

function renderTopup() {
  return `
    <div class="section-title">Пополнение счёта</div>
    <div class="section-sub">Выбери счёт-источник и сумму перевода</div>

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
        <input class="input" id="topup-amount" type="number" inputmode="numeric" min="1" placeholder="Введи сумму" />
        <div class="quick-row">
          <button class="quick" data-amt="1000">1 000</button>
          <button class="quick" data-amt="10000">10 000</button>
          <button class="quick" data-amt="100000">100 000</button>
          <button class="quick" data-amt="1000000">1 000 000</button>
        </div>
      </div>
      <button class="btn btn-primary" style="width:100%" id="topup-next">Перевести</button>
      <div style="font-size:11px;color:var(--muted);margin-top:10px;text-align:center">
        Демо-операция. Потребуется пин-код: 12345.
      </div>
    </div>
  `;
}

function renderDonate() {
  return `
    <div class="section-title">Донат в «Кейс Симулятор»</div>
    <div class="section-sub">Введи сумму в голде — спишем виртуальные рубли</div>

    <div class="card">
      <div class="field">
        <label>Сколько голды зачислить, G</label>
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
        Демо-операция. Потребуется пин-код: 12345.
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

// ---------- Пин-код и экран успеха ----------

function openPinPad(action) {
  pendingAction = action;
  pinBuffer = '';
  renderPinPad();
}

function renderPinPad() {
  const overlay = document.createElement('div');
  overlay.className = 'success-overlay';
  overlay.id = 'pin-overlay';
  overlay.innerHTML = `
    <div class="success-title">Введите пин-код</div>
    <div class="success-sub">Демо-подтверждение операции</div>
    <div class="pin-dots">
      ${[0,1,2,3,4].map(i => `<div class="pin-dot ${i < pinBuffer.length ? 'filled' : ''}"></div>`).join('')}
    </div>
    <div class="pin-pad">
      ${[1,2,3,4,5,6,7,8,9].map(n => `<button class="pin-key" data-key="${n}">${n}</button>`).join('')}
      <button class="pin-key wide" data-key="del">Удалить</button>
      <button class="pin-key" data-key="0">0</button>
      <button class="pin-key wide" data-key="cancel" style="grid-column: span 2; background: rgba(255,255,255,0.15); color:#fff; border-color: rgba(255,255,255,0.3)">Отмена</button>
    </div>
  `;
  document.body.appendChild(overlay);

  overlay.querySelectorAll('.pin-key').forEach(btn => {
    btn.onclick = () => {
      const k = btn.dataset.key;
      if (k === 'cancel') { closePinPad(); return; }
      if (k === 'del') { pinBuffer = pinBuffer.slice(0, -1); refreshPinDots(overlay); return; }
      if (pinBuffer.length < 5) {
        pinBuffer += k;
        refreshPinDots(overlay);
        if (pinBuffer.length === 5) {
          if (pinBuffer === PIN) {
            closePinPad();
            executePendingAction();
          } else {
            toast('Неверный пин-код');
            pinBuffer = '';
            refreshPinDots(overlay);
          }
        }
      }
    };
  });
}

function refreshPinDots(overlay) {
  overlay.querySelectorAll('.pin-dot').forEach((dot, i) => {
    dot.classList.toggle('filled', i < pinBuffer.length);
  });
}

function closePinPad() {
  const el = document.getElementById('pin-overlay');
  if (el) el.remove();
  pendingAction = null;
  pinBuffer = '';
}

function executePendingAction() {
  if (!pendingAction) return;
  const act = pendingAction;
  pendingAction = null;

  if (act.kind === 'topup') {
    if (act.amount > state.billionaireBalance) {
      toast('На счёте Миллиардера недостаточно средств');
      return;
    }
    state.billionaireBalance -= act.amount;
    state.balance += act.amount;
    addHistory('topup', 'Перевод с «Миллиардер»', act.amount, 'plus');
    saveState();
    showSuccess({
      title: 'Перевод выполнен',
      subtitle: 'Средства зачислены на ваш счёт',
      amount: '+' + money(act.amount),
      detail: `${BILLIONAIRE_ACCOUNT.name} → ${state.profile.name}`,
    });
  }

  if (act.kind === 'donate') {
    const cost = act.gold * 0.5;
    if (state.balance < cost) {
      toast('Недостаточно средств на счёте. Пополни баланс.');
      return;
    }
    state.balance -= cost;
    state.gold += act.gold;
    addHistory('donate', `Донат в игру`, act.gold, 'minus');
    saveState();
    showSuccess({
      title: 'Перевод выполнен',
      subtitle: `Зачислено в «Кейс Симулятор»`,
      amount: '+' + goldStr(act.gold),
      detail: `Списано ${money(cost)}`,
    });
  }
}

function showSuccess({ title, subtitle, amount, detail }) {
  const overlay = document.createElement('div');
  overlay.className = 'success-overlay';
  overlay.innerHTML = `
    <div class="success-check">✓</div>
    <div class="success-title">${title}</div>
    <div class="success-sub">${subtitle}</div>
    <div class="success-amount">${amount}</div>
    <div class="success-sub">${detail}</div>
    <button class="success-btn" id="success-ok">Готово</button>
  `;
  document.body.appendChild(overlay);
  overlay.querySelector('#success-ok').onclick = () => {
    overlay.remove();
    render();
  };
}

// ---------- Рендер и события ----------

function render() {
  $screen.innerHTML =
    currentTab === 'home' ? renderHome() :
    currentTab === 'topup' ? renderTopup() :
    currentTab === 'donate' ? renderDonate() :
    currentTab === 'history' ? renderHistory() :
    renderProfile();

  document.querySelectorAll('.tab').forEach(t => {
    t.classList.toggle('active', t.dataset.tab === currentTab);
  });

  if (currentTab === 'home') {
    renderHomeHistory();
    document.getElementById('go-topup').onclick = () => switchTab('topup');
    document.getElementById('go-donate').onclick = () => switchTab('donate');
  }

  if (currentTab === 'topup') {
    document.querySelectorAll('.quick').forEach(b => {
      b.onclick = () => {
        document.getElementById('topup-amount').value = b.dataset.amt;
      };
    });
    document.getElementById('topup-next').onclick = () => {
      const amount = parseNum(document.getElementById('topup-amount').value);
      if (amount <= 0) { toast('Введи сумму больше нуля'); return; }
      if (amount > state.billionaireBalance) { toast('На счёте Миллиардера недостаточно средств'); return; }
      openPinPad({ kind: 'topup', amount });
    };
  }

  if (currentTab === 'donate') {
    const goldInput = document.getElementById('donate-gold');
    const costInput = document.getElementById('donate-cost');
    const updateCost = () => {
      const g = parseNum(goldInput.value);
      costInput.value = g > 0 ? money(g * 0.5) : '0 ₽';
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
      const cost = gold * 0.5;
      if (state.balance < cost) { toast('Недостаточно средств на счёте'); return; }
      openPinPad({ kind: 'donate', gold });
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
