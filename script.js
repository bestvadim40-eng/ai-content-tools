// MVP-инструмент анализа рынка дверей в Уфе.
// Данные хранятся в памяти браузера. При необходимости можно сохранить в CSV.
const data = [];
let allChart, interiorChart, entryChart;

const fmt = (n) => new Intl.NumberFormat('ru-RU').format(Math.round(n)) + ' ₽';

function renderRawTable() {
  const tbody = document.querySelector('#rawTable tbody');
  tbody.innerHTML = '';
  data.forEach((item, idx) => {
    const row = document.createElement('tr');
    row.innerHTML = `<td>${idx + 1}</td><td>${item.title}</td><td>${fmt(item.price)}</td><td>${item.type}</td><td>${item.city}</td><td>${item.source}</td>`;
    tbody.appendChild(row);
  });
}

function parseLinks(text) {
  return text.split('\n').map(s => s.trim()).filter(Boolean);
}

// Безопасная имитация: не ходим в сеть и не парсим сайт.
// Берем ссылку как вход и создаем реалистичную запись.
function simulateFromLinks() {
  const links = parseLinks(document.getElementById('linksInput').value);
  links.forEach((link, idx) => {
    const isEntry = /вход|entry|steel|metal/i.test(link) || idx % 2 === 1;
    const type = isEntry ? 'входная' : 'межкомнатная';
    const base = isEntry ? 23000 : 12000;
    const noise = Math.floor(Math.random() * 14000);
    data.push({
      title: `Объявление из ссылки ${idx + 1}`,
      price: base + noise,
      type,
      city: 'Уфа',
      source: 'ссылка (имитация)'
    });
  });
  renderRawTable();
}

function addManual() {
  const title = document.getElementById('titleInput').value.trim();
  const price = Number(document.getElementById('priceInput').value);
  const type = document.getElementById('typeInput').value;
  const city = document.getElementById('cityInput').value.trim() || 'Уфа';
  if (!title || !Number.isFinite(price) || price <= 0) {
    alert('Заполните корректно название и цену.');
    return;
  }
  data.push({ title, price, type, city, source: 'ручной ввод' });
  renderRawTable();
}

function getStats(items) {
  if (!items.length) return null;
  const prices = items.map(i => i.price).sort((a, b) => a - b);
  const count = prices.length;
  const avg = prices.reduce((a, b) => a + b, 0) / count;
  const min = prices[0];
  const max = prices[count - 1];
  const median = count % 2 ? prices[(count - 1) / 2] : (prices[count / 2 - 1] + prices[count / 2]) / 2;

  // Основной диапазон как интерквартильный диапазон (Q1..Q3)
  const q1 = prices[Math.floor((count - 1) * 0.25)];
  const q3 = prices[Math.floor((count - 1) * 0.75)];

  return { count, avg, min, max, median, q1, q3 };
}

function fillStatsRow(tbody, label, items) {
  const s = getStats(items);
  const row = document.createElement('tr');
  if (!s) {
    row.innerHTML = `<td>${label}</td><td colspan="6">Нет данных</td>`;
  } else {
    row.innerHTML = `<td>${label}</td><td>${s.count}</td><td>${fmt(s.avg)}</td><td>${fmt(s.min)}</td><td>${fmt(s.max)}</td><td>${fmt(s.median)}</td><td>${fmt(s.q1)} — ${fmt(s.q3)}</td>`;
  }
  tbody.appendChild(row);
}

function renderTopLists() {
  const sorted = [...data].sort((a, b) => a.price - b.price);
  const cheap = sorted.slice(0, 5);
  const expensive = sorted.slice(-5).reverse();

  const cheapList = document.getElementById('cheapList');
  const expensiveList = document.getElementById('expensiveList');
  cheapList.innerHTML = '';
  expensiveList.innerHTML = '';

  cheap.forEach(i => {
    const li = document.createElement('li');
    li.textContent = `${i.title} — ${fmt(i.price)} (${i.type})`;
    cheapList.appendChild(li);
  });

  expensive.forEach(i => {
    const li = document.createElement('li');
    li.textContent = `${i.title} — ${fmt(i.price)} (${i.type})`;
    expensiveList.appendChild(li);
  });
}

