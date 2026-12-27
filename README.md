# GoldFren Web Catalog

Together with my client, we decided to completely redesign their company website to better showcase their catalog of products — including brake pads, adapters, and other brake-related accessories.

This project involves both frontend and backend development, and is built using modern technologies.

---

## 🔧 Tech Stack

- **Backend:** Django (Python 3.15.3)
- **Frontend:** React.js (JavaScript + Node 26.15.1)
- **Database:** MySQL (9.7.4.1 LTS)
- **Server:** Nginx (1.31.11)
- **Containerization:** Docker
- **Hosting:** VPS with Ubuntu (Private hosting)

---

## 📌 Project Goals

- Replace the old website (originally written in PHP, HTML, and CSS, with data stored in MySQL)
- Provide fast filtering and search capabilities
- Enable admin control over catalog content *(planned)*
- Support multilingual content: Czech, German, and English
- Deliver a clean and intuitive UX/UI for customers
- Fully separate backend and frontend codebases
- Provide public and private APIs for use beyond the main website

---

## Database setup

Copy `.env.example` to `.env.dev` on a fresh checkout. Run `docker compose --env-file .env.dev -f docker-compose.dev.yaml up -d --build` for local development. Django applies the Accounts and Catalog structure migrations, then `Catalog.0002_catalog_data` installs the repository seed on the first run. Use the [V2.0 database runbook](docs/database-foundation.md) for production setup and cutover.

Both environments expose Django logs in `./logs`, uploads in `./Backend/GoldFren_Media`, and completed backups in `./backups`. Set alternate host paths in your [Compose environment file](.env.example). For an existing production media volume, follow the [copy instructions](docs/database-foundation.md#clean-development-installation) before upgrading.

## Fresh production installation

1. From the repository root, prepare the production `.env` once. Supply your certificate contact email.

   ```sh
   sh Docker/prepare-production-env.sh you@your-company.com
   ```

   The script creates an owner-readable `.env` with `COMPOSE_FILE=docker-compose.prod.yaml` and four independent secrets. Keep this file across deployments. For a manually prepared `.env`, use the same Compose file setting and fill the production variables in [.env.example](.env.example).
2. Point `catalog.goldfren.cz`, `catalog.goldfren.com` and `katalog.goldfren.cz` at this server. Open TCP ports 80 and 443. Set `GOLDFREN_MEDIA_DIR` to the host folder containing your catalog images, or copy them to `Backend/GoldFren_Media/`. Uploaded files are stored separately from Git.
3. Start the stack and wait for HTTPS and application readiness.

   ```sh
   docker compose up -d --build --wait
   ```

   Compose migrates both schemas, installs the repository catalog and obtains or reuses the site's TLS certificate. Repeating the command preserves catalog edits and accounts.
4. Create your first administrator with the interactive password prompt.

   ```sh
   docker compose run --rm goldfren_migration python manage.py provision_superuser YOUR_USERNAME
   ```

5. Sign in at `/login` and open **Admin → Users** (`/admin/users`). Create the three company accounts there. Accounts created through this form receive the **Internal** group for catalog editing.

For later releases, keep the same `.env` and volumes and run:

```sh
git pull --ff-only
docker compose up -d --build --wait
```

## 🚧 Work in Progress

This project is currently under development and running on a private VPS for testing. We're actively fine-tuning all features in collaboration with the client.
