// Holt die neuesten Posts aller Accounts aus accounts.json über die
// Instagram API (Instagram Login), lädt die Bilder herunter, rechnet sie in
// WebP um und schreibt alles nach dist/ – bereit für GitHub Pages.
//
//   IG_TOKEN_NURMITLIEBE=... node scripts/fetch.mjs
//
// Schlägt ein Account fehl, bricht das Script mit Fehler ab. Dann wird im
// Workflow nicht deployt und die zuletzt veröffentlichte Version bleibt online.

import { mkdir, writeFile, readFile, cp, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const API = 'https://graph.instagram.com';
const POSTS = Number(process.env.IG_POST_COUNT || 12);
const SIZES = [640, 1080];

const MEDIA_FIELDS = [
  'id', 'caption', 'media_type', 'media_url', 'thumbnail_url', 'permalink', 'timestamp',
  'children{media_type,media_url,thumbnail_url}',
].join(',');

async function api(endpoint, params, token) {
  const url = new URL(API + endpoint);
  for (const [k, v] of Object.entries({ ...params, access_token: token })) url.searchParams.set(k, v);
  const res = await fetch(url);
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.error) {
    // Token nie ausgeben – nur die Fehlermeldung der API
    const msg = body.error?.message || `HTTP ${res.status}`;
    throw new Error(`${endpoint}: ${msg}`);
  }
  return body;
}

async function download(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Bild-Download fehlgeschlagen (HTTP ${res.status})`);
  return Buffer.from(await res.arrayBuffer());
}

// Bild-URL eines Posts: bei Videos das Vorschaubild, bei Karussells das erste Bild
function imageUrl(item) {
  if (item.media_type === 'IMAGE') return item.media_url;
  if (item.media_type === 'VIDEO') return item.thumbnail_url;
  if (item.media_type === 'CAROUSEL_ALBUM') {
    const first = item.children?.data?.[0];
    if (first) return first.media_type === 'VIDEO' ? first.thumbnail_url : first.media_url;
    return item.media_url;
  }
  return null;
}

async function buildAccount({ slug, secret }) {
  const token = process.env[secret];
  if (!token) throw new Error(`Secret ${secret} fehlt (Account "${slug}")`);

  const outDir = path.join(DIST, slug);
  await mkdir(path.join(outDir, 'img'), { recursive: true });

  const profile = await api('/me', { fields: 'username,profile_picture_url' }, token);
  let avatar = null;
  if (profile.profile_picture_url) {
    try {
      const buf = await download(profile.profile_picture_url);
      await sharp(buf).resize(160, 160, { fit: 'cover' }).webp({ quality: 82 }).toFile(path.join(outDir, 'avatar.webp'));
      avatar = 'avatar.webp';
    } catch (e) {
      console.warn(`[${slug}] Profilbild übersprungen: ${e.message}`);
    }
  }

  const media = await api('/me/media', { fields: MEDIA_FIELDS, limit: String(POSTS) }, token);
  const posts = [];

  for (const item of (media.data || []).slice(0, POSTS)) {
    const src = imageUrl(item);
    if (!src) {
      console.warn(`[${slug}] Post ${item.id} ohne Bild übersprungen`);
      continue;
    }
    const buf = await download(src);
    const meta = await sharp(buf).metadata();
    const files = {};
    for (const w of SIZES) {
      const name = `img/${item.id}-${w}.webp`;
      await sharp(buf)
        .rotate()
        .resize({ width: w, withoutEnlargement: true })
        .webp({ quality: 80 })
        .toFile(path.join(outDir, name));
      files[w] = name;
    }
    posts.push({
      id: item.id,
      type: item.media_type, // IMAGE | VIDEO | CAROUSEL_ALBUM
      permalink: item.permalink,
      caption: item.caption || '',
      timestamp: item.timestamp,
      width: meta.width,
      height: meta.height,
      img: files[640],
      img2x: files[1080],
    });
  }

  const feed = {
    username: profile.username,
    avatar,
    updated: new Date().toISOString(),
    posts,
  };
  await writeFile(path.join(outDir, 'feed.json'), JSON.stringify(feed));
  console.log(`[${slug}] @${profile.username}: ${posts.length} Posts`);
}

async function main() {
  const accounts = JSON.parse(await readFile(path.join(ROOT, 'accounts.json'), 'utf8'));
  await rm(DIST, { recursive: true, force: true });
  await mkdir(DIST, { recursive: true });

  for (const account of accounts) await buildAccount(account);

  // Widget und Vorschauseite mit veröffentlichen
  await cp(path.join(ROOT, 'src'), DIST, { recursive: true });
  await writeFile(path.join(DIST, '.nojekyll'), '');
}

main().catch((err) => {
  console.error(`Fehler: ${err.message}`);
  process.exit(1);
});
