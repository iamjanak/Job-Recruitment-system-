"""Explainable CV-to-job matching.

Scores use the submitted CV, profile skills, job-title keywords, experience, location, and salary
when available. Every component and its evidence is returned for recruiter review; scores never
reject, hide, or move an application.
"""
import re
from dataclasses import dataclass, field

WEIGHTS = {"skills": 0.6, "role": 0.2, "experience": 0.15, "location": 0.03, "salary": 0.02}
LEVEL_YEARS = {"ENTRY": (0, 1), "JUNIOR": (1, 3), "MID": (3, 5), "SENIOR": (5, 60), "LEAD": (6, 60)}
ALERT_THRESHOLD = 60

_DEFAULT_RESUME = object()
_SKILL_FILLER = {
    "a", "an", "and", "are", "basic", "be", "core", "for", "have", "in", "is", "knowledge",
    "of", "or", "proficient", "proficiency", "required", "recruiter", "recruiters",
    "should", "skill", "skills", "strong", "the", "to", "understand", "what", "with",
}
_ROLE_FILLER = {
    "accountant", "administrator", "analyst", "architect", "assistant", "auditor", "chef",
    "consultant", "coordinator", "creator", "designer", "developer", "doctor", "editor",
    "electrician", "engineer", "executive", "instructor", "intern", "lawyer", "lecturer",
    "manager", "nurse", "officer", "operator", "pharmacist", "photographer", "plumber",
    "receptionist", "representative", "scientist", "specialist", "supervisor", "teacher",
    "technician", "tester", "trainee",
}
_DISPLAY_UPPER = {"api", "aws", "c", "ci", "css", "html", "javascript", "js", "qa", "sql", "ui", "ux"}


@dataclass
class CandidateContext:
    skills: set = field(default_factory=set)
    cv_text: str = ""
    profile_text: str = ""
    years: int = 0
    city: str = ""
    province: str = ""
    expected_salary: int | None = None
    has_resume: bool | None = None


def _tokens(value):
    return re.findall(r"[a-z0-9+#.]+", (value or "").lower())


def _normalise_skill(value):
    return " ".join(token for token in _tokens(value) if token not in _SKILL_FILLER)


def _skill_label(original, normalised):
    original_tokens = _tokens(original)
    if original_tokens == normalised.split():
        return original
    return " ".join(token.upper() if token in _DISPLAY_UPPER else token.capitalize() for token in normalised.split())


def context_for_profile(profile, resume=_DEFAULT_RESUME):
    """Build matching context; an explicit None resume means the application had no CV attached."""
    if profile is None:
        return CandidateContext()
    if resume is _DEFAULT_RESUME:
        resumes = list(profile.resumes.all())
        resume = next((r for r in resumes if r.is_default), resumes[0] if resumes else None)
    skills = {s.name.lower() for s in profile.skills.all()}
    profile_text = " ".join(filter(None, [profile.headline, profile.summary, *skills])).lower()
    return CandidateContext(
        skills=skills,
        cv_text=(getattr(resume, "text", "") or "") if resume else "",
        profile_text=profile_text,
        years=profile.years_experience or 0,
        city=(profile.city or "").strip().lower(),
        province=profile.province or "",
        expected_salary=profile.expected_salary,
        has_resume=resume is not None,
    )


def _in_text(phrase, text):
    if not phrase or not text:
        return False
    return re.search(r"(?<![a-z0-9])" + re.escape(phrase) + r"(?![a-z0-9])", text.lower()) is not None


def _role_terms(title):
    words = _tokens(title)
    specific = list(dict.fromkeys(word for word in words if word not in _ROLE_FILLER and word not in _SKILL_FILLER))
    return specific or list(dict.fromkeys(words))


def label_for(score):
    if score >= 75:
        return "Strong match"
    if score >= 50:
        return "Good match"
    if score >= 25:
        return "Partial match"
    return "Low match"


def score(ctx, vacancy):
    required = {}
    data_issues = []
    for skill in vacancy.skills.all():
        normalised = _normalise_skill(skill.name)
        if not normalised:
            data_issues.append(f"Could not identify a usable keyword in the job skill '{skill.name}'.")
            continue
        label = _skill_label(skill.name, normalised)
        required.setdefault(normalised, label)
        if _tokens(skill.name) != normalised.split():
            data_issues.append(f"Job skill '{skill.name}' was matched as '{label}'. Enter skills as separate short items.")

    profile_skill_text = " ".join(ctx.skills)
    matched, from_cv, missing = [], [], []
    for normalised, label in required.items():
        if normalised in {_normalise_skill(item) for item in ctx.skills} or _in_text(normalised, profile_skill_text):
            matched.append(label)
        elif _in_text(normalised, ctx.cv_text):
            from_cv.append(label)
        else:
            missing.append(label)

    parts, reasons = {}, []
    if required:
        parts["skills"] = (len(matched) + len(from_cv)) / len(required)
        reasons.append(f"Has {len(matched) + len(from_cv)} of {len(required)} required skills")
        if from_cv:
            reasons.append(f"Found in CV text: {', '.join(from_cv)}")

    title_terms = _role_terms(vacancy.title)
    candidate_text = " ".join([ctx.cv_text, ctx.profile_text, profile_skill_text])
    matched_role_terms = [term for term in title_terms if _in_text(term, candidate_text)]
    if title_terms:
        parts["role"] = len(matched_role_terms) / len(title_terms)
        reasons.append(f"Matches {len(matched_role_terms)} of {len(title_terms)} job-title keywords")

    lo, _ = LEVEL_YEARS.get(vacancy.experience_level, (0, 60))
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

    if ctx.has_resume is False:
        data_issues.append("No CV was attached to this application.")
    elif ctx.has_resume and not ctx.cv_text:
        data_issues.append("Text could not be extracted from the submitted CV; CV matches may be incomplete.")

    total_weight = sum(WEIGHTS[key] for key in parts)
    value = round(100 * sum(WEIGHTS[key] * part for key, part in parts.items()) / total_weight) if total_weight else 0
    return {
        "score": value,
        "label": label_for(value),
        "matched_skills": matched,
        "cv_skills": from_cv,
        "missing_skills": missing,
        "matched_role_terms": matched_role_terms,
        "missing_role_terms": [term for term in title_terms if term not in matched_role_terms],
        "breakdown": [
            {"key": key, "score": round(part * 100), "weight": round(WEIGHTS[key] * 100)}
            for key, part in parts.items()
        ],
        "data_issues": data_issues,
        "reasons": reasons,
    }
