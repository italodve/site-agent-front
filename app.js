/*
 * Bitcoin — Análise Mensal (RSI + Fibonacci)
 * Busca candles mensais da Binance, calcula RSI(14) e níveis de Fibonacci
 * Retracement a partir do high/low dos últimos 24 meses, e renderiza tudo.
 */

// ==================== Config ====================
const SYMBOL = 'BTCUSDT';
const INTERVAL = '1M';
const LIMIT = 200;
const RSI_PERIOD = 14;
const FIB_LOOKBACK = 24; // 24 meses = 2 anos
const FIB_LEVELS = [
  { pct: 0.0,   label: '0% (Topo)' },
  { pct: 0.236, label: '23,6%' },
  { pct: 0.382, label: '38,2%' },
  { pct: 0.5,   label: '50%' },
  { pct: 0.618, label: '61,8%' },
  { pct: 0.786, label: '78,6%' },
  { pct: 1.0,   label: '100% (Fundo)' },
];
const FIB_COLORS = ['#ef4444', '#f97316', '#f7931a', '#eab308', '#84cc16', '#22d3ee', '#22c55e'];

// ==================== Data fetch ====================
async function fetchMonthlyCandles() {
  const url = `https://api.binance.com/api/v3/klines?symbol=${SYMBOL}&interval=${INTERVAL}&limit=${LIMIT}`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Erro ao buscar dados da Binance: HTTP ${res.status}`);
  }
  const raw = await res.json();
  // Cada kline: [openTime, open, high, low, close, volume, closeTime, ...]
  return raw.map(k => ({
    time: Math.floor(k[0] / 1000), // UNIX seconds — formato esperado por Lightweight Charts
    open: parseFloat(k[1]),
    high: parseFloat(k[2]),
    low: parseFloat(k[3]),
    close: parseFloat(k[4]),
    volume: parseFloat(k[5]),
  }));
}

// ==================== RSI (Wilder, 14) ====================
function calculateRSI(closes, period = 14) {
  if (closes.length < period + 1) return [];

  const rsi = new Array(closes.length).fill(null);
  let gains = 0;
  let losses = 0;

  // Primeira média (SMA sobre period ganhos/perdas)
  for (let i = 1; i <= period; i++) {
    const diff = closes[i] - closes[i - 1];
    if (diff >= 0) gains += diff;
    else losses -= diff;
  }
  let avgGain = gains / period;
  let avgLoss = losses / period;

  rsi[period] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);

  // Suavização de Wilder
  for (let i = period + 1; i < closes.length; i++) {
    const diff = closes[i] - closes[i - 1];
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? -diff : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
    rsi[i] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  }

  return rsi;
}

// ==================== Fibonacci Retracement ====================
function calculateFibonacci(candles, lookback = FIB_LOOKBACK) {
  const slice = candles.slice(-lookback);
  let high = -Infinity;
  let low = Infinity;
  let highIdx = 0;
  let lowIdx = 0;
  slice.forEach((c, i) => {
    if (c.high > high) { high = c.high; highIdx = i; }
    if (c.low < low)   { low = c.low;   lowIdx = i; }
  });

  // Se o topo veio antes do fundo → tendência de baixa (retração de baixa).
  // Se o fundo veio antes do topo → tendência de alta (retração de alta).
  // Para simplicidade usamos sempre "retração de alta" (de low até high),
  // que é o caso mais comum em análise de BTC em ciclos de longo prazo.
  const diff = high - low;
  const levels = FIB_LEVELS.map((lvl, i) => ({
    ...lvl,
    price: high - lvl.pct * diff, // 0% = topo, 100% = fundo
    color: FIB_COLORS[i],
  }));

  return { high, low, levels, highIdx, lowIdx };
}

// ==================== Interpretação ====================
function interpret(rsi, price, fib) {
  let tag, text, description;

  if (rsi >= 70) {
    tag = 'overbought';
    text = 'SOBRECOMPRADO';
    description = `Com RSI mensal em ${rsi.toFixed(1)}, o Bitcoin está em zona de sobrecompra. Historicamente, valores acima de 70 indicam possível exaustão compradora e aumento do risco de correção.`;
  } else if (rsi <= 30) {
    tag = 'oversold';
    text = 'SOBREVENDIDO';
    description = `Com RSI mensal em ${rsi.toFixed(1)}, o Bitcoin está em zona de sobrevenda. Valores abaixo de 30 sugerem exaustão vendedora e podem indicar oportunidades de acumulação.`;
  } else if (rsi >= 60) {
    tag = 'bullish';
    text = 'TENDÊNCIA DE ALTA';
    description = `RSI em ${rsi.toFixed(1)} indica força compradora predominante, mas ainda não em zona de sobrecompra.`;
  } else if (rsi <= 40) {
    tag = 'bearish';
    text = 'TENDÊNCIA DE BAIXA';
    description = `RSI em ${rsi.toFixed(1)} mostra pressão vendedora, mas ainda longe da zona de sobrevenda.`;
  } else {
    tag = 'neutral';
    text = 'NEUTRO';
    description = `RSI em ${rsi.toFixed(1)} indica equilíbrio entre compradores e vendedores.`;
  }

  // Contexto Fibonacci
  const closest = fib.levels.reduce((prev, cur) =>
    Math.abs(cur.price - price) < Math.abs(prev.price - price) ? cur : prev
  );
  description += ` O preço está mais próximo do nível de Fibonacci ${closest.label} (${formatUSD(closest.price)}).`;

  return { tag, text, description, closestFib: closest };
}

// ==================== Formatadores ====================
function formatUSD(v) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 });
}

function formatPct(v) {
  const sign = v > 0 ? '+' : '';
  return `${sign}${v.toFixed(2)}%`;
}

function formatDate(d) {
  return d.toLocaleString('pt-BR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

// ==================== Renderização ====================
function renderVerdict(rsi, price, change, fib, interpretation) {
  document.getElementById('price-value').textContent = formatUSD(price);

  const changeEl = document.getElementById('change-value');
  changeEl.textContent = formatPct(change);
  changeEl.classList.toggle('up', change > 0);
  changeEl.classList.toggle('down', change < 0);

  document.getElementById('rsi-value').textContent = rsi.toFixed(2);
  document.getElementById('fib-closest').textContent = interpretation.closestFib.label;

  const tagEl = document.getElementById('verdict-tag');
  tagEl.className = `verdict-tag ${interpretation.tag}`;
  document.getElementById('verdict-text').textContent = interpretation.text;
  document.getElementById('verdict-description').textContent = interpretation.description;

  document.getElementById('verdict-timestamp').textContent =
    `Atualizado em ${formatDate(new Date())}`;
}

function renderFibTable(fib, price) {
  const tbody = document.querySelector('#fib-table tbody');
  tbody.innerHTML = '';
  const closest = fib.levels.reduce((prev, cur) =>
    Math.abs(cur.price - price) < Math.abs(prev.price - price) ? cur : prev
  );

  fib.levels.forEach((lvl, i) => {
    const tr = document.createElement('tr');
    if (lvl === closest) tr.classList.add('closest');
    const distance = ((price - lvl.price) / lvl.price) * 100;
    tr.innerHTML = `
      <td><span class="fib-level-${i}">●</span> ${lvl.label}</td>
      <td>${formatUSD(lvl.price)}</td>
      <td>${formatPct(distance)}</td>
    `;
    tbody.appendChild(tr);
  });
}

function renderPriceChart(candles, fib) {
  const container = document.getElementById('price-chart');
  container.innerHTML = '';

  const chart = LightweightCharts.createChart(container, {
    width: container.clientWidth,
    height: container.clientHeight,
    layout: {
      background: { color: 'transparent' },
      textColor: '#8b96a8',
    },
    grid: {
      vertLines: { color: 'rgba(35, 48, 73, 0.5)' },
      horzLines: { color: 'rgba(35, 48, 73, 0.5)' },
    },
    rightPriceScale: { borderColor: '#233049' },
    timeScale: { borderColor: '#233049', timeVisible: false },
    crosshair: { mode: 1 },
  });

  const candleSeries = chart.addCandlestickSeries({
    upColor: '#22c55e',
    downColor: '#ef4444',
    borderUpColor: '#22c55e',
    borderDownColor: '#ef4444',
    wickUpColor: '#22c55e',
    wickDownColor: '#ef4444',
  });
  candleSeries.setData(candles);

  // Linhas horizontais dos níveis de Fibonacci
  fib.levels.forEach(lvl => {
    candleSeries.createPriceLine({
      price: lvl.price,
      color: lvl.color,
      lineWidth: 1,
      lineStyle: 2, // dashed
      axisLabelVisible: true,
      title: lvl.label,
    });
  });

  chart.timeScale().fitContent();

  // Responsivo
  window.addEventListener('resize', () => {
    chart.applyOptions({ width: container.clientWidth });
  });

  return chart;
}

function renderRSIChart(candles, rsi) {
  const container = document.getElementById('rsi-chart');
  container.innerHTML = '';

  const chart = LightweightCharts.createChart(container, {
    width: container.clientWidth,
    height: container.clientHeight,
    layout: {
      background: { color: 'transparent' },
      textColor: '#8b96a8',
    },
    grid: {
      vertLines: { color: 'rgba(35, 48, 73, 0.5)' },
      horzLines: { color: 'rgba(35, 48, 73, 0.5)' },
    },
    rightPriceScale: {
      borderColor: '#233049',
      scaleMargins: { top: 0.1, bottom: 0.1 },
    },
    timeScale: { borderColor: '#233049', timeVisible: false },
    crosshair: { mode: 1 },
  });

  const rsiSeries = chart.addLineSeries({
    color: '#f7931a',
    lineWidth: 2,
  });

  const rsiData = candles
    .map((c, i) => rsi[i] != null ? { time: c.time, value: rsi[i] } : null)
    .filter(Boolean);
  rsiSeries.setData(rsiData);

  // Linhas de referência: 30 (sobrevenda) e 70 (sobrecompra) e 50 (centro)
  rsiSeries.createPriceLine({
    price: 70, color: '#ef4444', lineWidth: 1, lineStyle: 2,
    axisLabelVisible: true, title: 'Sobrecompra (70)',
  });
  rsiSeries.createPriceLine({
    price: 50, color: '#6b7280', lineWidth: 1, lineStyle: 3,
    axisLabelVisible: false, title: '50',
  });
  rsiSeries.createPriceLine({
    price: 30, color: '#22c55e', lineWidth: 1, lineStyle: 2,
    axisLabelVisible: true, title: 'Sobrevenda (30)',
  });

  chart.timeScale().fitContent();

  window.addEventListener('resize', () => {
    chart.applyOptions({ width: container.clientWidth });
  });

  return chart;
}

// ==================== Erro UI ====================
function showError(msg) {
  const card = document.getElementById('verdict-card');
  const existing = card.querySelector('.error-state');
  if (existing) existing.remove();
  const div = document.createElement('div');
  div.className = 'error-state';
  div.textContent = msg;
  card.appendChild(div);
  document.getElementById('verdict-text').textContent = 'ERRO';
  document.getElementById('verdict-description').textContent =
    'Não foi possível carregar os dados de mercado. Verifique sua conexão e tente novamente.';
}

// ==================== Main ====================
async function main() {
  try {
    const candles = await fetchMonthlyCandles();
    if (!candles.length) throw new Error('Nenhum candle retornado pela API.');

    const closes = candles.map(c => c.close);
    const rsiSeries = calculateRSI(closes, RSI_PERIOD);
    const latestRSI = rsiSeries[rsiSeries.length - 1];

    const latestPrice = closes[closes.length - 1];
    const prevPrice = closes[closes.length - 2] ?? latestPrice;
    const monthlyChange = ((latestPrice - prevPrice) / prevPrice) * 100;

    const fib = calculateFibonacci(candles, FIB_LOOKBACK);
    const interpretation = interpret(latestRSI, latestPrice, fib);

    renderVerdict(latestRSI, latestPrice, monthlyChange, fib, interpretation);
    renderFibTable(fib, latestPrice);
    renderPriceChart(candles, fib);
    renderRSIChart(candles, rsiSeries);
  } catch (err) {
    console.error(err);
    showError(err.message || 'Erro desconhecido.');
  }
}

document.addEventListener('DOMContentLoaded', main);
