import QRCode from "qrcode";

/**
 * Branded table QR as an SVG string: round dots, rounded corner "eyes", and the
 * Love n' Grill heart-and-flame mark (fire orange) in the middle. The eyes stay
 * solid ink: an orange eye reads as mid-grey to scanners and fails on some phones.
 *
 * Uses the highest error correction (H, ~30% of the code can be covered) and
 * keeps the logo well under that, so it still scans on cheap phone cameras.
 */
const INK = "#0b0908";
const FIRE = "#ff4d1a";
const PAPER = "#ffffff";

/** The heart-and-flame mark, drawn in a 24×24 box. */
export const LOGO_MARK = `
  <rect x="0" y="0" width="24" height="24" rx="6" fill="${INK}"/>
  <path d="M12 19.6s-6.4-3.9-8.2-7.8C2.6 9 4.2 5.6 7.4 5.6c1.9 0 3.1 1 3.8 2.1.3.4.5.4.8 0 .7-1.1 1.9-2.1 3.8-2.1 3.2 0 4.8 3.4 3.6 6.2-1.8 3.9-8.2 7.8-8.2 7.8z" fill="${FIRE}"/>
  <path d="M12 8.7c.5 1.4 2.2 2.3 2.2 4.2A2.2 2.2 0 0 1 12 15.1a2.2 2.2 0 0 1-2.2-2.2c0-.9.4-1.6 1-2.1.1.7.5 1.2 1 1.4-.2-1.3-.1-2.4.2-3.5z" fill="${PAPER}"/>`;

export function brandedQrSvg(text: string): string {
  const qr = QRCode.create(text, { errorCorrectionLevel: "H" });
  const n = qr.modules.size;
  const dark = (r: number, c: number) => qr.modules.get(r, c) === 1;

  const quiet = 4; // white margin, in modules (the standard 4 scans most reliably)
  const size = n + quiet * 2;

  // Centre hole for the logo: about 22% of the width (≈5% of the area).
  const hole = Math.round(n * 0.22) | 1;
  const h0 = (n - hole) / 2;
  const inHole = (r: number, c: number) => r >= h0 - 0.5 && r < h0 + hole + 0.5 && c >= h0 - 0.5 && c < h0 + hole + 0.5;

  // The three 7×7 corner patterns are drawn separately.
  const inFinder = (r: number, c: number) => (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7);

  const dots: string[] = [];
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (!dark(r, c) || inFinder(r, c) || inHole(r, c)) continue;
      // Touching round dots: smaller gaps made scanners miss the code.
      dots.push(`<circle cx="${c + quiet + 0.5}" cy="${r + quiet + 0.5}" r="0.5"/>`);
    }
  }

  const eye = (r: number, c: number) => {
    const x = c + quiet;
    const y = r + quiet;
    // 7×7 ring with gently rounded outer corners (radius 1; rounder failed tests), and a 3×3 centre.
    return `
      <path fill-rule="evenodd" fill="${INK}" d="M${x + 1},${y}h5a1,1 0 0 1 1,1v5a1,1 0 0 1 -1,1h-5a1,1 0 0 1 -1,-1v-5a1,1 0 0 1 1,-1z M${x + 1},${y + 1}h5v5h-5z"/>
      <rect x="${x + 2}" y="${y + 2}" width="3" height="3" rx="0.5" fill="${INK}"/>`;
  };

  const logoBox = hole + 0.6;
  const logoAt = quiet + h0 - 0.3;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" shape-rendering="geometricPrecision" role="img" aria-label="Table QR code">
  <rect width="${size}" height="${size}" rx="4" fill="${PAPER}"/>
  <g fill="${INK}">${dots.join("")}</g>
  ${eye(0, 0)}${eye(0, n - 7)}${eye(n - 7, 0)}
  <svg x="${logoAt}" y="${logoAt}" width="${logoBox}" height="${logoBox}" viewBox="-2 -2 28 28">
    <rect x="-2" y="-2" width="28" height="28" rx="7" fill="${PAPER}"/>
    ${LOGO_MARK}
  </svg>
</svg>`;
}
