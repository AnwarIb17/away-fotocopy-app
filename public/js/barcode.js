// Barcode Code 39: pembuat SVG tanpa dependensi.
// Setiap karakter punya 9 elemen (bar, spasi, ...), "1" = lebar, "0" = sempit.

const CODE39 = {
  '0': '000110100', '1': '100100001', '2': '001100001', '3': '101100000', '4': '000110001',
  '5': '100110000', '6': '001110000', '7': '000100101', '8': '100100100', '9': '001100100',
  'A': '100001001', 'B': '001001001', 'C': '101001000', 'D': '000011001', 'E': '100011000',
  'F': '001011000', 'G': '000001101', 'H': '100001100', 'I': '001001100', 'J': '000011100',
  'K': '100000011', 'L': '001000011', 'M': '101000010', 'N': '000010011', 'O': '100010010',
  'P': '001010010', 'Q': '000000111', 'R': '100000110', 'S': '001000110', 'T': '000010110',
  'U': '110000001', 'V': '011000001', 'W': '111000000', 'X': '010010001', 'Y': '110010000',
  'Z': '011010000', '-': '010000101', '.': '110000100', ' ': '011000100', '$': '010101000',
  '/': '010100010', '+': '010001010', '%': '000101010', '*': '010010100'
};

// Hanya karakter yang didukung Code 39, huruf besar.
export function normalizeBarcode(value) {
  return String(value ?? '')
    .toUpperCase()
    .replace(/\*/g, '')
    .replace(/[^0-9A-Z\-. $/+%]/g, '')
    .slice(0, 24);
}

export function barcodeSVG(value, opts = {}) {
  const text = normalizeBarcode(value) || 'AWAY';
  const narrow = opts.narrow || 2;
  const wide = narrow * 3;
  const height = opts.height || 48;
  const chars = ('*' + text + '*').split('');
  let x = 0;
  const bars = [];

  chars.forEach((ch) => {
    const pattern = CODE39[ch];
    if (!pattern) return;
    for (let i = 0; i < 9; i++) {
      const w = pattern[i] === '1' ? wide : narrow;
      if (i % 2 === 0) bars.push(`<rect x="${x}" y="0" width="${w}" height="${height}"/>`);
      x += w;
    }
    x += narrow; // jarak antar karakter
  });

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${x} ${height}" preserveAspectRatio="none" role="img" aria-label="Barcode ${text}" style="width:100%;height:${height}px;display:block" fill="currentColor">${bars.join('')}</svg>`;
}

// ---------- Pembaca barcode Code 39 dari gambar kamera ----------
// Dipakai jika browser tidak punya BarcodeDetector bawaan.
const REVERSE_CODE39 = {};
Object.entries(CODE39).forEach(([ch, pat]) => { REVERSE_CODE39[pat] = ch; });

function widthPattern(runs, start) {
  if (start + 9 > runs.length) return null;
  let min = Infinity;
  for (let i = 0; i < 9; i++) min = Math.min(min, runs[start + i].len);
  if (!(min > 0)) return null;
  let pat = '';
  for (let i = 0; i < 9; i++) pat += runs[start + i].len > min * 1.8 ? '1' : '0';
  return pat;
}

function decodeRunsFrom(runs, start) {
  const first = widthPattern(runs, start);
  if (!first || REVERSE_CODE39[first] !== '*') return null;
  let out = '';
  let i = start + 9;
  while (out.length <= 24) {
    // Satu run terang adalah jarak pemisah antar karakter.
    if (i >= runs.length || runs[i].dark) return null;
    i += 1;
    if (i + 9 > runs.length) return null;
    const pat = widthPattern(runs, i);
    if (!pat) return null;
    const ch = REVERSE_CODE39[pat];
    if (!ch) return null;
    if (ch === '*') return out.length ? out : null;
    out += ch;
    i += 9;
  }
  return null;
}

function decodeRowFromImage(img, width, y) {
  const off = y * width * 4;
  const gray = new Uint8Array(width);
  let min = 255;
  let max = 0;
  for (let x = 0; x < width; x++) {
    const p = off + x * 4;
    const v = (img[p] * 299 + img[p + 1] * 587 + img[p + 2] * 114) / 1000;
    gray[x] = v;
    if (v < min) min = v;
    if (v > max) max = v;
  }
  if (max - min < 40) return null;
  const thr = (min + max) / 2;
  const runs = [];
  let cur = gray[0] < thr;
  let len = 1;
  for (let x = 1; x < width; x++) {
    const dark = gray[x] < thr;
    if (dark === cur) len++;
    else {
      runs.push({ dark: cur, len });
      cur = dark;
      len = 1;
    }
  }
  runs.push({ dark: cur, len });

  for (let s = 0; s < runs.length; s++) {
    if (!runs[s].dark) continue;
    const res = decodeRunsFrom(runs, s);
    if (res) return res;
  }
  return null;
}

// Baca barcode dari bingkai video. Mengembalikan teks atau null.
export function decodeCode39FromVideo(video, canvas) {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (!vw || !vh) return null;
  const w = Math.min(720, vw);
  const h = Math.max(1, Math.round(vh * (w / vw)));
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(video, 0, 0, w, h);
  const img = ctx.getImageData(0, 0, w, h).data;
  const rows = 21;
  for (let r = 0; r < rows; r++) {
    const y = Math.round(h * (0.28 + (0.44 * r) / (rows - 1)));
    const res = decodeRowFromImage(img, w, y);
    if (res) return res;
  }
  return null;
}
