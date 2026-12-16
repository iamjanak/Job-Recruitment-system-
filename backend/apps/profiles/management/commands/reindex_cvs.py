from django.core.management.base import BaseCommand

from apps.profiles.cvtext import extract_text
from apps.profiles.models import Resume


class Command(BaseCommand):
    help = "Extract text from CVs uploaded before CV matching existed, so their skills can be matched."

    def handle(self, *args, **opts):
        done = 0
        for r in Resume.objects.filter(text=""):
            try:
                with r.file.open("rb") as fh:
                    r.text = extract_text(fh, r.original_name)
            except FileNotFoundError:
                continue
            r.save(update_fields=["text"])
            done += 1
        self.stdout.write(self.style.SUCCESS(f"Read {done} CV(s)."))
