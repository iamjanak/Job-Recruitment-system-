"""Demo data for local development and screenshots. Every demo account uses @demo.jobbridge.test.

This is sample content for testing the software, not real employers, jobs or research data.
"""
import random
from datetime import timedelta

from django.core.files.base import ContentFile
from django.core.management import call_command
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from apps.accounts.models import User
from apps.applications import services
from apps.applications.lifecycle import Status
from apps.employers.models import Employer
from apps.jobs.models import Category, Vacancy
from apps.profiles.models import Education, Experience, JobseekerProfile, Resume, Skill

PASSWORD = "DemoPass#2026"

COMPANIES = [
    ("Himalayan Tech Labs", "IT & Software", "Kathmandu", "BAGMATI", "51-200", "Software products and outsourcing for clients in Nepal and abroad."),
    ("Lumbini Finance Ltd", "Banking & Finance", "Butwal", "LUMBINI", "201-500", "A regional finance company serving small businesses and households."),
    ("Pokhara Stays Group", "Hospitality & Tourism", "Pokhara", "GANDAKI", "11-50", "Boutique hotels and trekking services around Phewa Lake."),
    ("Koshi Health Care", "Healthcare", "Biratnagar", "KOSHI", "51-200", "Community hospital and diagnostic centre."),
]

JOBS = [
    ("Junior React Developer", "IT & Software", "JUNIOR", "HYBRID", 45000, 70000, ["React", "JavaScript", "Tailwind CSS", "Git"]),
    ("Django Backend Engineer", "IT & Software", "MID", "ONSITE", 80000, 120000, ["Python", "Django", "PostgreSQL", "REST APIs"]),
    ("QA Intern", "IT & Software", "ENTRY", "ONSITE", 15000, 20000, ["Manual Testing", "Attention to Detail"]),
    ("Relationship Officer", "Banking & Finance", "JUNIOR", "ONSITE", 35000, 50000, ["Customer Service", "Sales", "MS Excel"]),
    ("Credit Analyst", "Banking & Finance", "MID", "ONSITE", 60000, 85000, ["Financial Analysis", "MS Excel", "Credit Risk"]),
    ("Front Office Executive", "Hospitality & Tourism", "ENTRY", "ONSITE", 22000, 30000, ["Customer Service", "English", "Communication"]),
    ("Digital Marketing Coordinator", "Sales & Marketing", "JUNIOR", "REMOTE", 40000, 55000, ["Social Media", "SEO", "Content Writing"]),
    ("Staff Nurse", "Healthcare", "JUNIOR", "ONSITE", 38000, 48000, ["Patient Care", "Nursing", "Communication"]),
]

SEEKERS = [
    ("Aarati", "Sharma", "Frontend developer and BSc CS graduate", ["React", "JavaScript", "Tailwind CSS", "Git"], 1),
    ("Bikash", "Thapa", "Python developer with API experience", ["Python", "Django", "PostgreSQL", "REST APIs"], 3),
    ("Sujata", "Gurung", "Customer-focused hospitality professional", ["Customer Service", "English", "Communication"], 2),
]


