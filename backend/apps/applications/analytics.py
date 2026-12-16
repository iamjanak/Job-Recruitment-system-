"""Recruitment analytics and CSV reports for recruiters (their own jobs) and administrators (whole platform).

Every figure is computed from live data in the database; nothing here is estimated or sampled.
"""
import csv
from datetime import timedelta

from django.db.models import Count, Q, Sum
from django.db.models.functions import TruncDay, TruncWeek
from django.http import HttpResponse
from django.utils import timezone
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import User
from apps.employers.models import Employer
from apps.interviews.models import Interview
from apps.jobs.models import Category, Vacancy
from common.permissions import IsAdminRole, IsRecruiter

from .lifecycle import Status
from .models import Application, ApplicationStatusHistory
from .tracking import FORWARD

PERIODS = {"7": 7, "30": 30, "90": 90, "365": 365, "all": None}


def _period(request):
    key = request.query_params.get("days", "30")
    days = PERIODS.get(key, 30)
    since = timezone.now() - timedelta(days=days) if days else None
    return key if key in PERIODS else "30", days, since


def _series(qs, field, days, since):
    """Counts per day (periods up to 31 days) or per week, with empty buckets filled in."""
    weekly = days is None or days > 31
    trunc = TruncWeek(field) if weekly else TruncDay(field)
    rows = {r["b"].date() if hasattr(r["b"], "date") else r["b"]: r["n"] for r in qs.annotate(b=trunc).values("b").annotate(n=Count("id"))}
    if not rows and since is None:
        return []
    today = timezone.localdate()
    start = (since.date() if since else min(rows)) if (since or rows) else today
    step = timedelta(days=7 if weekly else 1)
    if weekly:
        start = start - timedelta(days=start.weekday())
    out, cur = [], start
    while cur <= today:
        out.append({"date": cur.isoformat(), "count": rows.get(cur, 0)})
        cur += step
    return out


def _funnel(app_ids):
    reached = {}
    for status, app_id in ApplicationStatusHistory.objects.filter(application_id__in=app_ids, to_status__in=FORWARD).values_list("to_status", "application_id").distinct():
        reached.setdefault(status, set()).add(app_id)
    passed, counts = set(), {}
    for status in reversed(FORWARD):
        passed |= reached.get(status, set())
        counts[status] = len(passed)
    total = counts[Status.SUBMITTED] or 0
    return [
        {"status": s.value, "label": s.label, "count": counts[s], "rate": round(100 * counts[s] / total, 1) if total else 0}
        for s in FORWARD
    ]


def _avg_hours(pairs):
    values = [(b - a).total_seconds() / 3600 for a, b in pairs if a and b and b >= a]
    return round(sum(values) / len(values), 1) if values else None


def _response_times(apps):
    """Hours from application to the recruiter's first stage change, and days from application to hire."""
    first_move, hired = {}, {}
    for h in ApplicationStatusHistory.objects.filter(application__in=apps).exclude(to_status__in=[Status.SUBMITTED, Status.WITHDRAWN]).order_by("changed_at").values("application_id", "to_status", "changed_at"):
        first_move.setdefault(h["application_id"], h["changed_at"])
        if h["to_status"] == Status.HIRED:
            hired[h["application_id"]] = h["changed_at"]
    submitted = dict(apps.values_list("pk", "submitted_at"))
    first_response = _avg_hours((submitted.get(k), v) for k, v in first_move.items())
    hire_hours = _avg_hours((submitted.get(k), v) for k, v in hired.items())
    return first_response, (round(hire_hours / 24, 1) if hire_hours is not None else None)


def recruiter_scope(request):
    jobs = Vacancy.objects.filter(employer__owner=request.user)
    job = request.query_params.get("job")
    if job and job.isdigit():
        jobs = jobs.filter(pk=int(job))
    key, days, since = _period(request)
    apps = Application.objects.filter(vacancy__in=jobs)
    if since:
        apps = apps.filter(submitted_at__gte=since)
    return jobs, apps, key, days, since


