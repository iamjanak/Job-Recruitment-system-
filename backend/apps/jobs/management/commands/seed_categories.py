from django.core.management.base import BaseCommand
from django.utils.text import slugify

from apps.jobs.models import Category

CATEGORIES = [
    ("IT & Software", "laptop"), ("Banking & Finance", "landmark"), ("Accounting", "calculator"),
    ("Sales & Marketing", "megaphone"), ("Healthcare", "stethoscope"), ("Education & Teaching", "graduation-cap"),
    ("Engineering", "hard-hat"), ("Hospitality & Tourism", "hotel"), ("NGO / INGO", "hand-heart"),
    ("Design & Creative", "palette"), ("Customer Service", "headset"), ("Administration & HR", "briefcase"),
]


class Command(BaseCommand):
    help = "Create the default job categories (safe to run more than once)."

    def handle(self, *args, **opts):
        for name, icon in CATEGORIES:
            Category.objects.update_or_create(slug=slugify(name), defaults={"name": name, "icon": icon})
        self.stdout.write(self.style.SUCCESS(f"{len(CATEGORIES)} categories ready."))
