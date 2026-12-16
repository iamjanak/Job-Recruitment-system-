"""Explainable CV-to-job matching.

Every score is built from four visible parts, and the reasons are returned with it:
  * skills (60%): the job's required skills found in the profile's skill list or in the CV text
  * experience (20%): profile years against the job's experience level
  * location (10%): remote, same city, or same province
  * salary (10%): expected salary against the job's salary range (skipped if either is missing)

The score is guidance only. It never rejects, hides or auto-moves an application; recruiters see
the reasons next to it and make every decision themselves.
"""
import re
from dataclasses import dataclass, field

WEIGHTS = {"skills": 0.6, "experience": 0.2, "location": 0.1, "salary": 0.1}
LEVEL_YEARS = {"ENTRY": (0, 1), "JUNIOR": (1, 3), "MID": (3, 5), "SENIOR": (5, 60), "LEAD": (6, 60)}
ALERT_THRESHOLD = 60


@dataclass
class CandidateContext:
    skills: set = field(default_factory=set)
    cv_text: str = ""
    years: int = 0
    city: str = ""
    province: str = ""
    expected_salary: int | None = None


def context_for_profile(profile, resume=None):
    """Build the matching context once per candidate. `resume` defaults to the profile's default CV."""
    if profile is None:
        return CandidateContext()
    if resume is None:
        resumes = list(profile.resumes.all())
        resume = next((r for r in resumes if r.is_default), resumes[0] if resumes else None)
    return CandidateContext(
        skills={s.name.lower() for s in profile.skills.all()},
        cv_text=(getattr(resume, "text", "") or "") if resume else "",
        years=profile.years_experience or 0,
        city=(profile.city or "").strip().lower(),
        province=profile.province or "",
        expected_salary=profile.expected_salary,
    )


def _in_text(skill, text):
    if not text:
        return False
    return re.search(r"(?<![a-z0-9])" + re.escape(skill) + r"(?![a-z0-9])", text) is not None


def label_for(score):
    if score >= 75:
        return "Strong match"
    if score >= 50:
        return "Good match"
    if score >= 25:
        return "Partial match"
    return "Low match"


def score(ctx, vacancy):
    required = [s.name for s in vacancy.skills.all()]
    matched, from_cv, missing = [], [], []
    for name in required:
        key = name.lower()
        if key in ctx.skills:
            matched.append(name)
        elif _in_text(key, ctx.cv_text):
            from_cv.append(name)
        else:
            missing.append(name)

    parts, reasons = {}, []
    if required:
        parts["skills"] = (len(matched) + len(from_cv)) / len(required)
        reasons.append(f"Has {len(matched) + len(from_cv)} of {len(required)} required skills")
        if from_cv:
            reasons.append(f"Found in CV text: {', '.join(from_cv)}")

    lo, hi = LEVEL_YEARS.get(vacancy.experience_level, (0, 60))
    yrs = f"{ctx.years} year{'s' if ctx.years != 1 else ''} of experience"
    if ctx.years >= lo:
        parts["experience"] = 1.0
        reasons.append(f"{yrs} fits the {vacancy.get_experience_level_display().split(' (')[0].lower()} level")
    elif lo - ctx.years <= 1:
        parts["experience"] = 0.5
        reasons.append(f"{yrs}, slightly below the {lo}+ expected")
    else:
        parts["experience"] = 0.0
        reasons.append(f"{yrs}, below the {lo}+ expected")

    if vacancy.work_mode == "REMOTE":
        parts["location"] = 1.0
        reasons.append("Remote role")
    elif ctx.city and ctx.city == (vacancy.city or "").strip().lower():
        parts["location"] = 1.0
        reasons.append(f"Lives in {vacancy.city}")
    elif ctx.province and ctx.province == vacancy.province:
        parts["location"] = 0.7
        reasons.append("Same province")
    elif not ctx.city and not ctx.province:
        parts["location"] = 0.5
    else:
        parts["location"] = 0.2
        reasons.append("Different province")

    # A hidden salary is never used, so the score cannot leak it.
    if ctx.expected_salary and vacancy.salary_max and vacancy.salary_visible:
        if ctx.expected_salary <= vacancy.salary_max:
            parts["salary"] = 1.0
            reasons.append("Expected salary is within range")
        elif ctx.expected_salary <= vacancy.salary_max * 1.15:
            parts["salary"] = 0.5
            reasons.append("Expected salary is slightly above range")
        else:
            parts["salary"] = 0.0
            reasons.append("Expected salary is above range")

    total_weight = sum(WEIGHTS[k] for k in parts)
    value = round(100 * sum(WEIGHTS[k] * v for k, v in parts.items()) / total_weight) if total_weight else 0
    return {
        "score": value,
        "label": label_for(value),
        "matched_skills": matched,
        "cv_skills": from_cv,
        "missing_skills": missing,
        "reasons": reasons,
    }
