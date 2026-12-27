#!/usr/bin/env node
/**
 * Surgical, non-destructive product image cleaner for TechnoKhan.
 *
 * Strips legacy TechnoKhan blue diagonal strips and legacy AriyaTechno gold
 * outer frames/watermarks WITHOUT running destructive AI background removal
 * (rembg), preserving 100% of product edges, prongs, cables, and shadows with
 * zero halos or black corruption patches.
 *
 * Usage:
 *   node scripts/clean-product-images.mjs --in <inputDir> --out <outputDir>
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

function loadSharp() {
  const candidates = [
    'sharp',
    path.resolve(process.cwd(), 'apps/web/node_modules/sharp'),
  ];
  try {
    const pnpmDir = '/app/node_modules/.pnpm';
    if (fs.existsSync(pnpmDir)) {
      for (const entry of fs.readdirSync(pnpmDir)) {
        if (entry.startsWith('sharp@')) {
          candidates.push(path.join(pnpmDir, entry, 'node_modules/sharp'));
        }
      }
    }
  } catch {
    // ignore
  }
  const req = createRequire(import.meta.url);
  for (const candidate of candidates) {
    try {
      return req(candidate);
    } catch {
      // try next
    }
  }
  throw new Error('Could not resolve sharp module');
}

const sharp = loadSharp();

function isBlueBanner(r, g, b) {
  return b > 145 && r < 110 && b - r > 70 && g > 75;
}

function isGoldFrame(r, g, b) {
  // AriyaTechno gold/ochre border (#C9A45A .. #DFC078) or dark olive/gold pill
  const isGold = r > 135 && g > 100 && b < 145 && r - b > 32 && g - b > 15 && r >= g - 10;
  const isDarkPill = r < 70 && g < 70 && b < 70;
  return isGold || isDarkPill;
}

function colorDist(r1, g1, b1, r2, g2, b2) {
  return Math.max(Math.abs(r1 - r2), Math.abs(g1 - g2), Math.abs(b1 - b2));
}

function median(arr) {
  if (!arr.length) return 255;
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
}

/**
 * Sample clean background RGB from safe interior margin points that avoid
 * both outer frames and centered products.
 */
function sampleBackground(data, w, h) {
  const rs = [];
  const gs = [];
  const bs = [];
  const pts = [
    [0.10, 0.19], [0.90, 0.19], [0.10, 0.81], [0.90, 0.81],
    [0.09, 0.30], [0.91, 0.30], [0.09, 0.70], [0.91, 0.70],
    [0.15, 0.19], [0.85, 0.19], [0.15, 0.81], [0.85, 0.81],
  ];
  for (const [fx, fy] of pts) {
    const x = Math.min(w - 1, Math.max(0, Math.round(w * fx)));
    const y = Math.min(h - 1, Math.max(0, Math.round(h * fy)));
    const i = (y * w + x) * 3;
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const sat = Math.max(r, g, b) - Math.min(r, g, b);
    if (sat < 22 && r > 205 && g > 205 && b > 205) {
      rs.push(r); gs.push(g); bs.push(b);
    }
  }
  if (rs.length < 4) return null; // Not a clean studio/white background photo
  const r = median(rs), g = median(gs), b = median(bs);
  // Snap near-white to pure #FFFFFF
  if (r >= 246 && g >= 246 && b >= 246) return { r: 255, g: 255, b: 255, pureWhite: true };
  return { r, g, b, pureWhite: false };
}

/**
 * Detect & cleanly strip TechnoKhan cyan-blue diagonal strips at top and bottom.
 */
