"""Builds a CV as a PDF from the jobseeker's profile plus the CV builder's extra sections."""
import io

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import HRFlowable, KeepTogether, Paragraph, SimpleDocTemplate, Spacer
from xml.sax.saxutils import escape

NAVY = colors.HexColor("#0B1F3A")
MUTED = colors.HexColor("#64748B")


def _fmt_month(d):
    return d.strftime("%b %Y") if d else ""


def _period(start, end, current=False):
    end_txt = "Present" if current or not end else _fmt_month(end)
    return f"{_fmt_month(start)} – {end_txt}"


def build_cv_pdf(profile, draft):
    user = profile.user
    accent = colors.HexColor(draft.accent or "#2563EB")
    classic = draft.template == "CLASSIC"
    body_font, bold_font = ("Times-Roman", "Times-Bold") if classic else ("Helvetica", "Helvetica-Bold")

    styles = {
        "name": ParagraphStyle("name", fontName=bold_font, fontSize=24, leading=28, textColor=NAVY, alignment=TA_CENTER if classic else 0),
        "headline": ParagraphStyle("headline", fontName=body_font, fontSize=12, leading=16, textColor=accent, alignment=TA_CENTER if classic else 0),
        "contact": ParagraphStyle("contact", fontName=body_font, fontSize=9.5, leading=13, textColor=MUTED, alignment=TA_CENTER if classic else 0),
        "h": ParagraphStyle("h", fontName=bold_font, fontSize=11.5, leading=14, textColor=accent if not classic else NAVY, spaceBefore=10, spaceAfter=3),
        "body": ParagraphStyle("body", fontName=body_font, fontSize=10, leading=14, textColor=NAVY),
        "item": ParagraphStyle("item", fontName=bold_font, fontSize=10.5, leading=14, textColor=NAVY),
        "meta": ParagraphStyle("meta", fontName=body_font, fontSize=9, leading=12, textColor=MUTED),
    }

    def p(text, style):
        return Paragraph(escape(text or "").replace("\n", "<br/>"), styles[style])

    story = [p(user.full_name, "name")]
    if profile.headline:
        story.append(p(profile.headline, "headline"))
    contact = [user.email]
    if profile.phone:
        contact.append(profile.phone)
    location = ", ".join(x for x in [profile.city, profile.get_province_display() if profile.province else ""] if x)
    if location:
        contact.append(location)
    for link in draft.links or []:
        contact.append(link.get("detail") or link.get("title"))
    story += [Spacer(1, 2), p("  |  ".join(contact), "contact"), Spacer(1, 4)]
    story.append(HRFlowable(width="100%", thickness=1.2 if not classic else 0.6, color=accent if not classic else NAVY))

    def section(title, flowables):
        if flowables:
            story.append(KeepTogether([p(title, "h"), *flowables[:2]]))
            story.extend(flowables[2:])

    if profile.summary:
        section("Profile", [p(profile.summary, "body")])

    exp = []
    for e in profile.experience.all():
        exp.append(p(f"{e.job_title}, {e.company}", "item"))
        exp.append(p(_period(e.start_date, e.end_date, e.is_current), "meta"))
        if e.description:
            exp.append(p(e.description, "body"))
        exp.append(Spacer(1, 5))
    section("Experience", exp)

    edu = []
    for e in profile.education.all():
        title = e.qualification + (f" in {e.field_of_study}" if e.field_of_study else "")
        edu.append(p(title, "item"))
        meta = f"{e.institution}  ·  {_period(e.start_date, e.end_date)}"
        if e.grade:
            meta += f"  ·  {e.grade}"
        edu.append(p(meta, "meta"))
        edu.append(Spacer(1, 5))
    section("Education", edu)

    skills = [s.name for s in profile.skills.all()]
    if skills:
        section("Skills", [p(", ".join(skills), "body")])

    for key, title in (("projects", "Projects"), ("certifications", "Certifications"), ("languages", "Languages")):
        entries = getattr(draft, key) or []
        flow = []
        for entry in entries:
            if key == "languages":
                flow.append(p(f"{entry.get('title')}" + (f" – {entry['detail']}" if entry.get("detail") else ""), "body"))
            else:
                flow.append(p(entry.get("title", ""), "item"))
                if entry.get("detail"):
                    flow.append(p(entry["detail"], "body"))
                flow.append(Spacer(1, 4))
        section(title, flow)

    if draft.references:
        section("References", [p(draft.references, "body")])

    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf, pagesize=A4, leftMargin=18 * mm, rightMargin=18 * mm, topMargin=16 * mm, bottomMargin=16 * mm,
        title=f"CV - {user.full_name}", author=user.full_name,
    )
    doc.build(story)
    return buf.getvalue()
