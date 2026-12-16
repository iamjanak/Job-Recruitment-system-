from datetime import timedelta

import django_filters
from django.db.models import Q
from django.utils import timezone

from common.choices import Province

from .models import Vacancy


class VacancyFilter(django_filters.FilterSet):
    q = django_filters.CharFilter(method="filter_q", label="Keyword")
    category = django_filters.CharFilter(field_name="category__slug")
    province = django_filters.MultipleChoiceFilter(choices=Province.choices)
    city = django_filters.CharFilter(field_name="city", lookup_expr="icontains")
    employment_type = django_filters.MultipleChoiceFilter(choices=Vacancy.EmploymentType.choices)
    work_mode = django_filters.MultipleChoiceFilter(choices=Vacancy.WorkMode.choices)
    experience_level = django_filters.MultipleChoiceFilter(choices=Vacancy.ExperienceLevel.choices)
    salary_min = django_filters.NumberFilter(method="filter_salary_min", label="Minimum salary wanted")
    posted_within = django_filters.NumberFilter(method="filter_posted_within", label="Posted within N days")
    employer = django_filters.CharFilter(field_name="employer__slug")
    skills = django_filters.CharFilter(method="filter_skills", label="Comma-separated skill names")
    ordering = django_filters.OrderingFilter(
        fields=(("published_at", "newest"), ("closing_date", "closing"), ("salary_max", "salary")),
    )

    class Meta:
        model = Vacancy
        fields = []

    def filter_q(self, qs, name, value):
        for term in value.split()[:6]:
            qs = qs.filter(
                Q(title__icontains=term)
                | Q(summary__icontains=term)
                | Q(description__icontains=term)
                | Q(employer__name__icontains=term)
                | Q(skills__name__icontains=term)
            )
        return qs.distinct()

    def filter_salary_min(self, qs, name, value):
        # Show jobs whose range reaches the wanted amount; jobs with hidden or no salary are excluded.
        return qs.filter(salary_visible=True).filter(Q(salary_max__gte=value) | Q(salary_max__isnull=True, salary_min__gte=value))

    def filter_posted_within(self, qs, name, value):
        days = max(1, min(int(value), 365))
        return qs.filter(published_at__gte=timezone.now() - timedelta(days=days))

    def filter_skills(self, qs, name, value):
        names = [s.strip() for s in value.split(",") if s.strip()][:10]
        for n in names:
            qs = qs.filter(skills__name__iexact=n)
        return qs.distinct()
