/* 맥시멈라이더 v4.0.4 — 순수 JS QR 코드 생성기 (외부 라이브러리·네트워크 0)
 *  · 바이트 모드 · 오류정정 L · 버전 1~10 자동 선택 (최대 271바이트)
 *  · 초대 링크(?invite=<id>&room=<room>) QR 를 앱 안에서 오프라인으로 그린다 — 개인정보 외부 전송 없음
 *  · 사용: qrSvg(text, { size: 220, margin: 2, dark: "#0A0C10", light: "#FFFFFF" }) → SVG 문자열
 */
const ECC_L = {
  1: { ec: 7, blocks: [[1, 19]] },
  2: { ec: 10, blocks: [[1, 34]] },
  3: { ec: 15, blocks: [[1, 55]] },
  4: { ec: 20, blocks: [[1, 80]] },
  5: { ec: 26, blocks: [[1, 108]] },
  6: { ec: 18, blocks: [[2, 68]] },
  7: { ec: 20, blocks: [[2, 78]] },
  8: { ec: 24, blocks: [[2, 97]] },
  9: { ec: 30, blocks: [[2, 116]] },
  10: { ec: 18, blocks: [[2, 68], [2, 69]] },
};
const ALIGN = { 1: [], 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30], 6: [6, 34], 7: [6, 22, 38], 8: [6, 24, 42], 9: [6, 26, 46], 10: [6, 28, 50] };

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(function initGF() {
  let x = 1;
  for (let i = 0; i < 255; i++) { GF_EXP[i] = x; GF_LOG[x] = i; x <<= 1; if (x & 0x100) x ^= 0x11d; }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
})();
function gfMul(a, b) { return (a === 0 || b === 0) ? 0 : GF_EXP[GF_LOG[a] + GF_LOG[b]]; }
function rsGenerator(deg) {
  let g = [1];
  for (let i = 0; i < deg; i++) {
    const ng = new Array(g.length + 1).fill(0);
    for (let j = 0; j < g.length; j++) { ng[j] ^= g[j]; ng[j + 1] ^= gfMul(g[j], GF_EXP[i]); }
    g = ng;
  }
  return g;
}
function rsRemainder(data, deg) {
  const gen = rsGenerator(deg);
  const rem = new Uint8Array(deg);
  for (const b of data) {
    const factor = b ^ rem[0];
    rem.copyWithin(0, 1);
    rem[deg - 1] = 0;
    if (factor) for (let i = 0; i < deg; i++) rem[i] ^= gfMul(gen[i + 1], factor);
  }
  return rem;
}

function pickVersion(byteLen) {
  for (let v = 1; v <= 10; v++) {
    const blocks = ECC_L[v].blocks;
    const cap = blocks.reduce((a, [n, d]) => a + n * d, 0);
    const need = byteLen + (v <= 9 ? 2 : 3); // 모드(4bit)+길이(8/16bit) ≈ 2~3바이트
    if (cap >= need) return v;
  }
  return 10;
}

function buildCodewords(bytes, v) {
  const { ec, blocks } = ECC_L[v];
  const totalData = blocks.reduce((a, [n, d]) => a + n * d, 0);
  const bits = [];
  const push = (val, n) => { for (let i = n - 1; i >= 0; i--) bits.push((val >> i) & 1); };
  push(0b0100, 4); // 바이트 모드
  push(bytes.length, v <= 9 ? 8 : 16);
  for (const b of bytes) push(b, 8);
  // 종료자 + 바이트 정렬 + 패드
  for (let i = 0; i < 4 && bits.length < totalData * 8; i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);
  const data = [];
  for (let i = 0; i < bits.length; i += 8) {
    let b = 0; for (let k = 0; k < 8; k++) b = (b << 1) | bits[i + k];
    data.push(b);
  }
  let pad = 0xec;
  while (data.length < totalData) { data.push(pad); pad = pad === 0xec ? 0x11 : 0xec; }
  // 블록 분할 + RS ECC
  const dataBlocks = []; const eccBlocks = [];
  let off = 0;
  for (const [n, d] of blocks) {
    for (let i = 0; i < n; i++) {
      const blk = data.slice(off, off + d); off += d;
      dataBlocks.push(blk);
      eccBlocks.push(rsRemainder(blk, ec));
    }
  }
  // 인터리브
  const out = [];
  const maxD = Math.max(...dataBlocks.map((b) => b.length));
  for (let i = 0; i < maxD; i++) for (const b of dataBlocks) if (i < b.length) out.push(b[i]);
  for (let i = 0; i < ec; i++) for (const b of eccBlocks) if (i < b.length) out.push(b[i]);
  return out;
}

