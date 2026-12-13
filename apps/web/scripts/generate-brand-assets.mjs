import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const root = path.resolve('.');
const iconDir = path.join(root, 'public/icons');
const imageDir = path.join(root, 'public/images');
fs.mkdirSync(iconDir, { recursive: true });
fs.mkdirSync(imageDir, { recursive: true });

/**
 * Core Concept 1 ("TK Precision Interlock") geometry in a 100x100 coordinate space.
 * - `bleed`: full-bleed #111516 square (for iOS apple-icon & Android maskable icons).
 * - `safeScale`: shrinks inner TK glyphs into the W3C 80% maskable safe zone.
 */
function markSvgString({ size = 512, bleed = false, safeScale = 1 } = {}) {
  const transform =
    safeScale !== 1
      ? ` transform="translate(${50 * (1 - safeScale)} ${50 * (1 - safeScale)}) scale(${safeScale})"`
      : '';
  const frame = bleed
    ? `<rect width="100" height="100" fill="#111516"/>`
    : `<rect width="100" height="100" rx="24" fill="#111516"/><rect x="1.5" y="1.5" width="97" height="97" rx="22.5" fill="none" stroke="#283032" stroke-width="1.5"/>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100" role="img" aria-label="TechnoKhan">
  ${frame}
  <g${transform}>
    <polygon points="15,20 65,20 51,34 44,34 44,80 30,80 30,34 15,34" fill="#F3F5EE"/>
    <polygon points="71.5,20 86.5,20 61.5,47.5 86.5,80 69.5,80 48.5,52.5 48.5,44.5" fill="#C8F45A"/>
  </g>
</svg>`;
}

function fullLogoSvgString() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="440" height="128" viewBox="0 0 440 128" role="img" aria-labelledby="tk-title tk-desc">
  <title id="tk-title">TechnoKhan | تکنو خان</title>
  <desc id="tk-desc">TechnoKhan TK Precision Interlock brand mark and wordmark</desc>
  <rect width="440" height="128" rx="28" fill="#111516"/>
  <rect x="1.5" y="1.5" width="437" height="125" rx="26.5" fill="none" stroke="#262E30" stroke-width="1.5"/>
  <g transform="translate(18, 18) scale(0.92)">
    <rect width="100" height="100" rx="22" fill="#181E20"/>
    <rect x="1.5" y="1.5" width="97" height="97" rx="20.5" fill="none" stroke="#2E383A" stroke-width="1.5"/>
    <polygon points="15,20 65,20 51,34 44,34 44,80 30,80 30,34 15,34" fill="#F3F5EE"/>
    <polygon points="71.5,20 86.5,20 61.5,47.5 86.5,80 69.5,80 48.5,52.5 48.5,44.5" fill="#C8F45A"/>
  </g>
  <text x="132" y="64" fill="#F3F5EE" font-family="'Segoe UI', 'Helvetica Neue', Arial, sans-serif" font-size="36" font-weight="900" letter-spacing="1.5">TECHNO</text>
  <text x="292" y="64" fill="#C8F45A" font-family="'Segoe UI', 'Helvetica Neue', Arial, sans-serif" font-size="36" font-weight="900" letter-spacing="1.5">KHAN</text>
  <rect x="134" y="78" width="276" height="1.5" fill="#283133"/>
  <text x="134" y="100" fill="#AEB6B8" font-family="'Segoe UI', 'Helvetica Neue', Arial, sans-serif" font-size="12" font-weight="700" letter-spacing="5.5">PRECISION TECH</text>
