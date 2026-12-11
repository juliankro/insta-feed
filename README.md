# insta-feed

Eigener Instagram-Feed für nur mit Liebe – Ersatz für Tagbox.
Eine GitHub Action holt **einmal täglich** die neuesten Posts über die offizielle Instagram API,
speichert die Bilder als WebP und veröffentlicht alles auf GitHub Pages. Die Website bindet nur ein Script ein.

```
GitHub Action (täglich 05:17 UTC, montags + Token-Erneuerung)
  → graph.instagram.com  → dist/<account>/feed.json + img/*.webp
  → GitHub Pages         → https://<github-name>.github.io/insta-feed/
```

Besucher der Website laden nichts von Instagram oder Tagbox – nur Dateien von GitHub Pages.

## Einbinden

```html
<div data-insta-feed="nurmitliebe" data-count="8"></div>
<script defer src="https://<github-name>.github.io/insta-feed/embed.js"></script>
```

| Attribut | Bedeutung | Standard |
|---|---|---|
| `data-insta-feed` | Account-Slug aus `accounts.json` | – |
| `data-count` | Anzahl Posts (max. 12) | 8 |
| `data-columns` | Spalten ab 600 px Breite (darunter immer 2) | 4 |

Design anpassen über CSS-Variablen auf `.igf`: `--igf-gap`, `--igf-radius`, `--igf-ratio` (Standard `4 / 5`),
`--igf-placeholder`, `--igf-overlay` (RGB), `--igf-text`, `--igf-focus`.

Vorschau beider Feeds: `https://<github-name>.github.io/insta-feed/`

## Einrichtung (einmalig)

### 1. Meta-App und Tokens
1. Auf <https://developers.facebook.com/apps> → **App erstellen** → Anwendungsfall **„Nachrichten und Inhalte auf Instagram verwalten“** (Typ *Business*).
2. In der App: **Instagram → API-Einrichtung mit Instagram-Login**.
3. Unter **„Zugriffsschlüssel generieren“** → **Konto hinzufügen** → mit `@nur.mit.liebe` anmelden und Zugriff erlauben.
   Danach erscheint ein Token – das ist bereits ein **Long-lived Token (60 Tage)**. Kopieren.
4. Dasselbe für den Fotografie-Account wiederholen.
5. Die App kann im Entwicklungsmodus bleiben – für die eigenen Accounts braucht es kein App-Review.

### 2. GitHub-Repo
1. Neues Repo `insta-feed` anlegen (**öffentlich** – nur dann ist GitHub Pages kostenlos; die Tokens liegen geschützt in Secrets).
2. Dieses Verzeichnis hochladen:
   ```bash
   git remote add origin git@github.com:<github-name>/insta-feed.git
   git push -u origin main
   ```
3. **Settings → Pages → Source: „GitHub Actions“**.

### 3. Secrets (Settings → Secrets and variables → Actions)
| Name | Inhalt |
|---|---|
| `IG_TOKEN_NURMITLIEBE` | Token von @nur.mit.liebe |
| `IG_TOKEN_FOTOGRAFIE` | Token vom Fotografie-Account |
| `GH_SECRETS_PAT` | Fine-grained Personal Access Token, siehe unten |

**`GH_SECRETS_PAT`** erstellen: GitHub → Settings → Developer settings → Fine-grained tokens → *Generate new token*
- Repository access: **Only select repositories → insta-feed**
- Permissions: **Secrets: Read and write**, **Actions: Read and write**
- Ablauf: max. möglich (z. B. 1 Jahr) – Erinnerung im Kalender setzen.

Damit erneuert der Workflow jeden Montag die Instagram-Tokens selbst und verhindert, dass GitHub den
Zeitplan nach 60 Tagen ohne Commits pausiert.

### 4. Erster Lauf
**Actions → „Instagram-Feed aktualisieren“ → Run workflow.** Danach `https://<github-name>.github.io/insta-feed/` öffnen.

## Betrieb
- **Neuer Post soll sofort erscheinen?** Actions → Run workflow (sonst am nächsten Morgen).
- **Lauf rot?** GitHub schickt eine Mail. Die Website zeigt weiter den letzten erfolgreichen Stand.
  Häufigste Ursache: Token abgelaufen oder Passwort geändert → neuen Token erzeugen (Schritt 1) und Secret ersetzen.
- **Weiterer Account:** Eintrag in `accounts.json`, Secret anlegen, im Workflow bei beiden `env:`-Blöcken ergänzen.

## Lokal testen
Node 22 nötig.
```bash
npm install
IG_TOKEN_NURMITLIEBE=… IG_TOKEN_FOTOGRAFIE=… node scripts/fetch.mjs
npx serve dist
```
