const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const sharp = require('sharp');

const read = name => fs.readFileSync(path.join(__dirname, 'atlas', name));
const dist = path.join(__dirname, 'dist');
const urls = new Map();

function publish(name, data = read(name)) {
  const hash = createHash('sha256').update(data).digest('hex').slice(0, 12);
  const url = name.replace(/(\.[^.]+)$/, '.' + hash + '$1');
  const output = path.join(dist, url);
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(output, data);
  urls.set(name, url);
  return url;
}

async function build() {
  const terrain = read('assets/relief.webp');
  const relief = await sharp(terrain).resize({ width: 1372, withoutEnlargement: true })
    .webp({ quality: 70, alphaQuality: 28, effort: 5 }).toBuffer();
  publish('assets/relief.webp', relief.length < terrain.length ? relief : terrain);

  // Keep the original images for the lightbox and generate smaller card previews.
  const catalog = read('photos.js').toString();
  const photos = JSON.parse(catalog.slice(catalog.indexOf('{'), catalog.lastIndexOf('}') + 1));
  const previews = new Map();
  for (const photo of Object.values(photos).flat()) {
    const name = photo.src;
    if (!previews.has(name)) {
      const original = read(name);
      const full = publish(name, original);
      const small = await sharp(original).resize({ width: 640, withoutEnlargement: true })
        .webp({ quality: 78 }).toBuffer();
      previews.set(name, small.length < original.length
        ? publish('assets/thumbs/' + path.basename(name), small) : full);
    }
    photo.src = urls.get(name);
    photo.preview = previews.get(name);
  }
  publish('photos.js', 'window.ATLAS_PHOTOS = ' + JSON.stringify(photos) + ';\n');

  // Fingerprint the entry page's local resources last, after their contents are final.
  const html = read('index.html').toString().replace(
    /(src|href)="((?:assets\/|[\w-]+\.(?:css|js)\b)[^"?]*)(?:\?[^"]*)?"/g,
    (_, attr, name) => attr + '="' + (previews.get(name) || urls.get(name) || publish(name)) + '"'
  );
  fs.writeFileSync(path.join(dist, 'index.html'), html);
}

build().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
