from django.core.management.base import BaseCommand
from main.gamification import sync_all_students_retroactive_rewards


class Command(BaseCommand):
    help = 'Attribue rétroactivement les points et badges manquants aux anciens comptes étudiants.'

    def handle(self, *args, **options):
        summary = sync_all_students_retroactive_rewards(only_missing=False)
        self.stdout.write(
            self.style.SUCCESS(
                f"Synchronisation terminée : {summary['students_processed']} étudiants analysés, "
                f"{summary['students_updated']} mis à jour, "
                f"+{summary['points_added']} points attribués, "
                f"{summary['badges_unlocked']} badges débloqués."
            )
        )