function stripTechnoKhanBlueBanners(data, w, h) {
  const topBand = Math.round(h * 0.20);
  const botStart = Math.round(h * 0.80);

  // Check if signature blue ribbon exists near top-right or bottom-left
  let topBlueCount = 0;
  for (let y = 0; y < Math.round(h * 0.12); y++) {
    for (let x = Math.round(w * 0.50); x < w; x++) {
      const i = (y * w + x) * 3;
      if (isBlueBanner(data[i], data[i + 1], data[i + 2])) topBlueCount++;
    }
  }
  let botBlueCount = 0;
  for (let y = Math.round(h * 0.88); y < h; y++) {
    for (let x = 0; x < Math.round(w * 0.50); x++) {
      const i = (y * w + x) * 3;
      if (isBlueBanner(data[i], data[i + 1], data[i + 2])) botBlueCount++;
    }
  }

  const hasTop = topBlueCount > w * 4;
  const hasBot = botBlueCount > w * 4;
  if (!hasTop && !hasBot) return false;

  // Connected-component flood fill of blue/cyan pixels anchored at top edge (y=0..4)
  if (hasTop) {
    const visited = new Uint8Array(w * topBand);
    const queue = [];
    for (let y = 0; y < Math.min(6, topBand); y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 3;
        if (isBlueBanner(data[i], data[i + 1], data[i + 2])) {
          const idx = y * w + x;
          if (!visited[idx]) { visited[idx] = 1; queue.push(idx); }
        }
      }
    }
    let head = 0;
    const maxYByCol = new Int32Array(w).fill(-1);
    while (head < queue.length) {
      const idx = queue[head++];
      const y = Math.floor(idx / w);
      const x = idx - y * w;
      if (y > maxYByCol[x]) maxYByCol[x] = y;
      // 4-neighbors + slight jump for anti-aliased white text enclosed inside ribbon
      const neighbors = [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]];
      for (const [nx, ny] of neighbors) {
        if (nx < 0 || nx >= w || ny < 0 || ny >= topBand) continue;
        const nidx = ny * w + nx;
        if (visited[nidx]) continue;
        const pi = nidx * 3;
        const r = data[pi], g = data[pi + 1], b = data[pi + 2];
        // Allow blue OR anti-aliased light-blue/white text enclosed above bottom edge of ribbon
        const isLightBlue = b > 140 && b - r > 18 && g > 100;
        if (isBlueBanner(r, g, b) || isLightBlue) {
          visited[nidx] = 1;
          queue.push(nidx);
        }
      }
    }
    // Smooth maxYByCol across gaps caused by white letters inside the blue ribbon
    const smoothed = new Int32Array(maxYByCol);
    for (let x = 1; x < w - 1; x++) {
      if (smoothed[x] < 0) {
        // Interpolate if both left and right have blue within 24px
        let l = x - 1, r = x + 1;
        while (l >= 0 && x - l < 24 && maxYByCol[l] < 0) l--;
        while (r < w && r - x < 24 && maxYByCol[r] < 0) r++;
        if (l >= 0 && r < w && maxYByCol[l] >= 0 && maxYByCol[r] >= 0) {
          smoothed[x] = Math.max(maxYByCol[l], maxYByCol[r]);
        }
      }
    }
    for (let x = 0; x < w; x++) {
      if (smoothed[x] >= 0) {
        const cutY = Math.min(topBand - 1, smoothed[x] + 4);
        for (let y = 0; y <= cutY; y++) {
          const pi = (y * w + x) * 3;
          data[pi] = 255; data[pi + 1] = 255; data[pi + 2] = 255;
        }
      }
    }
  }

  if (hasBot) {
    const bandH = h - botStart;
    const visited = new Uint8Array(w * bandH);
    const queue = [];
    for (let ly = Math.max(0, bandH - 6); ly < bandH; ly++) {
      const y = botStart + ly;
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 3;
        if (isBlueBanner(data[i], data[i + 1], data[i + 2])) {
          const idx = ly * w + x;
          if (!visited[idx]) { visited[idx] = 1; queue.push(idx); }
        }
      }
    }
    let head = 0;
    const minYByCol = new Int32Array(w).fill(h + 1);
    while (head < queue.length) {
      const idx = queue[head++];
      const ly = Math.floor(idx / w);
      const x = idx - ly * w;
      const y = botStart + ly;
      if (y < minYByCol[x]) minYByCol[x] = y;
      const neighbors = [[x - 1, ly], [x + 1, ly], [x, ly - 1], [x, ly + 1]];
      for (const [nx, nly] of neighbors) {
        if (nx < 0 || nx >= w || nly < 0 || nly >= bandH) continue;
        const nidx = nly * w + nx;
        if (visited[nidx]) continue;
        const py = botStart + nly;
        const pi = (py * w + nx) * 3;
        const r = data[pi], g = data[pi + 1], b = data[pi + 2];
        const isLightBlue = b > 140 && b - r > 18 && g > 100;
        if (isBlueBanner(r, g, b) || isLightBlue) {
          visited[nidx] = 1;
          queue.push(nidx);
        }
      }
    }
    const smoothed = new Int32Array(minYByCol);
    for (let x = 1; x < w - 1; x++) {
      if (smoothed[x] > h) {
        let l = x - 1, r = x + 1;
        while (l >= 0 && x - l < 24 && minYByCol[l] > h) l--;
        while (r < w && r - x < 24 && minYByCol[r] > h) r++;
        if (l >= 0 && r < w && minYByCol[l] <= h && minYByCol[r] <= h) {
          smoothed[x] = Math.min(minYByCol[l], minYByCol[r]);
        }
      }
    }
    for (let x = 0; x < w; x++) {
      if (smoothed[x] <= h) {
        const cutY = Math.max(botStart, smoothed[x] - 4);
        for (let y = cutY; y < h; y++) {
          const pi = (y * w + x) * 3;
          data[pi] = 255; data[pi + 1] = 255; data[pi + 2] = 255;
        }
      }
    }
  }
  return true;
}

