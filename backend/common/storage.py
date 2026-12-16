import os
import uuid


def random_upload_path(prefix):
    """Store uploads under a random name so filenames are never guessable or user-controlled."""

    def _path(instance, filename):
        ext = os.path.splitext(filename)[1].lower()[:10]
        return f"{prefix}/{uuid.uuid4().hex}{ext}"

    _path.__name__ = f"upload_to_{prefix}"
    return _path


def cv_upload_path(instance, filename):
    return random_upload_path("cvs")(instance, filename)


def logo_upload_path(instance, filename):
    return random_upload_path("logos")(instance, filename)
