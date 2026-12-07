from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):
    dependencies = [
        ("api", "0260_user_grid_layout_square"),
    ]

    operations = [
        migrations.AlterField(
            model_name="vaultitem",
            name="album",
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.CASCADE,
                related_name="items",
                to="api.vaultalbum",
            ),
        ),
    ]
