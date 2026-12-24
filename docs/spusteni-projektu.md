# Spuštění projektu

Vývojovou verzi spusťte z kořenové složky příkazem `docker compose --env-file .env.dev -f docker-compose.dev.yaml up`. Web je dostupný na <http://localhost> a Vite na <http://localhost:3000>. MySQL zůstává v privátní síti Dockeru. Soubor `.env.dev` je ve vývoji volitelný. Při použití výchozích hodnot vynechejte `--env-file .env.dev`.

```sh
docker compose --env-file .env.dev -f docker-compose.dev.yaml ps
docker compose --env-file .env.dev -f docker-compose.dev.yaml logs -f backend
docker compose --env-file .env.dev -f docker-compose.dev.yaml down
```

Produkční verze používá příkaz `docker compose --env-file .env.prod -f docker-compose.prod.yaml` s příslušnou operací. Produkční přihlašovací údaje nastavte v `.env.prod` podle vzoru `.env.example`. Úplný postup je v [příručce V2.0](database-foundation.md).

Pro původní verzi projektu je dostupný [historický návod pro MySQL 8.4](upgrade-mysql-8.0.44-na-8.4.11.md).