def per_job_rows(jobs, apps):
    rows = []
    for j in jobs.order_by("-created_at")[:50]:
        ids = list(apps.filter(vacancy=j).values_list("pk", flat=True))
        job_funnel = {f["status"]: f["count"] for f in _funnel(ids)}
        rows.append({
            "id": j.pk, "title": j.title, "status": j.status, "views": j.view_count, "applications": len(ids),
            "shortlisted": job_funnel[Status.SHORTLISTED], "interviews": job_funnel[Status.INTERVIEW],
            "hired": job_funnel[Status.HIRED],
            "view_to_apply": round(100 * len(ids) / j.view_count, 1) if j.view_count else None,
        })
    return rows


class RecruiterAnalyticsView(APIView):
    permission_classes = [IsRecruiter]

    def get(self, request):
        jobs, apps, key, days, since = recruiter_scope(request)
        app_ids = list(apps.values_list("pk", flat=True))
        first_response, days_to_hire = _response_times(apps)
        funnel = _funnel(app_ids)
        interviews = Interview.objects.filter(application__in=apps)
        status_counts = {r["status"]: r["n"] for r in apps.values("status").annotate(n=Count("id"))}
        per_job = per_job_rows(jobs, apps)
        return Response({
            "period": key,
            "totals": {
                "applications": len(app_ids),
                "views": jobs.aggregate(v=Sum("view_count"))["v"] or 0,
                "live_jobs": jobs.filter(pk__in=Vacancy.objects.public()).count(),
                "interviews": interviews.count(),
                "hired": funnel[-1]["count"],
                "avg_first_response_hours": first_response,
                "avg_days_to_hire": days_to_hire,
            },
            "applications_over_time": _series(apps, "submitted_at", days, since),
            "funnel": funnel,
            "status_breakdown": [{"status": s.value, "label": s.label, "count": status_counts.get(s.value, 0)} for s in Status],
            "per_job": per_job,
        })


class AdminAnalyticsView(APIView):
    permission_classes = [IsAdminRole]

    def get(self, request):
        key, days, since = _period(request)
        users = User.objects.all()
        jobs = Vacancy.objects.exclude(published_at__isnull=True)
        apps = Application.objects.all()
        if since:
            users = users.filter(date_joined__gte=since)
            jobs = jobs.filter(published_at__gte=since)
            apps = apps.filter(submitted_at__gte=since)
        role_counts = {r["role"]: r["n"] for r in users.values("role").annotate(n=Count("id"))}
        app_ids = list(apps.values_list("pk", flat=True))
        funnel = _funnel(app_ids)
        top_categories = list(
            Category.objects.annotate(
                jobs=Count("vacancies", filter=Q(vacancies__in=jobs), distinct=True),
                applications=Count("vacancies__applications", filter=Q(vacancies__applications__in=app_ids), distinct=True),
            ).filter(Q(jobs__gt=0) | Q(applications__gt=0)).order_by("-applications", "-jobs").values("name", "jobs", "applications")[:8]
        )
        top_employers = list(
            Employer.objects.annotate(applications=Count("vacancies__applications", filter=Q(vacancies__applications__in=app_ids), distinct=True))
            .filter(applications__gt=0).order_by("-applications").values("name", "applications")[:8]
        )
        by_province = list(jobs.exclude(province="").values("province").annotate(n=Count("id")).order_by("-n"))
        first_response, days_to_hire = _response_times(apps)
        return Response({
            "period": key,
            "totals": {
                "new_users": users.count(),
                "new_jobseekers": role_counts.get(User.Role.JOBSEEKER, 0),
                "new_recruiters": role_counts.get(User.Role.RECRUITER, 0),
                "jobs_published": jobs.count(),
                "applications": len(app_ids),
                "hired": funnel[-1]["count"],
                "avg_first_response_hours": first_response,
                "avg_days_to_hire": days_to_hire,
            },
            "registrations_over_time": _series(users, "date_joined", days, since),
            "applications_over_time": _series(apps, "submitted_at", days, since),
            "jobs_over_time": _series(jobs, "published_at", days, since),
            "funnel": funnel,
            "top_categories": top_categories,
            "top_employers": top_employers,
            "jobs_by_province": [{"province": r["province"], "label": dict(Vacancy._meta.get_field("province").choices).get(r["province"], r["province"]), "count": r["n"]} for r in by_province],
        })


