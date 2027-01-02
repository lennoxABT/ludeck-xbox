"""Signing in with Xbox: Microsoft's own page asks for the password, Ludeck only gets a pass.

Three steps lead from there to Xbox: Microsoft's token (an hour), Xbox's user token, and the pass every question to
Xbox carries (16 hours). Only what renews the first one is kept, in the settings table (`xbox_refresh`). Never log any
of them. The app is registered at Microsoft as a desktop app: its number (config.XBOX_CLIENT_ID) is no secret, there is
no other, and each sign-in is tied to this computer by a word of its own (PKCE).

With the sign-in Microsoft also tells the number of the account (`account`), made for this app alone: nobody else can ask
for it, and it stands nowhere else. It opens the library again after signing out (safe.py). Never log it, never show it, and
never write it down outside the encrypted library.
"""

import asyncio
import base64
import hashlib
import json
import logging
import secrets
import time
from datetime import datetime
from typing import NamedTuple
from urllib.parse import urlencode

import httpx

import by_itself
from config import XBOX_CLIENT_ID
from database import connection as library
from database import get_secret, get_setting, set_secret, set_setting
from i18n import _t
from xbox_errors import NotAsked, SignInNeeded

log = logging.getLogger("xbox.login")

LOGIN = "https://login.microsoftonline.com/consumers/oauth2/v2.0"
USER = "https://user.auth.xboxlive.com/user/authenticate"
PASS = "https://xsts.auth.xboxlive.com/xsts/authorize"
SCOPE = "XboxLive.signin XboxLive.offline_access"
WITH_ACCOUNT = f"openid {SCOPE}"
CALLBACK = "/welcome/xbox"  # registered as http://localhost/welcome/xbox; Microsoft takes any port
STARTED_FOR = 900  # seconds somebody may take on Microsoft's page
RENEW_BEFORE = 600  # seconds before its end a pass is no longer used


class Pass(NamedTuple):
    header: str
    xuid: str
    gamertag: str
    until: float
    refresh: str = ""  # only right after a sign-in: what renews it, and whose it is
    account: str = ""


_refresh = ""
_pass: Pass | None = None
_ended = False  # Microsoft no longer renews it: only signing in anew helps
_account = ""
_asked = False  # Microsoft did not tell the account without the player: no second try before the next start
_started: dict[str, tuple[str, str, str, float]] = {}  # state → (verifier, redirect, then, when)
_lock = asyncio.Lock()


def signed_in() -> bool:
    return bool(_refresh)


def has_ended() -> bool:
    return _ended


def account() -> str:
    """Whose sign-in this is. Empty as long as nobody knows: up to 1.3 Ludeck never asked."""
    return _account


def has_asked() -> bool:
    return _asked


def start(port: int, anew: bool = False, then: str = "") -> str:
    """The address of Microsoft's page. Afterwards it leads back to `CALLBACK` on this computer. `anew`: it asks for the
    password or the passkey, even if the browser is still signed in there. `then`: what the player wants to do afterwards
    (`wanted`)."""
    now = time.time()
    for state in [s for s, (*_, when) in _started.items() if when < now - STARTED_FOR]:
        del _started[state]
    state, verifier, back = secrets.token_urlsafe(24), secrets.token_urlsafe(64), f"http://localhost:{port}{CALLBACK}"
    _started[state] = (verifier, back, then, now)
    challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).rstrip(b"=").decode()
    return f"{LOGIN}/authorize?" + urlencode(
        {
            "client_id": XBOX_CLIENT_ID,
            "response_type": "code",
            "redirect_uri": back,
            "scope": WITH_ACCOUNT,
            "state": state,
            "prompt": "login" if anew else "select_account",
            "code_challenge": challenge,
            "code_challenge_method": "S256",
        }
    )


def is_waiting_for(state: str) -> bool:
    return state in _started


def wanted(state: str) -> str:
    return _started[state][2] if state in _started else ""


