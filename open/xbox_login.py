"""Signing in with Xbox: Microsoft's own page asks for the password, Ludeck only gets a pass.

Three steps lead from there to Xbox: Microsoft's token (an hour), Xbox's user token, and the pass every question to
Xbox carries (16 hours). Only what renews the first one is kept, in the settings table (`xbox_refresh`). Never log any
of them. The app is registered at Microsoft as a desktop app: its number (config.XBOX_CLIENT_ID) is no secret, there is
no other, and each sign-in is tied to this computer by a word of its own (PKCE).
"""

import asyncio
import base64
import hashlib
import logging
import secrets
import time
from datetime import datetime
from typing import NamedTuple
from urllib.parse import urlencode

import httpx

from config import XBOX_CLIENT_ID
from database import get_secret, set_secret
from i18n import _t
from xbox_errors import SignInNeeded

log = logging.getLogger("xbox.login")

LOGIN = "https://login.microsoftonline.com/consumers/oauth2/v2.0"
USER = "https://user.auth.xboxlive.com/user/authenticate"
PASS = "https://xsts.auth.xboxlive.com/xsts/authorize"
SCOPE = "XboxLive.signin XboxLive.offline_access"
CALLBACK = "/welcome/xbox"  # registered as http://localhost/welcome/xbox; Microsoft takes any port
STARTED_FOR = 900  # seconds somebody may take on Microsoft's page
RENEW_BEFORE = 600  # seconds before its end a pass is no longer used


class Pass(NamedTuple):
    header: str
    xuid: str
    gamertag: str
    until: float
    refresh: str = ""  # only right after a sign-in: what renews it


_refresh = ""
_pass: Pass | None = None
_ended = False  # Microsoft no longer renews it: only signing in anew helps
_started: dict[str, tuple[str, str, float]] = {}  # state → (verifier, redirect, when)
_lock = asyncio.Lock()


def signed_in() -> bool:
    return bool(_refresh)


def has_ended() -> bool:
    return _ended


def start(port: int) -> str:
    """The address of Microsoft's page. Afterwards it leads back to `CALLBACK` on this computer."""
    now = time.time()
    for state in [s for s, (*_, when) in _started.items() if when < now - STARTED_FOR]:
        del _started[state]
    state, verifier, back = secrets.token_urlsafe(24), secrets.token_urlsafe(64), f"http://localhost:{port}{CALLBACK}"
    _started[state] = (verifier, back, now)
    challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).rstrip(b"=").decode()
    return f"{LOGIN}/authorize?" + urlencode(
        {
            "client_id": XBOX_CLIENT_ID,
            "response_type": "code",
            "redirect_uri": back,
            "scope": SCOPE,
            "state": state,
            "prompt": "select_account",
            "code_challenge": challenge,
            "code_challenge_method": "S256",
        }
    )


async def finish(state: str, code: str) -> Pass:
    """What came back from Microsoft's page becomes a pass. Not kept yet: see keep()."""
    verifier, back, when = _started.pop(state, ("", "", 0.0))
    if when < time.time() - STARTED_FOR:
        raise SignInNeeded(_t("That sign-in is no longer valid. Start it once more."))
    async with httpx.AsyncClient(timeout=30) as client:
        token = await _token(
            client, {"grant_type": "authorization_code", "code": code, "redirect_uri": back, "code_verifier": verifier}
        )
        made = await _make_pass(client, token["access_token"])
    return made._replace(refresh=token["refresh_token"])


async def keep(made: Pass) -> None:
    """From now on Ludeck asks Xbox with this pass."""
    global _refresh, _pass, _ended
    _refresh, _pass, _ended = made.refresh, made, False
    await set_secret("xbox_refresh", _refresh)


async def recall() -> None:
    global _refresh, _pass, _ended
    kept = await get_secret("xbox_refresh")
    # If nobody can read it here (the library was carried to another computer), it is as if it had run out.
    _refresh, _pass, _ended = "elsewhere" if kept is None else kept, None, kept is None


async def forget() -> None:
    global _refresh, _pass, _ended
    _refresh, _pass, _ended = "", None, False
    await set_secret("xbox_refresh", "")


async def current(anew: bool = False) -> Pass:
    """The pass to ask Xbox with. Renewed when it runs out, or `anew` because Xbox no longer took it."""
    global _refresh, _pass, _ended
    refused = _pass if anew else None
    async with _lock:  # several questions at once need one new pass, not several
        if _pass and _pass is not refused and _pass.until - RENEW_BEFORE > time.time():
            return _pass
        if _ended or not _refresh:
            raise SignInNeeded(_t("Your sign-in with Xbox has run out. Sign in again in the settings."))
        async with httpx.AsyncClient(timeout=30) as client:
            try:
                token = await _token(client, {"grant_type": "refresh_token", "refresh_token": _refresh})
            except SignInNeeded:
                _ended = True
                raise
            made = await _make_pass(client, token["access_token"])
        _pass = made
        if token.get("refresh_token") and token["refresh_token"] != _refresh:
            _refresh = token["refresh_token"]
            await set_secret("xbox_refresh", _refresh)
        log.info("The pass for Xbox is renewed")
        return made


async def _token(client: httpx.AsyncClient, what: dict[str, str]) -> dict:
    resp = await client.post(f"{LOGIN}/token", data={"client_id": XBOX_CLIENT_ID, "scope": SCOPE, **what})
    if resp.status_code == 400:
        why = resp.json().get("error", "")
        log.warning("Microsoft did not give a token: %s", why)
        if why in ("invalid_grant", "interaction_required"):
            if what["grant_type"] == "refresh_token":
                raise SignInNeeded(_t("Your sign-in with Xbox has run out. Sign in again in the settings."))
            raise SignInNeeded(_t("That sign-in is no longer valid. Start it once more."))
    resp.raise_for_status()
    return resp.json()


def _refused(code: int) -> str:
    """Xbox's reasons for not letting an account in."""
    if code == 2148916233:
        return _t("This Microsoft account has no Xbox profile yet. Sign in once at xbox.com, then try again.")
    if code == 2148916238:
        return _t("This is a child's account. An adult has to add it to a Microsoft family first.")
    if code == 2148916235:
        return _t("Xbox is not available in this account's country.")
    return _t("Xbox does not let this account in (error {code}).", code=code)


async def _make_pass(client: httpx.AsyncClient, access_token: str) -> Pass:
    version = {"x-xbl-contract-version": "1"}
    resp = await client.post(
        USER,
        headers=version,
        json={
            "RelyingParty": "http://auth.xboxlive.com",
            "TokenType": "JWT",
            "Properties": {"AuthMethod": "RPS", "SiteName": "user.auth.xboxlive.com", "RpsTicket": f"d={access_token}"},
        },
    )
    resp.raise_for_status()
    resp = await client.post(
        PASS,
        headers=version,
        json={
            "RelyingParty": "http://xboxlive.com",
            "TokenType": "JWT",
            "Properties": {"UserTokens": [resp.json()["Token"]], "SandboxId": "RETAIL"},
        },
    )
    if resp.status_code == 401 and resp.content:
        raise SignInNeeded(_refused(int(resp.json().get("XErr") or 0)))
    resp.raise_for_status()
    data = resp.json()
    me = data["DisplayClaims"]["xui"][0]
    return Pass(
        header=f"XBL3.0 x={me['uhs']};{data['Token']}",
        xuid=str(me["xid"]),
        gamertag=me.get("gtg") or "",
        until=datetime.fromisoformat(data["NotAfter"]).timestamp(),
    )
