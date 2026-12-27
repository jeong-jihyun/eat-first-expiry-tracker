/**
 * 초점이 안 맞아 얇은 줄이 회색으로 뭉개진 상품 바코드(EAN-13)를 되살려 읽는다.
 * 보통의 도구는 줄의 경계를 찾지만, 여기서는 반대로 '이 숫자라면 이렇게 흐려 보였을 것'을 그려 보고 가장 비슷한 숫자를 고른다.
 */
const L = ["0001101", "0011001", "0010011", "0111101", "0100011", "0110001", "0101111", "0111011", "0110111", "0001011"];
const flip = (s: string) => [...s].map((c) => (c === "0" ? "1" : "0")).join(""), R = L.map(flip), G = R.map((s) => [...s].reverse().join(""));
const bits = (a: string[]) => a.map((s) => [...s].map(Number)), LEFT = bits([...L, ...G]), RIGHT = bits(R);
const PARITY = ["LLLLLL", "LLGLGG", "LLGGLG", "LLGGGL", "LGLLGG", "LGGLLG", "LGGGLL", "LGLGLG", "LGLGGL", "LGGLGL"];
const S = 4, PAD = 2, N = (95 + PAD * 2) * S; // 줄 한 칸을 4점으로 나누고 양쪽에 두 칸씩 둔다
const start = (k: number) => 3 + 7 * k + (k >= 6 ? 5 : 0);

