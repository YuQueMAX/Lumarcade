from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import migrations, models


def upgrade_face_defaults(apps, schema_editor):
    User = apps.get_model("api", "User")
    User.objects.filter(min_samples=1).update(min_samples=2)
    User.objects.filter(cluster_selection_epsilon=0.95).update(
        cluster_selection_epsilon=0.8
    )
    User.objects.filter(min_face_size=0).update(min_face_size=0.04)

    try:
        Constance = apps.get_model("database", "Constance")
    except LookupError:
        return
    # Constance stores JSON-encoded or pickled values; only replace the plain JSON default.
    Constance.objects.filter(
        key="FACE_RECOGNITION_MODEL", value='"buffalo_sc"'
    ).update(value='"buffalo_l"')


class Migration(migrations.Migration):
    dependencies = [
        ("api", "0262_vault_item_trashed_at"),
    ]

    operations = [
        migrations.AlterField(
            model_name="user",
            name="min_samples",
            field=models.IntegerField(default=2),
        ),
        migrations.AlterField(
            model_name="user",
            name="cluster_selection_epsilon",
            field=models.FloatField(default=0.8),
        ),
        migrations.AlterField(
            model_name="user",
            name="min_face_size",
            field=models.FloatField(
                default=0.04,
                validators=[MinValueValidator(0), MaxValueValidator(0.5)],
            ),
        ),
        migrations.RunPython(upgrade_face_defaults, migrations.RunPython.noop),
    ]
