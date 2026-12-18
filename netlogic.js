// Logika jaringan: kalkulator subnet dan simulasi ping.
export const toInt = (ip) => {
  const p = String(ip).trim().split('.');
  if (p.length !== 4) return null;
  let n = 0;
  for (const x of p) { if (!/^\d{1,3}$/.test(x) || +x > 255) return null; n = n * 256 + +x; }
  return n;
};
export const toIp = (n) => [24, 16, 8, 0].map((s) => (n >>> s) & 255).join('.');
const maskInt = (p) => (p === 0 ? 0 : (0xffffffff << (32 - p)) >>> 0);

export function subnetInfo(ip, prefix) {
  const i = toInt(ip), p = Number(prefix);
  if (i === null || !Number.isInteger(p) || p < 0 || p > 32) return null;
  const m = maskInt(p), net = (i & m) >>> 0, bc = (net | (~m >>> 0)) >>> 0;
  const hosts = p >= 31 ? 0 : Math.pow(2, 32 - p) - 2;
  return { network: toIp(net), broadcast: toIp(bc), mask: toIp(m), hosts,
    first: hosts ? toIp(net + 1) : '-', last: hosts ? toIp(bc - 1) : '-' };
}

const netOf = (ip, mask) => { const i = toInt(ip), m = toInt(mask); return i === null || m === null ? null : (i & m) >>> 0; };
const sameNet = (a, b) => { const x = netOf(a.ip, a.mask); return x !== null && x === netOf(b.ip, b.mask); };
const valid = (n) => toInt(n.ip) !== null && toInt(n.mask) !== null;

// Perangkat non-switch yang berada di satu segmen (switch diteruskan, router/PC berhenti).
function segment(devices, links, startId) {
  const byId = Object.fromEntries(devices.map((d) => [d.id, d]));
  const seen = new Set([startId]), out = new Set(), q = [startId];
  while (q.length) {
    const c = q.shift();
    for (const [a, b] of links) {
      const n = a === c ? b : b === c ? a : null;
      if (n === null || seen.has(n)) continue;
      seen.add(n);
      if (byId[n].type === 'Switch') q.push(n); else out.add(n);
    }
  }
  return out;
}

export function ping(devices, links, srcId, dstId) {
  const byId = Object.fromEntries(devices.map((d) => [d.id, d]));
  const src = byId[srcId], dst = byId[dstId];
  const fail = (m) => ({ ok: false, lines: [`Ping ${src.name} -> ${dst.name}`, m] });
  if (src.type === 'Switch' || dst.type === 'Switch') return fail('Switch tidak punya IP (bekerja di layer 2).');
  const s = src.nics.find(valid), t = dst.nics.find(valid);
  if (!s) return fail(`${src.name} belum punya IP dan mask yang valid.`);
  if (!t) return fail(`${dst.name} belum punya IP dan mask yang valid.`);
  const ok = (via) => ({ ok: true, lines: [`Ping ${src.name} -> ${t.ip}`,
    ...[1, 2, 3, 4].map(() => `Reply from ${t.ip}: bytes=32 time<1ms${via}`), 'Ping selesai: 4/4 berhasil'] });

  const seg = segment(devices, links, srcId);
  if (sameNet(s, t)) return seg.has(dstId) ? ok('') : fail('Request timed out: perangkat tidak terhubung dalam satu segmen.');

  const gwIp = (src.gateway || '').trim();
  if (!gwIp) return fail('Gateway belum diatur, padahal tujuan ada di jaringan lain.');
  const gw = [...seg].map((id) => byId[id]).find((d) => d.type === 'Router' && d.nics.some((n) => n.ip.trim() === gwIp && sameNet(n, s)));
  if (!gw) return fail('Gateway tidak terjangkau (IP gateway salah atau router belum terhubung).');
  if (!gw.nics.some((n) => valid(n) && sameNet(n, t)) || !segment(devices, links, gw.id).has(dstId))
    return fail('Destination unreachable: router tidak punya jalur ke jaringan tujuan.');
  const balik = dst.type === 'Router' || gw.nics.some((n) => n.ip.trim() === (dst.gateway || '').trim() && sameNet(n, t));
  if (!balik) return fail('Request timed out: gateway di sisi tujuan belum diatur, balasan tidak kembali.');
  return ok(' (via router)');
}
