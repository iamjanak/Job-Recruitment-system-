from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils.text import slugify

from apps.jobs.models import Category

CATEGORIES = [
    "Software Developer",
    "Web Developer",
    "Mobile App Developer",
    "Software Engineer",
    "Full Stack Developer",
    "QA / Software Tester",
    "DevOps Engineer",
    "UI/UX Designer",
    "Java Developer",
    "Python Developer",
    "Intern",
    "IT & Software Development",
    "Business & Management",
    "Marketing & Advertising",
    "Finance & Accounting",
    "Human Resources",
    "Education & Training",
    "Healthcare & Medical",
    "Legal & Compliance",
    "Sales & Customer Service",
    "Engineering",
    "Design & Creative",
    "Logistics & Transportation",
    "Hospitality & Tourism",
    "Construction & Skilled Trades",
    "Other / General",
]


class Command(BaseCommand):
    help = "Create the curated job categories; optionally remove unused categories outside the list."

    def add_arguments(self, parser):
        parser.add_argument(
            "--sync",
            action="store_true",
            help="Remove categories outside the curated list if no jobs use them.",
        )

    def handle(self, *args, **opts):
        slugs = [slugify(name) for name in CATEGORIES]
        obsolete = Category.objects.exclude(slug__in=slugs)

        with transaction.atomic():
            if opts["sync"]:
                used = obsolete.filter(vacancies__isnull=False).distinct()
                if used.exists():
                    names = ", ".join(used.values_list("name", flat=True))
                    raise CommandError(f"Cannot remove categories used by jobs: {names}")

            for name, slug in zip(CATEGORIES, slugs):
                Category.objects.update_or_create(slug=slug, defaults={"name": name})

            removed = obsolete.delete()[0] if opts["sync"] else 0

        suffix = f"; removed {removed} unused categories" if opts["sync"] else ""
        self.stdout.write(self.style.SUCCESS(f"{len(CATEGORIES)} categories ready{suffix}."))
