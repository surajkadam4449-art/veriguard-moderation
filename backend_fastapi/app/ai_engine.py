import os
import re
import subprocess
import tempfile
from typing import Any, Dict, List

# Optional runtime imports when ML dependencies are installed locally
try:
    from transformers import pipeline  # type: ignore
except ImportError:
    pipeline = None

try:
    import cv2  # type: ignore
    from paddleocr import PaddleOCR  # type: ignore
except ImportError:
    cv2 = None
    PaddleOCR = None


class ModerationAIEngine:
    """
    Production AI pipeline using Hugging Face Transformers + PyTorch for text toxicity/NLI,
    PaddleOCR + OpenCV for image text extraction, and FFmpeg + OpenCV for video keyframes.
    """

    def __init__(self) -> None:
        self.toxicity_clf = (
            pipeline("text-classification", model="unitary/multilingual-toxic-xlm-roberta")
            if pipeline is not None and os.getenv("LOAD_LOCAL_MODELS") == "1"
            else None
        )
        self.ocr_reader = (
            PaddleOCR(use_angle_cls=True, lang="en")
            if PaddleOCR is not None and os.getenv("LOAD_LOCAL_MODELS") == "1"
            else None
        )

    def detect_pii(self, text: str) -> List[str]:
        found: List[str] = []
        if re.search(r"[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}", text):
            found.append("Email Address")
        if re.search(r"(?:\+?\d{1,3}[\s-]?)?[6-9]\d{9}", text):
            found.append("Phone Number")
        if re.search(r"\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b", text):
            found.append("National ID / Aadhaar Pattern")
        if re.search(r"\b[A-Z]{5}\d{4}[A-Z]\b", text):
            found.append("Tax ID / PAN Pattern")
        if re.search(r"\b(?:otp|cvv|bank account|ifsc)\b", text, re.IGNORECASE):
            found.append("Financial Credential / OTP")
        return found

    def extract_image_ocr(self, image_path: str) -> str:
        if self.ocr_reader is None:
            return ""
        result = self.ocr_reader.ocr(image_path, cls=True)
        lines: List[str] = []
        for block in result or []:
            for entry in block or []:
                if entry and len(entry) > 1:
                    lines.append(entry[1][0])
        return " ".join(lines)

    def sample_video_frames(self, video_path: str, interval_seconds: int = 2) -> List[str]:
        if cv2 is None:
            return []
        output_dir = tempfile.mkdtemp(prefix="veriguard_frames_")
        pattern = os.path.join(output_dir, "frame_%03d.jpg")
        subprocess.run(
            ["ffmpeg", "-i", video_path, "-vf", f"fps=1/{interval_seconds}", pattern],
            check=False,
            capture_output=True,
        )
        return [
            os.path.join(output_dir, name)
            for name in sorted(os.listdir(output_dir))
            if name.endswith(".jpg")
        ]

    def analyze_text(self, text: str, language: str = "en") -> Dict[str, Any]:
        pii = self.detect_pii(text)
        score = 12
        signals: List[str] = []
        category = "Safe / Compliant"

        if self.toxicity_clf is not None:
            preds = self.toxicity_clf(text[:512])
            if preds and preds[0].get("label", "").lower() in ("toxic", "hate", "1"):
                score = max(score, int(preds[0]["score"] * 100))
                signals.append("Transformer Toxicity Classifier")
                category = "Toxicity & Harassment"

        if pii:
            score = max(score, 78)
            signals.extend(pii)
            category = "Privacy / PII Exposure"

        level = "High" if score >= 70 else "Medium" if score >= 35 else "Low"
        return {
            "language": language,
            "detected_category": category,
            "risk_score": score,
            "risk_level": level,
            "signals": signals,
            "pii_detected": pii,
            "explanation": f"Evaluated text ({language}) with {len(signals)} policy signals.",
        }
