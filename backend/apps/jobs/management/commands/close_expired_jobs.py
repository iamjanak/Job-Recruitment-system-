from django.core.management.base import BaseCommand
from django.utils import timezone

from apps.jobs.models import Vacancy


class Command(BaseCommand):
    help = "Mark published vacancies past their closing date as CLOSED. Expired jobs are already hidden from search; this keeps the data tidy."

    def handle(self, *args, **opts):
        n = Vacancy.objects.filter(status=Vacancy.Status.PUBLISHED, closing_date__lt=timezone.localdate()).update(
            status=Vacancy.Status.CLOSED, closed_at=timezone.now()
        )
        self.stdout.write(self.style.SUCCESS(f"Closed {n} expired vacancies."))
