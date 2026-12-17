/**
 * TireRatioMatrix — Interactive Tire Geometry, Speedometer, Axle Ratio & SVG Blueprint Engine
 * Zero dependencies. Uses #hash state sharing (never query strings).
 */
(function () {
  'use strict';

  const RPM_CONST = 336.1352;
  const BINDER_KEY = 'trm_fitment_binder_v1';
  const THEME_KEY = 'trm_theme_pref';

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.from((root || document).querySelectorAll(sel)); }
  function round(n, d) { const f = Math.pow(10, d || 2); return Math.round(n * f) / f; }

  function showToast(msg) {
    let el = $('#trm-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'trm-toast';
      el.className = 'toast';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove('show'), 2400);
  }

  /* ------------------------------------------------------------------
   * 1. Theme Toggle
   * ------------------------------------------------------------------ */
  const metaScheme = $('meta[name="color-scheme"]');
  const themeBtn = $('#theme-toggle');

  function applyTheme(mode) {
    if (!metaScheme) return;
    if (mode === 'dark' || mode === 'light') {
      metaScheme.setAttribute('content', mode);
      try { localStorage.setItem(THEME_KEY, mode); } catch (_) {}
      if (themeBtn) themeBtn.textContent = mode === 'dark' ? '☀️ Light' : '🌙 Dark';
    }
  }

  (function initTheme() {
    let saved = null;
    try { saved = localStorage.getItem(THEME_KEY); } catch (_) {}
    if (saved === 'dark' || saved === 'light') {
      applyTheme(saved);
    } else if (themeBtn) {
      const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
      themeBtn.textContent = prefersDark ? '☀️ Light' : '🌙 Dark';
    }
    if (themeBtn) {
      themeBtn.addEventListener('click', function () {
        const cur = metaScheme ? metaScheme.getAttribute('content') : 'light dark';
        const isDark = cur === 'dark' || (cur === 'light dark' && window.matchMedia('(prefers-color-scheme: dark)').matches);
        applyTheme(isDark ? 'light' : 'dark');
      });
    }
  })();

  /* ------------------------------------------------------------------
   * 2. Lazy-Hydrated Quick-Jump Search (/assets/tires-jump.json)
   * ------------------------------------------------------------------ */
  const jumpInput = $('#quick-jump');
  const jumpList = $('#tire-pages-list');
  let jumpEntries = null;
  let jumpLoading = false;

  function loadJumpIndex() {
    if (jumpEntries || jumpLoading || !jumpList) return;
    jumpLoading = true;
    fetch('/assets/tires-jump.json')
      .then(r => r.json())
      .then(data => {
        jumpEntries = data;
        const frag = document.createDocumentFragment();
        data.forEach(item => {
          const opt = document.createElement('option');
          opt.value = item.label;
          frag.appendChild(opt);
        });
        jumpList.appendChild(frag);
      })
      .catch(() => { jumpLoading = false; });
  }

  if (jumpInput) {
    jumpInput.addEventListener('focus', loadJumpIndex, { once: true });
    jumpInput.addEventListener('pointerenter', loadJumpIndex, { once: true });
    jumpInput.addEventListener('change', function () {
      if (!jumpEntries) return;
      const val = jumpInput.value.trim().toLowerCase();
      const match = jumpEntries.find(e => e.label.toLowerCase() === val)
        || jumpEntries.find(e => e.label.toLowerCase().includes(val));
      if (match) window.location.href = match.url;
    });
  }

  /* ------------------------------------------------------------------
   * 3. Tire Parser & Interactive Dual Tire + Gear Ratio Calculator
   * ------------------------------------------------------------------ */
  function parseQuickCode(str) {
    if (!str) return null;
    const clean = str.trim().toUpperCase().replace(/^P|^LT|^ST/, '');
    let m = clean.match(/^(\d{3})\/(\d{2})R?(\d{2}(?:\.5)?)$/);
    if (m) {
      return { w: Number(m[1]), ar: Number(m[2]), rim: Number(m[3]) };
    }
    m = clean.match(/^(\d{2}(?:\.\d)?)X(\d{2}(?:\.\d{1,2})?)R?(\d{2})$/);
    if (m) {
      const dia = Number(m[1]);
      const wIn = Number(m[2]);
      const rim = Number(m[3]);
      const w = Math.round(wIn * 25.4);
      const sw = (dia - rim) / 2;
      const ar = Math.max(25, Math.min(95, Math.round((sw / wIn) * 100)));
      return { w, ar, rim, exactDia: dia, exactWidthIn: wIn };
    }
    return null;
  }

  function calcTire(w, ar, rim) {
    const widthIn = w / 25.4;
    const sidewallIn = (w * (ar / 100)) / 25.4;
    const diaIn = rim + 2 * sidewallIn;
    const circIn = Math.PI * diaIn;
    const revs = 63360 / circIn;
    return {
      code: `${w}/${ar}R${rim}`,
      w, ar, rim,
      widthIn: round(widthIn, 2),
      sidewallIn: round(sidewallIn, 2),
      diaIn: round(diaIn, 2),
      circIn: round(circIn, 2),
      revs: round(revs, 1)
    };
  }

  function renderSvgBlueprint(svgEl, oem, next) {
    if (!svgEl) return;
    const maxDia = Math.max(oem.diaIn, next.diaIn, 36);
    const scale = 195 / maxDia; // pixels per inch
    const groundY = 236;

    const r1 = (oem.diaIn * scale) / 2;
    const rim1 = (oem.rim * scale) / 2;
    const cx1 = 175;
    const cy1 = groundY - r1;

    const r2 = (next.diaIn * scale) / 2;
    const rim2 = (next.rim * scale) / 2;
    const cx2 = 465;
    const cy2 = groundY - r2;

    const clearanceDelta = round((next.diaIn - oem.diaIn) / 2, 2);
    const deltaSign = clearanceDelta >= 0 ? '+' : '';

    function lugDots(cx, cy, rr) {
      let out = '';
      const br = Math.max(8, rr * 0.34);
      for (let i = 0; i < 6; i++) {
        const ang = (i * Math.PI) / 3;
        out += `<circle cx="${round(cx + br * Math.cos(ang), 1)}" cy="${round(cy + br * Math.sin(ang), 1)}" r="2.3" fill="#94a3b8"/>`;
      }
      return out;
    }

    svgEl.innerHTML = `
      <defs>
        <pattern id="grid-bp" width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#1e293b" stroke-width="1"/>
        </pattern>
      </defs>
      <rect width="640" height="275" rx="8" fill="#0b1120"/>
      <rect width="640" height="275" rx="8" fill="url(#grid-bp)"/>

      <!-- Ground Plane -->
      <line x1="20" y1="${groundY}" x2="620" y2="${groundY}" stroke="#64748b" stroke-width="2"/>
      <text x="320" y="${groundY + 18}" text-anchor="middle" fill="#94a3b8" font-family="ui-monospace,monospace" font-size="11">ROAD CONTACT PLANE — CLEARANCE DELTA ${deltaSign}${clearanceDelta}"</text>

      <!-- Axle Centerlines -->
      <line x1="60" y1="${round(cy1, 1)}" x2="580" y2="${round(cy1, 1)}" stroke="#3b82f6" stroke-width="1" stroke-dasharray="4 4" opacity="0.65"/>
      <line x1="340" y1="${round(cy2, 1)}" x2="580" y2="${round(cy2, 1)}" stroke="#fb923c" stroke-width="1" stroke-dasharray="4 4" opacity="0.8"/>

      <!-- Tire A (OEM) -->
      <circle cx="${cx1}" cy="${round(cy1, 1)}" r="${round(r1, 1)}" fill="#1e293b" stroke="#3b82f6" stroke-width="4"/>
      <circle cx="${cx1}" cy="${round(cy1, 1)}" r="${round(r1 - 6, 1)}" fill="none" stroke="#334155" stroke-width="2" stroke-dasharray="6 4"/>
      <circle cx="${cx1}" cy="${round(cy1, 1)}" r="${round(rim1, 1)}" fill="#0f172a" stroke="#93c5fd" stroke-width="3"/>
      <circle cx="${cx1}" cy="${round(cy1, 1)}" r="7" fill="#3b82f6"/>
      ${lugDots(cx1, cy1, rim1)}
      <text x="${cx1}" y="22" text-anchor="middle" fill="#93c5fd" font-family="ui-monospace,monospace" font-size="12" font-weight="700">OEM TIRE A: ${oem.code}</text>
      <text x="${cx1}" y="${round(cy1 - r1 - 8, 1)}" text-anchor="middle" fill="#f8fafc" font-family="ui-monospace,monospace" font-size="11">Ø ${oem.diaIn}" | SW ${oem.sidewallIn}" | ${oem.rim}" RIM</text>

      <!-- Tire B (Upgrade) + OEM Ghost Overlay -->
      <circle cx="${cx2}" cy="${round(cy2, 1)}" r="${round(r2, 1)}" fill="#1e293b" stroke="#fb923c" stroke-width="4"/>
      <circle cx="${cx2}" cy="${round(cy2, 1)}" r="${round(r2 - 6, 1)}" fill="none" stroke="#475569" stroke-width="2" stroke-dasharray="6 4"/>
      <circle cx="${cx2}" cy="${round(cy2, 1)}" r="${round(r1, 1)}" fill="none" stroke="#3b82f6" stroke-width="1.6" stroke-dasharray="5 5" opacity="0.85"/>
      <circle cx="${cx2}" cy="${round(cy2, 1)}" r="${round(rim2, 1)}" fill="#0f172a" stroke="#fdba74" stroke-width="3"/>
      <circle cx="${cx2}" cy="${round(cy2, 1)}" r="7" fill="#fb923c"/>
      ${lugDots(cx2, cy2, rim2)}
      <text x="${cx2}" y="22" text-anchor="middle" fill="#fdba74" font-family="ui-monospace,monospace" font-size="12" font-weight="700">NEW TIRE B: ${next.code}</text>
      <text x="${cx2}" y="${round(cy2 - r2 - 8, 1)}" text-anchor="middle" fill="#f8fafc" font-family="ui-monospace,monospace" font-size="11">Ø ${next.diaIn}" | SW ${next.sidewallIn}" | ${next.rim}" RIM</text>

      <!-- Center Legend -->
      <text x="320" y="132" text-anchor="middle" fill="#94a3b8" font-family="ui-monospace,monospace" font-size="10">DASHED BLUE = OEM</text>
      <text x="320" y="146" text-anchor="middle" fill="#fb923c" font-family="ui-monospace,monospace" font-size="11" font-weight="700">${next.diaIn >= oem.diaIn ? '+' : ''}${round(next.diaIn - oem.diaIn, 2)}" DIA</text>
    `;
  }

  const calcWidget = $('#tire-calc-widget');
  let latestCalcState = null;

  function initCalculator() {
    if (!calcWidget) return;

    const elOemW = $('#calc-oem-w');
    const elOemAr = $('#calc-oem-ar');
    const elOemRim = $('#calc-oem-rim');
    const elNewW = $('#calc-new-w');
    const elNewAr = $('#calc-new-ar');
    const elNewRim = $('#calc-new-rim');
    const elAxle = $('#calc-axle');
    const elOd = $('#calc-od');
    const elPresetOem = $('#calc-oem-preset');
    const elPresetNew = $('#calc-new-preset');
    const svgEl = $('#tire-svg-blueprint');

    // Apply #hash state if present
    if (window.location.hash && window.location.hash.length > 2) {
      const pairs = window.location.hash.slice(1).split('&');
      const map = {};
      pairs.forEach(p => {
        const kv = p.split('=');
        if (kv.length === 2) map[decodeURIComponent(kv[0])] = decodeURIComponent(kv[1]);
      });
      if (map.oem) {
        const parts = map.oem.split('-').map(Number);
        if (parts.length === 3 && parts.every(n => n > 0)) {
          elOemW.value = parts[0]; elOemAr.value = parts[1]; elOemRim.value = parts[2];
        }
      }
      if (map.new) {
        const parts = map.new.split('-').map(Number);
        if (parts.length === 3 && parts.every(n => n > 0)) {
          elNewW.value = parts[0]; elNewAr.value = parts[1]; elNewRim.value = parts[2];
        }
      }
      if (map.axle && elAxle) elAxle.value = map.axle;
      if (map.od && elOd) elOd.value = map.od;
    }

    function compute() {
      const oem = calcTire(Number(elOemW.value) || 265, Number(elOemAr.value) || 70, Number(elOemRim.value) || 17);
      const next = calcTire(Number(elNewW.value) || 285, Number(elNewAr.value) || 70, Number(elNewRim.value) || 17);
      const axle = Number(elAxle ? elAxle.value : 3.73) || 3.73;
      const od = Number(elOd ? elOd.value : 0.67) || 0.67;

      const diaDiff = round(next.diaIn - oem.diaIn, 2);
      const diaPct = round(((next.diaIn / oem.diaIn) - 1) * 100, 2);
      const clearGain = round(diaDiff / 2, 2);
      const actual60 = round(60 * (next.diaIn / oem.diaIn), 1);
      const actual70 = round(70 * (next.diaIn / oem.diaIn), 1);
      const effAxle = round(axle * (oem.diaIn / next.diaIn), 2);
      const regearAxle = round(axle * (next.diaIn / oem.diaIn), 2);
      const oemRpm70 = Math.round((70 * axle * od * RPM_CONST) / oem.diaIn);
      const newRpm70 = Math.round((70 * axle * od * RPM_CONST) / next.diaIn);

      const setTxt = (id, v) => { const n = $(id); if (n) n.textContent = v; };
      setTxt('#out-dia-oem', `${oem.diaIn}"`);
      setTxt('#out-dia-new', `${next.diaIn}"`);
      setTxt('#out-dia-diff', `${diaDiff >= 0 ? '+' : ''}${diaDiff}" (${diaPct >= 0 ? '+' : ''}${diaPct}%)`);
      setTxt('#out-clearance', `${clearGain >= 0 ? '+' : ''}${clearGain}"`);
      setTxt('#out-speedo-60', `${actual60} MPH`);
      setTxt('#out-speedo-70', `${actual70} MPH`);
      setTxt('#out-eff-axle', `${effAxle}:1 (from ${axle}:1)`);
      setTxt('#out-regear', `${regearAxle}:1 target`);
      setTxt('#out-rpm-70', `${newRpm70} (OEM ${oemRpm70})`);
      setTxt('#out-revs-mile', `${next.revs} / mi (OEM ${oem.revs})`);

      const warnEl = $('#out-calc-verdict');
      if (warnEl) {
        if (Math.abs(diaPct) > 3.0) {
          warnEl.className = 'callout callout-warn';
          warnEl.textContent = `Speedometer & Shift-Point Alert: Diameter change is ${diaPct >= 0 ? '+' : ''}${diaPct}% (exceeds ±3.0% threshold). Effective axle ratio shifts to ${effAxle}:1; consider recalibrating PCM/BCM and stepping up toward ${regearAxle}:1 gears if towing.`;
        } else {
          warnEl.className = 'callout callout-ok';
          warnEl.textContent = `Within ±3.0% OEM Tolerance (${diaPct >= 0 ? '+' : ''}${diaPct}%): Safe for stock ABS/traction calibration. Effective axle ratio is ${effAxle}:1 and 70 MPH highway cruise sits at ${newRpm70} engine revs/min.`;
        }
      }

      renderSvgBlueprint(svgEl, oem, next);

      latestCalcState = {
        oemCode: oem.code,
        newCode: next.code,
        axle,
        od,
        diaDiff,
        diaPct,
        actual70,
        effAxle,
        newRpm70,
        hash: `#oem=${oem.w}-${oem.ar}-${oem.rim}&new=${next.w}-${next.ar}-${next.rim}&axle=${axle}&od=${od}`
      };
    }

    [elOemW, elOemAr, elOemRim, elNewW, elNewAr, elNewRim, elAxle, elOd].forEach(el => {
      if (el) el.addEventListener('input', compute);
      if (el) el.addEventListener('change', compute);
    });

    if (elPresetOem) {
      elPresetOem.addEventListener('change', function () {
        const parsed = parseQuickCode(elPresetOem.value);
        if (parsed) {
          elOemW.value = parsed.w; elOemAr.value = parsed.ar; elOemRim.value = parsed.rim;
          compute();
        }
      });
    }
    if (elPresetNew) {
      elPresetNew.addEventListener('change', function () {
        const parsed = parseQuickCode(elPresetNew.value);
        if (parsed) {
          elNewW.value = parsed.w; elNewAr.value = parsed.ar; elNewRim.value = parsed.rim;
          compute();
        }
      });
    }

    compute();
  }
  initCalculator();

  /* ------------------------------------------------------------------
   * 4. #Hash Shareable Link & Print Button
   * ------------------------------------------------------------------ */
  const shareBtn = $('#btn-share-hash');
  if (shareBtn) {
    shareBtn.addEventListener('click', function () {
      if (latestCalcState && latestCalcState.hash) {
        window.location.hash = latestCalcState.hash;
      }
      const url = window.location.href;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(() => showToast('Shareable #hash spec link copied!'));
      } else {
        showToast('Updated URL #hash for sharing!');
      }
    });
  }

  const printBtn = $('#btn-print-spec');
  if (printBtn) {
    printBtn.addEventListener('click', function () { window.print(); });
  }

  /* ------------------------------------------------------------------
   * 5. Sortable Data Tables
   * ------------------------------------------------------------------ */
  $$('table').forEach(table => {
    const headers = $$('th[data-sort]', table);
    headers.forEach((th, colIdx) => {
      let asc = true;
      th.addEventListener('click', () => {
        const tbody = $('tbody', table);
        if (!tbody) return;
        const idx = Array.from(th.parentNode.children).indexOf(th);
        const rows = Array.from(tbody.querySelectorAll('tr'));
        const type = th.getAttribute('data-sort');
        rows.sort((a, b) => {
          const av = (a.children[idx] ? a.children[idx].textContent : '').trim();
          const bv = (b.children[idx] ? b.children[idx].textContent : '').trim();
          if (type === 'num') {
            const an = parseFloat(av.replace(/[^0-9.\-]/g, '')) || 0;
            const bn = parseFloat(bv.replace(/[^0-9.\-]/g, '')) || 0;
            return asc ? an - bn : bn - an;
          }
          return asc ? av.localeCompare(bv) : bv.localeCompare(av);
        });
        asc = !asc;
        rows.forEach(r => tbody.appendChild(r));
      });
    });
  });

  /* ------------------------------------------------------------------
   * 6. Saved Tire Fitment Binder Drawer (localStorage)
   * ------------------------------------------------------------------ */
  const drawer = $('#binder-drawer');
  const backdrop = $('#binder-backdrop');
  const openBinderBtn = $('#btn-open-binder');
  const closeBinderBtn = $('#btn-close-binder');
  const saveBinderBtn = $('#btn-save-binder');
  const clearBinderBtn = $('#btn-clear-binder');
  const binderList = $('#binder-items');
  const binderCount = $('#binder-count');

  function getBinder() {
    try { return JSON.parse(localStorage.getItem(BINDER_KEY) || '[]'); } catch (_) { return []; }
  }
  function setBinder(items) {
    try { localStorage.setItem(BINDER_KEY, JSON.stringify(items)); } catch (_) {}
    renderBinder();
  }

  function renderBinder() {
    const items = getBinder();
    if (binderCount) binderCount.textContent = String(items.length);
    if (!binderList) return;
    if (!items.length) {
      binderList.innerHTML = '<p style="color:var(--text-muted);font-size:0.86rem">No tire fitment specs saved yet. Click <strong>Save to Fitment Binder</strong> on any tire comparison, truck fitment, trailer tire, or gear ratio page.</p>';
      return;
    }
    binderList.innerHTML = items.map((item, i) => `
      <div class="binder-item">
        <div>
          <a href="${item.url}">${item.title}</a>
          <div class="meta">${item.summary}</div>
        </div>
        <button type="button" class="btn" data-remove-idx="${i}" style="padding:4px 8px;font-size:0.75rem" aria-label="Remove saved fitment">✕</button>
      </div>
    `).join('');
    $$('[data-remove-idx]', binderList).forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.getAttribute('data-remove-idx'));
        const next = getBinder();
        next.splice(idx, 1);
        setBinder(next);
      });
    });
  }

  function toggleDrawer(open) {
    if (!drawer || !backdrop) return;
    drawer.classList.toggle('open', open);
    backdrop.classList.toggle('open', open);
    drawer.setAttribute('aria-hidden', open ? 'false' : 'true');
  }

  if (openBinderBtn) openBinderBtn.addEventListener('click', () => toggleDrawer(true));
  if (closeBinderBtn) closeBinderBtn.addEventListener('click', () => toggleDrawer(false));
  if (backdrop) backdrop.addEventListener('click', () => toggleDrawer(false));
  if (clearBinderBtn) clearBinderBtn.addEventListener('click', () => { setBinder([]); showToast('Fitment binder cleared'); });

  if (saveBinderBtn) {
    saveBinderBtn.addEventListener('click', () => {
      const h1 = $('h1');
      const title = (h1 ? h1.textContent : document.title).trim();
      const summary = latestCalcState
        ? `${latestCalcState.oemCode} → ${latestCalcState.newCode} | Eff ${latestCalcState.effAxle}:1 | 70 MPH ${latestCalcState.actual70}`
        : (saveBinderBtn.getAttribute('data-summary') || 'Saved Tire & Gear Spec');
      const url = window.location.pathname + (latestCalcState ? latestCalcState.hash : '');
      const items = getBinder().filter(x => x.url !== url);
      items.unshift({ title, summary, url, savedAt: new Date().toISOString().slice(0, 10) });
      setBinder(items.slice(0, 30));
      showToast('Saved to Tire Fitment Binder!');
    });
  }

  renderBinder();
})();
