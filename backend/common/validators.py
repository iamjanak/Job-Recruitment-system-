"""Upload validation: extension allow-list, size limit and magic-byte sniffing."""
from django.conf import settings
from django.core.exceptions import ValidationError

PDF_MAGIC = b"%PDF-"
ZIP_MAGIC = b"PK\x03\x04"  # .docx is a zip container
PNG_MAGIC = b"\x89PNG\r\n\x1a\n"
JPG_MAGIC = b"\xff\xd8\xff"
WEBP_RIFF = b"RIFF"


def _head(f, n=16):
    pos = f.tell() if hasattr(f, "tell") else 0
    f.seek(0)
    head = f.read(n)
    f.seek(pos)
    return head


def validate_cv_file(f):
    name = (getattr(f, "name", "") or "").lower()
    if f.size > settings.MAX_CV_SIZE:
        raise ValidationError("CV must be 5 MB or smaller.")
    head = _head(f)
    if name.endswith(".pdf"):
        if not head.startswith(PDF_MAGIC):
            raise ValidationError("This file is not a valid PDF.")
    elif name.endswith(".docx"):
        if not head.startswith(ZIP_MAGIC):
            raise ValidationError("This file is not a valid Word document.")
    else:
        raise ValidationError("Upload a PDF or DOCX file.")


def validate_logo_file(f):
    name = (getattr(f, "name", "") or "").lower()
    if f.size > settings.MAX_LOGO_SIZE:
        raise ValidationError("Logo must be 2 MB or smaller.")
    head = _head(f)
    ok = (
        (name.endswith(".png") and head.startswith(PNG_MAGIC))
        or (name.endswith((".jpg", ".jpeg")) and head.startswith(JPG_MAGIC))
        or (name.endswith(".webp") and head.startswith(WEBP_RIFF) and head[8:12] == b"WEBP")
    )
    if not ok:
        raise ValidationError("Upload a PNG, JPG or WEBP image.")
