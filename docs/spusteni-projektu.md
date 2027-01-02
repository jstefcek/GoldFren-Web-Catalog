# Spuštění projektu

Vývojovou verzi spusťte z kořenové složky příkazem `docker compose up -d --build`. Web je dostupný na <http://localhost> a Vite na <http://localhost:3000>. MySQL zůstává v privátní síti Dockeru. Vlastní nastavení patří do volitelného souboru `.env`. Pokud jste dosud používali `.env.dev`, zkopírujte jeho nastavení do vývojového `.env`.

```sh
docker compose ps
docker compose logs -f backend
docker compose down
```

Na produkčním serveru spusťte `docker compose -f docker-compose.prod.yaml up -d --build --wait`. Produkční přihlašovací údaje nastavte v `.env` podle vzoru `.env.example`. Pokud je máte v souboru `.env.prod`, použijte `docker compose --env-file .env.prod -f docker-compose.prod.yaml up -d --build --wait`. Úplný postup je v [příručce V2.0](database-foundation.md).
