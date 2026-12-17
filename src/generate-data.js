/**
 * TireRatioMatrix — Automotive, Truck & Trailer Engineering Data Generator
 * Generates exact 120 comparisons, 80 trucks, 56 trailer tires, and 40 gear ratio JSON datasets.
 */
const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });

const RPM_CONST = 336.1352; // 63360 / (60 * PI)
const AXLE_SET = [3.31, 3.55, 3.73, 4.10];
const ALL_AXLES = [3.08, 3.21, 3.31, 3.42, 3.55, 3.73, 3.92, 4.10, 4.56, 4.88];

function round(n, d = 2) {
  const f = Math.pow(10, d);
  return Math.round(n * f) / f;
}

function slugify(str) {
  return String(str)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Parse either Metric ("265/70R17", "LT285/75R16") or Flotation ("35x12.50R20", "33x10.50R15")
 */
function parseTireSize(code) {
  const clean = code.trim().toUpperCase().replace(/^P|^LT|^ST/, '');
  let m = clean.match(/^(\d{3})\/(\d{2})R(\d{2}(?:\.5)?)$/);
  if (m) {
    const widthMm = Number(m[1]);
    const aspect = Number(m[2]);
    const rimIn = Number(m[3]);
    const widthIn = widthMm / 25.4;
    const sidewallIn = (widthMm * (aspect / 100)) / 25.4;
    const diameterIn = rimIn + 2 * sidewallIn;
    const circumferenceIn = Math.PI * diameterIn;
    const revsPerMile = 63360 / circumferenceIn;
    const minRim = round(Math.max(5.5, widthIn - 2.5) * 2, 0) / 2;
    const maxRim = round((widthIn - 0.5) * 2, 0) / 2;
    return {
      code,
      format: 'metric',
      widthMm,
      aspect,
      rimIn,
      widthIn: round(widthIn, 2),
      sidewallIn: round(sidewallIn, 2),
      diameterIn: round(diameterIn, 2),
      circumferenceIn: round(circumferenceIn, 2),
      revsPerMile: round(revsPerMile, 1),
      rimRange: `${minRim.toFixed(1)}"–${Math.max(minRim + 1.5, maxRim).toFixed(1)}"`
    };
  }
  m = clean.match(/^(\d{2}(?:\.\d)?)X(\d{2}(?:\.\d{1,2})?)R(\d{2})$/);
  if (m) {
    const diameterIn = Number(m[1]);
    const widthIn = Number(m[2]);
    const rimIn = Number(m[3]);
    const widthMm = Math.round(widthIn * 25.4);
    const sidewallIn = (diameterIn - rimIn) / 2;
    const aspect = Math.round((sidewallIn / widthIn) * 100);
    const circumferenceIn = Math.PI * diameterIn;
    const revsPerMile = 63360 / circumferenceIn;
    const minRim = widthIn >= 12.5 ? 8.5 : widthIn >= 11.5 ? 8.0 : 7.0;
    const maxRim = widthIn >= 12.5 ? 11.0 : widthIn >= 11.5 ? 10.0 : 9.0;
    return {
      code,
      format: 'flotation',
      widthMm,
      aspect,
      rimIn,
      widthIn: round(widthIn, 2),
      sidewallIn: round(sidewallIn, 2),
      diameterIn: round(diameterIn, 2),
      circumferenceIn: round(circumferenceIn, 2),
      revsPerMile: round(revsPerMile, 1),
      rimRange: `${minRim.toFixed(1)}"–${maxRim.toFixed(1)}"`
    };
  }
  throw new Error(`Unable to parse tire size: ${code}`);
}

function calcRpm(mph, axle, transRatio, diaIn) {
  return Math.round((mph * axle * transRatio * RPM_CONST) / diaIn);
}

/* ============================================================================
 * 1. TIRE COMPARISONS (120 High-Intent Pairs)
 * ========================================================================== */
const COMPARISON_PAIRS = [
  // 17-inch high-intent truck / Tacoma / Jeep / F-150 / Ram / 4Runner
  ['265/70R17', '285/70R17', 'Midsize & Half-Ton 31.6" to 32.7" All-Terrain Upgrade'],
  ['265/70R17', '275/70R17', 'Conservative Half-Inch Over-Stock Clearance Fitment'],
  ['265/70R17', '255/80R17', 'Pizza-Cutter Tall-Skinny 33" Overland Upgrade'],
  ['265/70R17', '285/75R17', '31.6" Stock to 33.8" Tall 34-Inch Leveled Upgrade'],
  ['265/70R17', '295/70R17', '31.6" OEM to Wide 33.3" Trail-Spec Tire Upgrade'],
  ['265/70R17', '315/70R17', 'Factory 31.6" to Raptor-Spec 34.4" 35-Inch Conversion'],
  ['265/70R17', '33x12.50R17', 'Metric OEM to Classic 33x12.50 Flotation Upgrade'],
  ['265/70R17', '35x12.50R17', 'Stock 31.6" to Full 35x12.50 Off-Road Conversion'],
  ['265/65R17', '265/70R17', 'Plus-Zero Aspect Ratio Sidewall Cushion Upgrade'],
  ['265/65R17', '275/70R17', 'Tacoma/4Runner SR5 to 32.2" Trail Tire Jump'],
  ['265/65R17', '285/70R17', '30.6" Street Tire to 32.7" Leveled All-Terrain'],
  ['265/65R17', '255/75R17', 'Standard SUV 30.6" to Wrangler-Spec 32.1" Narrow'],
  ['245/75R17', '265/70R17', 'Base Work Truck Narrow 31.5" to Wider 265 Footprint'],
  ['245/75R17', '285/70R17', 'Base Fleet 245/75R17 to 33-Class 285/70R17 Upgrade'],
  ['245/75R17', '255/80R17', 'Narrow Fleet Tire to 33.1" Tall-Skinny Mud Terrain'],
  ['245/75R17', '33x12.50R17', 'Wrangler Sport Stock to Wide 33x12.50 Trail Setup'],
  ['255/75R17', '285/70R17', 'Jeep Wrangler Sahara/Willys to Rubicon 33" Upgrade'],
  ['255/75R17', '315/70R17', 'Wrangler 32" OEM to 35-Class Raptor Metric Tire'],
  ['255/75R17', '35x12.50R17', '32.1" Factory Jeep Tire to 35x12.50 Rock Crawler'],
  ['275/70R17', '285/70R17', '32.2" vs 32.7" Half-Inch Height & Width Matchup'],
  ['275/70R17', '295/70R17', '32.2" to 33.3" Aggressive Stance & Sidewall Step'],
  ['275/70R17', '285/75R17', '32.2" Metric to True 33.8" Tall Overland Tire'],
  ['285/70R17', '285/75R17', 'Standard 33" vs True 34" Same-Width Height Upgrade'],
  ['285/70R17', '295/70R17', '32.7" vs 33.3" Rubicon & Tacoma Clearance Trade-Off'],
  ['285/70R17', '305/70R17', '285/70R17 vs Wide 33.8" 305-Section Stance Check'],
  ['285/70R17', '315/70R17', 'Rubicon 33" to 34.4" SAS/Raptor 35-Class Jump'],
  ['285/70R17', '33x12.50R17', 'Metric 285/70R17 vs Wide Flotation 33x12.50R17'],
  ['285/70R17', '35x12.50R17', '32.7" Leveled All-Terrain vs 35x12.50 Lifted Setup'],
  ['285/70R17', '37x12.50R17', 'Rubicon Stock 33" to Full 37x12.50 Axle-Stress Jump'],
  ['285/75R17', '315/70R17', 'Narrower 33.8" vs Wider 34.4" 17-Inch Trail Matchup'],
  ['285/75R17', '35x12.50R17', 'Tall Metric 34" vs Classic Flotation 35x12.50R17'],
  ['295/70R17', '315/70R17', '33.3" vs 34.4" High-Clearance 17-Inch Comparison'],
  ['295/70R17', '35x12.50R17', '33.3" Metric vs True 35x12.50R17 Off-Road Spec'],
  ['315/70R17', '35x12.50R17', 'Raptor/Sasquatch Metric 315 vs True 35x12.50R17'],
  ['315/70R17', '37x12.50R17', 'Raptor/Bronco 35" Factory to 37x12.50R17 Upgrade'],
  ['35x12.50R17', '37x12.50R17', '35-Inch vs 37-Inch Rock Crawler Gearing & Clearance'],
  ['33x12.50R17', '35x12.50R17', 'Classic 33" vs 35" Off-Road Tire Geometry Showdown'],
  ['235/75R17', '265/70R17', 'Base 2WD Truck 30.9" to Standard 31.6" 4WD Fitment'],
  ['255/80R17', '285/70R17', 'Pizza-Cutter 33.1" vs Traditional Wide 32.7" Tire'],
  ['265/70R17', '305/65R17', 'Standard 31.6" vs Wide-Footprint 32.6" Street/Trail'],

  // 18-inch high-intent F-150 / F-250 / Silverado / Sierra / Tundra / Ram
  ['275/65R18', '295/70R18', 'F-150/Silverado 32.1" OEM to 34.3" Leveled King'],
  ['275/65R18', '275/70R18', '32.1" Stock to 33.2" Zero-Rub Same-Width Upgrade'],
  ['275/65R18', '285/65R18', '32.1" OEM to 32.6" Slightly Wider Stock-Height Fit'],
  ['275/65R18', '285/70R18', '32.1" Factory to 33.7" True 34-Inch All-Terrain'],
  ['275/65R18', '285/75R18', 'Half-Ton 32.1" to Tall 34.8" 35-Class Narrow Metric'],
  ['275/65R18', '305/65R18', 'OEM 32.1" to Extra-Wide 33.6" 305-Section Fitment'],
  ['275/65R18', '33x12.50R18', 'Factory 275/65R18 to 33x12.50R18 Deep-Dish Setup'],
  ['275/65R18', '35x12.50R18', 'Half-Ton 32.1" Stock to Full 35x12.50R18 Lift'],
  ['265/65R18', '275/65R18', 'Silverado/Tahoe 31.6" to 32.1" Mild Half-Inch Step'],
  ['265/65R18', '275/70R18', '31.6" Highway Tire to 33.2" Load Range E Upgrade'],
  ['265/65R18', '285/65R18', '31.6" Stock to 32.6" Wider SUV/Truck Stance'],
  ['265/70R18', '275/70R18', 'Tundra/Silverado 32.6" vs 33.2" Trail Tire Step'],
  ['265/70R18', '285/70R18', '32.6" Stock to 33.7" Tall Leveled Metric Upgrade'],
  ['265/70R18', '295/70R18', 'Tundra/Sierra 32.6" to 34.3" Aggressive Leveled Tire'],
  ['265/70R18', '285/75R18', '32.6" OEM to Narrow 34.8" Tall 35-Class Clearance'],
  ['275/70R18', '295/70R18', 'Heavy-Duty 33.2" Stock to 34.3" Leveled Super Duty'],
  ['275/70R18', '285/75R18', 'F-250/Ram 2500 33.2" to 34.8" Tall Narrow Metric'],
  ['275/70R18', '35x12.50R18', '3/4-Ton 33.2" Stock to Classic 35x12.50R18 Upgrade'],
  ['275/70R18', '37x12.50R18', 'Super Duty 33.2" OEM to Lifted 37x12.50R18 Rig'],
  ['285/65R18', '295/70R18', '32.6" vs 34.3" Major Clearance & Ratio Shift'],
  ['285/70R18', '295/70R18', '33.7" vs 34.3" Half-Inch Leveled Truck Showdown'],
  ['285/75R18', '295/70R18', 'Tall-Skinny 34.8" vs Wider 34.3" HD Truck Matchup'],
  ['285/75R18', '35x12.50R18', 'Metric 34.8" Load-E vs Wide Flotation 35x12.50R18'],
  ['295/70R18', '35x12.50R18', '34.3" Metric Favorite vs True 35x12.50R18 Spec'],
  ['295/70R18', '305/70R18', '34.3" vs 34.8" Heavy-Duty Wide Tire Comparison'],
  ['255/70R18', '275/65R18', 'Wrangler Sahara / Base F-150 32.1" Width Upgrade'],
  ['255/70R18', '275/70R18', '32.1" Narrow Street Tire to 33.2" All-Terrain'],
  ['255/70R18', '285/65R18', 'Narrow 255 to Wide 285 Half-Inch Height Gain'],
  ['265/60R18', '265/65R18', 'Midsize SUV/Frontier Plus-Zero Sidewall Upgrade'],
  ['265/60R18', '275/65R18', 'Highway 30.5" SUV Tire to 32.1" All-Terrain Jump'],

  // 20-inch high-intent F-150 / Silverado / Ram / Super Duty / Tahoe / Yukon
  ['275/60R20', '35x12.50R20', 'Ram/F-150 33" OEM 20s to Full 35x12.50R20 Lift'],
  ['275/55R20', '275/60R20', 'F-150/Silverado 31.9" to 33.0" #1 No-Lift Upgrade'],
  ['275/55R20', '275/65R20', '31.9" Street 20s to 34.1" Tall Leveled All-Terrain'],
  ['275/55R20', '285/55R20', '31.9" OEM to 32.3" Slightly Wider Sport Truck Fit'],
  ['275/55R20', '285/60R20', '31.9" Stock to 33.5" Balanced Leveled 20" Tire'],
  ['275/55R20', '295/60R20', '31.9" Factory to 33.9" Wide Aggressive 20" Stance'],
  ['275/55R20', '305/55R20', '31.9" OEM to Wide 33.2" Street-Performance A/T'],
  ['275/55R20', '33x12.50R20', 'Stock 31.9" 20-Inch to Wide 33x12.50R20 Setup'],
  ['275/55R20', '35x12.50R20', '31.9" Factory 20s to 35x12.50R20 4-Inch Lift Jump'],
  ['275/60R20', '275/65R20', '33.0" Stock to 34.1" Narrow Tall Leveled Favorite'],
  ['275/60R20', '285/60R20', '33.0" OEM to 33.5" Half-Inch Height & Width Step'],
  ['275/60R20', '285/65R20', '33.0" Stock to 34.6" Tall 35-Class Metric Tire'],
  ['275/60R20', '295/60R20', '33.0" Factory to 33.9" Wide Leveled 20-Inch Fit'],
  ['275/60R20', '295/65R20', '33.0" OEM to Massive 35.1" Load-E Super Duty Tire'],
  ['275/60R20', '305/55R20', 'Tall 33.0" Narrow vs Wide 33.2" Low-Profile 20s'],
  ['275/60R20', '33x12.50R20', '33.0" Factory Metric vs Wide 33x12.50R20 Stance'],
  ['275/65R20', '285/65R20', 'Super Duty 34.1" Stock to 34.6" Load Range E Step'],
  ['275/65R20', '295/65R20', 'F-250/350 34.1" OEM to True 35.1" Metric Upgrade'],
  ['275/65R20', '35x12.50R20', 'HD Truck 34.1" OEM to Classic 35x12.50R20 Setup'],
  ['275/65R20', '37x12.50R20', 'Super Duty 34.1" Stock to Lifted 37x12.50R20 Rig'],
  ['285/60R20', '295/60R20', '33.5" vs 33.9" Half-Ton Leveled 20-Inch Showdown'],
  ['285/65R20', '295/65R20', '34.6" vs 35.1" Heavy-Duty Towing Metric Matchup'],
  ['285/65R20', '35x12.50R20', '34.6" Narrow 35-Class vs 35x12.50R20 Flotation'],
  ['295/60R20', '295/65R20', '33.9" vs 35.1" Sidewall Height & Clearance Check'],
  ['295/60R20', '35x12.50R20', '33.9" Leveled Metric vs 35x12.50R20 Lifted Setup'],
  ['295/65R20', '35x12.50R20', 'True 35.1" Metric vs 35x12.50R20 Section Width'],
  ['295/65R20', '37x12.50R20', '35.1" Metric Load-E vs 37x12.50R20 Show/Tow Rig'],
  ['35x12.50R20', '37x12.50R20', '35" vs 37" on 20-Inch Wheels Gearing & Torque Drop'],
  ['33x12.50R20', '35x12.50R20', '33" vs 35" Flotation on 20-Inch Aftermarket Rims'],
  ['265/50R20', '275/55R20', 'SUV Street 30.4" to Full-Size 31.9" Sidewall Gain'],

  // 16-inch high-intent Tacoma / 3rd Gen 4Runner / Classic 3/4-Ton / XJ / Frontier
  ['265/75R16', '285/75R16', 'Tacoma/HD Classic 31.6" to 32.8" 33-Inch Upgrade'],
  ['265/75R16', '255/85R16', '31.6" OEM to Tall-Skinny 33.1" Pizza-Cutter Tire'],
  ['265/75R16', '295/75R16', '31.6" Factory to 33.4" Wide Overland 16-Inch Fit'],
  ['265/75R16', '305/70R16', '31.6" Stock to Wide 32.8" Classic 16-Inch Stance'],
  ['265/75R16', '315/75R16', '31.6" OEM to Full 34.6" 35-Inch Mud Terrain Jump'],
  ['265/70R16', '265/75R16', 'Tacoma TRD Off-Road 30.6" to 31.6" #1 Stock Fit'],
  ['265/70R16', '285/75R16', 'Tacoma/Frontier 30.6" OEM to 32.8" Leveled 33s'],
  ['265/70R16', '255/85R16', '30.6" Factory to 33.1" Narrow High-Clearance Tire'],
  ['245/75R16', '265/75R16', 'Base Tacoma/Silverado 30.5" to 31.6" Standard Fit'],
  ['245/75R16', '285/75R16', 'Work Truck 30.5" to 32.8" Lifted All-Terrain Jump'],
  ['245/75R16', '235/85R16', 'Fleet 30.5" to Tall-Narrow 31.7" Heavy-Duty Dually'],
  ['235/85R16', '265/75R16', 'Dually Tall-Skinny 31.7" vs Wider 31.6" SRW Tire'],
  ['235/85R16', '255/85R16', '31.7" Narrow Work Tire to 33.1" Tall Overload Spec'],
  ['285/75R16', '315/75R16', 'Classic 33" (32.8") to True 35" (34.6") on 16s'],
  ['285/75R16', '295/75R16', '32.8" vs 33.4" 16-Inch Heavy-Duty Clearance Check'],
  ['285/75R16', '305/70R16', 'Same 32.8" Height — Narrower 285 vs Wider 305 Spec'],
  ['255/85R16', '285/75R16', 'Tall-Skinny 33.1" vs Standard Wide 32.8" Debate'],

  // 15-inch Jeep TJ/YJ/XJ & Classic 4x4 + 22-inch luxury truck upgrades
  ['235/75R15', '31x10.50R15', 'Classic Jeep/Ranger 28.9" to 31x10.50R15 Upgrade'],
  ['31x10.50R15', '33x12.50R15', 'Classic 31" Trail Rig to 33x12.50R15 Lift Upgrade'],
  ['33x12.50R15', '35x12.50R15', 'Classic 15-Inch 33" vs 35" Off-Road Re-Gear Check'],
];

if (COMPARISON_PAIRS.length !== 120) {
  throw new Error(`Expected 120 comparison pairs, got ${COMPARISON_PAIRS.length}`);
}

const comparisons = COMPARISON_PAIRS.map(([oemCode, newCode, subtitle], idx) => {
  const oem = parseTireSize(oemCode);
  const next = parseTireSize(newCode);
  const slug = `${slugify(oemCode)}-vs-${slugify(newCode)}`;
  const diaDiffIn = round(next.diameterIn - oem.diameterIn, 2);
  const diaDiffPct = round(((next.diameterIn / oem.diameterIn) - 1) * 100, 2);
  const widthDiffIn = round(next.widthIn - oem.widthIn, 2);
  const sidewallDiffIn = round(next.sidewallIn - oem.sidewallIn, 2);
  const clearanceGainIn = round(diaDiffIn / 2, 2);
  const actualAt35 = round(35 * (next.diameterIn / oem.diameterIn), 1);
  const actualAt60 = round(60 * (next.diameterIn / oem.diameterIn), 1);
  const actualAt70 = round(70 * (next.diameterIn / oem.diameterIn), 1);
  const revsDiff = round(next.revsPerMile - oem.revsPerMile, 1);

  const axleImpacts = AXLE_SET.map(ratio => {
    const effRatio = round(ratio * (oem.diameterIn / next.diameterIn), 2);
    const regearTarget = round(ratio * (next.diameterIn / oem.diameterIn), 2);
    const oemRpm70 = calcRpm(70, ratio, 0.67, oem.diameterIn);
    const newRpm70 = calcRpm(70, ratio, 0.67, next.diameterIn);
    return { ratio, effectiveRatio: effRatio, regearTarget, oemRpm70, newRpm70 };
  });

  let fitmentVerdict = 'Direct Stock Fit (No Lift Required)';
  let rubRisk = 'Low — fits factory suspension and OEM wheel offset cleanly on most trims.';
  if (diaDiffIn >= 2.8 || next.diameterIn >= 34.8) {
    fitmentVerdict = '3.5"–4.0" Suspension Lift + Trimming Recommended';
    rubRisk = 'High — expect crash-bar/pinch-weld contact, upper control arm (UCA) rub on stock +44mm wheels, and mandatory speedometer recalibration.';
  } else if (diaDiffIn >= 1.5 || next.diameterIn >= 33.2) {
    fitmentVerdict = '2.0"–2.5" Front Leveling Kit Required';
    rubRisk = 'Moderate — clears after front leveling kit; verify +12mm to +25mm offset wheels to avoid UCA contact at full lock.';
  } else if (diaDiffIn >= 0.8) {
    fitmentVerdict = 'Stock or Mild 1.5" Level (Check Full-Lock Clearance)';
    rubRisk = 'Low-to-Moderate — typically clears stock height, though aggressive mud-terrain shoulder lugs may kiss mud flaps at full lock.';
  }

  const speedoWarning = Math.abs(diaDiffPct) > 3.0
    ? `Exceeds the ±3.0% industry speedometer tolerance (${diaDiffPct > 0 ? '+' : ''}${diaDiffPct}%). Recalibrate PCM/BCM with FORScan, AlfaOBD, or an inline module to protect transmission shift points and ABS calibration.`
    : `Within the ±3.0% industry tolerance (${diaDiffPct > 0 ? '+' : ''}${diaDiffPct}%). Safe for daily driving without mandatory computer recalibration, though speed reads ${Math.abs(round(actualAt70 - 70, 1))} MPH ${diaDiffPct >= 0 ? 'slow' : 'fast'} at 70 MPH.`;

  return {
    id: idx + 1,
    slug,
    oemCode,
    newCode,
    shortLabel: `${oemCode} vs ${newCode}`,
    subtitle,
    oem,
    next,
    diaDiffIn,
    diaDiffPct,
    widthDiffIn,
    sidewallDiffIn,
    clearanceGainIn,
    actualAt35,
    actualAt60,
    actualAt70,
    revsDiff,
    axleImpacts,
    fitmentVerdict,
    rubRisk,
    speedoWarning
  };
});

/* ============================================================================
 * 2. TRUCK & SUV FITMENT PROFILES (80 Distinct Platforms)
 * ========================================================================== */
const TRUCK_RAW = [
  // Ford F-150 & F-Series (14)
  ['Ford F-150 (2021–2026) 4WD', '275/65R18', '275/60R20', '295/70R18', '35x12.50R20', '6x135', '+44mm', '+18mm to +25mm', 3.55, 'LT275/70R18 Load E (80 PSI / 3,640 lb)', 'Aluminum body with front crash bars; 2.25" level clears 34.3" cleanly without cutting crash bars.'],
  ['Ford F-150 (2015–2020) 4WD', '275/65R18', '275/60R20', '285/65R20', '35x12.50R18', '6x135', '+44mm', '+18mm to +20mm', 3.55, 'LT275/70R18 Load E (80 PSI / 3,640 lb)', 'SuperCrew crash bars limit stock width; +18mm offset clears 34" tires on a 2" Bilstein 5100 level.'],
  ['Ford F-150 (2009–2014) 4WD', '275/65R18', '275/70R18', '295/70R18', '35x12.50R18', '6x135', '+44mm', '+12mm to +18mm', 3.55, 'LT275/70R18 Load E (80 PSI / 3,640 lb)', 'No front crash bars; 2.5" level fits 34.3"–35" tires with minor lower valance trimming.'],
  ['Ford F-150 Tremor (2021–2026)', '275/70R18', '285/70R18', '295/70R18', '35x12.50R18', '6x135', '+34mm', '+12mm to +25mm', 3.73, 'LT275/70R18 Load C/E (50–80 PSI)', 'Factory 1.5" front lift and 3.73 Torsen front diff handle 34.5" tires with minimal gearing penalty.'],
  ['Ford F-150 Raptor (Gen 3 2021–2026)', '315/70R17', '315/70R17', '37x12.50R17', '37x13.50R17', '6x135', '+34mm', '0mm to +25mm', 4.10, 'LT315/70R17 Load C (50 PSI / 3,195 lb)', 'Factory 4.10 gears; 37" package includes modified fender liners and reinforced Fox Live Valve shocks.'],
  ['Ford F-150 PowerBoost Hybrid (2021–2026)', '275/60R20', '275/60R20', '275/65R20', '35x12.50R20', '6x135', '+44mm', '+20mm to +30mm', 3.73, 'LT275/65R20 Load E (80 PSI / 3,750 lb)', 'Heavier hybrid battery curb weight; stick to lighter SL or Load C/D 34" tires to preserve 20+ MPG.'],
  ['Ford F-150 Lightning EV (2022–2026)', '275/60R20', '275/60R20', '275/65R20', '285/65R20', '6x135', '+44mm', '+30mm to +44mm', 9.61, 'XL 116T EV-Spec (51 PSI / 2,756 lb)', 'Independent rear suspension; heavy Load E tires cut EV range by 12–18%. Prioritize low rolling resistance.'],
  ['Ford F-150 2WD (2015–2026)', '265/60R18', '265/70R17', '275/60R20', '285/70R17', '6x135', '+44mm', '+20mm to +34mm', 3.31, 'LT265/70R17 Load E (80 PSI / 3,195 lb)', 'Lower factory ride height than 4WD; 2.5" front leveling spindle unlocks 33" tires cleanly.'],
  ['Ford F-250 Super Duty (2023–2026) 4WD', '275/65R20', '285/75R18', '35x12.50R20', '37x12.50R20', '8x170', '+40mm', '+12mm to +20mm', 3.55, 'LT275/65R20 Load E (80 PSI / 3,750 lb)', 'Generous square wheel wells clear 35" tires on a 2" front coil level and 37" on a 3.5"–4" radius-arm lift.'],
  ['Ford F-250 Super Duty (2017–2022) 4WD', '275/70R18', '295/70R18', '35x12.50R18', '37x12.50R20', '8x170', '+40mm', '+12mm to +20mm', 3.55, 'LT275/70R18 Load E (80 PSI / 3,640 lb)', 'Factory 10-speed (2020+) or 6-speed TorqShift pairs well with 35s; re-gear gas 6.2L/7.3L to 4.30 for 37s.'],
  ['Ford F-250 Super Duty (2011–2016) 4WD', '275/65R18', '275/70R18', '295/70R18', '35x12.50R20', '8x170', '+40mm', '0mm to +18mm', 3.73, 'LT275/70R18 Load E (80 PSI / 3,640 lb)', 'Steel body era; 2.5" level clears 35x12.50 on +18mm offset with minor fender liner pull-back.'],
  ['Ford F-250 / F-350 Tremor (2020–2026)', '285/75R18', '285/75R18', '35x12.50R18', '37x12.50R18', '8x170', '+40mm', '+12mm to +25mm', 4.30, 'LT285/75R18 Load E (80 PSI / 4,080 lb)', 'Factory 2" lift and 35" Goodyear Wrangler Territory MT; gas 7.3L ships with 4.30 axles ready for 37s.'],
  ['Ford F-350 Super Duty SRW (2017–2026)', '275/65R20', '295/65R20', '35x12.50R20', '37x12.50R20', '8x170', '+40mm', '+12mm to +20mm', 3.55, 'LT295/65R20 Load E (80 PSI / 4,080 lb)', 'Requires 3,750+ lb per tire rating for heavy 5th-wheel pin weights; Load E/F 295/65R20 keeps full payload.'],
  ['Ford F-350 / F-450 Super Duty DRW Dually', '245/75R17', '255/80R17', '255/80R17', '285/75R17', '8x200', '+136mm', 'Stock Dually Spec', 4.10, 'LT245/75R17 Load E (80 PSI / 3,195 lb single)', 'Dual rear tire sidewall gap is critical; exceeding 255mm width without hub-centric spacers causes tire kiss under load.'],

  // Chevy & GMC (19)
  ['Chevy Silverado 1500 (2019–2026) 4WD', '275/60R20', '275/60R20', '285/60R20', '35x12.50R20', '6x139.7', '+28mm', '0mm to +18mm', 3.23, 'LT275/65R18 Load E (80 PSI / 3,415 lb)', 'T1XX chassis has tighter mud-flap brackets than Ford; mud-flap delete kit lets 2" level clear 33.8" cleanly.'],
  ['Chevy Silverado 1500 Trail Boss (2019–2026)', '275/65R18', '275/70R18', '295/70R18', '35x12.50R18', '6x139.7', '+26mm', '0mm to +18mm', 3.23, 'LT275/70R18 Load E (80 PSI / 3,640 lb)', 'Factory 2" lift; adding a 1.5" front leveling collar fits 295/70R18 (34.3") with aftermarket UCAs.'],
  ['Chevy Silverado 1500 ZR2 (2022–2026)', '275/70R18', '285/70R18', '295/70R18', '35x12.50R18', '6x139.7', '+26mm', '0mm to +18mm', 3.23, 'LT275/70R18 Load C/E (50–80 PSI)', 'Multimatic DSSV dampers + high-clearance steel bumper clear 33.5" stock and 35" with mud-flap bracket mod.'],
  ['Chevy Silverado 1500 (2014–2018) 4WD', '265/65R18', '275/55R20', '275/60R20', '33x12.50R20', '6x139.7', '+24mm', '0mm to +18mm', 3.42, 'LT265/70R18 Load E (80 PSI / 3,525 lb)', 'Square K2XX wheel arches require 4" lift for true 35s; 2.25" level fits 33" tires cleanly on +18mm wheels.'],
  ['Chevy Silverado 1500 (2007–2013) 4WD', '265/70R17', '275/65R18', '285/70R17', '35x12.50R18', '6x139.7', '+31mm', '0mm to +18mm', 3.42, 'LT265/70R17 Load E (80 PSI / 3,195 lb)', 'GMT900 platform; 2.5" level fits 285/70R17 (32.7") with NorCal fender mod needed for wider 33x12.50s.'],
  ['Chevy Silverado 2500HD (2020–2026) 4WD', '275/65R20', '285/75R18', '35x12.50R20', '37x12.50R20', '8x180', '+44mm', '+12mm to +20mm', 3.42, 'LT275/65R20 Load E (80 PSI / 3,750 lb)', 'Torsion-bar front suspension; 2" torsion keys + UCA upgrade clear 35x12.50R20 with minimal rear-liner trimming.'],
  ['Chevy Silverado 2500HD ZR2 (2024–2026)', '305/70R18', '305/70R18', '35x12.50R18', '37x12.50R18', '8x180', '+44mm', '+12mm to +25mm', 3.42, 'LT305/70R18 Load E (65 PSI / 3,750 lb)', 'Factory 1.5" lift and 35-inch Goodyear Territory MT; Duramax L5P torque handles 37" tires effortlessly.'],
  ['Chevy Silverado 2500HD (2011–2019) 4WD', '265/70R18', '275/70R18', '285/75R18', '35x12.50R20', '8x180', '+44mm', '+12mm to +20mm', 3.73, 'LT265/70R18 Load E (80 PSI / 3,525 lb)', 'Square fenders; 2" leveling keys fit 33.5"–34.5" cleanly while 35x12.50 requires 4" lift or NorCal mod.'],
  ['Chevy Silverado 3500HD DRW (2020–2026)', '235/80R17', '235/80R17', '255/80R17', '255/80R17', '8x210', '+135mm', 'Stock Dually Spec', 3.42, 'LT235/80R17 Load E (80 PSI / 3,085 lb single)', 'Heavy 36,000 lb GCWR tow rig; never downgrade load index below 120/117 when upsizing dual rear tires.'],
  ['GMC Sierra 1500 (2019–2026) 4WD', '275/60R20', '275/60R20', '285/60R20', '35x12.50R20', '6x139.7', '+28mm', '0mm to +18mm', 3.23, 'LT275/65R18 Load E (80 PSI / 3,415 lb)', 'Shares T1XX geometry with Silverado; 3.0L Duramax + 10-speed handles 34" tires with minimal fuel penalty.'],
  ['GMC Sierra 1500 AT4 (2019–2026)', '275/65R18', '275/70R18', '295/70R18', '35x12.50R18', '6x139.7', '+26mm', '0mm to +18mm', 3.23, 'LT275/70R18 Load E (80 PSI / 3,640 lb)', 'Factory 2" lift; mud-flap delete and 1.75" ReadyLift SST kit allow 295/60R20 or 295/70R18 fitment.'],
  ['GMC Sierra 1500 AT4X (2022–2026)', '275/70R18', '285/70R18', '295/70R18', '35x12.50R18', '6x139.7', '+26mm', '0mm to +18mm', 3.23, 'LT275/70R18 Load C/E (50–80 PSI)', 'Front & rear e-lockers with DSSV dampers; ideal sweet spot is 295/70R18 (34.3") on +12mm wheels.'],
  ['GMC Sierra 2500HD AT4 / Denali (2020–2026)', '275/65R20', '285/75R18', '35x12.50R20', '37x12.50R20', '8x180', '+44mm', '+12mm to +20mm', 3.42, 'LT275/65R20 Load E (80 PSI / 3,750 lb)', 'Upgrading to 295/65R20 (35.1" x 11.6") on factory 20s avoids fender rub while keeping 4,080 lb rating.'],
  ['Chevy Colorado (2023–2026) 4WD', '265/65R17', '265/70R17', '285/70R17', '33x12.50R17', '6x139.7', '+33mm', '+12mm to +25mm', 3.42, 'LT265/70R17 Load C/E (50–80 PSI)', '3rd Gen wider track clears 285/70R17 (32.7") on a 2" front level; Trail Boss ships with 2" lift stock.'],
  ['Chevy Colorado ZR2 / Bison (2023–2026)', '285/70R17', '285/70R17', '315/70R17', '35x12.50R17', '6x139.7', '+18mm', '0mm to +18mm', 3.42, 'LT285/70R17 Load C (50 PSI / 2,755 lb)', 'ZR2 ships with 33s and Bison ships with 35s (315/70R17) on AEV beadlock-capable rims and jounce shocks.'],
  ['Chevy Colorado (2015–2022) 4WD', '255/65R17', '265/65R17', '265/70R17', '285/70R17', '6x120', '+33mm', '+15mm to +25mm', 3.42, 'LT265/70R17 Load C (50 PSI / 2,535 lb)', 'Unique 6x120 bolt pattern; removing lower front air dam + 2" level clears 265/70R17 (31.6") zero-rub.'],
  ['GMC Canyon AT4 / AT4X (2023–2026)', '265/65R18', '275/70R18', '285/70R17', '35x12.50R17', '6x139.7', '+26mm', '0mm to +18mm', 3.42, 'LT285/70R17 Load C/E (50–80 PSI)', 'Factory 2" lift (3" on AT4X) clears 33" tires natively and 35" tires with minor inner fender trimming.'],
  ['Chevy Tahoe Z71 / Yukon AT4 (2021–2026)', '275/60R20', '275/60R20', '275/65R20', '35x12.50R20', '6x139.7', '+28mm', '+12mm to +25mm', 3.23, 'XL 275/60R20 (50 PSI / 2,679 lb)', 'Independent rear suspension; 2" leveling kit clears 33.5"–34" tires cleanly while retaining MagneRide.'],
  ['Chevy Suburban / GMC Yukon XL (2021–2026)', '275/60R20', '275/60R20', '285/60R20', '295/60R20', '6x139.7', '+28mm', '+18mm to +28mm', 3.23, 'LT275/60R20 Load E (80 PSI / 3,195 lb)', 'Long-wheelbase family tow SUV; upgrading to Load D/E 275/60R20 eliminates trailer sway under 7,500 lb loads.'],

  // Ram 1500 / 2500 / 3500 (9)
  ['Ram 1500 DT (2019–2026) 4WD', '275/55R20', '275/60R20', '295/60R20', '35x12.50R20', '6x139.7', '+19mm', '0mm to +18mm', 3.92, 'LT275/60R20 Load E (80 PSI / 3,195 lb)', 'Switched to 6-lug (6x139.7); 2.5" level fits 34"–35" tires, and factory 3.92 axle preserves strong towing pull.'],
  ['Ram 1500 Rebel (2019–2026)', '275/70R18', '285/70R18', '295/70R18', '35x12.50R18', '6x139.7', '+18mm', '0mm to +18mm', 3.92, 'LT275/70R18 Load E (80 PSI / 3,640 lb)', 'Factory 1" lift + Bilstein shocks + 3.92 gears make 295/70R18 (34.3") an effortless leveled upgrade.'],
  ['Ram 1500 TRX / RHO (2021–2026)', '325/65R18', '325/65R18', '37x12.50R18', '37x13.50R18', '6x139.7', '+19mm', '0mm to +18mm', 3.55, 'LT325/65R18 Load D (65 PSI / 3,860 lb)', 'Widebody fenders clear 35" stock; 1.5" spring perch collar lets TRX/RHO clear 37x12.50R18 cleanly.'],
  ['Ram 1500 DS Classic (2009–2018) 4WD', '275/60R20', '275/60R20', '285/65R20', '35x12.50R20', '5x139.7', '+19mm', '0mm to +12mm', 3.92, 'LT275/60R20 Load E (80 PSI / 3,195 lb)', '5-lug (5x5.5") hub; Bilstein 5100s at 2.8" clear 35x12.50 with aftermarket upper control arms.'],
  ['Ram 2500 (2019–2026) 4WD', '275/70R18', '285/75R18', '35x12.50R18', '37x12.50R20', '8x165.1', '+43mm', '+12mm to +20mm', 3.73, 'LT275/70R18 Load E (80 PSI / 3,640 lb)', 'Solid front axle + coil rear; Carli 2.5" leveling kit fits 37x12.50R17/18 on +18mm wheels cleanly!'],
  ['Ram 2500 (2014–2018) 4WD', '275/70R18', '285/75R18', '35x12.50R18', '37x12.50R18', '8x165.1', '+43mm', '+12mm to +20mm', 3.73, 'LT275/70R18 Load E (80 PSI / 3,640 lb)', '6.7L Cummins diesel with 3.42/3.73 gears pulls 35" tires effortlessly; watch radius arm rub at full lock.'],
  ['Ram 2500 Power Wagon (2019–2026)', '285/70R17', '285/75R17', '35x12.50R17', '37x12.50R17', '8x165.1', '+43mm', '+12mm to +25mm', 4.10, 'LT285/70R17 Load D (65 PSI / 3,195 lb)', 'Factory 2" lift, front/rear lockers, and 4.10 axles clear 35" stock and 37" with zero lift added on +18mm rims.'],
  ['Ram 3500 SRW (2019–2026) 4WD', '275/70R18', '295/70R18', '35x12.50R20', '37x12.50R20', '8x165.1', '+43mm', '+12mm to +20mm', 3.73, 'LT285/75R18 Load E (80 PSI / 4,080 lb)', 'High-output Cummins 1,075 lb-ft torque demands Load E/F tires rated ≥3,750 lb/tire for heavy gooseneck loads.'],
  ['Ram 3500 DRW Dually (2019–2026)', '235/80R17', '235/80R17', '255/80R17', '255/80R17', '8x200', '+136mm', 'Stock Dually Spec', 4.10, 'LT235/80R17 Load E (80 PSI / 3,085 lb single)', 'Dual rear steel/alloy rims fit 255/80R17 (33.1") pizza-cutters without rear wheel spacers or sidewall rubbing.'],

  // Toyota & Lexus (14)
  ['Toyota Tacoma (4th Gen 2024–2026) 4WD', '265/70R17', '285/70R17', '285/75R17', '35x12.50R17', '6x139.7', '+55mm', '+25mm to +35mm', 3.58, 'LT265/70R17 Load C/E (50–80 PSI)', 'TNGA-F chassis accepts 33" (285/70R17) stock on high-positive offset wheels after removing front crash plate.'],
  ['Toyota Tacoma TRD Pro / Trailhunter (2024–2026)', '265/70R18', '285/70R18', '35x12.50R17', '35x12.50R17', '6x139.7', '+20mm', '+15mm to +25mm', 3.58, 'LT265/70R18 Load C (50 PSI / 2,679 lb)', 'i-FORCE MAX hybrid 465 lb-ft torque turns 34"–35" tires strongly without needing immediate re-gearing.'],
  ['Toyota Tacoma (3rd Gen 2016–2023) 4WD', '265/70R16', '265/75R16', '285/75R16', '35x12.50R17', '6x139.7', '+25mm', '0mm to +12mm', 3.91, 'LT265/75R16 Load C/E (50–80 PSI)', '265/75R16 (31.6") is max zero-rub stock; 285/75R16 or 285/70R17 needs 2.5" lift + cab mount chop (CMC). Re-gear to 4.88/5.29 for 33s–35s.'],
  ['Toyota Tacoma TRD Pro (2017–2023)', '265/70R16', '265/75R16', '285/75R16', '33x12.50R17', '6x139.7', '+13mm', '0mm to +12mm', 3.91, 'LT265/75R16 Load C (50 PSI / 2,470 lb)', 'Factory 1" Fox front lift fits 265/75R16 or 255/85R16 pizza-cutters without a cab mount chop.'],
  ['Toyota Tacoma (2nd Gen 2005–2015) 4WD', '265/70R16', '265/75R16', '285/75R16', '35x12.50R17', '6x139.7', '+30mm', '0mm to +10mm', 3.73, 'LT265/75R16 Load C/E (50–80 PSI)', '4.0L V6 low-end torque pulls 33s better than 3rd Gen; 2.5" lift + CMC clears 285/75R16 cleanly.'],
  ['Toyota Tundra (3rd Gen 2022–2026) 4WD', '265/70R18', '275/70R18', '295/70R18', '35x12.50R18', '6x139.7', '+60mm', '+20mm to +35mm', 3.31, 'LT275/70R18 Load E (80 PSI / 3,640 lb)', 'Switched to 6x139.7 high-offset hub; twin-turbo V6 + 10-speed handles 35" tires well on a 3" TRD lift.'],
  ['Toyota Tundra TRD Pro (2022–2026)', '285/65R18', '285/70R18', '295/70R18', '35x12.50R18', '6x139.7', '+47mm', '+18mm to +35mm', 3.31, 'LT285/65R18 Load E (80 PSI / 3,640 lb)', 'Factory 1.1" Fox front lift clears 34.3"–35" tires once mud-flap brackets are pinned back.'],
  ['Toyota Tundra (2nd Gen 2007–2021) 4WD', '275/65R18', '275/70R18', '295/70R18', '35x12.50R18', '5x150', '+60mm', '+18mm to +25mm', 4.30, 'LT275/70R18 Load E (80 PSI / 3,640 lb)', '5.7L V8 ships with legendary 4.30 gears — pulls 35" tires effortlessly without re-gearing!'],
  ['Toyota 4Runner (6th Gen 2025–2026) 4WD', '265/70R17', '285/70R17', '285/75R17', '35x12.50R17', '6x139.7', '+55mm', '+20mm to +35mm', 3.58, 'LT265/70R17 Load C/E (50–80 PSI)', 'Shares TNGA-F architecture with 4th Gen Tacoma; 33" tires fit stock on TRD Off-Road and TRD Pro.'],
  ['Toyota 4Runner (5th Gen 2010–2024) 4WD', '265/70R17', '275/70R17', '285/70R17', '35x12.50R17', '6x139.7', '+15mm', '0mm to +15mm', 3.73, 'LT265/70R17 Load C (50 PSI / 2,535 lb)', '5-speed auto feels sluggish on heavy Load E 33s; 285/70R17 Load C on 2.5" lift + fender push-forward is gold standard.'],
  ['Toyota 4Runner TRD Pro (2015–2024)', '265/70R17', '275/70R17', '285/70R17', '285/75R17', '6x139.7', '+4mm', '0mm to +10mm', 3.73, 'LT265/70R17 Load C (50 PSI / 2,535 lb)', 'Factory +4mm TRD wheels push tires outward; 275/70R17 clears stock, 285/70R17 needs minor front bumper trim.'],
  ['Toyota Land Cruiser 250 (2024–2026)', '265/70R18', '275/70R18', '285/70R18', '35x12.50R17', '6x139.7', '+55mm', '+25mm to +35mm', 3.58, 'LT275/70R18 Load E (80 PSI / 3,640 lb)', 'Full-time 4WD hybrid clears 33.2" stock and 34.3"–35" with 2" Westcott preload collar + positive offset rims.'],
  ['Toyota Sequoia (3rd Gen 2023–2026) 4WD', '265/60R20', '275/60R20', '285/65R20', '35x12.50R18', '6x139.7', '+60mm', '+20mm to +35mm', 3.31, 'LT275/60R20 Load E (80 PSI / 3,195 lb)', 'Heavy 6,000+ lb SUV; stick to Load E 34" tires when towing boats or campers over 7,000 lbs.'],
  ['Lexus GX460 / GX550 Overtrail (2014–2026)', '265/60R18', '265/70R18', '285/70R17', '35x12.50R17', '6x139.7', '+25mm', '+15mm to +35mm', 3.91, 'LT265/70R18 Load C/E (50–80 PSI)', 'GX550 Overtrail fits 33" stock (265/70R18) and 34"–35" leveled; GX460 requires front bumper trim for 33s.'],

  // Jeep & Ford Bronco / Ranger (14)
  ['Jeep Wrangler JL Sport / Sahara (2018–2026)', '245/75R17', '285/70R17', '315/70R17', '35x12.50R17', '5x127', '+44mm', '0mm to +12mm', 3.45, 'LT285/70R17 Load C (50 PSI / 2,755 lb)', 'Lower fenders + 3.45 Dana 35 rear axle; 2.5" lift clears 35s, but re-gear to 4.56 before running 35x12.50s.'],
  ['Jeep Wrangler JL Rubicon (2018–2026)', '285/70R17', '315/70R17', '35x12.50R17', '37x12.50R17', '5x127', '+44mm', '0mm to +12mm', 4.10, 'LT285/70R17 Load C (50 PSI / 2,755 lb)', 'High-line fenders + 4.10 Dana 44s clear 35" stock for street and 37" on a 2.5"–3.5" lift (re-gear to 4.88 for 37s).'],
  ['Jeep Wrangler JL Rubicon 392 / Xtreme 35', '315/70R17', '315/70R17', '37x12.50R17', '38x13.50R17', '5x127', '+12mm', '-12mm to +12mm', 4.56, 'LT315/70R17 Load C (50 PSI / 3,195 lb)', 'Factory 4.56 axles + reinforced tailgate hinge handle 37x12.50R17 smoothly with a 2.5" coil spring lift.'],
  ['Jeep Wrangler JK Sport / Sahara (2007–2018)', '255/75R17', '285/70R17', '33x12.50R17', '35x12.50R17', '5x127', '+44mm', '-12mm to 0mm', 3.21, 'LT285/70R17 Load C (50 PSI / 2,755 lb)', '3.21 gears feel severely bogged down on 35s; pair 2.5"–3.5" lift with 4.56 re-gear and heavy-duty ball joints.'],
  ['Jeep Wrangler JK Rubicon (2007–2018)', '255/75R17', '285/70R17', '35x12.50R17', '37x12.50R17', '5x127', '+44mm', '-12mm to 0mm', 4.10, 'LT285/70R17 Load C (50 PSI / 2,755 lb)', 'Factory 4.10 Dana 44s handle 35s well; flat fender flares + 2.5" lift give generous articulation.'],
  ['Jeep Gladiator JT Sport / Overland (2020–2026)', '245/75R17', '285/70R17', '35x12.50R17', '37x12.50R17', '5x127', '+44mm', '0mm to +12mm', 3.73, 'LT285/70R17 Load C/E (50–80 PSI)', 'Max Tow package adds wide Dana 44 axles and 4.10 gears — ideal for towing 7,000+ lbs on 33"–35" tires.'],
  ['Jeep Gladiator JT Rubicon / Mojave (2020–2026)', '285/70R17', '315/70R17', '35x12.50R17', '37x12.50R17', '5x127', '+44mm', '0mm to +12mm', 4.10, 'LT285/70R17 Load C (50 PSI / 2,755 lb)', 'Factory 4.10 gears + high-clearance flares clear 35" tires stock and 37" on a 2.5" lift (4.88 re-gear recommended).'],
  ['Jeep Grand Cherokee Trailhawk (2017–2026)', '265/60R18', '265/65R18', '275/65R18', '275/65R18', '5x127', '+56mm', '+35mm to +45mm', 3.45, 'XL 265/65R18 (50 PSI / 2,601 lb)', 'Quadra-Lift air suspension limits upper ball-joint bolt clearance; 32.1" (275/65R18) is the safe ceiling.'],
  ['Ford Bronco Base / Big Bend (2021–2026)', '255/70R16', '285/70R17', '315/70R17', '35x12.50R17', '6x139.7', '+55mm', '+18mm to +35mm', 3.73, 'LT285/70R17 Load C (50 PSI / 2,755 lb)', 'Removing bolt-on crash bars + 2" perch collar lets non-Sasquatch Broncos clear 35s cleanly.'],
  ['Ford Bronco Badlands / Sasquatch (2021–2026)', '315/70R17', '315/70R17', '37x12.50R17', '37x12.50R17', '6x139.7', '+30mm', '0mm to +25mm', 4.70, 'LT315/70R17 Load C (50 PSI / 3,195 lb)', 'Factory 4.70 gears are already primed for 37x12.50R17! Add 2" lift + heavy-duty steering tie-rod sleeves.'],
  ['Ford Bronco Sport Badlands (2021–2026)', '225/65R17', '245/65R17', '245/70R17', '245/70R17', '5x108', '+37mm', '+30mm to +38mm', 3.81, 'XL 245/65R17 (50 PSI / 2,149 lb)', 'Unibody C2 crossover; 245/65R17 (29.5") is the #1 zero-rub upgrade without trimming pinch welds.'],
  ['Ford Ranger (2024–2026) 4WD', '255/70R17', '265/70R17', '285/70R17', '33x12.50R17', '6x139.7', '+55mm', '+25mm to +35mm', 3.73, 'LT265/70R17 Load C/E (50–80 PSI)', 'Next-Gen T6.2 widens front wheel wells; 2" leveling kit fits 285/70R17 (32.7") with factory crash bars intact.'],
  ['Ford Ranger (2019–2023) 4WD', '255/65R17', '265/70R17', '285/70R17', '33x12.50R17', '6x139.7', '+55mm', '+20mm to +35mm', 3.73, 'LT265/70R17 Load C/E (50–80 PSI)', 'Front crash bars restrict stock fitment to 31.6"; aftermarket high-clearance crash bars unlock 32.7"–33" tires.'],
  ['Ford Ranger Raptor (2024–2026)', '285/70R17', '285/70R17', '315/70R17', '35x12.50R17', '6x139.7', '+55mm', '+25mm to +35mm', 4.27, 'LT285/70R17 Load C (50 PSI / 2,755 lb)', 'Factory 4.27 gears + 405 hp twin-turbo V6 turn 35s effortlessly with a 1.5"–2" spring perch collar.'],

  // Nissan, Honda, Rivian, Subaru, Other (10)
  ['Nissan Frontier (2022–2026) PRO-4X', '265/70R17', '265/70R17', '285/70R17', '285/75R17', '6x114.3', '+30mm', '+12mm to +25mm', 3.69, 'LT265/70R17 Load C (50 PSI / 2,535 lb)', 'Unique 6x114.3 (6x4.5") bolt pattern; 2.5" lift + melt-mod on fender liner clears 285/70R17 (32.7") cleanly.'],
  ['Nissan Frontier (2005–2021) 4WD', '265/75R16', '265/75R16', '285/75R16', '285/75R16', '6x114.3', '+30mm', '+12mm to +25mm', 3.36, 'LT265/75R16 Load C/E (50–80 PSI)', 'Stock fits 31.6" (265/75R16); Titan-swap suspension + 2.5" lift unlocks 33" tires with wide track stability.'],
  ['Nissan Titan / Titan PRO-4X (2017–2024)', '275/70R18', '275/70R18', '295/70R18', '35x12.50R18', '6x139.7', '+25mm', '0mm to +18mm', 3.69, 'LT275/70R18 Load E (80 PSI / 3,640 lb)', '5.6L V8 + 9-speed auto pulls 34.3" (295/70R18) cleanly on a 2" front level with minor pinch-weld flattening.'],
  ['Nissan Titan XD Cummins / Gas (2016–2024)', '275/65R18', '275/70R18', '295/70R18', '35x12.50R20', '6x139.7', '+25mm', '+12mm to +20mm', 3.92, 'LT275/65R18 Load E (80 PSI / 3,415 lb)', 'Heavy-duty frame with 6-lug HD hubs; Load E tires mandatory to support 11,000+ lb gooseneck capacity.'],
  ['Ford Maverick AWD / Tremor (2022–2026)', '225/65R17', '245/65R17', '245/70R17', '245/70R17', '5x108', '+37.5mm', '+30mm to +38mm', 3.81, 'XL 245/65R17 (50 PSI / 2,149 lb)', '245/65R17 (29.5") fits zero-rub stock; 1.5"–2" lift clears 245/70R17 (30.5") without cutting strut towers.'],
  ['Ford Expedition Timberline / 4WD (2018–2026)', '275/55R20', '275/60R20', '285/70R18', '295/70R18', '6x135', '+44mm', '+18mm to +30mm', 3.73, 'LT275/65R18 Load E (80 PSI / 3,415 lb)', '3.73 heavy-duty tow package + EcoBoost V6 pulls 33" tires effortlessly; Timberline fits 32.6" stock.'],
  ['Honda Ridgeline TrailSport (2021–2026)', '245/60R18', '245/65R18', '265/60R18', '265/65R18', '5x120', '+55mm', '+38mm to +50mm', 4.33, 'XL 245/60R18 (50 PSI / 2,039 lb)', 'Unibody i-VTM4 AWD; 265/60R18 (30.5") fits on a 1.5" spacer lift while preserving smooth highway ride.'],
  ['Rivian R1T / R1S All-Terrain (2022–2026)', '275/65R20', '275/65R20', '285/65R20', '35x12.50R20', '5x139.7', '+48mm', '+35mm to +48mm', 12.6, 'LT275/65R20 116H EV-AT (48 PSI / 2,756 lb)', '7,000+ lb EV curb weight requires ≥116 load index; air suspension clears 34.1" stock and 34.6" max safely.'],
  ['Subaru Outback Wilderness (2022–2026)', '225/65R17', '235/65R17', '245/65R17', '245/65R17', '5x114.3', '+48mm', '+35mm to +45mm', 4.44, 'SL 235/65R17 (44 PSI / 1,984 lb)', 'Factory 9.5" ground clearance and 4.44 final drive; 235/65R17 (29.0") clears cleanly without mud-flap rub.'],
  ['Tesla Cybertruck AWD / Cyberbeast (2024–2026)', '285/65R20', '285/65R20', '295/65R20', '35x12.50R20', '6x139.7', '+50mm', '+25mm to +45mm', 11.9, 'LT285/65R20 123H EV-AT (50 PSI / 3,417 lb)', 'Ships with 34.6" bespoke EV tires; aftermarket Load E 35" tires require ≥123 load index and drop range ~10%.']
];

if (TRUCK_RAW.length !== 80) {
  throw new Error(`Expected 80 trucks, got ${TRUCK_RAW.length}`);
}

const trucks = TRUCK_RAW.map((t, idx) => {
  const [name, oemCode, maxStockCode, maxLeveledCode, maxLiftedCode, boltPattern, oemOffset, idealOffset, axleRatio, towSpec, fitmentNote] = t;
  const oem = parseTireSize(oemCode);
  const stockMax = parseTireSize(maxStockCode);
  const leveledMax = parseTireSize(maxLeveledCode);
  const liftedMax = parseTireSize(maxLiftedCode);
  const effLeveledRatio = round(axleRatio * (oem.diameterIn / leveledMax.diameterIn), 2);
  const effLiftedRatio = round(axleRatio * (oem.diameterIn / liftedMax.diameterIn), 2);
  const speedoLeveled70 = round(70 * (leveledMax.diameterIn / oem.diameterIn), 1);
  const speedoLifted70 = round(70 * (liftedMax.diameterIn / oem.diameterIn), 1);
  const clearanceLeveledIn = round((leveledMax.diameterIn - oem.diameterIn) / 2, 2);
  const clearanceLiftedIn = round((liftedMax.diameterIn - oem.diameterIn) / 2, 2);
  const isEV = axleRatio > 6;

  return {
    id: idx + 1,
    slug: slugify(name),
    name,
    shortLabel: `${name} Tire Size & Gear Spec`,
    oemCode,
    maxStockCode,
    maxLeveledCode,
    maxLiftedCode,
    oem,
    stockMax,
    leveledMax,
    liftedMax,
    boltPattern,
    oemOffset,
    idealOffset,
    axleRatio,
    isEV,
    effLeveledRatio,
    effLiftedRatio,
    speedoLeveled70,
    speedoLifted70,
    clearanceLeveledIn,
    clearanceLiftedIn,
    towSpec,
    fitmentNote
  };
});

/* ============================================================================
 * 3. ST / LT TRAILER TIRES (56 Pages)
 * ========================================================================== */
const TRAILER_CORE = [
  // [size, loadRange, ply, loadIndex, singleLbs, maxPsi, speedRating, maxMph, diaIn, widthIn, rimSize, boltRec, trailerUse, axleConfig]
  ['ST175/80R13', 'C', 6, '91', 1360, 50, 'M', 81, 24.0, 6.9, '13x4.5"', '5x4.5"', 'Lightweight Utility & Single-Axle Jon Boat Trailer', 'Single 2,000–2,500 lb'],
  ['ST175/80R13', 'D', 8, '97', 1610, 65, 'M', 81, 24.0, 6.9, '13x4.5"', '5x4.5"', 'Heavy-Duty Compact Boat & Landscape Trailer', 'Single 3,000 lb'],
  ['ST185/80R13', 'C', 6, '94', 1480, 50, 'M', 81, 24.7, 7.3, '13x5.0"', '5x4.5"', 'Compact Enclosed Cargo & Pop-Up Camper', 'Single 2,500–3,000 lb'],
  ['ST185/80R13', 'D', 8, '99', 1710, 65, 'M', 81, 24.7, 7.3, '13x5.0"', '5x4.5"', 'Heavy-Duty 13-Inch Tandem Boat & Utility Trailer', 'Tandem 3,500 lb'],
  ['ST205/75R14', 'C', 6, '100', 1760, 50, 'M', 81, 26.1, 8.0, '14x5.5"', '5x4.5"', 'Standard 3,500 lb Single-Axle Boat & Utility Trailer', 'Single 3,500 lb'],
  ['ST205/75R14', 'D', 8, '105', 2040, 65, 'N', 87, 26.1, 8.0, '14x5.5"', '5x4.5"', 'Upgraded 3,500 lb Travel Trailer & Bass Boat (Extra Margin)', 'Single 3,500 lb'],
  ['ST215/75R14', 'C', 6, '102', 1870, 50, 'M', 81, 26.7, 8.5, '14x6.0"', '5x4.5"', 'Mid-Size Single-Axle Travel Trailer & Fiberglass Boat', 'Single 3,500 lb'],
  ['ST215/75R14', 'D', 8, '108', 2200, 65, 'N', 87, 26.7, 8.5, '14x6.0"', '5x4.5"', 'Heavy-Load 14-Inch Tandem Boat & Enclosed Cargo', 'Tandem 3,500–4,400 lb'],
  ['ST205/75R15', 'C', 6, '101', 1820, 50, 'M', 81, 27.1, 8.0, '15x5.5"', '5x4.5"', '3,500 lb Utility, Landscaper & Small Travel Trailer', 'Single 3,500 lb'],
  ['ST205/75R15', 'D', 8, '107', 2150, 65, 'N', 87, 27.1, 8.0, '15x5.5"', '5x4.5"', 'Tandem 3,500 lb Enclosed Cargo & Car Hauler Upgrade', 'Tandem 3,500 lb'],
  ['ST205/75R15', 'E', 10, '111', 2400, 80, 'N', 87, 27.1, 8.0, '15x5.5"', '5x4.5" / 6x5.5"', 'High-PSI Highway Travel Trailer & Heavy Utility', 'Tandem 3,500–4,400 lb'],
  ['ST225/75R15', 'D', 8, '113', 2540, 65, 'M', 81, 28.3, 8.8, '15x6.0"', '6x5.5"', 'Standard 5,200 lb Tandem Travel Trailer & Car Hauler', 'Tandem 5,200 lb'],
  ['ST225/75R15', 'E', 10, '117', 2830, 80, 'N', 87, 28.3, 8.8, '15x6.0"', '6x5.5"', 'Heavy-Duty 5,200 lb Equipment, Horse & RV Trailer', 'Tandem 5,200 lb'],
  ['ST225/75R15', 'F', 12, '121', 3195, 95, 'M', 81, 28.3, 8.8, '15x6.0" HD', '6x5.5"', 'Max-Capacity 15-Inch Steel-Belted Dump & 6,000 lb Axle', 'Tandem 6,000 lb'],
  ['ST235/80R16', 'E', 10, '123', 3520, 80, 'N', 87, 30.8, 9.3, '16x6.0"', '8x6.5"', 'Standard 7,000 lb Tandem Dump, Equipment & 5th Wheel', 'Tandem 7,000 lb'],
  ['ST235/80R16', 'F', 12, '126', 3750, 95, 'M', 81, 30.8, 9.3, '16x6.0" HD', '8x6.5"', 'Upgraded 7,000 lb Skid-Steer & Heavy 5th Wheel RV', 'Tandem 7,000 lb'],
  ['ST235/80R16', 'G', 14, '129', 4080, 110, 'M', 81, 30.8, 9.3, '16x6.0" (110 PSI Rim)', '8x6.5"', 'All-Steel Commercial 7,000–8,000 lb Gooseneck & Dump', 'Tandem 7,000–8,000 lb'],
  ['ST235/85R16', 'E', 10, '125', 3640, 80, 'N', 87, 31.7, 9.3, '16x6.0"', '8x6.5"', 'High-Clearance 7,000 lb Tandem Livestock & Gooseneck', 'Tandem 7,000 lb'],
  ['ST235/85R16', 'F', 12, '128', 3960, 95, 'M', 81, 31.7, 9.3, '16x6.0" HD', '8x6.5"', 'Heavy 7,000–8,000 lb Flatbed & Toy Hauler 5th Wheel', 'Tandem 7,000–8,000 lb'],
  ['ST235/85R16', 'G', 14, '132', 4400, 110, 'M', 81, 31.7, 9.3, '16x6.0" (110 PSI Rim)', '8x6.5"', 'Commercial All-Steel 8,000 lb Axle & Hotshot Flatbed', 'Tandem 8,000 lb'],
  ['ST225/90R16', 'E', 10, '122', 3440, 80, 'M', 81, 31.9, 8.9, '16x6.0"', '8x6.5"', 'Narrow Tall 16-Inch Livestock & Dual-Wheel Gooseneck', 'Tandem 7,000 lb'],
  ['ST215/75R17.5', 'H', 16, '135', 4805, 125, 'L', 75, 30.2, 8.5, '17.5x6.75" HD', '8x6.5"', 'Commercial 8,000–10,000 lb Axle Lowboy & Hotshot', 'Tandem 8,000–10,000 lb'],
  ['ST235/75R17.5', 'H', 16, '143', 6005, 125, 'L', 75, 31.4, 9.3, '17.5x6.75" HD', '8x6.5" / 8x275mm', '10,000–12,000 lb Heavy Equipment, Dump & 5th Wheel', 'Tandem 10,000–12,000 lb'],
  ['ST245/70R17.5', 'H', 16, '143', 6005, 125, 'L', 75, 31.0, 9.8, '17.5x6.75" HD', '8x6.5" / 10-Lug', 'Low-Deck High-Load Commercial Construction Trailer', 'Tandem 10,000–12,000 lb'],
  ['ST235/80R16', 'E', 10, '123', 3520, 80, 'N', 87, 30.8, 9.3, '16x6.0"', '8x6.5"', 'Triple-Axle 21,000 lb Toy Hauler & Heavy Boat', 'Triple 7,000 lb'],
  ['ST235/80R16', 'G', 14, '129', 4080, 110, 'M', 81, 30.8, 9.3, '16x6.0" (110 PSI Rim)', '8x6.5"', 'Triple-Axle 21,000–24,000 lb Gooseneck & Commercial RV', 'Triple 7,000–8,000 lb'],
  ['ST235/85R16', 'G', 14, '132', 4400, 110, 'M', 81, 31.7, 9.3, '16x6.0" (110 PSI Rim)', '8x6.5"', 'Triple-Axle 24,000 lb Hotshot & Heavy Equipment Hauler', 'Triple 8,000 lb'],
  ['ST225/75R15', 'E', 10, '117', 2830, 80, 'N', 87, 28.3, 8.8, '15x6.0"', '6x5.5"', 'Triple-Axle 15,600 lb Enclosed Race & Offshore Boat', 'Triple 5,200 lb'],
];

// Generate 28 additional targeted axle-application & upgrade-scenario pages (total = 56 exact pages)
const TRAILER_SCENARIOS = [
  ['ST205/75R14', 'D', 8, '105', 2040, 65, 'N', 87, 26.1, 8.0, '14x5.5"', '5x4.5"', 'Tandem 7,000 lb GVWR Boat & Utility Trailer', 'Tandem 3,500 lb', 'tandem-axle-boat-trailer'],
  ['ST205/75R14', 'C', 6, '100', 1760, 50, 'M', 81, 26.1, 8.0, '14x5.5"', '5x4.5"', 'Tandem 7,000 lb Enclosed Cargo Trailer (Baseline)', 'Tandem 3,500 lb', 'tandem-enclosed-cargo'],
  ['ST205/75R15', 'D', 8, '107', 2150, 65, 'N', 87, 27.1, 8.0, '15x5.5"', '5x4.5"', 'Single 3,500 lb Travel Trailer Highway Upgrade', 'Single 3,500 lb', 'single-axle-travel-trailer'],
  ['ST205/75R15', 'D', 8, '107', 2150, 65, 'N', 87, 27.1, 8.0, '15x5.5"', '5x4.5"', 'Tandem 7,000 lb Car Hauler & Utility Flatbed', 'Tandem 3,500 lb', 'tandem-car-hauler'],
  ['ST205/75R15', 'E', 10, '111', 2400, 80, 'N', 87, 27.1, 8.0, '15x5.5" HD', '5x4.5"', 'Tandem 7,000 lb Camper Blowout-Prevention Upgrade', 'Tandem 3,500 lb', 'tandem-camper-upgrade'],
  ['ST225/75R15', 'D', 8, '113', 2540, 65, 'M', 81, 28.3, 8.8, '15x6.0"', '6x5.5"', 'Tandem 10,000 lb Enclosed Cargo Trailer', 'Tandem 5,200 lb', 'tandem-10k-enclosed-trailer'],
  ['ST225/75R15', 'E', 10, '117', 2830, 80, 'N', 87, 28.3, 8.8, '15x6.0"', '6x5.5"', 'Tandem 10,400 lb Travel Trailer & Toy Hauler', 'Tandem 5,200 lb', 'tandem-travel-trailer-rv'],
  ['ST225/75R15', 'E', 10, '117', 2830, 80, 'N', 87, 28.3, 8.8, '15x6.0"', '6x5.5"', 'Tandem 10,000 lb Car Hauler & Skid-Steer Deck', 'Tandem 5,200 lb', 'tandem-10k-car-hauler'],
  ['ST225/75R15', 'E', 10, '117', 2830, 80, 'N', 87, 28.3, 8.8, '15x6.0"', '6x5.5"', 'Tandem 10,400 lb Offshore Center-Console Boat Trailer', 'Tandem 5,200 lb', 'tandem-offshore-boat-trailer'],
  ['ST225/75R15', 'F', 12, '121', 3195, 95, 'M', 81, 28.3, 8.8, '15x6.0" HD', '6x5.5"', 'Tandem 12,000 lb 6K-Axle Equipment & Horse Trailer', 'Tandem 6,000 lb', 'tandem-12k-equipment-trailer'],
  ['ST235/80R16', 'E', 10, '123', 3520, 80, 'N', 87, 30.8, 9.3, '16x6.0"', '8x6.5"', 'Tandem 14,000 lb Dump Trailer Spec & Cold PSI', 'Tandem 7,000 lb', 'tandem-14k-dump-trailer'],
  ['ST235/80R16', 'E', 10, '123', 3520, 80, 'N', 87, 30.8, 9.3, '16x6.0"', '8x6.5"', 'Tandem 14,000 lb 5th Wheel RV Highway Spec', 'Tandem 7,000 lb', 'tandem-14k-fifth-wheel'],
  ['ST235/80R16', 'E', 10, '123', 3520, 80, 'N', 87, 30.8, 9.3, '16x6.0"', '8x6.5"', 'Tandem 14,000 lb Skid-Steer Equipment Trailer', 'Tandem 7,000 lb', 'tandem-14k-equipment-trailer'],
  ['ST235/80R16', 'F', 12, '126', 3750, 95, 'M', 81, 30.8, 9.3, '16x6.0" HD', '8x6.5"', 'Tandem 14,000 lb Heavy Dump Trailer Upgrade', 'Tandem 7,000 lb', 'tandem-14k-dump-upgrade'],
  ['ST235/80R16', 'G', 14, '129', 4080, 110, 'M', 81, 30.8, 9.3, '16x6.0" 110PSI', '8x6.5"', 'Tandem 14,000–16,000 lb Commercial Gooseneck', 'Tandem 7,000–8,000 lb', 'tandem-16k-gooseneck-trailer'],
  ['ST235/80R16', 'G', 14, '129', 4080, 110, 'M', 81, 30.8, 9.3, '16x6.0" 110PSI', '8x6.5"', 'Tandem 16,000 lb Luxury 5th Wheel Toy Hauler', 'Tandem 8,000 lb', 'tandem-16k-fifth-wheel'],
  ['ST235/85R16', 'E', 10, '125', 3640, 80, 'N', 87, 31.7, 9.3, '16x6.0"', '8x6.5"', 'Tandem 14,000 lb Livestock & Horse Trailer', 'Tandem 7,000 lb', 'tandem-14k-horse-trailer'],
  ['ST235/85R16', 'G', 14, '132', 4400, 110, 'M', 81, 31.7, 9.3, '16x6.0" 110PSI', '8x6.5"', 'Tandem 16,000 lb Commercial Dump & Excavator Deck', 'Tandem 8,000 lb', 'tandem-16k-dump-trailer'],
  ['ST235/85R16', 'G', 14, '132', 4400, 110, 'M', 81, 31.7, 9.3, '16x6.0" 110PSI', '8x6.5"', 'Dual-Tandem 20,000 lb Gooseneck (8-Tire Dually)', 'Dual-Tandem 10,000 lb', 'dual-tandem-20k-gooseneck'],
  ['ST215/75R17.5', 'H', 16, '135', 4805, 125, 'L', 75, 30.2, 8.5, '17.5x6.75" HD', '8x6.5"', 'Tandem 16,000 lb Commercial Dump Upgrade from 16"', 'Tandem 8,000 lb', 'tandem-16k-17-5-upgrade'],
  ['ST215/75R17.5', 'H', 16, '135', 4805, 125, 'L', 75, 30.2, 8.5, '17.5x6.75" HD', '8x6.5"', 'Triple-Axle 24,000 lb Heavy Boat & Toy Hauler', 'Triple 8,000 lb', 'triple-24k-boat-toy-hauler'],
  ['ST235/75R17.5', 'H', 16, '143', 6005, 125, 'L', 75, 31.4, 9.3, '17.5x6.75" HD', '8x6.5"', 'Tandem 20,000 lb Single-Wheel Super-Single Gooseneck', 'Tandem 10,000 lb', 'tandem-20k-super-single'],
  ['ST235/75R17.5', 'H', 16, '143', 6005, 125, 'L', 75, 31.4, 9.3, '17.5x6.75" HD', '8x6.5"', 'Triple-Axle 30,000 lb Commercial Heavy Equipment', 'Triple 10,000 lb', 'triple-30k-heavy-equipment'],
  ['ST245/70R17.5', 'H', 16, '143', 6005, 125, 'L', 75, 31.0, 9.8, '17.5x6.75" HD', '8x275mm', 'Triple-Axle 30,000 lb Lowboy & Paving Trailer', 'Triple 10,000 lb', 'triple-30k-lowboy-trailer'],
  ['ST225/75R15', 'D', 8, '113', 2540, 65, 'M', 81, 28.3, 8.8, '15x6.0"', '6x5.5"', 'Triple-Axle 15,000 lb Pontoon & Cruiser Boat Trailer', 'Triple 5,200 lb', 'triple-15k-boat-trailer'],
  ['ST215/75R14', 'D', 8, '108', 2200, 65, 'N', 87, 26.7, 8.5, '14x6.0"', '5x4.5"', 'Tandem 7,000 lb Bass & Wake Boat Highway Spec', 'Tandem 3,500 lb', 'tandem-wake-boat-trailer'],
  ['ST175/80R13', 'D', 8, '97', 1610, 65, 'M', 81, 24.0, 6.9, '13x4.5"', '5x4.5"', 'Tandem 5,000 lb Compact Boat & PWC Trailer', 'Tandem 2,500 lb', 'tandem-compact-boat'],
  ['ST205/75R15', 'C', 6, '101', 1820, 50, 'M', 81, 27.1, 8.0, '15x5.5"', '5x4.5"', 'Tandem 7,000 lb Open Landscaper & Utility Trailer', 'Tandem 3,500 lb', 'tandem-7k-utility-trailer'],
];

const trailerTires = [];
TRAILER_CORE.forEach((row, idx) => {
  const [size, loadRange, ply, loadIndex, singleLbs, maxPsi, speedRating, maxMph, diaIn, widthIn, rimSize, boltRec, trailerUse, axleConfig] = row;
  const isTriple = axleConfig.startsWith('Triple');
  const slug = isTriple
    ? `${slugify(size)}-load-range-${loadRange.toLowerCase()}-triple-axle`
    : `${slugify(size)}-load-range-${loadRange.toLowerCase()}`;
  const singleAxleCap = singleLbs * 2;
  const tandemCap = singleLbs * 4;
  const tripleCap = singleLbs * 6;
  const safeSingle = Math.round(singleAxleCap * 0.85);
  const safeTandem = Math.round(tandemCap * 0.85);
  const safeTriple = Math.round(tripleCap * 0.85);

  trailerTires.push({
    id: idx + 1,
    slug,
    size,
    loadRange,
    ply,
    loadIndex,
    singleLbs,
    maxPsi,
    speedRating,
    maxMph,
    diaIn,
    widthIn,
    rimSize,
    boltRec,
    trailerUse,
    axleConfig,
    shortLabel: isTriple ? `${size} Load ${loadRange} (Triple Axle)` : `${size} Load Range ${loadRange}`,
    singleAxleCap,
    tandemCap,
    tripleCap,
    safeSingle,
    safeTandem,
    safeTriple,
    revsPerMile: round(63360 / (Math.PI * diaIn), 1)
  });
});

TRAILER_SCENARIOS.forEach((row, idx) => {
  const [size, loadRange, ply, loadIndex, singleLbs, maxPsi, speedRating, maxMph, diaIn, widthIn, rimSize, boltRec, trailerUse, axleConfig, suffix] = row;
  const slug = `${slugify(size)}-load-range-${loadRange.toLowerCase()}-${suffix}`;
  const singleAxleCap = singleLbs * 2;
  const tandemCap = singleLbs * 4;
  const tripleCap = singleLbs * 6;
  const safeSingle = Math.round(singleAxleCap * 0.85);
  const safeTandem = Math.round(tandemCap * 0.85);
  const safeTriple = Math.round(tripleCap * 0.85);

  trailerTires.push({
    id: TRAILER_CORE.length + idx + 1,
    slug,
    size,
    loadRange,
    ply,
    loadIndex,
    singleLbs,
    maxPsi,
    speedRating,
    maxMph,
    diaIn,
    widthIn,
    rimSize,
    boltRec,
    trailerUse,
    axleConfig,
    shortLabel: `${size} Load ${loadRange} — ${trailerUse.split(' ').slice(0, 4).join(' ')}`,
    singleAxleCap,
    tandemCap,
    tripleCap,
    safeSingle,
    safeTandem,
    safeTriple,
    revsPerMile: round(63360 / (Math.PI * diaIn), 1)
  });
});

if (trailerTires.length !== 56) {
  throw new Error(`Expected 56 trailer tires, got ${trailerTires.length}`);
}

/* ============================================================================
 * 4. GEAR RATIO × TIRE DIAMETER MATRIX (40 Pages)
 * ========================================================================== */
const GEAR_COMBOS = [
  // 31-inch (5)
  [31, 3.08], [31, 3.31], [31, 3.55], [31, 3.73], [31, 4.10],
  // 32-inch (6)
  [32, 3.08], [32, 3.21], [32, 3.42], [32, 3.55], [32, 3.73], [32, 4.10],
  // 33-inch (8)
  [33, 3.08], [33, 3.21], [33, 3.31], [33, 3.55], [33, 3.73], [33, 3.92], [33, 4.10], [33, 4.56],
  // 34-inch (6)
  [34, 3.31], [34, 3.42], [34, 3.55], [34, 3.73], [34, 4.10], [34, 4.56],
  // 35-inch (8)
  [35, 3.21], [35, 3.31], [35, 3.55], [35, 3.73], [35, 3.92], [35, 4.10], [35, 4.56], [35, 4.88],
  // 37-inch (7)
  [37, 3.55], [37, 3.73], [37, 3.92], [37, 4.10], [37, 4.56], [37, 4.88], [37, 3.42],
];

if (GEAR_COMBOS.length !== 40) {
  throw new Error(`Expected 40 gear ratio combos, got ${GEAR_COMBOS.length}`);
}

const gearRatios = GEAR_COMBOS.map(([diaIn, axleRatio], idx) => {
  const ratioStr = axleRatio.toFixed(2);
  const slug = `${diaIn}-inch-tires-${ratioStr.replace('.', '-')}-gears`;
  const rpm70Direct = calcRpm(70, axleRatio, 1.00, diaIn);
  const rpm70SixSpd = calcRpm(70, axleRatio, 0.69, diaIn);
  const rpm70EightSpd = calcRpm(70, axleRatio, 0.67, diaIn);
  const rpm70TenSpd = calcRpm(70, axleRatio, 0.636, diaIn);
  const rpm65EightSpd = calcRpm(65, axleRatio, 0.67, diaIn);
  const rpm65TowLock = calcRpm(65, axleRatio, 0.85, diaIn);

  let verdict = 'Balanced Daily & Light Towing Sweet Spot';
  let regearRec = `No immediate re-gear needed for daily driving. ${ratioStr} gears with ${diaIn}" tires sit in a healthy highway cruising band (${rpm70EightSpd} engine revs/min at 70 MPH in 8-speed overdrive).`;
  let verdictBadge = 'ok';

  if (rpm70EightSpd < 1680) {
    const ideal = ALL_AXLES.find(r => calcRpm(70, r, 0.67, diaIn) >= 1900) || 4.56;
    verdict = 'Under-Geared (Gear Hunting & Tow Heat Risk)';
    regearRec = `Re-gearing to ${ideal.toFixed(2)} is strongly recommended for gas engines or frequent towing. At ${rpm70EightSpd} revs/min in overdrive at 70 MPH, transmissions hunt constantly between top gears on modest grades.`;
    verdictBadge = 'warn';
  } else if (rpm70EightSpd < 1850) {
    verdict = 'Highway Economy / Diesel Cruise Band';
    regearRec = `Ideal for high-torque turbo-diesels (Duramax, Power Stroke, Cummins) and flat interstate cruising. Gas V6/V8 trucks towing over 6,000 lbs should lock out top overdrive or step up one gear set.`;
    verdictBadge = 'ok';
  } else if (rpm70EightSpd > 2250) {
    verdict = 'Heavy Towing & Rock-Crawling Torque Band';
    regearRec = `Delivers snappy throttle response, strong grade-climbing pull, and controlled rock-crawling wheel speed, with slightly higher highway engine revs (${rpm70EightSpd} at 70 MPH in 8-speed OD).`;
    verdictBadge = 'info';
  }

  const effective31Ratio = round(axleRatio * (31 / diaIn), 2);
  const comparisonMatrix = ALL_AXLES.map(r => ({
    ratio: r.toFixed(2),
    rpm70Direct: calcRpm(70, r, 1.00, diaIn),
    rpm70Six: calcRpm(70, r, 0.69, diaIn),
    rpm70Eight: calcRpm(70, r, 0.67, diaIn),
    rpm70Ten: calcRpm(70, r, 0.636, diaIn),
    isCurrent: r === axleRatio
  }));

  return {
    id: idx + 1,
    slug,
    diaIn,
    axleRatio,
    ratioStr,
    shortLabel: `${diaIn}" Tires with ${ratioStr} Gears`,
    rpm70Direct,
    rpm70SixSpd,
    rpm70EightSpd,
    rpm70TenSpd,
    rpm65EightSpd,
    rpm65TowLock,
    effective31Ratio,
    verdict,
    verdictBadge,
    regearRec,
    comparisonMatrix
  };
});

// Sanity check unique slugs
function assertUnique(arr, label) {
  const seen = new Set();
  for (const item of arr) {
    if (seen.has(item.slug)) {
      throw new Error(`Duplicate slug in ${label}: ${item.slug}`);
    }
    seen.add(item.slug);
  }
}

assertUnique(comparisons, 'comparisons');
assertUnique(trucks, 'trucks');
assertUnique(trailerTires, 'trailer_tires');
assertUnique(gearRatios, 'gear_ratios');

fs.writeFileSync(path.join(DATA_DIR, 'comparisons.json'), JSON.stringify(comparisons, null, 2));
fs.writeFileSync(path.join(DATA_DIR, 'trucks.json'), JSON.stringify(trucks, null, 2));
fs.writeFileSync(path.join(DATA_DIR, 'trailer_tires.json'), JSON.stringify(trailerTires, null, 2));
fs.writeFileSync(path.join(DATA_DIR, 'gear_ratios.json'), JSON.stringify(gearRatios, null, 2));

console.log(`[TireRatioMatrix] Generated datasets: ${comparisons.length} comparisons, ${trucks.length} trucks, ${trailerTires.length} trailer tires, ${gearRatios.length} gear ratios.`);
