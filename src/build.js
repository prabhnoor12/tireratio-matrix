/**
 * TireRatioMatrix — 301-Page Static Site Generator (Cloudflare Workers / Pages Ready)
 * Compiles 1 homepage + 120 comparisons + 80 trucks + 56 trailer tires + 40 gear ratios + 4 compliance = 301 pages (+ 404.html).
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.join(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'data');
const SRC_DIR = path.join(ROOT, 'src');
const DIST_DIR = path.join(ROOT, 'dist');

const SITE_NAME = 'TireRatioMatrix';
const SITE_URL = 'https://tireratiomatrix.com';
const TODAY = '2026-12-17';

const comparisons = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'comparisons.json'), 'utf8'));
const trucks = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'trucks.json'), 'utf8'));
const trailerTires = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'trailer_tires.json'), 'utf8'));
const gearRatios = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'gear_ratios.json'), 'utf8'));

if (fs.existsSync(DIST_DIR)) fs.rmSync(DIST_DIR, { recursive: true, force: true });
fs.mkdirSync(path.join(DIST_DIR, 'assets'), { recursive: true });

const cssRaw = fs.readFileSync(path.join(SRC_DIR, 'styles.css'), 'utf8');
const jsRaw = fs.readFileSync(path.join(SRC_DIR, 'app.js'), 'utf8');
const cssHash = crypto.createHash('md5').update(cssRaw).digest('hex').slice(0, 8);
const jsHash = crypto.createHash('md5').update(jsRaw).digest('hex').slice(0, 8);

const CSS_PATH = `/assets/styles.${cssHash}.css`;
const JS_PATH = `/assets/app.${jsHash}.js`;
fs.writeFileSync(path.join(DIST_DIR, `assets/styles.${cssHash}.css`), cssRaw);
fs.writeFileSync(path.join(DIST_DIR, `assets/app.${jsHash}.js`), jsRaw);

// Externalized lazy-hydrated quick-jump JSON (empty <datalist> in HTML)
const allJumpEntries = [
  ...comparisons.map(c => ({ label: `${c.oemCode} vs ${c.newCode} Tire Comparison`, url: `/compare/${c.slug}/` })),
  ...trucks.map(t => ({ label: `${t.name} Max Tire Fitment`, url: `/trucks/${t.slug}/` })),
  ...trailerTires.map(tr => ({ label: `${tr.shortLabel} (${tr.singleLbs} lb / ${tr.maxPsi} PSI)`, url: `/trailer-tires/${tr.slug}/` })),
  ...gearRatios.map(g => ({ label: `${g.diaIn}" Tires with ${g.ratioStr} Axle Gears`, url: `/gear-ratio/${g.slug}/` }))
];
fs.writeFileSync(path.join(DIST_DIR, 'assets/tires-jump.json'), JSON.stringify(allJumpEntries));

function escapeHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
function escapeAttr(s) {
  return escapeHtml(s).replace(/"/g, '&quot;');
}

const sitemapUrls = [];
const seenTitles = new Set();
const seenDescs = new Set();
const seenH1s = new Set();
let builtIndexableCount = 0;

function writePage(relPath, html) {
  const full = path.join(DIST_DIR, relPath);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, html);
}

function buildDatasetNode(name, description, canonicalUrl, keywords) {
  return {
    '@type': 'Dataset',
    name,
    description,
    url: canonicalUrl,
    creator: {
      '@type': 'Organization',
      name: SITE_NAME,
      url: `${SITE_URL}/`
    },
    license: 'https://creativecommons.org/licenses/by/4.0/',
    isAccessibleForFree: true,
    dateModified: TODAY,
    keywords
  };
}

function buildWebAppNode(name, description, canonicalUrl) {
  return {
    '@type': 'WebApplication',
    name,
    description,
    url: canonicalUrl,
    applicationCategory: 'UtilitiesApplication',
    operatingSystem: 'Any',
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD'
    }
  };
}

function buildBreadcrumbNode(breadcrumbs) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: breadcrumbs.map((b, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: b.name,
      item: `${SITE_URL}${b.url}`
    }))
  };
}

function buildFaqNode(faqs) {
  return {
    '@type': 'FAQPage',
    mainEntity: faqs.map(f => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: {
        '@type': 'Answer',
        text: f.a
      }
    }))
  };
}

function renderFaqSection(faqs) {
  return `
    <section class="card deferred-section" aria-label="Frequently Asked Questions">
      <h2>Frequently Asked Engineering Questions</h2>
      <div class="faq-list">
        ${faqs.map(f => `
          <details class="faq-item" open>
            <summary>${escapeHtml(f.q)}</summary>
            <p>${escapeHtml(f.a)}</p>
          </details>
        `).join('')}
      </div>
    </section>
  `;
}

function renderCalculatorWidget({ oemW, oemAr, oemRim, newW, newAr, newRim, axle = 3.73, od = 0.67, saveSummary = '' }) {
  const presets = [
    '245/75R16', '265/70R16', '265/75R16', '285/75R16', '255/85R16',
    '245/75R17', '265/70R17', '275/70R17', '285/70R17', '285/75R17', '295/70R17', '315/70R17',
    '265/65R18', '275/65R18', '275/70R18', '285/70R18', '285/75R18', '295/70R18',
    '275/55R20', '275/60R20', '275/65R20', '285/60R20', '285/65R20', '295/60R20', '295/65R20',
    '31x10.50R15', '33x12.50R17', '35x12.50R17', '35x12.50R18', '35x12.50R20', '37x12.50R17', '37x12.50R20'
  ];
  const presetOpts = `<option value="">Quick preset...</option>` + presets.map(p => `<option value="${p}">${p}</option>`).join('');

  return `
    <section id="tire-calc-widget" class="card" aria-label="Interactive Tire Size, Speedometer and Axle Gear Ratio Calculator">
      <h2>Interactive Tire Size, Speedometer &amp; Effective Gear Ratio Calculator</h2>
      <div class="svg-stage">
        <svg id="tire-svg-blueprint" viewBox="0 0 640 275" width="640" height="275" role="img" aria-label="Live side-by-side tire outer diameter, wheel rim, and ground clearance blueprint"></svg>
        <div class="svg-caption">Live Side-by-Side Scale Vector Blueprint — Blue = OEM Tire A • Amber = Upgrade Tire B • Dashed Blue Ring = OEM Overlay</div>
      </div>

      <div class="calc-grid">
        <div class="calc-pane">
          <h3>Tire A — Factory / Baseline</h3>
          <div class="form-field" style="margin-bottom:8px">
            <label for="calc-oem-preset">Load Common Tire Preset</label>
            <select id="calc-oem-preset">${presetOpts}</select>
          </div>
          <div class="form-row">
            <div class="form-field">
              <label for="calc-oem-w">Width (mm)</label>
              <input id="calc-oem-w" type="number" min="155" max="405" step="5" value="${oemW}">
            </div>
            <div class="form-field">
              <label for="calc-oem-ar">Aspect (%)</label>
              <input id="calc-oem-ar" type="number" min="25" max="95" step="5" value="${oemAr}">
            </div>
            <div class="form-field">
              <label for="calc-oem-rim">Rim (in)</label>
              <input id="calc-oem-rim" type="number" min="13" max="26" step="0.5" value="${oemRim}">
            </div>
          </div>
        </div>

        <div class="calc-pane pane-new">
          <h3>Tire B — New / Upgrade</h3>
          <div class="form-field" style="margin-bottom:8px">
            <label for="calc-new-preset">Load Common Tire Preset</label>
            <select id="calc-new-preset">${presetOpts}</select>
          </div>
          <div class="form-row">
            <div class="form-field">
              <label for="calc-new-w">Width (mm)</label>
              <input id="calc-new-w" type="number" min="155" max="405" step="5" value="${newW}">
            </div>
            <div class="form-field">
              <label for="calc-new-ar">Aspect (%)</label>
              <input id="calc-new-ar" type="number" min="25" max="95" step="5" value="${newAr}">
            </div>
            <div class="form-field">
              <label for="calc-new-rim">Rim (in)</label>
              <input id="calc-new-rim" type="number" min="13" max="26" step="0.5" value="${newRim}">
            </div>
          </div>
        </div>
      </div>

      <div class="drivetrain-bar">
        <div class="form-field">
          <label for="calc-axle">Factory Axle Gear Ratio</label>
          <select id="calc-axle">
            ${[3.08, 3.21, 3.31, 3.42, 3.55, 3.73, 3.92, 4.10, 4.30, 4.56, 4.88].map(r =>
              `<option value="${r.toFixed(2)}"${Math.abs(r - axle) < 0.05 ? ' selected' : ''}>${r.toFixed(2)}:1 Axle</option>`
            ).join('')}
          </select>
        </div>
        <div class="form-field">
          <label for="calc-od">Transmission Top Gear</label>
          <select id="calc-od">
            <option value="1.00"${od === 1.00 ? ' selected' : ''}>1.00:1 (Direct / Tow Lockout)</option>
            <option value="0.69"${od === 0.69 ? ' selected' : ''}>0.69:1 (6-Speed Auto OD)</option>
            <option value="0.67"${od === 0.67 ? ' selected' : ''}>0.67:1 (8-Speed Auto OD)</option>
            <option value="0.636"${od === 0.636 ? ' selected' : ''}>0.636:1 (10-Speed Auto OD)</option>
          </select>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card kpi-brand"><span class="kpi-label">OEM vs New Diameter</span><span class="kpi-value"><span id="out-dia-oem">--</span> → <span id="out-dia-new">--</span></span><span class="kpi-sub" id="out-dia-diff">--</span></div>
        <div class="kpi-card kpi-accent"><span class="kpi-label">Actual Speed at 70 MPH</span><span class="kpi-value" id="out-speedo-70">--</span><span class="kpi-sub">At 60 MPH: <span id="out-speedo-60">--</span></span></div>
        <div class="kpi-card"><span class="kpi-label">Effective Axle Ratio</span><span class="kpi-value" id="out-eff-axle">--</span><span class="kpi-sub">Restore torque: <span id="out-regear">--</span></span></div>
        <div class="kpi-card"><span class="kpi-label">70 MPH Engine Speed</span><span class="kpi-value" id="out-rpm-70">--</span><span class="kpi-sub">Revs/mi: <span id="out-revs-mile">--</span></span></div>
        <div class="kpi-card"><span class="kpi-label">Ground Clearance Gain</span><span class="kpi-value" id="out-clearance">--</span><span class="kpi-sub">Axle centerline lift</span></div>
      </div>

      <div id="out-calc-verdict" class="callout callout-info">Adjust any tire width, aspect ratio, rim size, or axle gear ratio above to recalculate in real time.</div>

      <div class="action-bar">
        <button id="btn-save-binder" class="btn btn-primary" type="button" data-summary="${escapeAttr(saveSummary)}">📌 Save to Fitment Binder</button>
        <button id="btn-share-hash" class="btn btn-accent" type="button">🔗 Copy #Hash Share Link</button>
        <button id="btn-print-spec" class="btn" type="button">🖨️ Print Spec Sheet</button>
      </div>
    </section>
  `;
}

function renderLayout({ title, description, h1, canonicalPath, breadcrumbs, jsonLdGraph, mainHtml, sidebarLinks, noindex = false }) {
  if (!noindex) {
    if (seenTitles.has(title)) throw new Error(`Duplicate <title>: ${title}`);
    if (seenDescs.has(description)) throw new Error(`Duplicate <meta description>: ${description}`);
    if (seenH1s.has(h1)) throw new Error(`Duplicate <h1>: ${h1}`);
    seenTitles.add(title);
    seenDescs.add(description);
    seenH1s.add(h1);
    sitemapUrls.push(`${SITE_URL}${canonicalPath}`);
    builtIndexableCount++;
  }

  const canonicalUrl = `${SITE_URL}${canonicalPath}`;
  const schemaScript = JSON.stringify({ '@context': 'https://schema.org', '@graph': jsonLdGraph });
  const bcHtml = breadcrumbs.map((b, i) =>
    i < breadcrumbs.length - 1
      ? `<a href="${b.url}">${escapeHtml(b.name)}</a><span>/</span>`
      : `<span>${escapeHtml(b.name)}</span>`
  ).join('');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light dark">
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeAttr(description)}">
  <meta name="application-name" content="${SITE_NAME}">
  <meta property="og:site_name" content="${SITE_NAME}">
  <meta property="og:title" content="${escapeAttr(title)}">
  <meta property="og:description" content="${escapeAttr(description)}">
  <meta property="og:url" content="${canonicalUrl}">
  <meta property="og:type" content="website">
  <meta property="article:modified_time" content="${TODAY}">${noindex ? '\n  <meta name="robots" content="noindex">' : ''}
  <link rel="icon" type="image/svg+xml" href="/favicon.svg">
  <link rel="manifest" href="/manifest.json">
  <link rel="canonical" href="${canonicalUrl}">
  <link rel="expect" href="#hero-panel" blocking="render">
  <link rel="stylesheet" href="${CSS_PATH}">
  <script type="application/ld+json">${schemaScript}</script>
  <script type="speculationrules">
    {"prefetch":[{"where":{"href_matches":"/*"},"eagerness":"moderate"}]}
  </script>
</head>
<body>
  <header class="site-header">
    <div class="container header-inner">
      <a class="brand" href="/">
        <span class="brand-badge">Ø/GR</span>
        <span>${SITE_NAME}</span>
      </a>
      <nav class="nav-links" aria-label="Primary Navigation">
        <a href="/#comparisons">Tire Comparisons</a>
        <a href="/#trucks">Truck Fitment</a>
        <a href="/#trailer-tires">Trailer Tires</a>
        <a href="/#gear-ratios">Gear Ratios</a>
      </nav>
      <search class="search-bar">
        <input id="quick-jump" type="search" list="tire-pages-list" placeholder="Jump to 285/70R17, F-150, ST235/80R16, 4.10..." aria-label="Search tire comparisons, truck fitment, trailer tires, and gear ratios">
        <datalist id="tire-pages-list"></datalist>
      </search>
      <div class="header-actions">
        <button id="btn-open-binder" class="binder-btn" type="button" aria-label="Open saved tire fitment binder">📌 Binder (<span id="binder-count">0</span>)</button>
        <button id="theme-toggle" class="theme-btn" type="button" aria-label="Toggle dark or light color theme">🌙 Dark</button>
      </div>
    </div>
  </header>

  <div class="container">
    <div class="ad-slot ad-leaderboard" data-ad-slot="top-leaderboard" aria-hidden="true"></div>

    <div class="layout-grid">
      <main>
        <nav class="breadcrumb" aria-label="Breadcrumb">${bcHtml}</nav>
        <div id="hero-panel">
          <h1>${escapeHtml(h1)}</h1>
          <div class="eeat-stamp">
            <span>✓ <strong>TRA Tire Geometry &amp; Axle Drivetrain Verified</strong></span>
            <span>•</span>
            <time datetime="${TODAY}">Updated Dec 2026</time>
            <span>•</span>
            <a href="/about/">Engineering Methodology →</a>
          </div>
        </div>
        ${mainHtml}
        <section class="sister-widget deferred-section" aria-label="Sister Engineering Calculators">
          <h3 style="margin:0;font-size:0.98rem">🔗 Complete Your Build — Sister Engineering Calculators</h3>
          <div class="sister-grid">
            <a class="sister-card" href="https://townmatrix.com" rel="noopener"><strong>📍 TownMatrix.com</strong>Compare county property taxes, cost-of-living indexes, and relocation telemetry across US towns →</a>
            <a class="sister-card" href="https://wattsurgematrix.com" rel="noopener"><strong>🔋 WattSurgeMatrix.com</strong>Powering a shop air compressor, welder, or RV trailer AC off-grid? Check generator surge watts →</a>
            <a class="sister-card" href="https://slabyardmatrix.com" rel="noopener"><strong>🧱 SlabYardMatrix.com</strong>Pouring a garage shop floor, RV parking pad, or driveway apron? Calculate exact concrete yards &amp; gravel →</a>
            <a class="sister-card" href="https://wiresizematrix.com" rel="noopener"><strong>⚡ WireSizeMatrix.com</strong>Wiring a detached workshop, 50A RV shore pedestal, or EV truck charger? Size exact NEC wire gauge →</a>
          </div>
        </section>
      </main>

      <aside class="sidebar-col">
        <div class="ad-slot ad-sidebar" data-ad-slot="sidebar-skyscraper" aria-hidden="true"></div>
        <div class="card">
          <h3 style="margin-top:0;font-size:0.98rem">High-Intent Fitment Shortcuts</h3>
          <div class="sidebar-list">
            ${(sidebarLinks || []).map(l => `<a class="link-chip" href="${l.url}">${escapeHtml(l.label)}${l.sub ? `<small>${escapeHtml(l.sub)}</small>` : ''}</a>`).join('')}
          </div>
        </div>
      </aside>
    </div>
  </div>

  <footer class="site-footer">
    <div class="container">
      <div class="footer-links">
        <a href="/">Home</a>
        <a href="/about/">Engineering Methodology</a>
        <a href="/privacy-policy/">Privacy Policy</a>
        <a href="/terms/">Terms of Use</a>
        <a href="/contact/">Contact</a>
        <a href="/sitemap.xml">XML Sitemap</a>
      </div>
      <p>&copy; 2026 ${SITE_NAME}. Tire outer diameter, circumference, revolutions per mile (63,360 / πD), speedometer drift, and axle gearing calculations follow Tire and Rim Association (TRA) nominal geometry standards. Always inspect physical UCA, crash-bar, and fender clearance at full lock and suspension compression before driving.</p>
    </div>
  </footer>

  <div id="binder-backdrop" class="binder-backdrop"></div>
  <aside id="binder-drawer" class="binder-drawer" aria-hidden="true" aria-label="Saved Tire Fitment Binder">
    <div class="binder-header">
      <h3 style="margin:0">📌 Saved Tire Fitment Binder</h3>
      <button id="btn-close-binder" class="btn" type="button" style="padding:5px 10px">✕ Close</button>
    </div>
    <div id="binder-items" class="binder-items"></div>
    <div style="margin-top:12px;border-top:1px solid var(--border);padding-top:10px;display:flex;gap:8px">
      <button id="btn-clear-binder" class="btn" type="button" style="flex:1;justify-content:center">Clear All</button>
    </div>
  </aside>

  <script src="${JS_PATH}" defer></script>
</body>
</html>`;
}

const DEFAULT_SIDEBAR = [
  { label: '265/70R17 vs 285/70R17', sub: '+1.10" Dia • +3.5% Speedo', url: '/compare/265-70r17-vs-285-70r17/' },
  { label: '275/65R18 vs 295/70R18', sub: '+2.18" Dia • Leveled King', url: '/compare/275-65r18-vs-295-70r18/' },
  { label: '275/60R20 vs 35x12.50R20', sub: '+2.01" Dia • 4" Lift Spec', url: '/compare/275-60r20-vs-35x12-50r20/' },
  { label: 'Ford F-150 (2021–2026) 4WD', sub: 'Max Stock, Leveled & Lifted', url: '/trucks/ford-f-150-2021-2026-4wd/' },
  { label: 'Toyota Tacoma 3rd Gen 4WD', sub: '265/75R16 vs 285/75R16 CMC', url: '/trucks/toyota-tacoma-3rd-gen-2016-2023-4wd/' },
  { label: 'ST235/80R16 Load Range E', sub: '3,520 lb • 80 PSI • 87 MPH', url: '/trailer-tires/st235-80r16-load-range-e/' },
  { label: 'ST225/75R15 Load Range E', sub: '2,830 lb • 80 PSI • Tandem', url: '/trailer-tires/st225-75r15-load-range-e/' },
  { label: '35" Tires with 4.10 Gears', sub: 'Highway & Towing Analysis', url: '/gear-ratio/35-inch-tires-4-10-gears/' },
  { label: '33" Tires with 3.73 Gears', sub: 'Overdrive Engine Speed Spec', url: '/gear-ratio/33-inch-tires-3-73-gears/' }
];

/* ============================================================================
 * 1. HOMEPAGE (/) — Zero Orphan Pages (Direct Links to All 296 Data Pages!)
 * ========================================================================== */