/**
 * Detect & cleanly strip AriyaTechno gold outer border + top/bottom Ariya badge.
 */
function stripAriyaFrame(data, w, h, bg) {
  if (!bg) return false;
  // Detect gold border pixels along left (x = 1..6%) and right (x = 94..99%) strips
  const leftMax = Math.round(w * 0.065);
  const rightMin = Math.round(w * 0.935);
  let leftGoldRows = 0;
  let rightGoldRows = 0;
  for (let y = Math.round(h * 0.2); y < Math.round(h * 0.8); y++) {
    let lg = false, rg = false;
    for (let x = 0; x < leftMax; x++) {
      const i = (y * w + x) * 3;
      if (isGoldFrame(data[i], data[i + 1], data[i + 2])) { lg = true; break; }
    }
    for (let x = rightMin; x < w; x++) {
      const i = (y * w + x) * 3;
      if (isGoldFrame(data[i], data[i + 1], data[i + 2])) { rg = true; break; }
    }
    if (lg) leftGoldRows++;
    if (rg) rightGoldRows++;
  }
  const midSpan = Math.round(h * 0.6);
  const hasAriyaBorder = leftGoldRows > midSpan * 0.55 && rightGoldRows > midSpan * 0.55;
  if (!hasAriyaBorder) return false;

  const fill = (x, y) => {
    const i = (y * w + x) * 3;
    data[i] = bg.r; data[i + 1] = bg.g; data[i + 2] = bg.b;
  };

  // Helper: neutral bright studio pixel (tolerates gentle radial studio vignette)
  const isNeutralBg = (r, g, b) => {
    const mn = Math.min(r, g, b);
    const mx = Math.max(r, g, b);
    return mn > 205 && mx - mn < 16 && colorDist(r, g, b, bg.r, bg.g, bg.b) <= 34;
  };

  // 1. Find inner clean vertical columns inside left/right gold border (within outer 9.5%)
  const isCleanCol = (x) => {
    let bad = 0;
    for (let y = Math.round(h * 0.20); y < Math.round(h * 0.80); y++) {
      const i = (y * w + x) * 3;
      if (!isNeutralBg(data[i], data[i + 1], data[i + 2])) bad++;
    }
    return bad < h * 0.015;
  };

  let clearLeft = Math.round(w * 0.068);
  for (let x = Math.round(w * 0.03); x <= Math.round(w * 0.095); x++) {
    if (isCleanCol(x)) { clearLeft = x; break; }
  }
  let clearRight = Math.round(w * 0.932);
  for (let x = Math.round(w * 0.97); x >= Math.round(w * 0.905); x--) {
    if (isCleanCol(x)) { clearRight = x; break; }
  }

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < clearLeft; x++) fill(x, y);
    for (let x = clearRight; x < w; x++) fill(x, y);
  }

  // 2. Find clean horizontal separator row below top Ariya badge & top gold bar (search y = 0..22%)
  const isCleanRow = (y, x0, x1) => {
    let bad = 0;
    for (let x = x0; x < x1; x++) {
      const i = (y * w + x) * 3;
      if (!isNeutralBg(data[i], data[i + 1], data[i + 2])) bad++;
    }
    return bad <= 3;
  };

  const innerX0 = clearLeft + 2;
  const innerX1 = clearRight - 2;

  // Scan down from top to locate the deepest row inside y < 22% that still has gold/badge/pill pixels,
  // then advance to the first clean separator row right below it.
  let hasTopBadgeRow = -1;
  for (let y = 0; y <= Math.round(h * 0.21); y++) {
    let goldOrBadge = 0;
    for (let x = innerX0; x < innerX1; x++) {
      const i = (y * w + x) * 3;
      const r = data[i], g = data[i + 1], b = data[i + 2];
      const inTopPillBand = y < Math.round(h * 0.085) && x >= Math.round(w * 0.25) && x <= Math.round(w * 0.75);
      const isPillEdge = inTopPillBand && r < 145 && g < 145 && b < 145;
      if (isGoldFrame(r, g, b) || isPillEdge) goldOrBadge++;
    }
    if (goldOrBadge > 2) hasTopBadgeRow = y;
    // Stop tracking top badge once we hit a clean separator band of >= 4 consecutive rows past y > 9%
    if (y > Math.round(h * 0.09) && hasTopBadgeRow >= 0 && y > hasTopBadgeRow + 4) {
      let allClean = true;
      for (let ky = y - 3; ky <= y; ky++) {
        if (!isCleanRow(ky, innerX0, innerX1)) { allClean = false; break; }
      }
      if (allClean) break;
    }
  }

  let clearTop = Math.round(h * 0.082);
  if (hasTopBadgeRow >= 0) {
    // Find first clean row at or after hasTopBadgeRow (within y <= 23%)
    let sep = -1;
    for (let y = hasTopBadgeRow; y <= Math.round(h * 0.23); y++) {
      if (isCleanRow(y, innerX0, innerX1)) { sep = y; break; }
    }
    clearTop = Math.max(
      Math.round(h * 0.082),
      sep > 0 ? sep + 2 : Math.min(Math.round(h * 0.19), hasTopBadgeRow + 6)
    );
  }

  // 3. Find clean horizontal separator row above bottom Ariya badge/text (search y = 78%..100%)
  let hasBotBadgeRow = h;
  for (let y = h - 1; y >= Math.round(h * 0.78); y--) {
    let goldOrBadge = 0;
    for (let x = innerX0; x < innerX1; x++) {
      const i = (y * w + x) * 3;
      if (isGoldFrame(data[i], data[i + 1], data[i + 2])) goldOrBadge++;
    }
    if (goldOrBadge > 8) hasBotBadgeRow = y;
    if (y < Math.round(h * 0.91) && hasBotBadgeRow < h && y < hasBotBadgeRow - 4) {
      let allClean = true;
      for (let ky = y; ky <= y + 3; ky++) {
        if (!isCleanRow(ky, innerX0, innerX1)) { allClean = false; break; }
      }
      if (allClean) break;
    }
  }

  let clearBot = Math.round(h * 0.925);
  if (hasBotBadgeRow < h) {
    let sep = -1;
    for (let y = hasBotBadgeRow; y >= Math.round(h * 0.77); y--) {
      if (isCleanRow(y, innerX0, innerX1)) { sep = y; break; }
    }
    clearBot = sep > 0 ? sep : Math.max(Math.round(h * 0.82), hasBotBadgeRow - 3);
  }

  for (let y = 0; y <= clearTop; y++) {
    for (let x = 0; x < w; x++) fill(x, y);
  }
  for (let y = clearBot; y < h; y++) {
    for (let x = 0; x < w; x++) fill(x, y);
  }

  return true;
}

