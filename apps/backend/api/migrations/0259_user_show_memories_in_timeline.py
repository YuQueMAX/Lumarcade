from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("api", "0258_photo_cover_seconds"),
    ]

    operations = [
        migrations.AddField(
            model_name="user",
            name="show_memories_in_timeline",
            field=models.BooleanField(default=False),
        ),
    ]