(function buildHomepage() {
  const title = 'TireRatioMatrix — Tire Size, Speedometer Error & Effective Axle Gear Ratio Calculator';
  const description = 'Compare 120 truck & SUV tire upgrades, 80 vehicle max-fitment specs, 56 ST trailer tire Load Range C–H load tables, and 40 tire-to-gear ratio charts with live SVG blueprints.';
  const h1 = 'TireRatioMatrix: Tire Size, Speedometer & Effective Gear Ratio Matrix';
  const breadcrumbs = [{ name: 'Home', url: '/' }];

  const faqs = [
    {
      q: 'How much tire diameter increase is safe before speedometer recalibration is required?',
      a: 'Most automotive engineers and OEM service manuals set ±3.0% overall diameter change as the threshold. Exceeding +3.0% causes your speedometer to read more than 2 MPH slow at 70 MPH, alters automatic transmission shift scheduling, and reduces effective axle torque.'
    },
    {
      q: 'How do larger truck tires change effective axle gear ratio?',
      a: 'Effective axle gear ratio equals Factory Axle Ratio multiplied by (OEM Tire Diameter divided by New Tire Diameter). Moving from a 31.6-inch OEM tire to a 35.0-inch tire drops a 3.73 axle down to an effective 3.37 ratio, reducing low-end towing acceleration.'
    },
    {
      q: 'What is the difference between ST trailer tire Load Range D, E, F, and G?',
      a: 'Each Load Range letter represents stronger sidewall ply construction and higher maximum cold inflation pressure (65 PSI for D, 80 PSI for E, 95 PSI for F, and 110 PSI for G), increasing single-tire weight capacity from ~2,040 lbs up to 4,400 lbs on 16-inch wheels.'
    },
    {
      q: 'How do you calculate highway engine speed at 70 MPH from tire size and gear ratio?',
      a: 'Multiply 70 MPH by your axle gear ratio, your transmission top-gear overdrive ratio (for example 0.67 on an 8-speed automatic), and 336.135, then divide by the tire outer diameter in inches.'
    }
  ];

  const mainHtml = `
    <section class="snippet-box" aria-label="Quick Engineering Answer">
      <h2>Tire Geometry &amp; Axle Ratio Reference</h2>
      <p>TireRatioMatrix calculates exact metric and flotation tire outer diameter, sidewall height, revolutions per mile, speedometer error at 60 and 70 MPH, ground clearance gain, and effective axle gear ratio drop across 296 verified truck, SUV, 4x4, and ST trailer tire specifications.</p>
    </section>

    ${renderCalculatorWidget({ oemW: 265, oemAr: 70, oemRim: 17, newW: 285, newAr: 70, newRim: 17, axle: 3.73, od: 0.67, saveSummary: '265/70R17 vs 285/70R17 (3.73 Axle)' })}

    <section id="comparisons" class="card deferred-section">
      <h2>120 Truck &amp; SUV Tire Size Upgrade Comparisons</h2>
      <p style="color:var(--text-muted);margin-top:0">Direct 1-click access to every metric and flotation comparison with speedometer drift, ground clearance gain, and 3.31–4.10 effective gear ratio drops.</p>
      <div class="matrix-grid">
        ${comparisons.map(c => `
          <a class="link-chip" href="/compare/${c.slug}/">
            <span>${escapeHtml(c.shortLabel)}</span>
            <small>${c.diaDiffIn >= 0 ? '+' : ''}${c.diaDiffIn}" (${c.diaDiffPct >= 0 ? '+' : ''}${c.diaDiffPct}%) • 70→${c.actualAt70}</small>
          </a>
        `).join('')}
      </div>
    </section>

    <section id="trucks" class="card deferred-section">
      <h2>80 Truck &amp; SUV Max Tire Fitment &amp; Gear Ratio Guides</h2>
      <p style="color:var(--text-muted);margin-top:0">Verified max stock, 2"–2.5" leveled, and 4-inch lifted tire sizes, bolt patterns, wheel offsets, and Load Range E towing specs.</p>
      <div class="matrix-grid">
        ${trucks.map(t => `
          <a class="link-chip" href="/trucks/${t.slug}/">
            <span>${escapeHtml(t.name)}</span>
            <small>Stock ${t.maxStockCode} • Level ${t.maxLeveledCode}</small>
          </a>
        `).join('')}
      </div>
    </section>

    <section id="trailer-tires" class="card deferred-section">
      <h2>56 ST Trailer Tire Load Range C–H Capacity &amp; PSI Charts</h2>
      <p style="color:var(--text-muted);margin-top:0">Max single-tire capacity, cold inflation PSI, M/N speed ratings, and tandem vs triple axle 15%–20% safety-margin ratings.</p>
      <div class="matrix-grid">
        ${trailerTires.map(tr => `
          <a class="link-chip" href="/trailer-tires/${tr.slug}/">
            <span>${escapeHtml(tr.shortLabel)}</span>
            <small>${tr.singleLbs.toLocaleString()} lb • ${tr.maxPsi} PSI • ${tr.speedRating} (${tr.maxMph} MPH)</small>
          </a>
        `).join('')}
      </div>
    </section>

    <section id="gear-ratios" class="card deferred-section">
      <h2>40 Tire Diameter (31"–37") × Axle Gear Ratio (3.08–4.88) Charts</h2>
      <p style="color:var(--text-muted);margin-top:0">Exact 70 MPH cruising engine speed across 6-speed, 8-speed, and 10-speed transmissions plus towing torque re-gear verdicts.</p>
      <div class="matrix-grid">
        ${gearRatios.map(g => `
          <a class="link-chip" href="/gear-ratio/${g.slug}/">
            <span>${escapeHtml(g.shortLabel)}</span>
            <small>8-Spd 70 MPH: ${g.rpm70EightSpd} revs/min • ${g.verdict.split(' ')[0]}</small>
          </a>
        `).join('')}
      </div>
    </section>

    ${renderFaqSection(faqs)}
  `;

  const jsonLdGraph = [
    buildWebAppNode(SITE_NAME, description, `${SITE_URL}/`),
    buildDatasetNode('TireRatioMatrix Master Automotive & Trailer Tire Dataset', description, `${SITE_URL}/`, ['tire size calculator', 'speedometer error', 'effective axle gear ratio', 'ST trailer tire load range']),
    buildBreadcrumbNode(breadcrumbs),
    buildFaqNode(faqs)
  ];

  writePage('index.html', renderLayout({
    title, description, h1, canonicalPath: '/', breadcrumbs, jsonLdGraph, mainHtml, sidebarLinks: DEFAULT_SIDEBAR
  }));
})();

