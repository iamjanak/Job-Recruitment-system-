"""Uniform error shape: {"detail": str, "errors": {field: [messages]}}."""
from rest_framework.views import exception_handler


def api_exception_handler(exc, context):
    response = exception_handler(exc, context)
    if response is None:
        return None
    data = response.data
    if isinstance(data, dict) and set(data.keys()) <= {"detail", "code"}:
        response.data = {"detail": str(data.get("detail", "")), "errors": {}}
    elif isinstance(data, dict):
        errors = {k: (v if isinstance(v, list) else [v]) for k, v in data.items()}
        non_field = errors.pop("non_field_errors", None)
        detail = str(non_field[0]) if non_field else "Please correct the highlighted fields."
        if non_field:
            errors["non_field_errors"] = non_field
        response.data = {"detail": detail, "errors": errors}
    elif isinstance(data, list):
        response.data = {"detail": str(data[0]) if data else "Invalid request.", "errors": {}}
    return response
