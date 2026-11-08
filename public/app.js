const track = document.getElementById('track');
const pager = document.getElementById('pager');
const toastEl = document.getElementById('toast');

const MAX_DOTS = 15;
const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.2l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 17l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z"/></svg>';

let guitars = [];
let current = 0;

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const money = (n) =>
  n == null ? null : n.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });

const store = {
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch {} },
};

// ---------- Rendering ----------

function stat(label, value, { unit, chip } = {}) {
  if (value == null || value === '') {
    return `<div class="stat"><dt>${label}</dt><dd class="empty">&mdash;</dd></div>`;
  }
  let v = esc(value);
  if (unit && /^[\d.\s/]+$/.test(value)) v += `<span class="unit">${unit}</span>`;
  if (chip) {
    const cls = value === 'Good' ? 'good' : value === 'Unknown' ? '' : 'bad';
    v = `<span class="chip ${cls}">${v}</span>`;
  }
  return `<div class="stat"><dt>${label}</dt><dd title="${esc(value)}">${v}</dd></div>`;
}

function card(g, i) {
  const title = g.model || g.name || 'Untitled'; // brand is shown above it, so the title is just the model
  const visual = g.photo
    ? `<img class="photo loading" src="${esc(g.photo)}" alt="${esc(title)}" ${i > 1 ? 'loading="lazy"' : ''} decoding="async" draggable="false">`
    : `<div class="placeholder" aria-hidden="true">${esc((g.brand || title).charAt(0))}</div>`;

  return `
  <article class="card" data-id="${esc(g.id)}" aria-label="${esc(title)}">
    <div class="stage">
      ${visual}
      <button class="fav" aria-pressed="${g.favorite}" aria-label="Favorite">${STAR}</button>
    </div>
    <div class="details">
      <header class="head">
        <div>
          ${g.brand ? `<p class="eyebrow">${esc(g.brand)}</p>` : ''}
          <h2 class="name">${esc(title)}</h2>
        </div>
        ${g.resaleValue != null ? `<div class="value"><p class="eyebrow">Value</p><strong>${money(g.resaleValue)}</strong></div>` : ''}
      </header>
      <div class="bars">
        ${bar('Set up', g.setup, SETUP)}
        ${bar('Playability', g.playability, PLAY)}
      </div>
      ${g.description ? `<p class="desc">${esc(g.description)}</p>` : ''}
      <button class="specs-toggle" aria-expanded="${specsOpen}">
        <span class="eyebrow">Specs &amp; notes</span>
        <svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>
      </button>
      <div class="specs">
        <div class="specs-inner">
          <dl class="stats">
            ${stat('Made in', g.country)}
            ${stat('Year', g.year)}
            ${stat('Pickups', g.pickups)}
            ${stat('Action', g.action, { unit: 'mm' })}
            ${stat('Serial', g.serial)}
          </dl>
          ${g.notes ? `<p class="notes"><span class="eyebrow">Notes</span>${esc(g.notes)}</p>` : ''}
          ${g.nextSteps ? `<p class="notes"><span class="eyebrow">Next steps</span>${esc(g.nextSteps)}</p>` : ''}
        </div>
      </div>
    </div>
  </article>`;
}

// Thin segmented rating bars, always shown (grey "Not rated" when the Notion field is empty).
// Scales run worst to best; the bar has one segment per option. "great" (top tier) glows.
const SETUP = { Poor: 'bad', 'Needs Improvement': 'ok', Good: 'good', Excellent: 'good great' };
const PLAY = { Uncomfortable: 'bad', Comfortable: 'good', Exceptional: 'good great' };
function bar(label, value, scale) {
  const options = Object.keys(scale);
  const level = options.indexOf(value) + 1; // 0 when empty or unknown
  const cls = scale[value] ?? 'unrated';
  const segs = options.map((_, i) => `<i class="${i < level ? 'on' : ''}"></i>`).join('');
  return `<div class="playbar ${cls}" role="img" aria-label="${label}: ${esc(value || 'not rated')}">
          <span class="eyebrow">${label}</span>
          <span class="segs" aria-hidden="true">${segs}</span>
          <span class="pv">${esc(value || 'Not rated')}</span>
        </div>`;
}

// Specs open/closed is shared by every card, so swiping keeps the same view.
let specsOpen = store.get('guitars:specs') === '1';
function setSpecs(open) {
  specsOpen = open;
  store.set('guitars:specs', open ? '1' : '0');
  track.classList.toggle('specs-open', open);
  track.querySelectorAll('.specs-toggle').forEach((b) => b.setAttribute('aria-expanded', open));
}

function renderPager() {
  if (guitars.length <= 1) return (pager.innerHTML = '');
  if (guitars.length > MAX_DOTS) {
    pager.innerHTML = `<span class="count">${current + 1} / ${guitars.length}</span>`;
    return;
  }
  pager.innerHTML = guitars
    .map((g, i) => `<button class="dot" data-i="${i}" aria-label="${esc(g.name || `Guitar ${i + 1}`)}" aria-current="${i === current}"></button>`)
    .join('');
}

function render() {
  if (!guitars.length) {
    track.innerHTML = '<div class="state"><p>No guitars in the collection yet.</p></div>';
    return;
  }
  // Looping: a copy of the last card sits before the first, and a copy of the first after
  // the last. Landing on a copy jumps silently to the real card (see settle()).
  const n = guitars.length;
  const cards = guitars.map(card);
  track.innerHTML = n > 1 ? card(guitars[n - 1], n) + cards.join('') + card(guitars[0], n) : cards.join('');
  track.classList.toggle('specs-open', specsOpen);
  track.querySelectorAll('img.photo').forEach((img) => {
    const show = () => img.classList.remove('loading');
    if (img.complete) return show();
    img.addEventListener('load', () => {
      show();
      img.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, easing: 'ease-out' });
    }, { once: true });
    img.addEventListener('error', show, { once: true });
  });

  current = 0; // always open on the top-rated guitar
  track.scrollLeft = slot(current) * track.clientWidth;
  renderPager();
  updateOffsets();
  fitNames();
}

