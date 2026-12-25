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

Run `docker compose -f docker-compose.dev.yaml up` for local development. Use the [V2.0 database runbook](docs/database-foundation.md) for production setup and cutover.

## 🚧 Work in Progress

This project is currently under development and running on a private VPS for testing. We're actively fine-tuning all features in collaboration with the client.