/* ============================================================================
 * 2. 120 TIRE COMPARISON PAGES (/compare/<slug>/)
 * ========================================================================== */
comparisons.forEach((c, idx) => {
  const canonicalPath = `/compare/${c.slug}/`;
  const title = `${c.oemCode} vs ${c.newCode} Tire Size Comparison — Speedometer, Clearance & Gear Ratio | ${SITE_NAME}`;
  const h1 = `${c.oemCode} vs ${c.newCode}: Diameter, Speedometer Error & Effective Gear Ratio`;
  const description = `Compare ${c.oemCode} (${c.oem.diameterIn}") vs ${c.newCode} (${c.next.diameterIn}"): ${c.diaDiffIn >= 0 ? '+' : ''}${c.diaDiffIn}" diameter (${c.diaDiffPct >= 0 ? '+' : ''}${c.diaDiffPct}%), ${c.actualAt70} MPH at 70 indicated, +${c.clearanceGainIn}" clearance, and 3.31–4.10 axle impact.`;

  const breadcrumbs = [
    { name: 'Home', url: '/' },
    { name: 'Tire Comparisons', url: '/#comparisons' },
    { name: `${c.oemCode} vs ${c.newCode}`, url: canonicalPath }
  ];

  const eff373 = c.axleImpacts.find(a => a.ratio === 3.73);
  const snippetAnswer = `Upgrading from ${c.oemCode} (${c.oem.diameterIn}" tall) to ${c.newCode} (${c.next.diameterIn}" tall) changes overall tire diameter by ${c.diaDiffIn >= 0 ? '+' : ''}${c.diaDiffIn} inches (${c.diaDiffPct >= 0 ? '+' : ''}${c.diaDiffPct}%) and adds ${c.clearanceGainIn >= 0 ? '+' : ''}${c.clearanceGainIn}" ground clearance. At an indicated 70 MPH your actual speed is ${c.actualAt70} MPH, and a 3.73 axle drops to an effective ${eff373.effectiveRatio}:1 ratio.`;

  const faqs = [
    {
      q: `How much taller is a ${c.newCode} tire compared to ${c.oemCode}?`,
      a: `A ${c.newCode} measures ${c.next.diameterIn} inches in outer diameter versus ${c.oem.diameterIn} inches for ${c.oemCode}, a difference of ${c.diaDiffIn >= 0 ? '+' : ''}${c.diaDiffIn} inches (${c.diaDiffPct >= 0 ? '+' : ''}${c.diaDiffPct}%). Half of that height change (${c.clearanceGainIn >= 0 ? '+' : ''}${c.clearanceGainIn} inches) raises axle ground clearance.`
    },
    {
      q: `How far off is my speedometer switching from ${c.oemCode} to ${c.newCode}?`,
      a: `When your dashboard reads 60 MPH you are actually traveling ${c.actualAt60} MPH, and at an indicated 70 MPH your real GPS speed is ${c.actualAt70} MPH (${c.diaDiffPct >= 0 ? '+' : ''}${c.diaDiffPct}% variance). ${Math.abs(c.diaDiffPct) > 3 ? 'Recalibration is recommended.' : 'This falls within the ±3.0% industry threshold.'}`
    },
    {
      q: `Will ${c.newCode} rub or require a lift kit compared to ${c.oemCode}?`,
      a: `${c.fitmentVerdict}. ${c.rubRisk} Approved rim width for ${c.newCode} is ${c.next.rimRange}.`
    },
    {
      q: `How does ${c.newCode} affect 3.55 and 3.73 axle gear ratios?`,
      a: `Because ${c.newCode} completes ${c.next.revsPerMile} revolutions per mile instead of ${c.oem.revsPerMile}, a 3.55 axle feels like ${c.axleImpacts.find(a => a.ratio === 3.55).effectiveRatio}:1 and a 3.73 axle feels like ${eff373.effectiveRatio}:1. Re-gearing to ${eff373.regearTarget}:1 restores factory 3.73 torque multiplication.`
    }
  ];

  const related = [
    comparisons[(idx + 1) % comparisons.length],
    comparisons[(idx + 2) % comparisons.length],
    comparisons[(idx + 7) % comparisons.length],
    comparisons[(idx + 15) % comparisons.length]
  ];
  const sidebarLinks = [
    ...related.map(r => ({ label: r.shortLabel, sub: `${r.diaDiffIn >= 0 ? '+' : ''}${r.diaDiffIn}" Dia • ${r.actualAt70} MPH`, url: `/compare/${r.slug}/` })),
    ...DEFAULT_SIDEBAR.slice(3, 8)
  ];

  const mainHtml = `
    <section class="snippet-box" aria-label="Direct Comparison Verdict">
      <h2>${escapeHtml(c.subtitle)}</h2>
      <p>${escapeHtml(snippetAnswer)}</p>
    </section>

    <div class="kpi-grid">
      <div class="kpi-card kpi-brand"><span class="kpi-label">Diameter Change</span><span class="kpi-value">${c.diaDiffIn >= 0 ? '+' : ''}${c.diaDiffIn}"</span><span class="kpi-sub">${c.oem.diameterIn}" → ${c.next.diameterIn}" (${c.diaDiffPct >= 0 ? '+' : ''}${c.diaDiffPct}%)</span></div>
      <div class="kpi-card kpi-accent"><span class="kpi-label">True Speed @ 70 MPH</span><span class="kpi-value">${c.actualAt70} MPH</span><span class="kpi-sub">At 60 MPH: ${c.actualAt60} MPH</span></div>
      <div class="kpi-card"><span class="kpi-label">Ground Clearance</span><span class="kpi-value">${c.clearanceGainIn >= 0 ? '+' : ''}${c.clearanceGainIn}"</span><span class="kpi-sub">Sidewall delta ${c.sidewallDiffIn >= 0 ? '+' : ''}${c.sidewallDiffIn}"</span></div>
      <div class="kpi-card"><span class="kpi-label">3.73 Effective Ratio</span><span class="kpi-value">${eff373.effectiveRatio}:1</span><span class="kpi-sub">Re-gear target: ${eff373.regearTarget}:1</span></div>
    </div>

    <div class="callout ${Math.abs(c.diaDiffPct) > 3 ? 'callout-warn' : 'callout-ok'}">
      <strong>Fitment &amp; Calibration Assessment:</strong> ${escapeHtml(c.fitmentVerdict)} — ${escapeHtml(c.speedoWarning)}
    </div>

    ${renderCalculatorWidget({
      oemW: c.oem.widthMm, oemAr: c.oem.aspect, oemRim: c.oem.rimIn,
      newW: c.next.widthMm, newAr: c.next.aspect, newRim: c.next.rimIn,
      axle: 3.73, od: 0.67,
      saveSummary: `${c.oemCode} (${c.oem.diameterIn}") → ${c.newCode} (${c.next.diameterIn}")`
    })}

    <section class="card">
      <h2>Side-by-Side Tire Geometry Specification Table</h2>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th data-sort="str">Metric</th>
              <th data-sort="num">${escapeHtml(c.oemCode)} (OEM)</th>
              <th data-sort="num">${escapeHtml(c.newCode)} (New)</th>
              <th data-sort="num">Difference</th>
            </tr>
          </thead>
          <tbody>
            <tr><td>Overall Diameter</td><td class="mono">${c.oem.diameterIn}"</td><td class="mono">${c.next.diameterIn}"</td><td class="mono">${c.diaDiffIn >= 0 ? '+' : ''}${c.diaDiffIn}" (${c.diaDiffPct >= 0 ? '+' : ''}${c.diaDiffPct}%)</td></tr>
            <tr><td>Section Width</td><td class="mono">${c.oem.widthIn}" (${c.oem.widthMm} mm)</td><td class="mono">${c.next.widthIn}" (${c.next.widthMm} mm)</td><td class="mono">${c.widthDiffIn >= 0 ? '+' : ''}${c.widthDiffIn}"</td></tr>
            <tr><td>Sidewall Height</td><td class="mono">${c.oem.sidewallIn}"</td><td class="mono">${c.next.sidewallIn}"</td><td class="mono">${c.sidewallDiffIn >= 0 ? '+' : ''}${c.sidewallDiffIn}"</td></tr>
            <tr><td>Wheel Rim Diameter</td><td class="mono">${c.oem.rimIn}"</td><td class="mono">${c.next.rimIn}"</td><td class="mono">${c.next.rimIn - c.oem.rimIn >= 0 ? '+' : ''}${c.next.rimIn - c.oem.rimIn}"</td></tr>
            <tr><td>Approved Rim Width</td><td class="mono">${c.oem.rimRange}</td><td class="mono">${c.next.rimRange}</td><td class="mono">Verify wheel spec</td></tr>
            <tr><td>Circumference</td><td class="mono">${c.oem.circumferenceIn}"</td><td class="mono">${c.next.circumferenceIn}"</td><td class="mono">${Math.round((c.next.circumferenceIn - c.oem.circumferenceIn) * 100) / 100 >= 0 ? '+' : ''}${(c.next.circumferenceIn - c.oem.circumferenceIn).toFixed(2)}"</td></tr>
            <tr><td>Revolutions per Mile</td><td class="mono">${c.oem.revsPerMile}</td><td class="mono">${c.next.revsPerMile}</td><td class="mono">${c.revsDiff >= 0 ? '+' : ''}${c.revsDiff} rev/mi</td></tr>
            <tr><td>Axle Ground Clearance</td><td class="mono">${(c.oem.diameterIn / 2).toFixed(2)}"</td><td class="mono">${(c.next.diameterIn / 2).toFixed(2)}"</td><td class="mono">${c.clearanceGainIn >= 0 ? '+' : ''}${c.clearanceGainIn}"</td></tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="card">
      <h2>Effective Axle Gear Ratio Drop &amp; Highway Speed Impact</h2>
      <p style="margin-top:0;color:var(--text-muted)">Moving to ${escapeHtml(c.newCode)} changes mechanical leverage on your differential ring-and-pinion and drops highway engine speed in 0.67:1 8-speed overdrive.</p>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th data-sort="num">Factory Axle</th>
              <th data-sort="num">Effective Ratio on ${escapeHtml(c.newCode)}</th>
              <th data-sort="num">Re-Gear to Restore OEM Pull</th>
              <th data-sort="num">OEM 70 MPH Revs/Min</th>
              <th data-sort="num">New 70 MPH Revs/Min</th>
            </tr>
          </thead>
          <tbody>
            ${c.axleImpacts.map(a => `
              <tr>
                <td class="mono"><strong>${a.ratio.toFixed(2)}:1</strong></td>
                <td class="mono">${a.effectiveRatio.toFixed(2)}:1</td>
                <td class="mono">${a.regearTarget.toFixed(2)}:1</td>
                <td class="mono">${a.oemRpm70}</td>
                <td class="mono">${a.newRpm70}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
      <p style="margin-bottom:0;font-size:0.88rem;color:var(--text-muted)"><strong>Speedometer Drift Check:</strong> 35 indicated → <strong>${c.actualAt35} MPH</strong> • 60 indicated → <strong>${c.actualAt60} MPH</strong> • 70 indicated → <strong>${c.actualAt70} MPH</strong>. ${escapeHtml(c.rubRisk)}</p>
    </section>

    ${renderFaqSection(faqs)}
  `;

  const jsonLdGraph = [
    buildWebAppNode(`${c.oemCode} vs ${c.newCode} Tire Calculator`, description, `${SITE_URL}${canonicalPath}`),
    buildDatasetNode(`${c.oemCode} vs ${c.newCode} Tire Geometry Dataset`, description, `${SITE_URL}${canonicalPath}`, [c.oemCode, c.newCode, 'tire comparison', 'effective gear ratio']),
    buildBreadcrumbNode(breadcrumbs),
    buildFaqNode(faqs)
  ];

  writePage(`compare/${c.slug}/index.html`, renderLayout({
    title, description, h1, canonicalPath, breadcrumbs, jsonLdGraph, mainHtml, sidebarLinks
  }));
});

/* ============================================================================
 * 3. 80 TRUCK & SUV FITMENT PAGES (/trucks/<slug>/)
 * ========================================================================== */
trucks.forEach((t, idx) => {
  const canonicalPath = `/trucks/${t.slug}/`;
  const title = `${t.name} Max Tire Size — Stock, Leveled, 4" Lift & Gear Ratio Spec | ${SITE_NAME}`;
  const h1 = `${t.name} Max Tire Size: Stock, Leveled, 4-Inch Lift & Towing Spec`;
  const description = `${t.name} tire fitment chart: max stock ${t.maxStockCode} (${t.stockMax.diameterIn}"), 2" leveled ${t.maxLeveledCode} (${t.leveledMax.diameterIn}"), 4" lifted ${t.maxLiftedCode} (${t.liftedMax.diameterIn}"), ${t.boltPattern} offset, and Load Range E towing PSI.`;

  const breadcrumbs = [
    { name: 'Home', url: '/' },
    { name: 'Truck & SUV Fitment', url: '/#trucks' },
    { name: t.name, url: canonicalPath }
  ];

  const gearSnippet = t.isEV
    ? `Its electric final drive (${t.axleRatio}:1) requires EV-rated load index tires to limit range loss.`
    : `With factory ${t.axleRatio}:1 axles, stepping up to ${t.maxLeveledCode} shifts effective gearing to ${t.effLeveledRatio}:1 and reads ${t.speedoLeveled70} MPH at an indicated 70 MPH.`;

  const snippetAnswer = `The ${t.name} fits up to ${t.maxStockCode} (${t.stockMax.diameterIn}") on stock suspension, ${t.maxLeveledCode} (${t.leveledMax.diameterIn}") with a 2"–2.5" front leveling kit, and ${t.maxLiftedCode} (${t.liftedMax.diameterIn}") on a 4-inch lift using ${t.boltPattern} wheels at ${t.idealOffset} offset. ${gearSnippet}`;

  const faqs = [
    {
      q: `What is the largest tire size that fits a stock ${t.name} without rubbing?`,
      a: `Without modifying suspension height, ${t.maxStockCode} (${t.stockMax.diameterIn}" tall × ${t.stockMax.widthIn}" wide) is the maximum reliable zero-rub tire size on factory ${t.oemOffset} wheels for the ${t.name}.`
    },
    {
      q: `What max tire size fits a ${t.name} with a 2-inch leveling kit?`,
      a: `A 2.0"–2.5" front leveling kit opens clearance for ${t.maxLeveledCode} (${t.leveledMax.diameterIn}" tall), adding +${t.clearanceLeveledIn}" of ground clearance over the factory ${t.oemCode} tire. Pair with ${t.idealOffset} offset wheels to prevent upper control arm rub.`
    },
    {
      q: `What Load Range E towing tire spec is recommended for the ${t.name}?`,
      a: `For heavy towing and maximum sidewall stability, equip ${t.towSpec}. Always verify tire load index exceeds half of your rear Gross Axle Weight Rating (GAWR) listed on the driver door-jamb placard.`
    }
  ];

  const related = [
    trucks[(idx + 1) % trucks.length],
    trucks[(idx + 2) % trucks.length],
    trucks[(idx + 5) % trucks.length],
    trucks[(idx + 11) % trucks.length]
  ];
  const sidebarLinks = [
    ...related.map(r => ({ label: r.name, sub: `Level ${r.maxLeveledCode} • ${r.boltPattern}`, url: `/trucks/${r.slug}/` })),
    ...DEFAULT_SIDEBAR.slice(0, 4)
  ];

  const mainHtml = `
    <section class="snippet-box" aria-label="Max Tire Size Summary">
      <h2>${escapeHtml(t.name)} Verified Fitment Blueprint</h2>
      <p>${escapeHtml(snippetAnswer)}</p>
    </section>

    <div class="kpi-grid">
      <div class="kpi-card"><span class="kpi-label">Max Stock Tire</span><span class="kpi-value">${t.maxStockCode}</span><span class="kpi-sub">${t.stockMax.diameterIn}" Dia • Zero Lift</span></div>
      <div class="kpi-card kpi-brand"><span class="kpi-label">Max 2"–2.5" Leveled</span><span class="kpi-value">${t.maxLeveledCode}</span><span class="kpi-sub">${t.leveledMax.diameterIn}" Dia • +${t.clearanceLeveledIn}" Lift</span></div>
      <div class="kpi-card kpi-accent"><span class="kpi-label">Max 4-Inch Lifted</span><span class="kpi-value">${t.maxLiftedCode}</span><span class="kpi-sub">${t.liftedMax.diameterIn}" Dia • +${t.clearanceLiftedIn}" Lift</span></div>
      <div class="kpi-card"><span class="kpi-label">Bolt Pattern &amp; Offset</span><span class="kpi-value">${t.boltPattern}</span><span class="kpi-sub">OEM ${t.oemOffset} • Ideal ${t.idealOffset}</span></div>
    </div>

    <div class="callout callout-info">
      <strong>Chassis &amp; Clearance Engineering Note:</strong> ${escapeHtml(t.fitmentNote)}
    </div>

    <section class="card">
      <h2>Stock vs Leveled vs 4-Inch Lifted Fitment &amp; Gearing Matrix</h2>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th data-sort="str">Suspension Stage</th>
              <th data-sort="str">Tire Size</th>
              <th data-sort="num">Diameter (in)</th>
              <th data-sort="num">Width (in)</th>
              <th data-sort="num">True Speed @ 70</th>
              <th data-sort="num">Effective Axle Ratio</th>
            </tr>
          </thead>
          <tbody>
            <tr><td>Factory OEM Baseline</td><td class="mono"><strong>${t.oemCode}</strong></td><td class="mono">${t.oem.diameterIn}"</td><td class="mono">${t.oem.widthIn}"</td><td class="mono">70.0 MPH</td><td class="mono">${t.axleRatio}:1</td></tr>
            <tr><td>Max Stock Height</td><td class="mono"><strong>${t.maxStockCode}</strong></td><td class="mono">${t.stockMax.diameterIn}"</td><td class="mono">${t.stockMax.widthIn}"</td><td class="mono">${(70 * t.stockMax.diameterIn / t.oem.diameterIn).toFixed(1)} MPH</td><td class="mono">${(t.axleRatio * t.oem.diameterIn / t.stockMax.diameterIn).toFixed(2)}:1</td></tr>
            <tr class="row-highlight"><td>2.0"–2.5" Leveled Max</td><td class="mono"><strong>${t.maxLeveledCode}</strong></td><td class="mono">${t.leveledMax.diameterIn}"</td><td class="mono">${t.leveledMax.widthIn}"</td><td class="mono">${t.speedoLeveled70} MPH</td><td class="mono">${t.effLeveledRatio}:1</td></tr>
            <tr><td>4.0" Suspension Lift Max</td><td class="mono"><strong>${t.maxLiftedCode}</strong></td><td class="mono">${t.liftedMax.diameterIn}"</td><td class="mono">${t.liftedMax.widthIn}"</td><td class="mono">${t.speedoLifted70} MPH</td><td class="mono">${t.effLiftedRatio}:1</td></tr>
          </tbody>
        </table>
      </div>
      <div class="callout callout-ok" style="margin-bottom:0">
        <strong>Load Range E / Heavy Towing Tire Spec:</strong> ${escapeHtml(t.towSpec)} — Check cold tire pressure before hitching heavy loads and confirm aftermarket wheel load rating ≥ 2,500–3,640 lbs per corner.
      </div>
    </section>

    ${renderCalculatorWidget({
      oemW: t.oem.widthMm, oemAr: t.oem.aspect, oemRim: t.oem.rimIn,
      newW: t.leveledMax.widthMm, newAr: t.leveledMax.aspect, newRim: t.leveledMax.rimIn,
      axle: t.isEV ? 3.73 : Math.min(4.88, Math.max(3.08, t.axleRatio)),
      od: 0.67,
      saveSummary: `${t.name}: ${t.oemCode} → ${t.maxLeveledCode} Leveled`
    })}

    ${renderFaqSection(faqs)}
  `;

  const jsonLdGraph = [
    buildWebAppNode(`${t.name} Tire Fitment Calculator`, description, `${SITE_URL}${canonicalPath}`),
    buildDatasetNode(`${t.name} Tire Size & Axle Fitment Dataset`, description, `${SITE_URL}${canonicalPath}`, [t.name, t.maxLeveledCode, t.maxLiftedCode, t.boltPattern]),
    buildBreadcrumbNode(breadcrumbs),
    buildFaqNode(faqs)
  ];

  writePage(`trucks/${t.slug}/index.html`, renderLayout({
    title, description, h1, canonicalPath, breadcrumbs, jsonLdGraph, mainHtml, sidebarLinks
  }));
});

