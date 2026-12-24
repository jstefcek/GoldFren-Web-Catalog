from django.db import migrations


class Migration(migrations.Migration):
    atomic = False
    dependencies = [("Catalog", "0004_relationship_account_ids")]
    operations = [
        migrations.RunSQL(
            """
            ALTER TABLE d_adapter_attachment
                DROP FOREIGN KEY FK_ADAPT_kod,
                MODIFY adapter_kod INT NOT NULL COMMENT 'Kod adapteru',
                ADD CONSTRAINT FK_ADAPT_attachment_adapter FOREIGN KEY (adapter_kod) REFERENCES d_adapter (kod)
            """,
            """
            ALTER TABLE d_adapter_attachment
                DROP FOREIGN KEY FK_ADAPT_attachment_adapter,
                MODIFY adapter_kod INT NOT NULL AUTO_INCREMENT COMMENT 'Kod zaznamu',
                ADD CONSTRAINT FK_ADAPT_kod FOREIGN KEY (adapter_kod) REFERENCES d_adapter (kod)
            """,
        ),
    ]