function histogramBins(prices, binCount = 8) {
  if (!prices.length) return { labels: [], values: [] };
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const width = Math.max(1, Math.ceil((max - min + 1) / binCount));
  const bins = new Array(binCount).fill(0);

  prices.forEach(p => {
    const idx = Math.min(binCount - 1, Math.floor((p - min) / width));
    bins[idx] += 1;
  });

  const labels = bins.map((_, i) => {
    const a = min + i * width;
    const b = a + width - 1;
    return `${Math.round(a / 1000)}-${Math.round(b / 1000)}k`;
  });
  return { labels, values: bins };
}

function renderHistogram(canvasId, items, label, color) {
  const prices = items.map(i => i.price);
  const { labels, values } = histogramBins(prices);
  const ctx = document.getElementById(canvasId);

  const config = {
    type: 'bar',
    data: { labels, datasets: [{ label, data: values, backgroundColor: color }] },
    options: { responsive: true, plugins: { legend: { display: false } } }
  };

  if (canvasId === 'allChart') { if (allChart) allChart.destroy(); allChart = new Chart(ctx, config); }
  if (canvasId === 'interiorChart') { if (interiorChart) interiorChart.destroy(); interiorChart = new Chart(ctx, config); }
  if (canvasId === 'entryChart') { if (entryChart) entryChart.destroy(); entryChart = new Chart(ctx, config); }
}

function analyze() {
  const ufaOnly = data.filter(i => i.city.toLowerCase().includes('уфа'));
  const interior = ufaOnly.filter(i => i.type === 'межкомнатная');
  const entry = ufaOnly.filter(i => i.type === 'входная');

  const tbody = document.querySelector('#statsTable tbody');
  tbody.innerHTML = '';
  fillStatsRow(tbody, 'Весь рынок (Уфа)', ufaOnly);
  fillStatsRow(tbody, 'Межкомнатные', interior);
  fillStatsRow(tbody, 'Входные', entry);

  const overall = getStats(ufaOnly);
  document.getElementById('summaryText').innerHTML = overall
    ? `<p><b>Средняя цена по рынку:</b> ${fmt(overall.avg)}<br/><b>Основной диапазон:</b> ${fmt(overall.q1)} — ${fmt(overall.q3)}</p>`
    : '<p>Нет данных для анализа.</p>';

  renderTopLists();
  renderHistogram('allChart', ufaOnly, 'Все двери', '#5f3dc4');
  renderHistogram('interiorChart', interior, 'Межкомнатные', '#2b8a3e');
  renderHistogram('entryChart', entry, 'Входные', '#c92a2a');
}

function saveCsv() {
  if (!data.length) return alert('Нет данных для сохранения.');
  const rows = [['title', 'price', 'type', 'city', 'source'], ...data.map(i => [i.title, i.price, i.type, i.city, i.source])];
  const csv = rows.map(r => r.map(v => `"${String(v).replaceAll('"', '""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'ufa-door-market.csv';
  a.click();
}

function clearAll() {
  data.length = 0;
  renderRawTable();
  document.querySelector('#statsTable tbody').innerHTML = '';
  document.getElementById('summaryText').innerHTML = '';
  document.getElementById('cheapList').innerHTML = '';
  document.getElementById('expensiveList').innerHTML = '';
}

document.getElementById('simulateBtn').addEventListener('click', simulateFromLinks);
document.getElementById('addManualBtn').addEventListener('click', addManual);
document.getElementById('analyzeBtn').addEventListener('click', analyze);
document.getElementById('saveCsvBtn').addEventListener('click', saveCsv);
document.getElementById('clearBtn').addEventListener('click', clearAll);
