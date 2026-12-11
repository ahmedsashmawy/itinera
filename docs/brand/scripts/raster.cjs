const sharp = require(require.resolve('sharp', { paths: [process.cwd()] }));
const fs = require('fs'), path = require('path');
const out = process.argv[2];
const icon = fs.readFileSync(path.join(out, 'itinera-icon.svg'));
const tile = fs.readFileSync(path.join(out, 'itinera-app-icon.svg'));
const png = (buf, size, bg) => sharp(buf, { density: 600 }).resize(size, size).png({ compressionLevel: 9 }).toBuffer();
(async () => {
  const files = {};
  for (const s of [16, 32, 48]) files[`icon-${s}.png`] = await png(icon, s);
  for (const s of [180, 192, 512]) files[s === 180 ? 'apple-touch-icon.png' : `icon-${s}.png`] = await png(tile, s);
  for (const [n, b] of Object.entries(files)) fs.writeFileSync(path.join(out, n), b);
  // ICO with PNG entries (16, 32, 48)
  const imgs = [16, 32, 48].map(s => ({ s, b: files[`icon-${s}.png`] }));
  const head = Buffer.alloc(6 + 16 * imgs.length); head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(imgs.length, 4);
  let off = head.length;
  imgs.forEach(({ s, b }, i) => { const o = 6 + i * 16; head.writeUInt8(s, o); head.writeUInt8(s, o + 1); head.writeUInt16LE(1, o + 4); head.writeUInt16LE(32, o + 6); head.writeUInt32LE(b.length, o + 8); head.writeUInt32LE(off, o + 12); off += b.length; });
  fs.writeFileSync(path.join(out, 'favicon.ico'), Buffer.concat([head, ...imgs.map(x => x.b)]));
  console.log(Object.keys(files).join(' '), 'favicon.ico');
})();
