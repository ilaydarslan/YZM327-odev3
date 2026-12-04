// Sitenin etkileşimli kısmı. Molekülün kararı tarayıcıda, projenin kendi koduyla hesaplanır:
// ExactMatch.estimate(shape) her atomun tahmini maliyetini verir; hiçbir arama algoritması çalışmaz.
import { ExactMatch } from '../src/molecules/ExactMatch.js';

const molecule = new ExactMatch({ patterns: ['x'] });

// Hazır senaryolar: şekiller repodaki gerçek girdilerden (bench/results ve tests/data).
const PRESETS = [
  { name: 'GSM8K 13-gram', shape: { n: 483038, sigma: 39, k: 7026, mMin: 43, mMax: 90 } },
  { name: 'GSM8K 50 karakter', shape: { n: 483038, sigma: 39, k: 596, mMin: 50, mMax: 50 } },
  { name: 'Tek sorgu: "how many"', shape: { n: 483038, sigma: 39, k: 1, mMin: 8, mMax: 8 } },
  { name: 'Lambda DNA, 1 motif', shape: { n: 48502, sigma: 4, k: 1, mMin: 12, mMax: 12 } },
  { name: 'DNA, 20 kısa motif', shape: { n: 48502, sigma: 4, k: 20, mMin: 6, mMax: 10 } },
];

const ids = ['n', 'sigma', 'k', 'mMin', 'mMax'];
const LOG = new Set(['n', 'k']);
const el = Object.fromEntries(ids.map((id) => [id, document.getElementById(id)]));
const fmtInt = new Intl.NumberFormat('tr-TR');
const fmtMs = (ms) => (ms >= 100 ? fmtInt.format(Math.round(ms)) : ms.toLocaleString('tr-TR', { maximumFractionDigits: ms >= 1 ? 2 : 3 })) + ' ms';
const short = (name) => name.replace(/Search$/, '');

let exact = null; // hazır senaryo seçiliyken kaydırıcı yuvarlaması yerine gerçek değerler
function readShape() {
  if (exact) return { ...exact, sigmaP: Math.min(exact.sigma, 30), mAvg: (exact.mMin + exact.mMax) / 2 };
  const v = {};
  for (const id of ids) v[id] = LOG.has(id) ? Math.round(10 ** Number(el[id].value)) : Number(el[id].value);
  if (v.mMax < v.mMin) v.mMax = v.mMin;
  return { ...v, sigmaP: Math.min(v.sigma, 30), mAvg: (v.mMin + v.mMax) / 2 };
}

function writeShape(s) {
  for (const id of ids) el[id].value = LOG.has(id) ? Math.log10(s[id]) : s[id];
}

function render() {
  const shape = readShape();
  for (const id of ids) document.getElementById('o-' + id).textContent = fmtInt.format(shape[id]);

  const est = Object.entries(molecule.estimate(shape)).filter(([name]) => name !== 'NaiveSearch');
  const ok = est.filter(([, e]) => e.applicable).sort((a, b) => a[1].cost - b[1].cost);
  const off = est.filter(([, e]) => !e.applicable);

  const pick = document.getElementById('pick');
  const why = document.getElementById('why');
  if (!ok.length) { pick.textContent = 'Uygulanabilir atom yok'; why.textContent = ''; }
  else {
    const [best, second] = ok;
    pick.textContent = short(best[0]);
    why.textContent = second
      ? `Tahmini maliyeti en düşük: ${fmtMs(best[1].cost)}. İkinci ${short(second[0])} ${fmtMs(second[1].cost)}, yani ${(second[1].cost / best[1].cost).toLocaleString('tr-TR', { maximumFractionDigits: 1 })} kat pahalı.`
      : `Tahmini maliyet ${fmtMs(best[1].cost)}; başka uygulanabilir atom yok.`;
  }

  const costs = ok.map(([, e]) => Math.max(e.cost, 1e-4));
  const lo = Math.log10(Math.min(...costs)) - 0.3;
  const hi = Math.log10(Math.max(...costs));
  const span = Math.max(hi - lo, 1e-9);

  const bars = document.getElementById('bars');
  bars.innerHTML = '';
  ok.forEach(([name, e], i) => {
    const w = 6 + 94 * ((Math.log10(Math.max(e.cost, 1e-4)) - lo) / span);
    bars.insertAdjacentHTML('beforeend',
      `<div class="bar${i === 0 ? ' best' : ''}" role="listitem"><span class="name">${short(name)}</span>` +
      `<span class="track"><span class="fill" style="width:${w.toFixed(1)}%"></span></span><span class="ms">${fmtMs(e.cost)}</span></div>`);
  });
  off.forEach(([name, e]) => {
    bars.insertAdjacentHTML('beforeend',
      `<div class="bar off" role="listitem"><span class="name">${short(name)}</span><span class="ms">${e.reason}</span></div>`);
  });
}

const presetBox = document.getElementById('presets');
PRESETS.forEach((p, i) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = p.name;
  b.onclick = () => {
    writeShape(p.shape);
    exact = p.shape;
    presetBox.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
    render();
  };
  presetBox.append(b);
  if (i === 0) b.classList.add('on');
});
for (const id of ids) el[id].addEventListener('input', () => {
  exact = null;
  presetBox.querySelectorAll('button').forEach((x) => x.classList.remove('on'));
  render();
});
writeShape(PRESETS[0].shape);
exact = PRESETS[0].shape;
render();

// Komut kopyalama
document.querySelectorAll('.copy').forEach((b) => {
  b.onclick = async () => {
    try {
      await navigator.clipboard.writeText(document.getElementById(b.dataset.copy).textContent);
      b.textContent = 'Kopyalandı';
    } catch { b.textContent = 'Seçip kopyala'; }
    setTimeout(() => (b.textContent = 'Kopyala'), 1500);
  };
});
