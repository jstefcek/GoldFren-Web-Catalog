from django.core.management.base import BaseCommand, CommandError
from django.db import connections, transaction

from goldfren.database import CATALOG_DB, database_lock


class Command(BaseCommand):
    help = "Clear the approved missing front-disc vector after importing a production snapshot."

    def handle(self, *args, **options):
        with database_lock(), transaction.atomic(using=CATALOG_DB), connections[CATALOG_DB].cursor() as cursor:
            cursor.execute("SELECT completed FROM catalog_import WHERE id = 1 AND source = 'snapshot'")
            if cursor.fetchone() != (1,):
                raise CommandError("Import the production catalog snapshot first.")

            cursor.execute("SELECT cislo_dilu, vektor FROM d_kotouce WHERE kod = %s FOR UPDATE", (1207,))
            record = cursor.fetchone()
            if record == ("219-003F", None):
                self.stdout.write("The front disc 219-003F already has no vector reference.")
                return
            if record != ("219-003F", "219-003 plain.svg"):
                raise CommandError("The front disc or its assigned vector has changed. Review the current snapshot.")

            # Preserve the last operator edit while recording this repair in the release log.
            cursor.execute(
                "UPDATE d_kotouce SET vektor = NULL, aktualizovano = aktualizovano WHERE kod = %s",
                (1207,),
            )
        self.stdout.write(self.style.SUCCESS("Cleared the missing vector reference for front disc 219-003F."))