def _csv_response(filename, header, rows):
    response = HttpResponse(content_type="text/csv; charset=utf-8")
    response["Content-Disposition"] = f'attachment; filename="{filename}"'
    response.write("﻿")  # lets Excel open UTF-8 correctly
    writer = csv.writer(response)
    writer.writerow(header)
    for row in rows:
        writer.writerow(row)
    return response


def _app_rows(apps, include_employer=False):
    from apps.jobs.matching import context_for_profile, score

    apps = apps.select_related("vacancy__employer", "applicant__jobseeker_profile", "resume").prefetch_related(
        "applicant__jobseeker_profile__skills", "vacancy__skills"
    ).order_by("-submitted_at")
    for a in apps:
        profile = getattr(a.applicant, "jobseeker_profile", None)
        m = score(context_for_profile(profile, resume=a.resume), a.vacancy)
        row = [a.pk, a.applicant.full_name, a.applicant.email, a.vacancy.title]
        if include_employer:
            row.append(a.vacancy.employer.name)
        row += [a.get_status_display(), timezone.localtime(a.submitted_at).strftime("%Y-%m-%d %H:%M"),
                timezone.localtime(a.last_status_at).strftime("%Y-%m-%d %H:%M"), m["score"], "; ".join(m["missing_skills"])]
        yield row


class RecruiterReportView(APIView):
    permission_classes = [IsRecruiter]

    def get(self, request, kind):
        jobs, apps, key, days, since = recruiter_scope(request)
        stamp = timezone.localdate().isoformat()
        if kind == "applications":
            return _csv_response(f"applications-{stamp}.csv",
                                 ["ID", "Candidate", "Email", "Job", "Stage", "Applied", "Last update", "Match %", "Missing skills"],
                                 _app_rows(apps))
        if kind == "jobs":
            return _csv_response(f"jobs-{stamp}.csv",
                                 ["ID", "Job", "Status", "Views", "Applications", "Shortlisted", "Interviews", "Hired", "View to apply %"],
                                 ([j["id"], j["title"], j["status"], j["views"], j["applications"], j["shortlisted"], j["interviews"], j["hired"], "" if j["view_to_apply"] is None else j["view_to_apply"]] for j in per_job_rows(jobs, apps)))
        return Response({"detail": "Unknown report.", "errors": {}}, status=404)


class AdminReportView(APIView):
    permission_classes = [IsAdminRole]

    def get(self, request, kind):
        key, days, since = _period(request)
        stamp = timezone.localdate().isoformat()
        if kind == "applications":
            apps = Application.objects.all()
            if since:
                apps = apps.filter(submitted_at__gte=since)
            return _csv_response(f"all-applications-{stamp}.csv",
                                 ["ID", "Candidate", "Email", "Job", "Company", "Stage", "Applied", "Last update", "Match %", "Missing skills"],
                                 _app_rows(apps, include_employer=True))
        if kind == "jobs":
            jobs = Vacancy.objects.select_related("employer", "category").annotate(n=Count("applications"))
            if since:
                jobs = jobs.filter(created_at__gte=since)
            return _csv_response(f"all-jobs-{stamp}.csv",
                                 ["ID", "Job", "Company", "Category", "Status", "Hidden", "Province", "Published", "Closing", "Views", "Applications"],
                                 ([j.pk, j.title, j.employer.name, j.category.name if j.category else "", j.get_status_display(), "yes" if j.is_hidden else "no",
                                   j.get_province_display() if j.province else "", j.published_at.date().isoformat() if j.published_at else "",
                                   j.closing_date.isoformat() if j.closing_date else "", j.view_count, j.n] for j in jobs.order_by("-created_at")))
        if kind == "users":
            users = User.objects.all()
            if since:
                users = users.filter(date_joined__gte=since)
            return _csv_response(f"users-{stamp}.csv", ["ID", "Name", "Email", "Role", "Active", "Joined"],
                                 ([u.pk, u.full_name, u.email, u.get_role_display(), "yes" if u.is_active else "no", u.date_joined.date().isoformat()] for u in users.order_by("-date_joined")))
        return Response({"detail": "Unknown report.", "errors": {}}, status=404)