/* ============================================================================
 * 4. 56 ST TRAILER TIRE PAGES (/trailer-tires/<slug>/)
 * ========================================================================== */
trailerTires.forEach((tr, idx) => {
  const canonicalPath = `/trailer-tires/${tr.slug}/`;
  const title = `${tr.shortLabel} Weight Capacity, Max PSI & Axle Load Chart | ${SITE_NAME}`;
  const h1 = `${tr.size} Load Range ${tr.loadRange} (${tr.trailerUse}): Weight Capacity & Cold PSI`;
  const description = `${tr.size} Load Range ${tr.loadRange} (${tr.ply}-ply) ST trailer tire specs for ${tr.trailerUse}: ${tr.singleLbs.toLocaleString()} lb max load, ${tr.maxPsi} PSI cold, ${tr.speedRating}-rated (${tr.maxMph} MPH), tandem ${tr.tandemCap.toLocaleString()} lb & triple ${tr.tripleCap.toLocaleString()} lb ratings.`;

  const breadcrumbs = [
    { name: 'Home', url: '/' },
    { name: 'ST Trailer Tires', url: '/#trailer-tires' },
    { name: tr.shortLabel, url: canonicalPath }
  ];

  const snippetAnswer = `A ${tr.size} Load Range ${tr.loadRange} (${tr.ply}-ply) trailer tire carries ${tr.singleLbs.toLocaleString()} lbs per tire at ${tr.maxPsi} PSI cold inflation and carries a Speed Rating ${tr.speedRating} (${tr.maxMph} MPH max). Across tandem axles (4 tires) gross capacity reaches ${tr.tandemCap.toLocaleString()} lbs (${tr.safeTandem.toLocaleString()} lbs with 15% safety margin) for ${tr.trailerUse}.`;

  const faqs = [
    {
      q: `What cold PSI should I inflate ${tr.size} Load Range ${tr.loadRange} trailer tires to?`,
      a: `Always inflate ST trailer tires to their full sidewall maximum cold pressure — ${tr.maxPsi} PSI for ${tr.size} Load Range ${tr.loadRange} — before driving. Under-inflation flexes stiff ST sidewalls excessively and is the #1 cause of interstate trailer tire blowouts.`
    },
    {
      q: `How fast can you tow on ${tr.size} Load Range ${tr.loadRange} tires?`,
      a: `Modern ${tr.size} Load Range ${tr.loadRange} radial trailer tires carry Speed Rating ${tr.speedRating}, rated up to ${tr.maxMph} MPH when properly inflated to ${tr.maxPsi} PSI and kept within load limits. Maintaining 65–70 MPH reduces carcass heat buildup dramatically.`
    },
    {
      q: `What wheel rim and lug pattern fits ${tr.size} Load Range ${tr.loadRange}?`,
      a: `Mount ${tr.size} Load Range ${tr.loadRange} on a ${tr.rimSize} trailer wheel rated for at least ${tr.maxPsi} PSI and ${tr.singleLbs.toLocaleString()}+ lbs (${tr.boltRec} common hub pattern). Standard 65–80 PSI rims must be upgraded to heavy-duty steel/aluminum rims before running 95–125 PSI Load Range F, G, or H tires.`
    }
  ];

  const sameSizePeers = trailerTires.filter(x => x.size === tr.size).slice(0, 6);
  const related = [
    trailerTires[(idx + 1) % trailerTires.length],
    trailerTires[(idx + 3) % trailerTires.length],
    trailerTires[(idx + 9) % trailerTires.length],
    trailerTires[(idx + 17) % trailerTires.length]
  ];
  const sidebarLinks = [
    ...related.map(r => ({ label: r.shortLabel, sub: `${r.singleLbs.toLocaleString()} lb • ${r.maxPsi} PSI`, url: `/trailer-tires/${r.slug}/` })),
    ...DEFAULT_SIDEBAR.slice(0, 4)
  ];

  const parsedST = tr.size.match(/(\d{3})\/(\d{2})R(\d{2}(?:\.5)?)/);
  const stW = parsedST ? Number(parsedST[1]) : 225;
  const stAr = parsedST ? Number(parsedST[2]) : 75;
  const stRim = parsedST ? Number(parsedST[3]) : 15;

  const mainHtml = `
    <section class="snippet-box" aria-label="Trailer Tire Load Summary">
      <h2>ST Trailer Tire Load &amp; Safety Margin Spec</h2>
      <p>${escapeHtml(snippetAnswer)}</p>
    </section>

    <div class="kpi-grid">
      <div class="kpi-card kpi-brand"><span class="kpi-label">Single Tire Capacity</span><span class="kpi-value">${tr.singleLbs.toLocaleString()} lb</span><span class="kpi-sub">Load Index ${tr.loadIndex} • ${tr.ply}-Ply (${tr.loadRange})</span></div>
      <div class="kpi-card kpi-accent"><span class="kpi-label">Max Cold Pressure</span><span class="kpi-value">${tr.maxPsi} PSI</span><span class="kpi-sub">Check cold before towing</span></div>
      <div class="kpi-card"><span class="kpi-label">Speed Rating</span><span class="kpi-value">${tr.speedRating} (${tr.maxMph} MPH)</span><span class="kpi-sub">Optimal cruise 65–70 MPH</span></div>
      <div class="kpi-card"><span class="kpi-label">Outer Diameter</span><span class="kpi-value">${tr.diaIn}"</span><span class="kpi-sub">Width ${tr.widthIn}" • ${tr.revsPerMile} rev/mi</span></div>
    </div>

    <div class="callout ${tr.maxPsi >= 95 ? 'callout-warn' : 'callout-ok'}">
      <strong>Wheel Valve Stem &amp; Rim Pressure Alert:</strong> ${tr.maxPsi >= 95
        ? `At ${tr.maxPsi} PSI cold pressure, high-pressure bolt-in metal valve stems and heavy-duty ${tr.rimSize} rims rated ≥ ${tr.maxPsi} PSI are mandatory. Standard rubber snap-in stems fail above 65–80 PSI.`
        : `Inflate cold to ${tr.maxPsi} PSI on ${tr.rimSize} rims (${tr.boltRec} bolt circle). Use high-pressure metal or EPDM brass-core stems rated above ${tr.maxPsi} PSI.`}
    </div>

    <section class="card">
      <h2>Single, Tandem &amp; Triple Axle Capacity &amp; Safety Margin Matrix</h2>
      <p style="margin-top:0;color:var(--text-muted)">Application focus: <strong>${escapeHtml(tr.trailerUse)}</strong> (${escapeHtml(tr.axleConfig)}). Always reserve 15%–20% headroom above loaded trailer axle weight to account for uneven cargo balance and summer asphalt heat.</p>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th data-sort="str">Axle Configuration</th>
              <th data-sort="num">Tire Count</th>
              <th data-sort="num">Gross Tire Rating (lbs)</th>
              <th data-sort="num">Safe Loaded Max (15% Margin)</th>
              <th data-sort="num">Conservative Max (20% Margin)</th>
            </tr>
          </thead>
          <tbody>
            <tr${tr.axleConfig.startsWith('Single') ? ' class="row-highlight"' : ''}><td>Single Axle</td><td class="mono">2 Tires</td><td class="mono">${tr.singleAxleCap.toLocaleString()} lbs</td><td class="mono">${tr.safeSingle.toLocaleString()} lbs</td><td class="mono">${Math.round(tr.singleAxleCap * 0.80).toLocaleString()} lbs</td></tr>
            <tr${tr.axleConfig.startsWith('Tandem') ? ' class="row-highlight"' : ''}><td>Tandem Axle</td><td class="mono">4 Tires</td><td class="mono">${tr.tandemCap.toLocaleString()} lbs</td><td class="mono">${tr.safeTandem.toLocaleString()} lbs</td><td class="mono">${Math.round(tr.tandemCap * 0.80).toLocaleString()} lbs</td></tr>
            <tr${tr.axleConfig.startsWith('Triple') ? ' class="row-highlight"' : ''}><td>Triple Axle</td><td class="mono">6 Tires</td><td class="mono">${tr.tripleCap.toLocaleString()} lbs</td><td class="mono">${tr.safeTriple.toLocaleString()} lbs</td><td class="mono">${Math.round(tr.tripleCap * 0.80).toLocaleString()} lbs</td></tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="card">
      <h2>Compare ${escapeHtml(tr.size)} Across Load Ranges &amp; Axle Configurations</h2>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th data-sort="str">Spec Page</th>
              <th data-sort="str">Load Range</th>
              <th data-sort="num">Single Cap</th>
              <th data-sort="num">Max PSI</th>
              <th data-sort="str">Speed Rating</th>
            </tr>
          </thead>
          <tbody>
            ${sameSizePeers.map(p => `
              <tr${p.slug === tr.slug ? ' class="row-highlight"' : ''}>
                <td><a href="/trailer-tires/${p.slug}/">${escapeHtml(p.shortLabel)}</a></td>
                <td class="mono">Range ${p.loadRange} (${p.ply}-Ply)</td>
                <td class="mono">${p.singleLbs.toLocaleString()} lb</td>
                <td class="mono">${p.maxPsi} PSI</td>
                <td class="mono">${p.speedRating} (${p.maxMph} MPH)</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </section>

    ${renderCalculatorWidget({
      oemW: stW, oemAr: stAr, oemRim: stRim,
      newW: Math.min(245, stW + 20), newAr: stAr, newRim: Math.min(17.5, stRim + 1),
      axle: 3.73, od: 0.67,
      saveSummary: `${tr.size} Load ${tr.loadRange} (${tr.singleLbs} lb @ ${tr.maxPsi} PSI)`
    })}

    ${renderFaqSection(faqs)}
  `;

  const jsonLdGraph = [
    buildWebAppNode(`${tr.size} Load Range ${tr.loadRange} Trailer Tire Calculator`, description, `${SITE_URL}${canonicalPath}`),
    buildDatasetNode(`${tr.shortLabel} Trailer Tire Capacity Dataset`, description, `${SITE_URL}${canonicalPath}`, [tr.size, `Load Range ${tr.loadRange}`, 'ST trailer tire PSI', tr.axleConfig]),
    buildBreadcrumbNode(breadcrumbs),
    buildFaqNode(faqs)
  ];

  writePage(`trailer-tires/${tr.slug}/index.html`, renderLayout({
    title, description, h1, canonicalPath, breadcrumbs, jsonLdGraph, mainHtml, sidebarLinks
  }));
});

/* ============================================================================
 * 5. 40 GEAR RATIO × TIRE DIAMETER PAGES (/gear-ratio/<slug>/)
 * ========================================================================== */
gearRatios.forEach((g, idx) => {
  const canonicalPath = `/gear-ratio/${g.slug}/`;
  const title = `${g.diaIn}-Inch Tires with ${g.ratioStr} Gears — 70 MPH Engine Speed & Towing Re-Gear Guide | ${SITE_NAME}`;
  const h1 = `${g.diaIn}-Inch Tires with ${g.ratioStr} Axle Gears: 70 MPH Engine Speed & Re-Gear Verdict`;
  const description = `Exact 70 MPH highway engine speed for ${g.diaIn}-inch tires on ${g.ratioStr} gears: ${g.rpm70SixSpd} (6-speed), ${g.rpm70EightSpd} (8-speed), ${g.rpm70TenSpd} (10-speed), ${g.rpm70Direct} direct drive, plus towing torque re-gear advice.`;

  const breadcrumbs = [
    { name: 'Home', url: '/' },
    { name: 'Axle Gear Ratios', url: '/#gear-ratios' },
    { name: `${g.diaIn}" × ${g.ratioStr}`, url: canonicalPath }
  ];

  const snippetAnswer = `Running ${g.diaIn}-inch tires with ${g.ratioStr} axle gears turns ${g.rpm70EightSpd} engine revs/min at 70 MPH in an 8-speed automatic (0.67 overdrive), ${g.rpm70SixSpd} in a 6-speed (0.69), ${g.rpm70TenSpd} in a 10-speed (0.636), and ${g.rpm70Direct} in 1.00 direct drive. Verdict: ${g.verdict}.`;

  const faqs = [
    {
      q: `Are ${g.ratioStr} gears good enough for ${g.diaIn}-inch tires when towing?`,
      a: `${g.regearRec} In tow/haul mode with overdrive locked out at 65 MPH (0.85 ratio), engine speed climbs to ${g.rpm65TowLock} revs/min to keep transmission fluid temperatures controlled.`
    },
    {
      q: `What engine speed do ${g.diaIn}-inch tires turn at 70 MPH with ${g.ratioStr} gears?`,
      a: `At 70 MPH, ${g.diaIn}" tires and ${g.ratioStr} gears spin ${g.rpm70Direct} revs/min in 1:1 direct drive, ${g.rpm70SixSpd} in 6-speed overdrive (0.69), ${g.rpm70EightSpd} in 8-speed overdrive (0.67), and ${g.rpm70TenSpd} in 10-speed overdrive (0.636).`
    },
    {
      q: `What effective gear ratio do ${g.diaIn}-inch tires create on a ${g.ratioStr} axle compared to 31-inch OEM tires?`,
      a: `Compared to a 31-inch factory tire baseline, installing ${g.diaIn}-inch tires makes a ${g.ratioStr} axle behave like an effective ${g.effective31Ratio}:1 ratio at the rear wheels.`
    }
  ];

  const related = [
    gearRatios[(idx + 1) % gearRatios.length],
    gearRatios[(idx + 2) % gearRatios.length],
    gearRatios[(idx + 6) % gearRatios.length],
    gearRatios[(idx + 12) % gearRatios.length]
  ];
  const sidebarLinks = [
    ...related.map(r => ({ label: r.shortLabel, sub: `8-Spd 70 MPH: ${r.rpm70EightSpd}`, url: `/gear-ratio/${r.slug}/` })),
    ...DEFAULT_SIDEBAR.slice(0, 4)
  ];

  // Pick representative metric inputs for interactive blueprint
  const diaMap = {
    31: [265, 70, 17],
    32: [275, 65, 18],
    33: [285, 70, 17],
    34: [295, 70, 18],
    35: [315, 70, 17],
    37: [315, 75, 18]
  };
  const [nW, nAr, nRim] = diaMap[g.diaIn] || [285, 70, 17];

  const mainHtml = `
    <section class="snippet-box" aria-label="Gear Ratio Engineering Answer">
      <h2>${g.diaIn}" Tire × ${g.ratioStr} Axle Verdict — ${escapeHtml(g.verdict)}</h2>
      <p>${escapeHtml(snippetAnswer)}</p>
    </section>

    <div class="kpi-grid">
      <div class="kpi-card kpi-brand"><span class="kpi-label">8-Speed OD @ 70 MPH</span><span class="kpi-value">${g.rpm70EightSpd}</span><span class="kpi-sub">0.67 overdrive (65 MPH: ${g.rpm65EightSpd})</span></div>
      <div class="kpi-card"><span class="kpi-label">10-Speed OD @ 70 MPH</span><span class="kpi-value">${g.rpm70TenSpd}</span><span class="kpi-sub">0.636 top overdrive</span></div>
      <div class="kpi-card"><span class="kpi-label">6-Speed OD @ 70 MPH</span><span class="kpi-value">${g.rpm70SixSpd}</span><span class="kpi-sub">0.69 top overdrive</span></div>
      <div class="kpi-card kpi-accent"><span class="kpi-label">Direct 1:1 @ 70 MPH</span><span class="kpi-value">${g.rpm70Direct}</span><span class="kpi-sub">Tow-lock 65 MPH: ${g.rpm65TowLock}</span></div>
    </div>

    <div class="callout callout-${g.verdictBadge}">
      <strong>Towing Torque &amp; Re-Gear Recommendation:</strong> ${escapeHtml(g.regearRec)}
    </div>

    <section class="card">
      <h2>Complete ${g.diaIn}-Inch Tire Axle Ratio Comparison Matrix (70 MPH Engine Speed)</h2>
      <p style="margin-top:0;color:var(--text-muted)">Click any column header to sort. Highlighted row marks your selected <strong>${g.ratioStr}:1</strong> ring-and-pinion set.</p>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th data-sort="num">Axle Gear Ratio</th>
              <th data-sort="num">Direct (1.00)</th>
              <th data-sort="num">6-Speed (0.69)</th>
              <th data-sort="num">8-Speed (0.67)</th>
              <th data-sort="num">10-Speed (0.636)</th>
            </tr>
          </thead>
          <tbody>
            ${g.comparisonMatrix.map(row => `
              <tr${row.isCurrent ? ' class="row-highlight"' : ''}>
                <td class="mono"><strong>${row.ratio}:1</strong>${row.isCurrent ? ' (Selected)' : ''}</td>
                <td class="mono">${row.rpm70Direct}</td>
                <td class="mono">${row.rpm70Six}</td>
                <td class="mono">${row.rpm70Eight}</td>
                <td class="mono">${row.rpm70Ten}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </section>

    ${renderCalculatorWidget({
      oemW: 265, oemAr: 70, oemRim: 17,
      newW: nW, newAr: nAr, newRim: nRim,
      axle: g.axleRatio, od: 0.67,
      saveSummary: `${g.diaIn}" Tires + ${g.ratioStr} Gears (8-Spd 70 MPH: ${g.rpm70EightSpd})`
    })}

    ${renderFaqSection(faqs)}
  `;

  const jsonLdGraph = [
    buildWebAppNode(`${g.diaIn}" Tires with ${g.ratioStr} Gears Calculator`, description, `${SITE_URL}${canonicalPath}`),
    buildDatasetNode(`${g.diaIn}" Tire & ${g.ratioStr} Axle Drivetrain Dataset`, description, `${SITE_URL}${canonicalPath}`, [`${g.diaIn} inch tires`, `${g.ratioStr} gears`, 're-gear calculator', '70 MPH engine speed']),
    buildBreadcrumbNode(breadcrumbs),
    buildFaqNode(faqs)
  ];

  writePage(`gear-ratio/${g.slug}/index.html`, renderLayout({
    title, description, h1, canonicalPath, breadcrumbs, jsonLdGraph, mainHtml, sidebarLinks
  }));
});