// Keep each guitar name on one line: shrink it until it fits the header width.
function fitNames() {
  track.querySelectorAll('.name').forEach((el) => {
    el.style.fontSize = '';
    let size = parseFloat(getComputedStyle(el).fontSize);
    while (el.scrollWidth > el.clientWidth && size > 15) {
      size -= 1;
      el.style.fontSize = size + 'px';
    }
  });
}
document.fonts?.ready.then(() => fitNames()); // re-measure once Inter has loaded

function renderError() {
  track.innerHTML = `
    <div class="state">
      <p>Couldn't reach the collection.</p>
      <button id="retry">Try again</button>
    </div>`;
  document.getElementById('retry').onclick = load;
}

// ---------- Carousel motion ----------

const looping = () => guitars.length > 1;
const slot = (i) => (looping() ? i + 1 : i);          // real index -> DOM position
const real = (pos) => {                               // DOM position -> real index
  const n = guitars.length;
  return looping() ? (((pos - 1) % n) + n) % n : pos;
};

let ticking = false;
function updateOffsets() {
  ticking = false;
  const w = track.clientWidth || 1;
  const pos = track.scrollLeft / w;
  track.querySelectorAll('.card').forEach((el, i) => {
    const o = Math.max(-1, Math.min(1, i - pos));
    el.style.setProperty('--o', o.toFixed(3));
    el.style.setProperty('--ao', Math.abs(o).toFixed(3));
  });

  const idx = real(Math.round(pos));
  if (idx !== current && guitars[idx]) {
    current = idx;
    if (guitars.length > MAX_DOTS) {
      pager.querySelector('.count').textContent = `${current + 1} / ${guitars.length}`;
    } else {
      pager.querySelectorAll('.dot').forEach((d, i) => d.setAttribute('aria-current', i === current));
    }
  }
}

// Once scrolling stops on a copy card, jump to its real twin (identical, so the jump is invisible).
function settle() {
  if (!looping()) return;
  const w = track.clientWidth;
  const pos = Math.round(track.scrollLeft / w);
  if (pos === 0 || pos === guitars.length + 1) {
    track.scrollTo({ left: slot(real(pos)) * w, behavior: 'instant' });
    updateOffsets();
  }
}

let settleTimer;
track.addEventListener('scroll', () => {
  if (!ticking) { ticking = true; requestAnimationFrame(updateOffsets); }
  clearTimeout(settleTimer);
  settleTimer = setTimeout(settle, 120); // fallback for browsers without scrollend
}, { passive: true });
track.addEventListener('scrollend', () => { clearTimeout(settleTimer); settle(); });

window.addEventListener('resize', () => {
  track.scrollLeft = slot(current) * track.clientWidth;
  updateOffsets();
  fitNames();
});

const goTo = (i) => track.scrollTo({ left: slot(i) * track.clientWidth, behavior: 'smooth' });
// Step from the current position; stepping past either end lands on a copy and wraps.
const step = (d) => {
  const w = track.clientWidth;
  const max = looping() ? guitars.length + 1 : guitars.length - 1;
  const pos = Math.max(0, Math.min(max, Math.round(track.scrollLeft / w) + d));
  track.scrollTo({ left: pos * w, behavior: 'smooth' });
};

pager.addEventListener('click', (e) => {
  const dot = e.target.closest('.dot');
  if (dot) goTo(Number(dot.dataset.i));
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowRight') step(1);
  if (e.key === 'ArrowLeft') step(-1);
});

// ---------- Favorite (optimistic, serialized per guitar) ----------

const saving = new Map(); // id -> promise chain, so rapid taps land in order

function paintFav(id, on) {
  // Also updates the looping copy of this card, if any.
  track.querySelectorAll(`.card[data-id="${CSS.escape(id)}"] .fav`).forEach((b) => b.setAttribute('aria-pressed', on));
}

async function saveFavorite(id, favorite) {
  const res = await fetch('/api/favorite', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, favorite }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
}

track.addEventListener('click', (e) => {
  if (e.target.closest('.specs-toggle')) return setSpecs(!specsOpen);

  const btn = e.target.closest('.fav');
  if (!btn) return;
  const g = guitars.find((x) => x.id === btn.closest('.card').dataset.id);
  if (!g) return;

  const next = !g.favorite;
  g.favorite = next;
  paintFav(g.id, next);
  btn.classList.remove('pop');
  void btn.offsetWidth; // restart animation
  if (next) btn.classList.add('pop');
  navigator.vibrate?.(8);

  const chain = (saving.get(g.id) ?? Promise.resolve())
    .then(() => saveFavorite(g.id, next))
    .catch(() => {
      if (g.favorite === next) { // no newer tap has superseded this one
        g.favorite = !next;
        paintFav(g.id, !next);
        toast("Couldn't save to Notion");
      }
    });
  saving.set(g.id, chain);
});

let toastTimer;
function toast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2600);
}

// ---------- Boot ----------

async function load() {
  try {
    const res = await fetch('/api/guitars', { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    ({ guitars } = await res.json());
    render();
  } catch (err) {
    console.error(err);
    renderError();
  }
}

load();
