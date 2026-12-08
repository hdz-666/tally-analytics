// Builds the app icons and the in-app logo from branding/logo-source.png
// (transparent, full size).
//   yarn generate-icons
// Icons sit on warm cream: the logo's light lines are transparent gaps
// between the petals, so they need a light background to show.
import sharp from "sharp";

const SOURCE = "branding/logo-source.png";
const BACKGROUND = "#fbf6ef";

// [file, size, padding as a share of the size]
const ICONS = [
  ["public/favicon-48x48.png", 48, 0.04],
  ["public/pwa-64x64.png", 64, 0.08],
  ["public/pwa-192x192.png", 192, 0.12],
  ["public/pwa-512x512.png", 512, 0.12],
  // Android may crop maskable icons to a circle: keep the logo in the middle 60%.
  ["public/maskable-icon-512x512.png", 512, 0.2],
  ["public/apple-touch-icon-180x180.png", 180, 0.14],
];

// In-app logo (sidebar 28px, login 72px): transparent, 2x for sharp screens.
await sharp(SOURCE).resize(144, 144, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).png({ compressionLevel: 9 }).toFile("public/logo.png");
console.log("public/logo.png (144px)");

for (const [file, size, padding] of ICONS) {
  const inner = Math.round(size * (1 - 2 * padding));
  const logo = await sharp(SOURCE)
    .resize(inner, inner, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 }, kernel: "lanczos3" })
    .toBuffer();
  await sharp({ create: { width: size, height: size, channels: 4, background: BACKGROUND } })
    .composite([{ input: logo, gravity: "center" }])
    .flatten({ background: BACKGROUND })
    .png({ compressionLevel: 9, palette: false })
    .toFile(file);
  console.log(`${file} (${size}px)`);
}