/* ============================================================================
 * 6. 4 COMPLIANCE PAGES (/about/, /privacy-policy/, /terms/, /contact/) + 404
 * ========================================================================== */
const COMPLIANCE_PAGES = [
  {
    dir: 'about',
    title: `Engineering Methodology & Tire Geometry Formulas | ${SITE_NAME}`,
    h1: 'TireRatioMatrix Engineering Methodology & TRA Geometry Standards',
    description: 'How TireRatioMatrix computes metric and flotation tire diameters, revolutions per mile, speedometer drift, effective axle gear ratios, and ST trailer tire Load Range safety margins.',
    snippetTitle: 'Verification Formulas & Standards',
    snippetText: 'Every specification on TireRatioMatrix is computed mathematically from Tire and Rim Association (TRA) nominal tire geometry, 63,360 inches-per-mile rolling circumference, exact differential ratio scaling, and federal ST trailer load-inflation tables updated for 2026.',
    body: `
      <section class="card">
        <h2>Core Automotive Geometry Equations</h2>
        <ul>
          <li><strong>Metric Sidewall Height (in):</strong> <code>(Section Width mm × Aspect Ratio / 100) / 25.4</code></li>
          <li><strong>Overall Tire Diameter (in):</strong> <code>Rim Diameter + (2 × Sidewall Height)</code></li>
          <li><strong>Static Revolutions per Mile:</strong> <code>63,360 / (π × Overall Diameter)</code> (note: loaded dynamic rolling radius runs ~2.5%–3% shorter depending on cold PSI and carcass stiffness).</li>
          <li><strong>True Vehicle Speed:</strong> <code>Indicated Speed × (New Diameter / OEM Diameter)</code></li>
          <li><strong>Effective Axle Gear Ratio:</strong> <code>Factory Axle Ratio × (OEM Diameter / New Diameter)</code></li>
          <li><strong>Highway Engine Speed:</strong> <code>(MPH × Axle Ratio × Overdrive Gear × 336.135) / Tire Diameter</code></li>
        </ul>
      </section>
      <section class="card">
        <h2>ST Trailer Tire Load &amp; Margin Policy</h2>
        <p>Special Trailer (ST) radial tire weight tables follow TRA Load Range C (50 PSI), D (65 PSI), E (80 PSI), F (95 PSI), G (110 PSI), and H (125 PSI) cold inflation limits. We explicitly calculate 15% and 20% safety-margin load ceilings on single, tandem, and triple axle rigs to guard against tongue-weight shifts and summer thermal blowout.</p>
      </section>
    `
  },
  {
    dir: 'privacy-policy',
    title: `Privacy Policy & Local Storage Transparency | ${SITE_NAME}`,
    h1: 'Privacy Policy — TireRatioMatrix',
    description: 'TireRatioMatrix privacy policy covering local browser storage for your Tire Fitment Binder, theme preference, zero server-side tracking of personal data, and advertising disclosures.',
    snippetTitle: 'Privacy-First Static Architecture',
    snippetText: 'TireRatioMatrix operates as a pure static web application with no user accounts or database tracking. Your Saved Tire Fitment Binder and dark/light theme preference are stored solely inside your own browser localStorage and never uploaded to our servers.',
    body: `
      <section class="card">
        <h2>Information We Do Not Collect</h2>
        <p>TireRatioMatrix does not require registration, logins, or personal contact forms to use any calculator or dataset. Custom tire sizes and #hash URLs are processed entirely client-side inside your browser.</p>
        <h2>Browser Local Storage</h2>
        <p>We use browser <code>localStorage</code> strictly for two functional preferences: your dark/light color theme (<code>trm_theme_pref</code>) and your Saved Tire Fitment Binder (<code>trm_fitment_binder_v1</code>). Clearing site data removes both immediately.</p>
        <h2>Third-Party Advertising &amp; Analytics</h2>
        <p>When advertising partners (such as Google AdSense) are enabled on this domain, third-party vendors may use cookies to serve relevant ads based on prior visits. You may opt out of personalized advertising at any time via Google Ads Settings or your browser privacy controls.</p>
      </section>
    `
  },
  {
    dir: 'terms',
    title: `Terms of Use & Fitment Safety Disclaimer | ${SITE_NAME}`,
    h1: 'Terms of Use & Mechanical Safety Disclaimer',
    description: 'Terms of use for TireRatioMatrix engineering tables, tire clearance estimates, speedometer recalibration guidance, and trailer tire load calculations.',
    snippetTitle: 'Engineering Reference Disclaimer',
    snippetText: 'TireRatioMatrix provides nominal tire geometry, wheel fitment, axle gearing, and trailer load calculations strictly for informational planning. Actual tire dimensions vary by tread design and manufacturer mold; always verify physical clearance and door-jamb load ratings prior to installation.',
    body: `
      <section class="card">
        <h2>Nominal vs. Actual Molded Tire Dimensions</h2>
        <p>Nominal ISO metric and flotation tire codes (such as 285/70R17 or 35x12.50R20) can vary by ±0.3 to ±0.7 inches across manufacturers and tread styles (highway all-season vs aggressive mud-terrain). Always verify exact manufacturer spec sheets and test full steering lock plus suspension compression before highway operation.</p>
        <h2>Trailer GVWR &amp; Axle Compliance</h2>
        <p>Never exceed the lowest rated component in your towing assembly — including axle GAWR, wheel rim PSI/load rating, valve stem pressure rating, hitch coupler, or vehicle tow rating. TireRatioMatrix assumes no liability for mechanical wear, rubbing, speedometer citations, or towing incidents.</p>
        <h2>Open Dataset License</h2>
        <p>Original reference compilations published on TireRatioMatrix are licensed under Creative Commons Attribution 4.0 International (CC BY 4.0) with attribution to <code>https://tireratiomatrix.com</code>.</p>
      </section>
    `
  },
  {
    dir: 'contact',
    title: `Contact & Specification Correction Desk | ${SITE_NAME}`,
    h1: 'Contact TireRatioMatrix — Submit Fitment or Spec Updates',
    description: 'Report a truck model year fitment update, ST trailer tire load-index correction, or new tire size comparison request to the TireRatioMatrix editorial engineering team.',
    snippetTitle: 'How to Reach the Engineering Desk',
    snippetText: 'Spotted a new model-year wheel offset change, factory axle option, or tire comparison you want added to TireRatioMatrix? Contact our editorial engineering desk with your vehicle year, trim, suspension height, and wheel offset for review.',
    body: `
      <section class="card">
        <h2>Editorial &amp; Fitment Verification Desk</h2>
        <p><strong>Email:</strong> <code>specs@tireratiomatrix.com</code></p>
        <p><strong>What to include for truck fitment submissions:</strong> Vehicle year/make/model/trim, factory tire size, installed tire size, suspension lift/level height, wheel width &amp; offset (mm), and whether crash-bar or cab-mount trimming was required.</p>
        <p><strong>Data &amp; Licensing Inquiries:</strong> Reference our <a href="/about/">Engineering Methodology</a> and <a href="/terms/">Terms of Use</a> for CC BY 4.0 dataset attribution details.</p>
      </section>
    `
  }
];

