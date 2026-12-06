import logging
import os
from app.config import get_settings

logger = logging.getLogger("itantra.fcm")


class FcmPushService:
    """
    Firebase Cloud Messaging dispatcher.
    Gracefully operates as a structured no-op when FIREBASE_CREDENTIALS_PATH is not configured.
    Never puts sensitive PII or full emergency coordinates inside notification display bodies.
    """

    def __init__(self) -> None:
        self._initialized = False
        self._messaging = None
        self._init_firebase()

    def _init_firebase(self) -> None:
        settings = get_settings()
        cred_path = settings.firebase_credentials_path
        if not cred_path or not os.path.exists(cred_path):
            return
        try:
            import firebase_admin
            from firebase_admin import credentials, messaging

            if not firebase_admin._apps:
                cred = credentials.Certificate(cred_path)
                firebase_admin.initialize_app(cred)
            self._messaging = messaging
            self._initialized = True
            logger.info("Firebase Admin SDK initialized for push notifications")
        except Exception as exc:
            logger.warning("Firebase Admin initialization skipped: %s", exc)

    @property
    def is_configured(self) -> bool:
        return self._initialized

    async def send_wakeup_push(
        self,
        tokens: list[str],
        event_type: str,
        reference_id: str,
        title: str,
        body: str,
    ) -> int:
        if not self._initialized or not self._messaging or not tokens:
            return 0
        sent = 0
        for token in tokens:
            if not token:
                continue
            try:
                msg = self._messaging.Message(
                    notification=self._messaging.Notification(title=title[:80], body=body[:120]),
                    data={"event_type": event_type, "reference_id": reference_id},
                    token=token,
                )
                self._messaging.send(msg)
                sent += 1
            except Exception as exc:
                logger.warning("FCM send failed: %s", exc)
        return sent


fcm_service = FcmPushService()
