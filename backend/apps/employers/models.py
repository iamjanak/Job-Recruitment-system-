from django.conf import settings
from django.db import models
from django.utils.text import slugify

from common.choices import Province
from common.models import TimeStampedModel
from common.storage import logo_upload_path
from common.validators import validate_logo_file


class Employer(TimeStampedModel):
    class Verification(models.TextChoices):
        PENDING = "PENDING", "Pending review"
        VERIFIED = "VERIFIED", "Verified"
        REJECTED = "REJECTED", "Rejected"

    class SizeBand(models.TextChoices):
        S1 = "1-10", "1-10 employees"
        S2 = "11-50", "11-50 employees"
        S3 = "51-200", "51-200 employees"
        S4 = "201-500", "201-500 employees"
        S5 = "500+", "500+ employees"

    owner = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="employer")
    name = models.CharField(max_length=150)
    slug = models.SlugField(max_length=170, unique=True)
    logo = models.ImageField(upload_to=logo_upload_path, validators=[validate_logo_file], blank=True)
    description = models.TextField(max_length=4000)
    industry = models.CharField(max_length=80)
    size_band = models.CharField(max_length=10, choices=SizeBand.choices)
    website = models.URLField(blank=True)
    city = models.CharField(max_length=80)
    province = models.CharField(max_length=20, choices=Province.choices)
    contact_email = models.EmailField(blank=True)
    verification_status = models.CharField(max_length=10, choices=Verification.choices, default=Verification.PENDING, db_index=True)
    verification_note = models.CharField(max_length=500, blank=True)
    verified_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name

    @property
    def is_verified(self):
        return self.verification_status == self.Verification.VERIFIED

    def save(self, *args, **kwargs):
        if not self.slug:
            base = slugify(self.name)[:150] or "employer"
            slug, n = base, 2
            while Employer.objects.filter(slug=slug).exclude(pk=self.pk).exists():
                slug, n = f"{base}-{n}", n + 1
            self.slug = slug
        super().save(*args, **kwargs)