COMPLIANCE_PAGES.forEach(p => {
  const canonicalPath = `/${p.dir}/`;
  const breadcrumbs = [
    { name: 'Home', url: '/' },
    { name: p.dir.replace('-', ' ').replace(/\b\w/g, c => c.toUpperCase()), url: canonicalPath }
  ];
  const mainHtml = `
    <section class="snippet-box" aria-label="Page Summary">
      <h2>${escapeHtml(p.snippetTitle)}</h2>
      <p>${escapeHtml(p.snippetText)}</p>
    </section>
    ${p.body}
  `;
  const jsonLdGraph = [
    buildWebAppNode(`${SITE_NAME} — ${p.h1}`, p.description, `${SITE_URL}${canonicalPath}`),
    buildDatasetNode(`${SITE_NAME} Documentation & Standards`, p.description, `${SITE_URL}${canonicalPath}`, ['tire geometry methodology', 'TRA tire standards', 'drivetrain gearing']),
    buildBreadcrumbNode(breadcrumbs)
  ];
  writePage(`${p.dir}/index.html`, renderLayout({
    title: p.title,
    description: p.description,
    h1: p.h1,
    canonicalPath,
    breadcrumbs,
    jsonLdGraph,
    mainHtml,
    sidebarLinks: DEFAULT_SIDEBAR
  }));
});

