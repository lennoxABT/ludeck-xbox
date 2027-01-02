"""Xbox's own servers, asked with the pass from xbox_login.py. They answer in the very shape OpenXBL passes on, so
xbox_api.py goes on speaking of OpenXBL's addresses, and this file knows where each leads.

Xbox counts by service, in 15 seconds and in five minutes. Over the first Ludeck waits, over the second it stops.
"""

import asyncio
import logging
import time
from collections import defaultdict, deque
from urllib.parse import parse_qs, urlencode, urlparse

import httpx

import xbox_login
from config import API_LANGUAGE, CLIPS_AT_ONCE, DIRECT_WINDOW
from database import note_direct_call
from i18n import _t
from xbox_errors import RateLimitExceeded, XboxBusy

log = logging.getLogger("xbox.direct")

BURST = 15  # seconds
# Calls in 15 seconds and in five minutes. Microsoft publishes them for achievements, stats, profile and friends;
# for the library and captures it doesn't, so they get the small ones too.
LIMITS = {"achievements": (100, 300), "userstats": (100, 300)}
SMALL = (10, 30)

_client: httpx.AsyncClient | None = None
_calls: defaultdict[str, deque[float]] = defaultdict(deque)


def init_client() -> None:
    global _client
    _client = httpx.AsyncClient(timeout=30, headers={"Accept": "application/json", "Accept-Language": API_LANGUAGE})


async def close_client() -> None:
    global _client
    if _client:
        await _client.aclose()
        _client = None


def forget() -> None:
    _calls.clear()


def _where(endpoint: str, body: dict | None, xuid: str) -> tuple[str, int, dict | None]:
    """→ (address, version of the contract, body). With a body it is a POST."""
    path, _, query = endpoint.partition("?")
    parts = path.strip("/").split("/")
    more = {k: v[0] for k, v in parse_qs(query).items() if k == "continuationToken"}
    if parts[0] == "account":
        return "https://profile.xboxlive.com/users/me/profile/settings?settings=Gamertag,GameDisplayPicRaw", 3, None
    # What a friend has: OpenXBL's addresses for it were never tried, so /player/… are Ludeck's own.
    if parts[0] == "titles" or (parts[0] == "player" and parts[-1] == "titles"):
        whose, decoration = parts[1] if parts[0] == "player" else xuid, "achievement,image,scid,gamepass,titlehistory"
        return f"https://titlehub.xboxlive.com/users/xuid({whose})/titles/titlehistory/decoration/{decoration}", 2, None
    if parts[0] == "friends":
        decoration = "detail,preferredColor,presenceDetail,multiplayerSummary"
        return f"https://peoplehub.xboxlive.com/users/me/people/social/decoration/{decoration}", 5, None
    if path == "/dvr/screenshots":
        asked = urlencode({"maxItems": 100, **more})
        return f"https://screenshotsmetadata.xboxlive.com/users/me/screenshots?{asked}", 5, None
    if path == "/dvr/gameclips":
        asked = body or {}
        which = f"OwnerXuid eq {xuid}" + (f" and localId eq '{asked['only']}'" if asked.get("only") else "")
        search = {"max": CLIPS_AT_ONCE, "skip": asked.get("skip", 0), "query": which}
        if asked.get("token"):
            search["continuationToken"] = asked["token"]
        return "https://mediahub.xboxlive.com/gameclips/search", 3, search
    if path == "/player/stats":
        return "https://userstats.xboxlive.com/batch", 2, body
    if path.startswith("/achievements/stats/"):
        one = {
            "arrangebyfield": "xuid",
            "xuids": [xuid],
            "groups": [{"name": "Hero", "titleId": parts[-1]}],
            "stats": [{"name": "MinutesPlayed", "titleId": parts[-1]}],
        }
        return "https://userstats.xboxlive.com/batch", 2, one
    if parts[0] == "player" and parts[-1] == "games":
        return f"https://achievements.xboxlive.com/users/xuid({parts[1]})/history/titles?maxItems=1000", 2, None
    if parts[0] == "player" and parts[-1] == "unlocks":
        asked = urlencode({"orderBy": "UnlockTime", "unlockedOnly": "true", "maxItems": 1000, **more})
        return f"https://achievements.xboxlive.com/users/xuid({parts[1]})/achievements?{asked}", 4, None
    if parts[0] == "achievements":
        # Version 4 has the player's progress and the rarity in one; an Xbox 360 game knows only version 1, and there
        # "achievements" are those the player has, "titleachievements" all there are.
        asked = urlencode({"titleId": parts[-1], "maxItems": 1000, **more})
        kind = "titleachievements" if parts[1] == "x360-all" else "achievements"
        version = 1 if parts[1].startswith("x360") else 4
        return f"https://achievements.xboxlive.com/users/xuid({xuid})/{kind}?{asked}", version, None
    raise ValueError(f"Nobody at Xbox answers {path}")


async def _pace(service: str) -> None:
    burst, most = LIMITS.get(service, SMALL)
    calls = _calls[service]
    while True:
        now = time.monotonic()
        while calls and calls[0] <= now - DIRECT_WINDOW:
            calls.popleft()
        if len(calls) >= most:
            log.warning("%s has had its %d calls in five minutes", service, most)
            raise RateLimitExceeded(_t("Xbox needs a short break. Try again in a few minutes."))
        recent = [t for t in calls if t > now - BURST]
        if len(recent) < burst:
            break
        await asyncio.sleep(recent[0] + BURST - now + 0.05)
    calls.append(now)
    note_direct_call()


async def ask(endpoint: str, body: dict | None = None) -> dict:
    if _client is None:
        raise RuntimeError("HTTP client not initialized — call init_client() first")
    own = await xbox_login.current()
    for again in (False, True):
        if again:
            own = await xbox_login.current(anew=True)
        url, version, sent = _where(endpoint, body, own.xuid)
        await _pace((urlparse(url).hostname or "").split(".")[0])
        headers = {"Authorization": own.header, "x-xbl-contract-version": str(version)}
        resp = await _client.request("POST" if sent else "GET", url, json=sent, headers=headers)
        if resp.status_code != 401:
            break
    if resp.status_code == 429:
        log.warning("%s: Xbox has had enough for now", endpoint)
        raise XboxBusy(_t("Xbox is busy right now. Try again in a few minutes."))
    if resp.status_code != 200:
        log.error("%s: Xbox answered %d", endpoint, resp.status_code)
    resp.raise_for_status()
    return resp.json()
