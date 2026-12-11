// Verlängert die Long-lived Tokens aller Accounts (gültig 60 Tage ab
// Erneuerung) und schreibt sie als Repo-Secrets zurück. Läuft wöchentlich
// im Workflow, damit die Tokens nie ablaufen.
//
// Braucht: GH_TOKEN (Fine-grained PAT mit "Secrets: Read and write") und
// GITHUB_REPOSITORY (setzt GitHub Actions automatisch).

import { readFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function setSecret(name, value) {
  // Wert über stdin, damit er nicht in der Prozessliste auftaucht
  const r = spawnSync('gh', ['secret', 'set', name, '--repo', process.env.GITHUB_REPOSITORY], {
    input: value,
    encoding: 'utf8',
  });
  if (r.status !== 0) throw new Error(`gh secret set ${name}: ${r.stderr.trim()}`);
}

async function main() {
  if (!process.env.GH_TOKEN) throw new Error('GH_TOKEN fehlt (Secret GH_SECRETS_PAT anlegen)');
  const accounts = JSON.parse(await readFile(path.join(ROOT, 'accounts.json'), 'utf8'));
  let failed = false;

  for (const { slug, secret } of accounts) {
    const token = process.env[secret];
    if (!token) {
      console.error(`[${slug}] Secret ${secret} fehlt`);
      failed = true;
      continue;
    }
    const url = new URL('https://graph.instagram.com/refresh_access_token');
    url.searchParams.set('grant_type', 'ig_refresh_token');
    url.searchParams.set('access_token', token);
    const res = await fetch(url);
    const body = await res.json().catch(() => ({}));
    if (!res.ok || !body.access_token) {
      console.error(`[${slug}] Erneuern fehlgeschlagen: ${body.error?.message || `HTTP ${res.status}`}`);
      failed = true;
      continue;
    }
    console.log(`::add-mask::${body.access_token}`);
    setSecret(secret, body.access_token);
    const days = Math.round((body.expires_in || 0) / 86400);
    console.log(`[${slug}] Token erneuert, gültig für ${days} Tage`);
  }

  if (failed) process.exit(1);
}

main().catch((err) => {
  console.error(`Fehler: ${err.message}`);
  process.exit(1);
});
