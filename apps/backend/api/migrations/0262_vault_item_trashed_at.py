from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("api", "0261_vault_item_nullable_album"),
    ]

    operations = [
        migrations.AddField(
            model_name="vaultitem",
            name="trashed_at",
            field=models.DateTimeField(blank=True, db_index=True, null=True),
        ),
    ]
