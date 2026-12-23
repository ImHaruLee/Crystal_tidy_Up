// 결정 생성기 검사: 29가지 모양 × 200 시드 × 두 정밀도. 실행: node dev/test_gemgen.mjs
import fs from 'fs';
globalThis.window = globalThis; (0, eval)(fs.readFileSync(new URL('../js/wasm.js', import.meta.url), 'utf8')); const w = await GS.wasmReady;
let bad = 0, max0 = 0, max1 = 0, t0 = 0; const seen = new Set();
for (let h = 0; h < 29; h++) for (let s = 0; s < 200; s++) for (const d of [0, 1]) {
  const lim = d ? 9000 : 540, seed = (s * 2654435761 + h) >>> 0, t = performance.now(), n = w.gem_build(h, seed, d, w.mesh_buf(), lim); if (!d) t0 += performance.now() - t;
  const m = new Float32Array(w.memory.buffer, w.mesh_buf(), n * 7); let r = 0, ok = n > 0 && n <= lim && n % 3 === 0, sum = 0;
  for (let i = 0; i < n; i++) { const [x, y, z, a, b, c] = m.subarray(i * 7, i * 7 + 6), l = Math.hypot(a, b, c); if (!(Math.abs(l - 1) < .05)) ok = false; r = Math.max(r, Math.hypot(x, y, z)); sum += x * 1.3 + y * 2.7 + z * 5.1 * (i % 7); }
  if (!(r > .85 && r < 1.02)) ok = false; if (!d) { const k = h + ':' + n + ':' + sum.toFixed(5); if (seen.has(k)) { ok = false; } seen.add(k); max0 = Math.max(max0, n); } else max1 = Math.max(max1, n);
  if (!ok && bad++ < 8) console.log('이상', { h, seed, d, n, r });
}
console.log(bad ? `문제 ${bad}건` : '모두 정상', `최대 정점 ${max0}/${max1}, 게임용 평균 ${(t0 / 5800).toFixed(3)}ms, 서로 다른 돌 ${seen.size}/5800`);