// 404.html (noindex, excluded from sitemap)
(function build404() {
  const title = `404 Page Not Found | ${SITE_NAME}`;
  const description = 'The requested tire size comparison, truck fitment chart, or axle ratio page could not be found. Use the quick-jump search or browse TireRatioMatrix.';
  const h1 = '404 — Tire Specification Page Not Found';
  const breadcrumbs = [{ name: 'Home', url: '/' }, { name: '404 Not Found', url: '/404.html' }];
  const mainHtml = `
    <section class="snippet-box" aria-label="Navigation Recovery">
      <h2>Locate Your Exact Tire &amp; Axle Spec</h2>
      <p>The URL you requested does not match an active tire comparison, truck fitment chart, trailer load table, or gear ratio guide. Use the Quick-Jump search bar above or return to the TireRatioMatrix homepage to explore all 296 calculators.</p>
    </section>
    <section class="card">
      <h2>Popular Destinations</h2>
      <div class="action-bar" style="margin-top:0">
        <a class="btn btn-primary" href="/">← Return to TireRatioMatrix Home</a>
        <a class="btn" href="/compare/265-70r17-vs-285-70r17/">265/70R17 vs 285/70R17</a>
        <a class="btn" href="/trucks/ford-f-150-2021-2026-4wd/">Ford F-150 Fitment</a>
        <a class="btn" href="/trailer-tires/st235-80r16-load-range-e/">ST235/80R16 Load E</a>
      </div>
    </section>
  `;
  const jsonLdGraph = [
    buildWebAppNode(SITE_NAME, description, `${SITE_URL}/`),
    buildDatasetNode(`${SITE_NAME} Index`, description, `${SITE_URL}/`, ['tire calculator']),
    buildBreadcrumbNode(breadcrumbs)
  ];
  writePage('404.html', renderLayout({
    title, description, h1, canonicalPath: '/404.html', breadcrumbs, jsonLdGraph, mainHtml, sidebarLinks: DEFAULT_SIDEBAR, noindex: true
  }));
})();