function buildMatrix(bytes, v) {
  const size = 17 + 4 * v;
  const m = Array.from({ length: size }, () => new Int8Array(size).fill(-1)); // -1 미설정, 0 밝음, 1 어두움(기능모듈), 2 데이터(마스크 전)
  const setF = (x, y, dark) => { if (x < 0 || y < 0 || x >= size || y >= size) return; m[y][x] = dark ? 1 : 0; };
  // 파인더 3개 (+ 구분자)
  for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]]) {
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const dist = Math.max(Math.abs(dx), Math.abs(dy));
      setF(cx + dx, cy + dy, dist !== 2 && dist !== 4);
    }
  }
  // 타이밍 패턴
  for (let i = 0; i < size; i++) {
    if (m[6][i] === -1) m[6][i] = i % 2 === 0 ? 1 : 0;
    if (m[i][6] === -1) m[i][6] = i % 2 === 0 ? 1 : 0;
  }
  // 정렬 패턴
  const pos = ALIGN[v];
  for (let i = 0; i < pos.length; i++) for (let j = 0; j < pos.length; j++) {
    const cx = pos[i], cy = pos[j];
    if (m[cy][cx] !== -1) continue; // 파인더 겹침 제외
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) setF(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  }
  // 포맷 정보 영역 예약 (값은 나중에)
  for (let i = 0; i < 9; i++) { if (i !== 6) { if (m[8][i] === -1) m[8][i] = 0; if (m[i][8] === -1) m[i][8] = 0; } }
  for (let i = 0; i < 8; i++) { if (m[8][size - 1 - i] === -1) m[8][size - 1 - i] = 0; if (m[size - 1 - i][8] === -1) m[size - 1 - i][8] = 0; }
  m[size - 8][8] = 1; // 다크 모듈
  // 버전 정보 영역 (v7+)
  if (v >= 7) {
    for (let i = 0; i < 18; i++) { const a = size - 11 + (i % 3), b = Math.floor(i / 3); if (m[b][a] === -1) m[b][a] = 0; if (m[a][b] === -1) m[a][b] = 0; }
  }
  // 데이터 배치
  const cw = buildCodewords(bytes, v);
  const bits = [];
  for (const b of cw) for (let i = 7; i >= 0; i--) bits.push((b >> i) & 1);
  let bi = 0;
  let up = true;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) {
      const y = up ? size - 1 - vert : vert;
      for (let dx = 0; dx < 2; dx++) {
        const x = right - dx;
        if (m[y][x] !== -1) continue;
        m[y][x] = (bi < bits.length ? bits[bi] : 0) ? 3 : 2; // 2=밝음(데이터), 3=어두움(데이터)
        bi += 1;
      }
    }
    up = !up;
  }
  return m;
}

const MASKS = [
  (i, j) => (i + j) % 2 === 0,
  (i, j) => i % 2 === 0,
  (i, j) => j % 3 === 0,
  (i, j) => (i + j) % 3 === 0,
  (i, j) => (Math.floor(i / 2) + Math.floor(j / 3)) % 2 === 0,
  (i, j) => ((i * j) % 2) + ((i * j) % 3) === 0,
  (i, j) => (((i * j) % 2) + ((i * j) % 3)) % 2 === 0,
  (i, j) => (((i + j) % 2) + ((i * j) % 3)) % 2 === 0,
];

function applyMask(m, maskIdx) {
  const size = m.length;
  const fn = MASKS[maskIdx];
  const out = m.map((row) => Int8Array.from(row));
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const v = out[y][x];
    if (v === 2 || v === 3) {
      const dark = v === 3;
      out[y][x] = (dark !== fn(y, x)) ? 1 : 0;
    }
  }
  return out;
}

