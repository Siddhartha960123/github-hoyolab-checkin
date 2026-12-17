# Game Check-in Hub

This archive is uploaded as a single ZIP file to the root of the GitHub repository. Do not extract it locally.

The separately-created `.github/workflows/deploy.yml` workflow extracts this archive inside GitHub Actions, installs the website and check-in script into the repository, and deploys the dashboard to GitHub Pages.

Required repository secrets:
- `HOYOLAB_COOKIE`: HoYoLAB cookie string.
- `SKPORT_ACCOUNT_TOKEN`: SKPORT account token value.

The browser dashboard dispatches the workflow named `deploy.yml`. Set GitHub Pages → Build and deployment → Source to **GitHub Actions**.
