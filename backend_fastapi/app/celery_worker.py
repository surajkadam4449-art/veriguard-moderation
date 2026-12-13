import os
from celery import Celery
from .ai_engine import ModerationAIEngine

REDIS_URL = os.getenv("REDIS_URL", "redis://localhost:6379/0")
celery_app = Celery("veriguard_workers", broker=REDIS_URL, backend=REDIS_URL)
engine = ModerationAIEngine()


@celery_app.task(bind=True, max_retries=3)
def process_video_moderation(self, video_path: str, language: str = "en"):
    try:
        frames = engine.sample_video_frames(video_path)
        ocr_segments = [engine.extract_image_ocr(frame) for frame in frames]
        combined = " ".join(s for s in ocr_segments if s)
        return engine.analyze_text(combined, language)
    except Exception as exc:
        raise self.retry(exc=exc, countdown=2 ** self.request.retries)
