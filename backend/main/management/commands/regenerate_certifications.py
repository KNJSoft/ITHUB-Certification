from django.core.management.base import BaseCommand
from main.models import Certification
from main.utils import generate_certification_files


class Command(BaseCommand):
    help = 'Régénère les fichiers PNG et PDF de toutes les certifications existantes.'

    def handle(self, *args, **options):
        certifications = Certification.objects.select_related('user', 'quiz').all()
        total = certifications.count()
        updated = 0
        for cert in certifications:
            if generate_certification_files(cert):
                updated += 1
        self.stdout.write(self.style.SUCCESS(f'{updated}/{total} certifications régénérées.'))
