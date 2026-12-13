import os
from typing import Any, Dict
import httpx


class BasePlatformService:
    platform_name: str = ""
    automated_actions_supported: bool = False

    def __init__(self) -> None:
        self.timeout = httpx.Timeout(10.0)

    def has_credentials(self) -> bool:
        return False

    async def fetch_recent_content(self) -> Dict[str, Any]:
        raise NotImplementedError

    async def execute_moderation_action(self, external_id: str, action: str) -> Dict[str, Any]:
        if not self.automated_actions_supported:
            return {
                "executed": False,
                "mode": "manual_review_required",
                "reason": f"{self.platform_name} official API does not permit automated third-party removal.",
            }
        raise NotImplementedError


class InstagramGraphService(BasePlatformService):
    platform_name = "Instagram"
    automated_actions_supported = True

    def has_credentials(self) -> bool:
        return bool(os.getenv("META_APP_ID") and os.getenv("META_APP_SECRET"))


class FacebookPagesService(BasePlatformService):
    platform_name = "Facebook"
    automated_actions_supported = True

    def has_credentials(self) -> bool:
        return bool(os.getenv("META_APP_ID") and os.getenv("META_APP_SECRET"))


class YouTubeDataService(BasePlatformService):
    platform_name = "YouTube"
    automated_actions_supported = True

    def has_credentials(self) -> bool:
        return bool(os.getenv("YOUTUBE_API_KEY") and os.getenv("GOOGLE_CLIENT_ID"))


class TikTokDisplayService(BasePlatformService):
    platform_name = "TikTok"
    automated_actions_supported = False

    def has_credentials(self) -> bool:
        return bool(os.getenv("TIKTOK_CLIENT_KEY") and os.getenv("TIKTOK_CLIENT_SECRET"))


class XApiV2Service(BasePlatformService):
    platform_name = "X"
    automated_actions_supported = False

    def has_credentials(self) -> bool:
        return bool(os.getenv("X_BEARER_TOKEN"))


class RedditModService(BasePlatformService):
    platform_name = "Reddit"
    automated_actions_supported = True

    def has_credentials(self) -> bool:
        return bool(os.getenv("REDDIT_CLIENT_ID") and os.getenv("REDDIT_CLIENT_SECRET"))


class DiscordBotService(BasePlatformService):
    platform_name = "Discord"
    automated_actions_supported = True

    def has_credentials(self) -> bool:
        return bool(os.getenv("DISCORD_BOT_TOKEN"))


PLATFORM_SERVICES = {
    "Instagram": InstagramGraphService(),
    "Facebook": FacebookPagesService(),
    "YouTube": YouTubeDataService(),
    "TikTok": TikTokDisplayService(),
    "X": XApiV2Service(),
    "Reddit": RedditModService(),
    "Discord": DiscordBotService(),
}
