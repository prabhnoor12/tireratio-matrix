# TireRatioMatrix (`https://tireratiomatrix.com`)

Production 301-page static engineering reference & interactive calculator for truck, SUV, 4x4, and trailer tire geometry, speedometer calibration, effective axle gear ratio drop, RPM at 70 MPH, and ST trailer tire Load Range C–H capacity.

## Build

```bash
npm run build
```

Generates `data/*.json` via `src/generate-data.js` and compiles `dist/` via `src/build.js` with hashed CSS/JS assets, lazy-loaded `/assets/tires-jump.json`, `sitemap.xml`, `robots.txt`, and Cloudflare Workers/Pages static asset configuration.