function putFormat(m, maskIdx) {
  const size = m.length;
  // ECC L = 01 → 5비트 데이터 = (01 << 3) | mask
  let data = (0b01 << 3) | maskIdx;
  let rem = data;
  for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
  const bits = ((data << 10) | rem) ^ 0x5412;
  const g = (i) => (bits >>> i) & 1;
  const set = (x, y, b) => { m[y][x] = b ? 1 : 0; };
  // 첫 번째 복사본
  for (let i = 0; i <= 5; i++) set(8, i, g(i));
  set(8, 7, g(6));
  set(8, 8, g(7));
  set(7, 8, g(8));
  for (let i = 9; i < 15; i++) set(14 - i, 8, g(i));
  // 두 번째 복사본
  for (let i = 0; i < 8; i++) set(size - 1 - i, 8, g(i));
  for (let i = 8; i < 15; i++) set(8, size - 15 + i, g(i));
  m[size - 8][8] = 1;
}

function putVersion(m, v) {
  if (v < 7) return;
  const size = m.length;
  let rem = v;
  for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1F25);
  const bits = (v << 12) | rem;
  for (let i = 0; i < 18; i++) {
    const bit = (bits >>> i) & 1;
    const a = size - 11 + (i % 3), b = Math.floor(i / 3);
    m[b][a] = bit ? 1 : 0;
    m[a][b] = bit ? 1 : 0;
  }
}

function penalty(m) {
  const n = m.length;
  let p = 0;
  // 규칙1: 같은 색 5개 이상 연속
  for (let y = 0; y < n; y++) {
    let run = 1;
    for (let x = 1; x < n; x++) { if (m[y][x] === m[y][x - 1]) run++; else { if (run >= 5) p += 3 + (run - 5); run = 1; } }
    if (run >= 5) p += 3 + (run - 5);
  }
  for (let x = 0; x < n; x++) {
    let run = 1;
    for (let y = 1; y < n; y++) { if (m[y][x] === m[y - 1][x]) run++; else { if (run >= 5) p += 3 + (run - 5); run = 1; } }
    if (run >= 5) p += 3 + (run - 5);
  }
  // 규칙2: 2x2 블록
  for (let y = 0; y < n - 1; y++) for (let x = 0; x < n - 1; x++) {
    const v = m[y][x];
    if (v === m[y][x + 1] && v === m[y + 1][x] && v === m[y + 1][x + 1]) p += 3;
  }
  // 규칙4: 어두운 모듈 비율
  let dark = 0;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (m[y][x]) dark++;
  const ratio = Math.round((dark * 100) / (n * n) / 5) * 5;
  p += Math.abs(ratio - 50) * 2;
  return p;
}

/* 텍스트 → QR 모듈 행렬 (0/1) */
export function qrMatrix(text) {
  const bytes = Array.from(new TextEncoder().encode(String(text)));
  const v = pickVersion(bytes.length);
  const base = buildMatrix(bytes, v);
  let best = null, bestP = Infinity, bestIdx = 0;
  for (let mask = 0; mask < 8; mask++) {
    const m = applyMask(base, mask);
    putFormat(m, mask);
    putVersion(m, v);
    const p = penalty(m);
    if (p < bestP) { bestP = p; best = m; bestIdx = mask; }
  }
  return { version: v, mask: bestIdx, size: best.length, modules: best.map((row) => Array.from(row, (x) => (x ? 1 : 0))) };
}

/* 텍스트 → SVG 문자열 */
export function qrSvg(text, opts = {}) {
  const sizePx = opts.size || 220;
  const margin = opts.margin == null ? 2 : opts.margin;
  const dark = opts.dark || "#0A0C10";
  const light = opts.light || "#FFFFFF";
  const { size, modules } = qrMatrix(text);
  const total = size + margin * 2;
  let d = "";
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    if (modules[y][x]) d += `M${x + margin} ${y + margin}h1v1h-1z`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${sizePx}" height="${sizePx}" shape-rendering="crispEdges" role="img" aria-label="초대 QR 코드"><rect width="${total}" height="${total}" fill="${light}"/><path d="${d}" fill="${dark}"/></svg>`;
}
