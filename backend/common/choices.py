from django.db import models


class Province(models.TextChoices):
    KOSHI = "KOSHI", "Koshi"
    MADHESH = "MADHESH", "Madhesh"
    BAGMATI = "BAGMATI", "Bagmati"
    GANDAKI = "GANDAKI", "Gandaki"
    LUMBINI = "LUMBINI", "Lumbini"
    KARNALI = "KARNALI", "Karnali"
    SUDURPASHCHIM = "SUDURPASHCHIM", "Sudurpashchim"
    REMOTE = "REMOTE", "Remote / Anywhere"
