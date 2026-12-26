// Chess rules and a small search. Squares 0..63, a8 = 0, h1 = 63. Upper case is white.
const ABS = Math.abs, inB = (f, r) => f >= 0 && f < 8 && r >= 0 && r < 8;
const KN = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]], BI = [[1, 1], [1, -1], [-1, 1], [-1, -1]], RO = [[1, 0], [-1, 0], [0, 1], [0, -1]], KQ = [...BI, ...RO];
export const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
export function parse(fen) { const [b, t, c, e, h] = fen.split(' '), s = { b: [], w: t === 'w', c, e: e === '-' ? -1 : 'abcdefgh'.indexOf(e[0]) + 8 * (8 - +e[1]), h: +h || 0 }; for (const ch of b) if (ch !== '/') +ch ? s.b.push(...Array(+ch).fill('')) : s.b.push(ch); return s; }
const isW = p => p !== '' && p < 'a';
export function attacked(b, q, byW) {
  const f = q % 8, r = q >> 3, at = (x, y) => inB(x, y) ? b[x + y * 8] : '', P = byW ? 'P' : 'p', N = byW ? 'N' : 'n', K = byW ? 'K' : 'k', B = byW ? 'B' : 'b', R = byW ? 'R' : 'r', Q = byW ? 'Q' : 'q', d = byW ? 1 : -1;
  if (at(f - 1, r + d) === P || at(f + 1, r + d) === P) return true; for (const [x, y] of KN) if (at(f + x, r + y) === N) return true; for (const [x, y] of KQ) if (at(f + x, r + y) === K) return true;
  for (const [D, S] of [[BI, B], [RO, R]]) for (const [x, y] of D) { let a = f + x, c = r + y; while (inB(a, c)) { const p = b[a + c * 8]; if (p) { if (p === S || p === Q) return true; break; } a += x; c += y; } } return false;
}
export const inCheck = (s, w = s.w) => attacked(s.b, s.b.indexOf(w ? 'K' : 'k'), !w);
function pseudo(s, caps) {
  const m = [], b = s.b, w = s.w; for (let q = 0; q < 64; q++) { const p = b[q]; if (!p || isW(p) !== w) continue; const f = q % 8, r = q >> 3, k = p.toLowerCase();
    if (k === 'p') { const d = w ? -1 : 1, last = w ? 0 : 7, add = t => { if (t >> 3 === last) for (const x of 'qrbn') m.push({ f: q, t, p: x }); else m.push({ f: q, t }); }; const a = q + 8 * d; if (!b[a] && (!caps || a >> 3 === last)) { add(a); if (r === (w ? 6 : 1) && !b[a + 8 * d] && !caps) m.push({ f: q, t: a + 8 * d, d: 1 }); } for (const x of [-1, 1]) if (inB(f + x, r + d)) { const t = q + 8 * d + x; if (b[t] ? isW(b[t]) !== w : t === s.e) b[t] ? add(t) : m.push({ f: q, t, e: 1 }); } }
    else if (k === 'n' || k === 'k') { for (const [x, y] of k === 'n' ? KN : KQ) if (inB(f + x, r + y)) { const t = f + x + 8 * (r + y); if (b[t] ? isW(b[t]) !== w : !caps) m.push({ f: q, t }); }
      if (k === 'k' && !caps && q === (w ? 60 : 4)) { const R = w ? 'R' : 'r'; if (s.c.includes(w ? 'K' : 'k') && b[q + 3] === R && !b[q + 1] && !b[q + 2] && !attacked(b, q, !w) && !attacked(b, q + 1, !w)) m.push({ f: q, t: q + 2, c: 1 }); if (s.c.includes(w ? 'Q' : 'q') && b[q - 4] === R && !b[q - 1] && !b[q - 2] && !b[q - 3] && !attacked(b, q, !w) && !attacked(b, q - 1, !w)) m.push({ f: q, t: q - 2, c: 1 }); } }
    else for (const [x, y] of k === 'b' ? BI : k === 'r' ? RO : KQ) { let a = f + x, c = r + y; while (inB(a, c)) { const t = a + c * 8; if (b[t]) { if (isW(b[t]) !== w) m.push({ f: q, t }); break; } if (!caps) m.push({ f: q, t }); a += x; c += y; } } } return m;
}
export function make(s, m) {
  const b = s.b.slice(), p = b[m.f], n = { b, w: !s.w, c: s.c, e: -1, h: p.toLowerCase() === 'p' || b[m.t] ? 0 : s.h + 1 }; b[m.t] = m.p ? (s.w ? m.p.toUpperCase() : m.p) : p; b[m.f] = ''; if (m.e) b[m.t + (s.w ? 8 : -8)] = ''; if (m.d) n.e = (m.f + m.t) / 2; if (m.c) { const k = m.t > m.f; b[k ? m.t - 1 : m.t + 1] = b[k ? m.t + 1 : m.t - 2]; b[k ? m.t + 1 : m.t - 2] = ''; }
  for (const [q, r] of [[60, 'KQ'], [4, 'kq'], [63, 'K'], [56, 'Q'], [7, 'k'], [0, 'q']]) if (m.f === q || m.t === q) for (const x of r) n.c = n.c.replace(x, ''); return n;
}
export function legal(s, caps) { return pseudo(s, caps).filter(m => !inCheck(make(s, m), s.w)); }
export function perft(s, d) { if (!d) return 1; let n = 0; for (const m of legal(s)) n += perft(make(s, m), d - 1); return n; }
export const key = s => s.b.map(x => x || '.').join('') + s.w + s.c + s.e;
export function status(s, hist = []) { const c = inCheck(s); if (!legal(s).length) return c ? 'mate' : 'stalemate'; if (s.h >= 100) return 'fifty'; const k = key(s); if (hist.filter(x => x === k).length >= 3) return 'repeat'; const l = s.b.filter(x => x && !/k/i.test(x)); if (!l.length || (l.length === 1 && /[bn]/i.test(l[0]))) return 'material'; return c ? 'check' : ''; }
const V = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
const PST = { p: '00000000999999993445544322355322112442110021120010011001' + '00000000', n: '0123321012344321234554323456654334566543234554321234432101233210', b: '1222222123333332234554323445544334555543255555522433334212222221', r: '3333333345555554233333322333333223333332233333322333333233344333', q: '1223322123333332234444323344443333444433234444322333333212233221', k: '1100001111000011110000112100001232100123433223346654455678644687' };
const evalu = s => { let v = 0; for (let q = 0; q < 64; q++) { const p = s.b[q]; if (!p) continue; const w = p < 'a', k = p.toLowerCase(), i = w ? q : (7 - (q >> 3)) * 8 + q % 8, x = V[k] + 8 * (+PST[k][i]); v += w ? x : -x; } return s.w ? v : -v; };
let stop = 0, nodes = 0; const ord = (s, m) => (s.b[m.t] ? 10 * V[s.b[m.t].toLowerCase()] - V[s.b[m.f].toLowerCase()] + 5000 : 0) + (m.p ? 4000 : 0);
function quiet(s, a, b, d) { const v = evalu(s); if (v >= b || d <= 0) return v; if (v > a) a = v; for (const m of pseudo(s, true).sort((x, y) => ord(s, y) - ord(s, x))) { const n = make(s, m); if (inCheck(n, s.w)) continue; const x = -quiet(n, -b, -a, d - 1); if (x >= b) return x; if (x > a) a = x; } return a; }
function search(s, d, a, b, ply) { if ((++nodes & 255) === 0 && performance.now() > stop) throw 0; if (!d) return quiet(s, a, b, 4); let any = false; for (const m of pseudo(s).sort((x, y) => ord(s, y) - ord(s, x))) { const n = make(s, m); if (inCheck(n, s.w)) continue; any = true; const v = -search(n, d - 1, -b, -a, ply + 1); if (v >= b) return v; if (v > a) a = v; } return any ? a : inCheck(s) ? -90000 + ply : 0; }
// level 0 easy, 1 club player, 2 strong. Thinks for at most `ms`.
export function think(s, level = 1, ms = 260, hist = []) {
  const ms_ = legal(s); if (!ms_.length) return null; if (level === 0 && Math.random() < .3) return ms_[Math.floor(Math.random() * ms_.length)]; stop = performance.now() + ms; let best = null, order = ms_.sort((x, y) => ord(s, y) - ord(s, x));
  for (let d = 1; d <= [1, 2, 5][level]; d++) { try { const sc = []; for (const m of order) { const n = make(s, m); let v = -search(n, d - 1, -1e6, 1e6, 1); if (hist.includes(key(n))) v -= 60; sc.push([v + Math.random() * [70, 22, 5][level], m]); } sc.sort((x, y) => y[0] - x[0]); order = sc.map(x => x[1]); best = order[0]; if (sc[0][0] > 80000) break; } catch (e) { if (e !== 0) throw e; break; } } return best || order[0];
}
export const name = q => 'abcdefgh'[q % 8] + (8 - (q >> 3));