/**
 * Detect & cleanly strip the legacy Dec-10/Dec-23 tk-2026 sage background + neon-lime
 * crescent ring WITHOUT touching any product pixels inside the white circle.
 */
function stripLimeCircleFrame(data, w, h) {
  const corners = [
    [6, 6], [w - 7, 6], [6, h - 7], [w - 7, h - 7],
  ];
  const crs = [], cgs = [], cbs = [];
  for (const [cx, cy] of corners) {
    const i = (cy * w + cx) * 3;
    const r = data[i], g = data[i + 1], b = data[i + 2];
    if (r > 220 && r < 248 && g > 225 && g < 250 && b > 210 && b < 242 && g >= b + 2) {
      crs.push(r); cgs.push(g); cbs.push(b);
    }
  }
  if (crs.length < 3) return false;
  const cr = median(crs), cg = median(cgs), cb = median(cbs);

  // Confirm presence of the signature neon-lime outer arc pixels (#B2F34B .. #C8F45A)
  let limeCount = 0;
  for (let y = Math.round(h * 0.25); y < h; y += 2) {
    for (let x = Math.round(w * 0.25); x < w; x += 2) {
      const i = (y * w + x) * 3;
      const r = data[i], g = data[i + 1], b = data[i + 2];
      if (g > 210 && r > 155 && b < 130 && g - b > 95) limeCount++;
    }
  }
  if (limeCount < 150) return false;

  const cx0 = w * 0.5;
  const cy0 = h * 0.5;
  const minDim = Math.min(w, h);
  const safeInnerR2 = (minDim * 0.415) ** 2;

  const isSageOrLime = (x, y, r, g, b) => {
    // Pure white circle interior stops the flood fill!
    if (r >= 247 && g >= 247 && b >= 247) return false;
    const dx = x - cx0;
    const dy = y - cy0;
    // Never eat yellow/green products deep inside the circle interior
    if (dx * dx + dy * dy < safeInnerR2) return false;
    const isSage = colorDist(r, g, b, cr, cg, cb) <= 20;
    // Neon-lime (#B2F34B..#C8F45A) always has green strictly greater than red (excludes yellow!)
    const isLime = g > 195 && g >= r + 10 && b < 155 && g - b > 55;
    const isLimeBlend = g > 215 && g >= r + 4 && b < 210 && g - b > 20;
    return isSage || isLime || isLimeBlend;
  };

  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let tail = 0;
  const push = (x, y) => {
    const idx = y * w + x;
    if (visited[idx]) return;
    const i = idx * 3;
    if (isSageOrLime(x, y, data[i], data[i + 1], data[i + 2])) {
      visited[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
  for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }

  let head = 0;
  while (head < tail) {
    const idx = queue[head++];
    const y = Math.floor(idx / w);
    const x = idx - y * w;
    if (x > 0) push(x - 1, y);
    if (x + 1 < w) push(x + 1, y);
    if (y > 0) push(x, y - 1);
    if (y + 1 < h) push(x, y + 1);
  }

  // Dilate by 2px ONLY for residual anti-aliased lime/sage fringe pixels (never dark/non-green product pixels)
  const fringe = new Uint8Array(visited);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      if (visited[idx]) continue;
      if (visited[idx - 1] || visited[idx + 1] || visited[idx - w] || visited[idx + w]) {
        const i = idx * 3;
        const r = data[i], g = data[i + 1], b = data[i + 2];
        if (g >= b + 4 && r > 165 && g > 190) {
          fringe[idx] = 1;
        }
      }
    }
  }

  for (let idx = 0; idx < w * h; idx++) {
    if (fringe[idx]) {
      const i = idx * 3;
      data[i] = 255; data[i + 1] = 255; data[i + 2] = 255;
    }
  }
  return true;
}