async def finish(state: str, code: str) -> Pass:
    """What came back from Microsoft's page becomes a pass. Not kept yet: see keep()."""
    verifier, back, _, when = _started.pop(state, ("", "", "", 0.0))
    if when < time.time() - STARTED_FOR:
        raise SignInNeeded(_t("That sign-in is no longer valid. Start it once more."))
    async with httpx.AsyncClient(timeout=30) as client:
        token = await _token(
            client,
            {"grant_type": "authorization_code", "code": code, "redirect_uri": back, "code_verifier": verifier},
            scope=WITH_ACCOUNT,
        )
        made = await _make_pass(client, token["access_token"])
    return made._replace(refresh=token["refresh_token"], account=_whose(token))


def _whose(token: dict) -> str:
    """The number of the account in Microsoft's identity token. It came straight from Microsoft, so it needs no proof."""
    try:
        said = token["id_token"].split(".")[1]
        claims = json.loads(base64.urlsafe_b64decode(said + "=" * (-len(said) % 4)))
        return str(claims["sub"]) if claims["aud"] == XBOX_CLIENT_ID else ""
    except (KeyError, IndexError, ValueError, TypeError, AttributeError):
        return ""


async def keep(made: Pass) -> None:
    """From now on Ludeck asks Xbox with this pass."""
    global _refresh, _pass, _ended, _account
    _refresh, _pass, _ended, _account = made.refresh, made, False, made.account
    await set_secret("xbox_refresh", _refresh)
    await keep_account()


async def keep_account() -> None:
    """Only in a library that is encrypted."""
    if library.KEY and await get_setting("xbox_account") != _account:
        await set_setting("xbox_account", _account)


async def ask_account() -> str:
    """Microsoft tells it with a renewal too, if it does so for a sign-in that is older than this question. It tries once, and
    whatever comes of it, the sign-in goes on as it was."""
    global _refresh, _account, _asked
    async with _lock:
        if _account or _asked or _ended or not _refresh or not by_itself.may_sync():
            return _account
        _asked = True
        what = {
            "client_id": XBOX_CLIENT_ID,
            "scope": WITH_ACCOUNT,
            "grant_type": "refresh_token",
            "refresh_token": _refresh,
        }
        try:
            async with httpx.AsyncClient(timeout=30) as client:
                answer = await client.post(f"{LOGIN}/token", data=what)
            token = answer.json() if answer.status_code == 200 else {}
        except httpx.TransportError:  # no net: then the next time
            _asked = False
            raise
        except ValueError:
            token = {}
        if token.get("refresh_token"):
            _refresh = token["refresh_token"]
            await set_secret("xbox_refresh", _refresh)
        _account = _whose(token)
        await keep_account()
        log.info("Microsoft %s whose sign-in it is", "says" if _account else "does not say")
        return _account


async def recall() -> None:
    global _refresh, _pass, _ended, _account, _asked
    kept = await get_secret("xbox_refresh")
    # If nobody can read it here (the library was carried to another computer), it is as if it had run out.
    _refresh, _pass, _ended = "elsewhere" if kept is None else kept, None, kept is None
    _account, _asked = await get_setting("xbox_account") or "", False


async def forget() -> None:
    forget_here()
    await set_secret("xbox_refresh", "")
    await set_setting("xbox_account", "")


def forget_here() -> None:
    """In this program. In the library it stays."""
    global _refresh, _pass, _ended, _account, _asked
    _refresh, _pass, _ended, _account, _asked = "", None, False, "", False
    _started.clear()


async def current(anew: bool = False) -> Pass:
    """The pass to ask Xbox with. Renewed when it runs out, or `anew` because Xbox no longer took it."""
    global _refresh, _pass, _ended
    refused = _pass if anew else None
    async with _lock:  # several questions at once need one new pass, not several
        if _pass and _pass is not refused and _pass.until - RENEW_BEFORE > time.time():
            return _pass
        if _ended or not _refresh:
            raise SignInNeeded(_t("Your sign-in with Xbox has run out. Sign in again in the settings."))
        if not by_itself.may_sync():
            raise NotAsked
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


async def _token(client: httpx.AsyncClient, what: dict[str, str], scope: str = SCOPE) -> dict:
    resp = await client.post(f"{LOGIN}/token", data={"client_id": XBOX_CLIENT_ID, "scope": scope, **what})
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
