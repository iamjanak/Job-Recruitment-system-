"""Plain-text extraction from uploaded CVs, used only to show which job skills a CV mentions.

The text is never shown to recruiters as a score on its own and never used to reject anyone.
"""
import io
import logging
import re
import zipfile

log = logging.getLogger(__name__)
MAX_CHARS = 60_000


def extract_text(fileobj, name=""):
    """Return lower-cased plain text from a PDF or DOCX file object, or "" if it cannot be read."""
    try:
        fileobj.seek(0)
        data = fileobj.read()
        fileobj.seek(0)
    except Exception:  # pragma: no cover
        return ""
    try:
        if data[:4] == b"%PDF":
            from pypdf import PdfReader

            reader = PdfReader(io.BytesIO(data))
            text = "\n".join((page.extract_text() or "") for page in reader.pages[:10])
        elif data[:2] == b"PK":
            with zipfile.ZipFile(io.BytesIO(data)) as z:
                xml = z.read("word/document.xml").decode("utf-8", "ignore")
            text = re.sub(r"<w:p[^>]*>", "\n", xml)
            text = re.sub(r"<[^>]+>", "", text)
        else:
            return ""
    except Exception:
        log.info("could not extract text from CV %s", name)
        return ""
    return re.sub(r"[ \t]+", " ", text).lower()[:MAX_CHARS]