/* ============================================================================
 * 7. EDGE & DEPLOYMENT FILES IN dist/
 * ========================================================================== */
const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapUrls.map(u => `  <url><loc>${u}</loc><lastmod>${TODAY}</lastmod></url>`).join('\n')}
</urlset>
`;
fs.writeFileSync(path.join(DIST_DIR, 'sitemap.xml'), sitemapXml);

fs.writeFileSync(path.join(DIST_DIR, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: /*?*\nSitemap: ${SITE_URL}/sitemap.xml\n`);

fs.writeFileSync(path.join(DIST_DIR, 'ads.txt'), `# Replace pub-0000000000000000 with your Google AdSense Publisher ID\ngoogle.com, pub-0000000000000000, DIRECT, f08c47fec0942fa0\n`);

fs.writeFileSync(path.join(DIST_DIR, 'favicon.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="14" fill="#0f172a"/>
  <circle cx="32" cy="32" r="24" fill="none" stroke="#1d4ed8" stroke-width="7"/>
  <circle cx="32" cy="32" r="14" fill="none" stroke="#ea580c" stroke-width="4"/>
  <circle cx="32" cy="32" r="4.5" fill="#f8fafc"/>
</svg>
`);

fs.writeFileSync(path.join(DIST_DIR, 'manifest.json'), JSON.stringify({
  name: 'TireRatioMatrix — Tire Size, Speedometer & Effective Gear Ratio Calculator',
  short_name: 'TireRatio',
  start_url: '/',
  display: 'standalone',
  background_color: '#0b1120',
  theme_color: '#1d4ed8',
  icons: [{ src: '/favicon.svg', sizes: 'any', type: 'image/svg+xml' }]
}, null, 2));

fs.writeFileSync(path.join(DIST_DIR, '_headers'), `/assets/*\n  Cache-Control: public, max-age=31536000, immutable\n/*\n  X-Content-Type-Options: nosniff\n  X-Frame-Options: SAMEORIGIN\n`);

fs.writeFileSync(path.join(DIST_DIR, '_redirects'), `/index.html / 301\n`);

fs.writeFileSync(path.join(DIST_DIR, '.assetsignore'), `wrangler.jsonc\nsrc/\n`);

fs.writeFileSync(path.join(DIST_DIR, 'wrangler.jsonc'), JSON.stringify({
  name: 'tireratio-matrix',
  compatibility_date: '2025-09-27',
  assets: {
    directory: './',
    html_handling: 'force-trailing-slash',
    not_found_handling: '404-page'
  }
}, null, 2));

fs.mkdirSync(path.join(DIST_DIR, 'src'), { recursive: true });
fs.writeFileSync(path.join(DIST_DIR, 'src/build.js'), `console.log('[TireRatioMatrix] Pre-built static dist assets ready for Cloudflare deployment.');\n`);

/* ============================================================================
 * 8. BUILT-IN ZERO-FAULT QUALITY GATE AUDIT
 * ========================================================================== */
const FORBIDDEN_MFA = ['AD-OPS', 'Programmatic', 'CPM Bid', 'Auction #', 'Prebid', 'RPM:', 'Display Ad Slot', 'High-RPM'];
function scanDir(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      scanDir(full);
    } else if (/\.(html|css|js|json|xml|txt)$/.test(entry.name)) {
      const text = fs.readFileSync(full, 'utf8');
      for (const bad of FORBIDDEN_MFA) {
        if (text.includes(bad)) {
          throw new Error(`MFA violation "${bad}" found in ${full}`);
        }
      }
      if (entry.name.endsWith('.js') && text.includes('searchParams.set')) {
        throw new Error(`Forbidden searchParams.set found in ${full}`);
      }
    }
  }
}
scanDir(DIST_DIR);

if (builtIndexableCount !== 301 || sitemapUrls.length !== 301) {
  throw new Error(`Expected exactly 301 indexable pages, got ${builtIndexableCount} (sitemap: ${sitemapUrls.length})`);
}

console.log(`[TireRatioMatrix] Build succeeded: ${builtIndexableCount} indexable pages + 404.html compiled into dist/`);
console.log(`[TireRatioMatrix] Hashed assets: ${CSS_PATH}, ${JS_PATH}, /assets/tires-jump.json (${allJumpEntries.length} entries)`);
console.log(`[TireRatioMatrix] Zero-Fault Audit PASSED: 301 unique titles/H1s/descriptions, 0 MFA strings, 0 searchParams.set, 301 sitemap URLs.`);
