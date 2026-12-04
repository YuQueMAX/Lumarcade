from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("api", "0257_vault_item_reference"),
    ]

    operations = [
        migrations.AddField(
            model_name="photo",
            name="cover_seconds",
            field=models.FloatField(blank=True, null=True),
        ),
    ]