/**
 * Compute tight content bounding box relative to background color.
 */
function findContentBounds(data, w, h, bg) {
  const thresh = bg.pureWhite ? 16 : 18;
  let minX = w, minY = h, maxX = -1, maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 3;
      if (colorDist(data[i], data[i + 1], data[i + 2], bg.r, bg.g, bg.b) > thresh) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX <= minX || maxY <= minY) return null;
  // Add small safe margin (6px) around tight bounds
  const pad = 6;
  return {
    left: Math.max(0, minX - pad),
    top: Math.max(0, minY - pad),
    width: Math.min(w, maxX + pad + 1) - Math.max(0, minX - pad),
    height: Math.min(h, maxY + pad + 1) - Math.max(0, minY - pad),
  };
}

export async function cleanProductImage(inputPath, outputPath, opts = {}) {
  const canvasSize = opts.canvasSize ?? 1000;
  const fillRatio = opts.fillRatio ?? 0.84;

  const { data, info } = await sharp(inputPath)
    .rotate()
    .flatten({ background: '#ffffff' })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const w = info.width;
  const h = info.height;
  const buf = Buffer.from(data);

  const strippedBlue = stripTechnoKhanBlueBanners(buf, w, h);
  let strippedLime = false;
  if (!strippedBlue) {
    strippedLime = stripLimeCircleFrame(buf, w, h);
  }
  let bg = sampleBackground(buf, w, h);
  let strippedAriya = false;
  if (!strippedBlue && !strippedLime && bg) {
    strippedAriya = stripAriyaFrame(buf, w, h, bg);
  }
  // Re-sample background after stripping
  bg =
    sampleBackground(buf, w, h) ||
    (strippedBlue || strippedLime ? { r: 255, g: 255, b: 255, pureWhite: true } : null);

  let pipeline = sharp(buf, { raw: { width: w, height: h, channels: 3 } });

  if (bg) {
    const bounds = findContentBounds(buf, w, h, bg);
    if (bounds && bounds.width > w * 0.08 && bounds.height > h * 0.08) {
      pipeline = pipeline.extract(bounds);
    }
    const maxInner = Math.round(canvasSize * fillRatio);
    const resized = await pipeline
      .resize(maxInner, maxInner, { fit: 'inside', kernel: 'lanczos3', withoutEnlargement: false })
      .png()
      .toBuffer();

    await sharp({
      create: {
        width: canvasSize,
        height: canvasSize,
        channels: 3,
        background: { r: bg.r, g: bg.g, b: bg.b },
      },
    })
      .composite([{ input: resized, gravity: 'center' }])
      .webp({ quality: 88, effort: 5 })
      .toFile(outputPath);

    return {
      mode: strippedBlue
        ? 'tk-blue-stripped'
        : strippedLime
          ? 'tk-lime-stripped'
          : strippedAriya
            ? 'ariya-frame-stripped'
            : 'studio-framed',
      bg: `${bg.r},${bg.g},${bg.b}`,
    };
  }

  // Full-bleed lifestyle photo (non-uniform background): center-fit cleanly without distortion
  await pipeline
    .resize(canvasSize, canvasSize, { fit: 'cover', position: 'attention', kernel: 'lanczos3' })
    .webp({ quality: 88, effort: 5 })
    .toFile(outputPath);
  return { mode: 'full-bleed-cover', bg: 'none' };
}

// CLI entrypoint
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/i, '$1'))) {
  const args = process.argv.slice(2);
  const getArg = (name) => {
    const i = args.indexOf(`--${name}`);
    return i >= 0 ? args[i + 1] : '';
  };
  const inDir = getArg('in');
  const outDir = getArg('out');
  if (!inDir || !outDir) {
    console.error('Usage: node scripts/clean-product-images.mjs --in <dir> --out <dir>');
    process.exit(1);
  }
  const walk = (d) => {
    let out = [];
    for (const ent of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, ent.name);
      if (ent.isDirectory()) out = out.concat(walk(p));
      else if (/\.(webp|jpg|jpeg|png)$/i.test(ent.name)) out.push(p);
    }
    return out;
  };
  const files = walk(inDir).sort();
  let counts = {};
  for (const f of files) {
    const rel = path.relative(inDir, f);
    const dst = path.join(outDir, rel.replace(/\.[^.]+$/, '.webp'));
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    const res = await cleanProductImage(f, dst);
    counts[res.mode] = (counts[res.mode] || 0) + 1;
  }
  console.log('Processed', files.length, 'files:', counts);
}