</svg>
`;
}

/** Generates all TechnoKhan vector logos, favicons, PWA icons, and OpenGraph cards. */
async function generate() {
  // 1. Vector SVGs
  fs.writeFileSync(path.join(imageDir, 'logo-mark.svg'), markSvgString({ size: 100 }), 'utf8');
  fs.writeFileSync(path.join(imageDir, 'logo.svg'), fullLogoSvgString(), 'utf8');

  // 2. Standard rounded-squircle PWA icons + Next.js favicon
  const sizes = [72, 96, 128, 144, 152, 192, 384, 512];
  await Promise.all(
    sizes.map((size) =>
      sharp(Buffer.from(markSvgString({ size })))
        .png({ compressionLevel: 9 })
        .toFile(path.join(iconDir, `icon-${size}.png`))
    )
  );
  await sharp(Buffer.from(markSvgString({ size: 512 })))
    .png({ compressionLevel: 9 })
    .toFile(path.join(root, 'src/app/icon.png'));

  // 3. Full-bleed iOS touch icon & W3C maskable PWA icons
  await sharp(Buffer.from(markSvgString({ size: 180, bleed: true, safeScale: 0.86 })))
    .png({ compressionLevel: 9 })
    .toFile(path.join(root, 'src/app/apple-icon.png'));

  await Promise.all(
    [192, 512].map((size) =>
      sharp(Buffer.from(markSvgString({ size, bleed: true, safeScale: 0.76 })))
        .png({ compressionLevel: 9 })
        .toFile(path.join(iconDir, `icon-maskable-${size}.png`))
    )
  );

  for (const name of ['products', 'cart']) {
    await sharp(Buffer.from(markSvgString({ size: 96 })))
      .png({ compressionLevel: 9 })
      .toFile(path.join(iconDir, `shortcut-${name}.png`));
  }

  // 4. OpenGraph 1200x630 social card
  const heroPath = path.join(root, 'public/images/hero/hero-headphones.webp');
  const hero = await sharp(heroPath)
    .resize(1200, 630, { fit: 'cover' })
    .modulate({ brightness: 0.55 })
    .png()
    .toBuffer();

  const overlay = Buffer.from(`<svg width="1200" height="630" viewBox="0 0 1200 630" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="bgGrad" x1="0" y1="0" x2="1" y2="0.2">
        <stop offset="0" stop-color="#090C0D" stop-opacity="0.97"/>
        <stop offset="0.62" stop-color="#0D1112" stop-opacity="0.86"/>
        <stop offset="1" stop-color="#111516" stop-opacity="0.35"/>
      </linearGradient>
      <radialGradient id="voltGlow" cx="0.14" cy="0.28" r="0.45">
        <stop offset="0" stop-color="#C8F45A" stop-opacity="0.22"/>
        <stop offset="1" stop-color="#C8F45A" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="1200" height="630" fill="url(#bgGrad)"/>
    <rect width="1200" height="630" fill="url(#voltGlow)"/>
    <g transform="translate(76, 84) scale(1.68)">
      <rect width="100" height="100" rx="24" fill="#111516"/>
      <rect x="1.5" y="1.5" width="97" height="97" rx="22.5" fill="none" stroke="#2F393B" stroke-width="1.5"/>
      <polygon points="15,20 65,20 51,34 44,34 44,80 30,80 30,34 15,34" fill="#F3F5EE"/>
      <polygon points="71.5,20 86.5,20 61.5,47.5 86.5,80 69.5,80 48.5,52.5 48.5,44.5" fill="#C8F45A"/>
    </g>
    <text x="76" y="378" fill="#F3F5EE" font-family="'Segoe UI', 'Helvetica Neue', Arial, sans-serif" font-size="76" font-weight="900" letter-spacing="2">TECHNO</text>
    <text x="412" y="378" fill="#C8F45A" font-family="'Segoe UI', 'Helvetica Neue', Arial, sans-serif" font-size="76" font-weight="900" letter-spacing="2">KHAN</text>
    <rect x="78" y="408" width="530" height="3" rx="1.5" fill="#C8F45A" fill-opacity="0.85"/>
    <text x="78" y="458" fill="#C8F45A" font-family="'Segoe UI', 'Helvetica Neue', Arial, sans-serif" font-size="22" font-weight="700" letter-spacing="6">PRECISION TECH · ORIGINAL GADGETS</text>
    <text x="78" y="548" fill="#AEB6B8" font-family="'Segoe UI', 'Helvetica Neue', Arial, sans-serif" font-size="26" font-weight="600" letter-spacing="1.5">technokhan.com</text>
  </svg>`);

  const ogBuffer = await sharp(hero).composite([{ input: overlay }]).png({ compressionLevel: 9 }).toBuffer();
  fs.writeFileSync(path.join(root, 'src/app/opengraph-image.png'), ogBuffer);
  fs.writeFileSync(path.join(root, 'public/og-image.png'), ogBuffer);
  console.log('TechnoKhan TK Precision Interlock SVG logo, favicons, PWA icons, and OpenGraph cards generated.');
}

await generate();
