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

## Development

Run from the repository root.

```sh
docker compose up -d --build
```

Open [http://localhost](http://localhost). Vite is also available at [http://localhost:3000](http://localhost:3000). On first startup, Django runs the Accounts and Catalog migrations and loads the repository catalog.

The default Compose file works without an environment file. Use a local `.env` for overrides. If you have settings in `.env.dev`, copy them to `.env` in your development checkout if that file does not exist yet. Keep any custom MySQL credentials and `GOLDFREN_DEV_MYSQL_VOLUME` value so Compose can reopen your existing database. [docker-compose.yaml](docker-compose.yaml)

Both environments expose Django logs in `./logs`, uploads in `./Backend/GoldFren_Media`, and completed backups in `./backups`. Set alternate host paths in your Compose environment file. For an existing production media volume, follow the copy instructions before upgrading. [.env.example](.env.example) · [Database runbook](docs/database-foundation.md#clean-development-installation)

## Fresh production installation

1. From the repository root, prepare the production `.env` once. Supply your certificate contact email.

   ```sh
   sh Docker/prepare-production-env.sh you@your-company.com
   ```

   The script creates an owner-readable `.env` with `COMPOSE_FILE=docker-compose.prod.yaml` and four independent secrets. Keep this file across deployments. For a manually prepared `.env`, fill the production variables from the example. [.env.example](.env.example)
2. Point `catalog.goldfren.cz`, `catalog.goldfren.com` and `katalog.goldfren.cz` at this server. Open TCP ports 80 and 443. Set `GOLDFREN_MEDIA_DIR` to the host folder containing your catalog images, or copy them to `Backend/GoldFren_Media/`. Uploaded files are stored separately from Git.
3. Start the stack and wait for HTTPS and application readiness.

   ```sh
   docker compose -f docker-compose.prod.yaml up -d --build --wait
   ```

   Compose migrates both schemas, installs the repository catalog and obtains or reuses the site's TLS certificate. Repeating the command preserves catalog edits and accounts.
4. Create your first administrator with the interactive password prompt.

   ```sh
   docker compose -f docker-compose.prod.yaml run --rm goldfren_migration python manage.py provision_superuser YOUR_USERNAME
   ```

5. Sign in at `/login` and open **Admin → Users** (`/admin/users`). Create the three company accounts there. Accounts created through this form receive the **Internal** group for catalog editing.

For later releases, keep the same `.env` and volumes and run:

```sh
git pull --ff-only
docker compose -f docker-compose.prod.yaml up -d --build --wait
```

If your production settings are already in `.env.prod`, use `docker compose --env-file .env.prod -f docker-compose.prod.yaml up -d --build --wait`. Both Compose files use the `goldfren` project name to reuse their existing volumes. Run development locally and production on the VPS.

## 🚧 Work in Progress

This project is currently under development and running on a private VPS for testing. We're actively fine-tuning all features in collaboration with the client.