/** 흐림 정도(칸 수)마다: 한 칸짜리 막대가 어떻게 번져 보이는지(A)와 거꾸로 푸는 표(M) */
type Model = { A: Float64Array[]; M: Float64Array[] };
const models = new Map<number, Model>();
function solve(a: number[][], b: number[][]) { // 가우스 소거
  const n = a.length, m = b[0].length;
  for (let i = 0; i < n; i++) {
    let p = i; for (let r = i + 1; r < n; r++) if (Math.abs(a[r][i]) > Math.abs(a[p][i])) p = r;
    [a[i], a[p]] = [a[p], a[i]]; [b[i], b[p]] = [b[p], b[i]];
    for (let r = 0; r < n; r++) if (r !== i && a[r][i]) { const f = a[r][i] / a[i][i]; for (let c = i; c < n; c++) a[r][c] -= f * a[i][c]; for (let c = 0; c < m; c++) b[r][c] -= f * b[i][c]; }
  }
  return b.map((r, i) => r.map((v) => v / a[i][i]));
}
function model(r: number): Model {
  const had = models.get(r); if (had) return had;
  const cum = (x: number) => { const t = Math.max(-1, Math.min(1, x / r)); return 0.5 + (t * Math.sqrt(1 - t * t) + Math.asin(t)) / Math.PI; };
  const A = Array.from({ length: 95 }, (_, m) => Float64Array.from({ length: N }, (_, i) => { const x = (i + 0.5) / S - PAD; return cum(x - m) - cum(x - m - 1); }));
  const ata = A.map((p, i) => A.map((q, j) => { let s = i === j ? 0.02 * S : 0; if (Math.abs(i - j) < 2 * r + 2) for (let k = 0; k < N; k++) s += p[k] * q[k]; return s; }));
  const M = solve(ata, A.map((x) => [...x])).map((x) => Float64Array.from(x)), out = { A, M };
  models.set(r, out); return out;
}
type Hit = { err: number; code: string | null; gap: number };
function fit(y: Float64Array, r: number): Hit | null {
  const { A, M } = model(r), top = Float64Array.from(y).sort(), white = top[Math.floor(N * 0.95)], deep = white - top[0]; if (deep < 12) return null;
  const est = new Float64Array(95); for (let m = 0; m < 95; m++) { let s = 0; const q = M[m]; for (let i = 0; i < N; i++) s += q[i] * (white - y[i]); est[m] = s / deep; }
  const b = new Float64Array(95); for (const i of [0, 2, 46, 48, 92, 94]) b[i] = 1;
  const pick = new Array<number>(12);
  for (let k = 0; k < 12; k++) { let best = 1e9; const T = k < 6 ? LEFT : RIGHT, s = start(k); T.forEach((t, j) => { let e = 0; for (let c = 0; c < 7; c++) e += (t[c] - est[s + c]) ** 2; if (e < best) { best = e; pick[k] = j; } }); for (let c = 0; c < 7; c++) b[s + c] = T[pick[k]][c]; }
  let res = new Float64Array(N), q = 0, gap = 0;
  for (let turn = 0; turn < 6; turn++) {
    const v = new Float64Array(N); for (let m = 0; m < 95; m++) if (b[m]) for (let i = 0; i < N; i++) v[i] += A[m][i];
    // 밝기 = 완만한 조명(2차) - 깊이 x 막대
    const col = (i: number) => { const t = (2 * i) / (N - 1) - 1; return [1, t, t * t, -v[i]]; }, P = [0, 1, 2, 3].map(() => [0, 0, 0, 0]), Q = [[0], [0], [0], [0]];
    for (let i = 0; i < N; i++) { const c = col(i); for (let x = 0; x < 4; x++) { Q[x][0] += c[x] * y[i]; for (let z = 0; z < 4; z++) P[x][z] += c[x] * c[z]; } }
    const w = solve(P, Q).map((x) => x[0]); q = w[3]; if (!(q > 8)) return null;
    for (let i = 0; i < N; i++) { const c = col(i); res[i] = y[i] - (w[0] + w[1] * c[1] + w[2] * c[2] + q * c[3]); }
    let same = true; gap = 1e9;
    for (let k = 0; k < 12; k++) {
      const T = k < 6 ? LEFT : RIGHT, s = start(k), from = Math.max(0, Math.floor((s + PAD - r - 1) * S)), to = Math.min(N, Math.ceil((s + 7 + PAD + r + 1) * S));
      let e1 = 1e18, e2 = 1e18, j1 = 0;
      for (let j = 0; j < T.length; j++) {
        let e = 0; for (let i = from; i < to; i++) { let d = res[i]; for (let c = 0; c < 7; c++) { const x = T[j][c] - b[s + c]; if (x) d += q * x * A[s + c][i]; } e += d * d; }
        if (e < e1) { e2 = e1; e1 = e; j1 = j; } else if (e < e2) e2 = e;
      }
      gap = Math.min(gap, (e2 - e1) / (q * q * S));
      if (j1 !== pick[k]) { same = false; for (let c = 0; c < 7; c++) { const x = T[j1][c] - b[s + c]; if (x) for (let i = 0; i < N; i++) res[i] += q * x * A[s + c][i]; b[s + c] = T[j1][c]; } pick[k] = j1; }
    }
    if (same) break;
  }
  let e = 0; for (const x of res) e += x * x;
  const err = Math.sqrt(e / N) / q, first = PARITY.indexOf(pick.slice(0, 6).map((c) => (c < 10 ? "L" : "G")).join(""));
  if (first < 0) return { err, code: null, gap };
  const d = [first, ...pick.map((c) => c % 10)], sum = d.slice(0, 12).reduce((s, x, i) => s + x * (i % 2 ? 3 : 1), 0);
  return { err, gap, code: (10 - (sum % 10)) % 10 === d[12] ? d.join("") : null };
}
/** 한 줄의 밝기에서 숫자를 읽는다 */
export function readLine(p: ArrayLike<number>): Hit | null {
  const n = p.length, s = Float64Array.from(p as number[]).sort(), hi = s[Math.floor(n * 0.9)], lo = s[Math.floor(n * 0.03)]; if (hi - lo < 25) return null;
  // 종이보다 어두운 칸이 이어진 가장 긴 구간이 바코드다
  let from = -1, last = -1, best: [number, number] = [0, 0]; const cut = hi - 0.2 * (hi - lo);
  for (let i = 0; i <= n; i++) { if (i < n && p[i] < cut) { if (from < 0) from = i; last = i; } else if (from >= 0 && (i === n || i - last > n * 0.045)) { if (last - from > best[1] - best[0]) best = [from, last]; from = -1; } }
  const w = (best[1] - best[0]) / 95; if (w < 2 || best[0] < 1.5 * w || best[1] > n - 1.5 * w) return null;
  const line = new Float64Array(N), at = (a: number, z: number, r: number) => {
    const u = (z - a) / 95; if (a - PAD * u < 0 || z + PAD * u > n - 1) return null;
    for (let i = 0; i < N; i++) { const x = a + ((i + 0.5) / S - PAD) * u, k = Math.floor(x); line[i] = k + 1 < n ? p[k] + (p[k + 1] - p[k]) * (x - k) : p[n - 1]; }
    return fit(line, r);
  };
  let win: (Hit & { a: number; z: number; r: number }) | null = null;
  const go = (a: number, z: number, r: number) => { const h = at(a, z, r); if (h && (!win || h.err < win.err)) win = { ...h, a, z, r }; };
  for (const r of [0.7, 1.25, 1.8]) for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) go(best[0] + i * 0.5 * w, best[1] + j * 0.5 * w, r);
  for (const step of [0.25, 0.12]) { const c: any = win; if (!c) return null; for (const r of new Set([c.r, ...(step === 0.25 ? [0.7, 1, 1.25, 1.5, 1.8] : [])]) as Set<number>) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (i || j || r !== c.r) go(c.a + i * step * w, c.z + j * step * w, r); }
  return win;
}
/** 흑백 그림에서 읽는다. 높이가 다른 세 줄 이상이 같은 숫자일 때만 믿는다 */
export function readBlurred(gray: ArrayLike<number>, w: number, h: number): string | null {
  const seen = new Map<string, number>(), tall = Math.max(4, Math.round(h * 0.04));
  for (const at of [0.5, 0.4, 0.6, 0.3, 0.7, 0.45, 0.55]) {
    const y0 = Math.round(h * at - tall / 2), p = new Float64Array(w);
    for (let y = y0; y < y0 + tall; y++) for (let x = 0; x < w; x++) p[x] += gray[y * w + x] / tall;
    const r = readLine(p); if (!r?.code || r.err > 0.085 || r.gap < 0.12) continue;
    const n = (seen.get(r.code) ?? 0) + 1; if (n >= 3) return r.code; seen.set(r.code, n);
  }
  return null;
}
