from django.db import migrations, models


def set_default_square(apps, schema_editor):
    User = apps.get_model("api", "User")
    User.objects.filter(grid_layout="compact").update(grid_layout="square")


class Migration(migrations.Migration):
    dependencies = [
        ("api", "0259_user_show_memories_in_timeline"),
    ]

    operations = [
        migrations.AlterField(
            model_name="user",
            name="grid_layout",
            field=models.TextField(
                choices=[
                    ("standard", "Standard"),
                    ("compact", "Compact"),
                    ("square", "Square"),
                ],
                default="square",
            ),
        ),
        migrations.RunPython(set_default_square, migrations.RunPython.noop),
    ]
