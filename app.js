const byId = (id) => document.getElementById(id);
const storageKey = 'web-demo-v1';
const products = { gift: { name: '品牌体验礼盒', price: 99 }, class: { name: '创意工作坊', price: 159 } };
const state = { cart: {}, bookings: 0, orders: 0 };
try {
  Object.assign(state, JSON.parse(localStorage.getItem(storageKey) || '{}'));
} catch {
  // The demos still work in memory when storage is unavailable.
}

function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
  } catch {
    // Keep the current interaction usable.
  }
}

const tabs = [...document.querySelectorAll('[data-tab]')];
tabs.forEach((tab) => {
  tab.addEventListener('click', () => {
    tabs.forEach((item) => {
      const active = item === tab;
      item.setAttribute('aria-pressed', String(active));
      byId(item.dataset.tab).hidden = !active;
    });
    renderStats();
  });
});

const date = byId('booking-form').elements.date;
const now = new Date();
const localToday = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
date.min = localToday;
date.value = localToday;
byId('booking-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const fields = new FormData(event.currentTarget);
  state.bookings += 1;
  save();
  byId('booking-result').textContent =
    '演示预约已确认 · ' + fields.get('service') + ' · ' + fields.get('date') + ' ' + fields.get('time');
});

function changeCart(id, delta) {
  state.cart[id] = Math.max(0, (state.cart[id] || 0) + delta);
  byId('checkout-result').textContent = '';
  save();
  renderCart();
}

function renderCart() {
  const cart = byId('cart');
  cart.replaceChildren();
  let total = 0;
  for (const [id, product] of Object.entries(products)) {
    const quantity = state.cart[id] || 0;
    if (!quantity) continue;
    total += quantity * product.price;
    const row = document.createElement('div');
    row.className = 'cart-line';
    const label = document.createElement('span');
    label.textContent = product.name + ' × ' + quantity;
    row.append(label);
    for (const [delta, symbol] of [[-1, '−'], [1, '+']]) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = symbol;
      button.setAttribute('aria-label', (delta < 0 ? '减少一件' : '增加一件') + product.name);
      button.addEventListener('click', () => {
        changeCart(id, delta);
        const nextRow = [...cart.children].find((item) => item.dataset.product === id);
        (nextRow?.querySelectorAll('button')[delta < 0 ? 0 : 1] || byId('shop').querySelector('[data-add=' + id + ']')).focus();
      });
      row.append(button);
    }
    row.dataset.product = id;
    cart.append(row);
  }
  const summary = document.createElement('strong');
  summary.textContent = total ? '合计 ¥ ' + total : '购物车为空';
  cart.append(summary);
  byId('checkout').disabled = !total;
}

document.querySelectorAll('[data-add]').forEach((button) => {
  button.addEventListener('click', () => changeCart(button.dataset.add, 1));
});
byId('checkout').addEventListener('click', () => {
  state.orders += 1;
  state.cart = {};
  save();
  renderCart();
  byId('checkout-result').textContent = '演示订单已生成。可以切换到经营看板查看记录。';
});

function renderStats() {
  const monthly = byId('period').value === '30';
  const kpis = byId('kpis');
  kpis.replaceChildren();
  const values = monthly ? ['5,214', '149', '76'] : ['1,286', '36', '18'];
  ['访客', '预约请求', '商品订单'].forEach((label, index) => {
    const card = document.createElement('article');
    const value = document.createElement('strong');
    value.textContent = values[index];
    card.append(value, label);
    kpis.append(card);
  });
  const bars = byId('detail-bars');
  bars.replaceChildren();
  const heights = monthly ? [44, 59, 51, 73, 69, 84, 100] : [34, 49, 43, 69, 59, 80, 100];
  heights.forEach((height) => {
    const bar = document.createElement('i');
    bar.style.setProperty('--h', height + '%');
    bars.append(bar);
  });
  byId('activity').textContent = '你的演示记录 · 预约 ' + state.bookings + ' 次 · 订单 ' + state.orders + ' 笔';
}
byId('period').addEventListener('change', renderStats);
renderCart();
renderStats();

const projectForm = byId('project-form');
const briefText = byId('brief-text');
projectForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const fields = new FormData(projectForm);
  briefText.value = [
    '网站项目需求单',
    '项目：' + fields.get('name').trim(),
    '功能：' + (fields.getAll('feature').join('、') || '待沟通'),
    '上线时间：' + fields.get('timeline'),
    '其他需求：' + (fields.get('notes').trim() || '待沟通')
  ].join('\n');
  byId('brief').hidden = false;
  byId('brief-status').textContent = '需求单已生成。复制或下载后可发给你的对接人。';
});
byId('copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(briefText.value);
    byId('brief-status').textContent = '已复制需求单。';
  } catch {
    briefText.select();
    byId('brief-status').textContent = '需求单已选中，按 Ctrl+C 或使用系统复制菜单。';
  }
});
byId('download').addEventListener('click', () => {
  const url = URL.createObjectURL(new Blob([briefText.value], { type: 'text/plain;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = '网站项目需求单.txt';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