class Command(BaseCommand):
    help = "Create demo admin, recruiters, jobseekers, vacancies and applications."

    @transaction.atomic
    def handle(self, *args, **opts):
        call_command("seed_categories")
        today = timezone.localdate()
        rng = random.Random(42)

        admin, created = User.objects.get_or_create(email="admin@demo.jobbridge.test", defaults={"first_name": "Site", "last_name": "Admin", "role": User.Role.ADMIN, "is_staff": True, "is_superuser": True, "onboarding_complete": True})
        if created:
            admin.set_password(PASSWORD)
            admin.save()

        employers = []
        for i, (name, ind, city, prov, size, desc) in enumerate(COMPANIES):
            owner, created = User.objects.get_or_create(email=f"recruiter{i + 1}@demo.jobbridge.test", defaults={"first_name": ["Ramesh", "Sita", "Kiran", "Anita"][i], "last_name": ["Karki", "Adhikari", "Rai", "Shrestha"][i], "role": User.Role.RECRUITER, "onboarding_complete": True})
            if created:
                owner.set_password(PASSWORD)
                owner.save()
            status = Employer.Verification.PENDING if i == 3 else Employer.Verification.VERIFIED
            emp, _ = Employer.objects.get_or_create(owner=owner, defaults={"name": name, "industry": ind, "city": city, "province": prov, "size_band": size, "description": desc, "website": "https://example.com", "verification_status": status, "verified_at": timezone.now() if status == "VERIFIED" else None})
            employers.append(emp)

        by_industry = {e.industry: e for e in employers}
        vacancies = []
        for title, cat, level, mode, smin, smax, skills in JOBS:
            emp = by_industry.get(cat, employers[0])
            if not emp.is_verified:
                emp = employers[0]
            v, created = Vacancy.objects.get_or_create(
                employer=emp, title=title,
                defaults=dict(
                    created_by=emp.owner, category=Category.objects.get(name=cat), experience_level=level, work_mode=mode,
                    employment_type="INTERNSHIP" if "Intern" in title else "FULL_TIME", city=emp.city, province=emp.province,
                    salary_min=smin, salary_max=smax, openings=rng.randint(1, 3), closing_date=today + timedelta(days=rng.randint(8, 40)),
                    summary=f"Join {emp.name} as a {title.lower()}.",
                    description=f"{emp.name} is hiring a {title}. You will work with a supportive team and grow your skills on real projects.",
                    responsibilities="Deliver assigned work to agreed quality and deadlines\nWork closely with your team lead\nKeep clear records of your work",
                    qualifications="Relevant bachelor's degree or equivalent experience\nGood written and spoken English and Nepali\nWillingness to learn",
                    benefits="Festival bonus\nPaid leave\nTraining budget",
                    status=Vacancy.Status.PUBLISHED, published_at=timezone.now() - timedelta(days=rng.randint(0, 20)),
                ),
            )
            if created:
                v.skills.set([Skill.get_or_create_by_name(s) for s in skills])
            vacancies.append(v)

        # One draft so the recruiter flow shows drafts.
        Vacancy.objects.get_or_create(employer=employers[0], title="Senior DevOps Engineer (draft)", defaults={"created_by": employers[0].owner, "status": Vacancy.Status.DRAFT})

        for i, (first, last, headline, skills, years) in enumerate(SEEKERS):
            u, created = User.objects.get_or_create(email=f"seeker{i + 1}@demo.jobbridge.test", defaults={"first_name": first, "last_name": last, "role": User.Role.JOBSEEKER, "onboarding_complete": True})
            if created:
                u.set_password(PASSWORD)
                u.save()
            p, _ = JobseekerProfile.objects.get_or_create(user=u)
            p.headline, p.city, p.province, p.years_experience = headline, "Kathmandu", "BAGMATI", years
            p.summary = f"{headline}. Looking for a role where I can contribute and keep learning."
            p.phone = f"98{rng.randint(10000000, 99999999)}"
            p.save()
            p.skills.set([Skill.get_or_create_by_name(s) for s in skills])
            if not p.education.exists():
                Education.objects.create(profile=p, institution="Asia Pacific University (demo)", qualification="BSc (Hons)", field_of_study="Computer Science", start_date=today.replace(year=today.year - 4, month=1, day=1), end_date=today.replace(year=today.year - 1, month=1, day=1))
            if years and not p.experience.exists():
                Experience.objects.create(profile=p, job_title=headline.split(" with")[0][:60], company="Demo Company Pvt. Ltd.", start_date=today.replace(year=today.year - years, month=1, day=1), is_current=True, description="Demo experience entry.")
            if not p.resumes.exists():
                # A real PDF made with the CV builder, so CV matching has text to read.
                from apps.profiles.cvpdf import build_cv_pdf
                from apps.profiles.cvtext import extract_text
                from apps.profiles.models import CVBuilderDraft
                import io

                draft, _ = CVBuilderDraft.objects.get_or_create(profile=p, defaults={"languages": [{"title": "Nepali", "detail": "Native"}, {"title": "English", "detail": "Fluent"}]})
                pdf = build_cv_pdf(p, draft)
                r = Resume(profile=p, original_name=f"{first}_{last}_CV.pdf", size_bytes=len(pdf), is_default=True, built_with_builder=True, text=extract_text(io.BytesIO(pdf)))
                r.file.save(f"{first}.pdf", ContentFile(pdf), save=True)

            resume = p.resumes.first()
            matching = [v for v in vacancies if set(skills) & set(v.skills.values_list("name", flat=True))]
            for j, v in enumerate(matching[:3]):
                if v.applications.filter(applicant=u).exists():
                    continue
                app = services.submit_application(u, v, resume, "I am excited to apply for this role. (demo cover letter)")
                path = [Status.UNDER_REVIEW, Status.SHORTLISTED, Status.INTERVIEW][: (i + j) % 4]
                for s in path:
                    services.change_status(app, s, v.employer.owner, note="Demo status update.")

        self.stdout.write(self.style.SUCCESS(f"Demo data ready. All demo accounts use the password {PASSWORD}"))
        self.stdout.write("  admin@demo.jobbridge.test, recruiter1@demo.jobbridge.test, seeker1@demo.jobbridge.test")
