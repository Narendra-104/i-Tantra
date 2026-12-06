import json
import logging
from typing import Any
import httpx
from app.config import get_settings

logger = logging.getLogger("itantra.ai")


class AiEmergencyAssistant:
    """
    Optional AI emergency classification and summarization helper.
    Operates with AI_PROVIDER=mock by default (no external API key required).
    AI outputs are strictly advisory and never independently authorize emergency actions.
    """

    KEYWORDS = {
        "MEDICAL": ["ambulance", "injured", "bleeding", "medical", "doctor", "hospital", "heart", "unconscious"],
        "FIRE": ["fire", "smoke", "burn", "explosion", "gas leak", "flames"],
        "NDRF": ["flood", "trapped", "collapse", "earthquake", "landslide", "rescue", "evacuation"],
        "POLICE": ["crime", "attack", "riot", "threat", "missing", "violence", "robbery"],
        "RAILWAY": ["train", "railway", "derail", "track", "station"],
        "CIVIL": ["shelter", "power outage", "crowd", "ration", "water", "relief"],
    }

    async def classify_message(self, content: str) -> dict[str, Any]:
        settings = get_settings()
        if settings.ai_provider == "openai" and settings.openai_api_key:
            try:
                async with httpx.AsyncClient(timeout=5.0) as client:
                    resp = await client.post(
                        "https://api.openai.com/v1/chat/completions",
                        headers={"Authorization": f"Bearer {settings.openai_api_key}"},
                        json={
                            "model": settings.openai_model,
                            "messages": [
                                {
                                    "role": "system",
                                    "content": (
                                        "Classify the emergency text into JSON with keys: "
                                        "suggested_department (NDRF|MEDICAL|FIRE|POLICE|RAILWAY|CIVIL), "
                                        "suggested_priority (NORMAL|URGENT|SOS), summary (max 120 chars)."
                                    ),
                                },
                                {"role": "user", "content": content[:1000]},
                            ],
                            "response_format": {"type": "json_object"},
                            "temperature": 0.1,
                        },
                    )
                    resp.raise_for_status()
                    raw = resp.json()["choices"][0]["message"]["content"]
                    parsed = json.loads(raw)
                    return {
                        "provider": "openai",
                        "advisory_only": True,
                        "suggested_department": parsed.get("suggested_department", "NDRF"),
                        "suggested_priority": parsed.get("suggested_priority", "NORMAL"),
                        "summary": str(parsed.get("summary", content[:120]))[:120],
                    }
            except Exception as exc:
                logger.warning("OpenAI advisory fallback to deterministic classifier: %s", exc)

        return self._deterministic_classify(content)

    def _deterministic_classify(self, content: str) -> dict[str, Any]:
        lower = content.lower()
        matched_dept = "NDRF"
        for dept, kws in self.KEYWORDS.items():
            if any(k in lower for k in kws):
                matched_dept = dept
                break
        priority = "SOS" if any(w in lower for w in ("sos", "emergency", "help", "trapped", "critical")) else "NORMAL"
        return {
            "provider": "mock-deterministic",
            "advisory_only": True,
            "suggested_department": matched_dept,
            "suggested_priority": priority,
            "summary": content.strip()[:120],
        }


ai_assistant = AiEmergencyAssistant()
