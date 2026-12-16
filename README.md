# Daily Game Check-in Hub (GitHub-hosted)

A static GitHub Pages dashboard for **Genshin Impact, Honkai: Star Rail, Zenless Zone Zero, Petit Planet, and Arknights: Endfield**. The dashboard itself runs in the browser. GitHub Actions performs the game API requests on GitHub-hosted runners, so you do not need Python, Node.js, a local web server, or an always-on PC.

> Unofficial community API integration. HoYoverse and Gryphline/SKPORT may change their APIs at any time. This project is not affiliated with either company.

## 1. Create the GitHub repository

1. On GitHub, create a **Public** repository, for example `daily-game-checkin`.
2. Upload the contents of this project to the repository root. Keep the `.github/workflows` folder and its two YAML files in place.
3. Use the `main` branch.

The website files are in `site/`; the GitHub Actions worker is in `scripts/`.

## 2. Add game credentials as GitHub Secrets

Open the repository's **Settings → Secrets and variables → Actions → New repository secret** and add:

| Secret name | Value |
|---|---|
| `HOYOLAB_COOKIE` | Your HoYoLAB browser cookie containing at least `ltuid_v2=...` and `ltoken_v2=...`. Keep the cookie as one line. |
| `SKPORT_ACCOUNT_TOKEN` | Your SKPORT/Gryphline account token generated from the official SKPORT cookie-store page. |

Do not paste these game credentials into the website, source files, or chat. GitHub masks repository secrets in Actions logs. Treat them like passwords and revoke/refresh them if exposed.

## 3. Enable GitHub Pages

1. Open **Settings → Pages**.
2. Under **Build and deployment**, set **Source** to **GitHub Actions**.
3. Open the **Actions** tab and enable GitHub Actions if GitHub asks.
4. Run the **Deploy GitHub Pages** workflow once (or push a change to `site/`).

GitHub will show the public URL in **Settings → Pages**. For a project repository it is usually `https://YOUR-USER.github.io/REPOSITORY/`.

The `site/config.js` file attempts to detect the owner and repository automatically for standard `*.github.io` URLs. If you use a custom domain, fill in `owner` and `repo` in that file before deploying.

## 4. Create a temporary GitHub token for the dashboard

The browser needs permission to ask GitHub to start the check-in workflow. Create a **fine-grained personal access token**:

1. Go to https://github.com/settings/personal-access-tokens/new
2. Select **Only select repositories**, then select this repository.
3. Under Repository permissions, set **Actions: Read and write**.
4. Create the token.

Paste this token into the dashboard's **Temporary GitHub token** field when you want to claim rewards. The page keeps it only in JavaScript memory; it is not written to local storage, cookies, or the repository. Refreshing or closing the page clears it. Never put a PAT in `config.js` or any committed file.

## 5. Use the dashboard

- Open your GitHub Pages URL.
- Paste the temporary GitHub token.
- Click **Claim reward** on an individual card or **Claim all 5**.
- The site dispatches `.github/workflows/checkin.yml` through GitHub's API, then waits for the workflow to publish the real API results into `site/status.json` and redeploy the page.

You can also inspect detailed runner logs in the repository's **Actions** tab.

## Notes and troubleshooting

- **HoYoLAB cookie expired:** update `HOYOLAB_COOKIE` in repository Actions secrets.
- **Endfield login failed:** generate a fresh SKPORT account token and update `SKPORT_ACCOUNT_TOKEN`.
- **403 when starting a workflow:** the fine-grained PAT needs `Actions: Read and write` for this exact repository; also ensure Actions are enabled.
- **Pages not found:** set Pages source to **GitHub Actions** and run `Deploy GitHub Pages`.
- **Check-in result does not refresh:** inspect the latest `Claim daily game rewards` run in Actions. The page needs the Pages deployment in the same workflow to complete before the updated status is visible.
- The status file contains only claim outcomes and timestamps, not account tokens or cookies. If you later make the repository private, confirm your GitHub Pages plan supports private Pages before relying on it.

## Workflow details

- HoYoLAB endpoints are based on the public community-maintained check-in flow for Genshin, HSR, ZZZ, and Petit Planet.
- Endfield uses the SKPORT/Gryphline OAuth, player binding, and attendance flow. Its API can change without notice.
- Claims are attempted only after you click a button; this project does not automatically claim on a schedule.
