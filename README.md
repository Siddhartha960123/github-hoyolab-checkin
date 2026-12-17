# Daily Game Check-in Hub

A single-page GitHub Pages dashboard for daily check-ins in:

- Genshin Impact
- Honkai: Star Rail
- Zenless Zone Zero
- Petit Planet
- Arknights: Endfield

The browser page sends a workflow-dispatch request to GitHub. GitHub Actions runs the check-in script on GitHub-hosted runners. Your PC does not need Python, Node.js, or a local server.

This is an unofficial community API integration and is not affiliated with HoYoverse or Gryphline. Their APIs may change.

## Project layout

- `index.html` — GitHub Pages entry page (includes optional Remember Token feature)
- `config.js` and `status.json` — root-level Pages assets
- `site/` — dashboard source files
- `scripts/checkin.mjs` — HoYoLAB and SKPORT check-in logic
- `.github/workflows/deploy.yml` — deploys the site and runs requested check-ins
- `github-hoyolab-checkin-upload.zip` — source bundle used by the workflow to refresh the site files
- `.nojekyll` — disables Jekyll processing

The root `index.html` and `site/index.html` are intentionally identical.

## One-time GitHub setup

1. Extract the full project ZIP and upload its contents to the root of a GitHub repository, preserving the `.github`, `scripts`, and `site` folders. Use the `main` branch.
2. In **Settings → Pages**, set **Source** to **GitHub Actions**.
3. In **Settings → Secrets and variables → Actions**, create these repository secrets:
   - `HOYOLAB_COOKIE` — a one-line HoYoLAB cookie containing `ltuid_v2=...; ltoken_v2=...`.
   - `SKPORT_ACCOUNT_TOKEN` — the value from the SKPORT account-token page. Do not use HoYoLAB cookies for SKPORT.
4. Create a fine-grained GitHub personal access token restricted to this repository with **Actions: Read and write** permission. Enter it in the dashboard when claiming. The optional **Remember my token on this device** checkbox stores this GitHub token in that browser's local storage. Use that option only on a private, trusted device.
5. Open the repository's **Actions** tab and confirm **Game Check-in and Deploy** completes successfully.

## Use the dashboard

Open `https://YOUR-USERNAME.github.io/YOUR-REPOSITORY/`, enter the fine-grained GitHub token, optionally select **Remember my token on this device**, then use an individual **Claim reward** button or **Claim all 5**.

The game credentials remain in GitHub repository secrets. Do not put them in `index.html`, `config.js`, or the GitHub token field. The dashboard only sends the GitHub workflow-dispatch request.

## Troubleshooting

- **Missing HOYOLAB_COOKIE** — add or update that exact repository secret.
- **Missing SKPORT_ACCOUNT_TOKEN** — add or update that exact repository secret.
- **403 when clicking Claim** — verify the fine-grained token is scoped to this repository and has Actions: Read and write permission. Create a new token if the existing one has expired.
- **Dashboard not updating** — inspect the latest `Game Check-in and Deploy` run in the repository's Actions tab.
- **Remember Token not retained** — the browser must permit local storage for this site; the token is stored separately in each browser/device.

Check-in results and timestamps are written to `site/status.json` and copied to the root `status.json` for GitHub Pages.
