"""Publish a reviewed mix from the owner's computer, never from GitHub Pages."""

import base64
import hashlib
import json
import re
import secrets
import time
import webbrowser
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlencode, urlsplit
from urllib.request import Request, urlopen

from .catalogue import load
from .models import Track

CALLBACK = "http://127.0.0.1:3000/callback"
MIX = "https://jamesowers.github.io/trad-atlas/#mix="
API = "https://api.spotify.com/v1"


def _tracks(link: str) -> list[Track]:
    if not link.startswith(MIX):
        raise ValueError("Use Copy mix link on the Trad Atlas sound map.")
    ids = link.removeprefix(MIX).split(",")
    catalogue = {t.id: t for t in load().listening.tracks if t.spotify and t.picks}
    if len(set(ids)) != len(ids) or not all(key in catalogue for key in ids):
        raise ValueError("Repeated, unavailable or unknown track. Review the mix on Trad Atlas.")
    return [catalogue[key] for key in ids]


def _callback(path: str, state: str) -> str | None:
    url = urlsplit(path)
    params = parse_qs(url.query)
    if url.path != "/callback" or params.get("state") != [state]:
        return None
    codes = params.get("code", [])
    return codes[0] if len(codes) == 1 and "error" not in params else ""


def _authorise(client: str) -> str:
    verifier = secrets.token_urlsafe(64)
    state = secrets.token_urlsafe()
    challenge = (
        base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).decode().rstrip("=")
    )
    query = urlencode(
        dict(
            response_type="code",
            client_id=client,
            redirect_uri=CALLBACK,
            scope="playlist-modify-public",
            code_challenge=challenge,
            code_challenge_method="S256",
            state=state,
            show_dialog="true",
        )
    )
    code: str | None = None

    class Callback(BaseHTTPRequestHandler):
        def log_message(self, format: str, *args: object) -> None:
            """Never log the callback URL."""

        def do_GET(self) -> None:
            """Accept only the expected loopback callback and session."""
            nonlocal code
            if self.headers.get("Host") == "127.0.0.1:3000":
                code = _callback(self.path, state)
            self.send_response(200 if code else 400)
            self.send_header("Cache-Control", "no-store")
            self.send_header("Referrer-Policy", "no-referrer")
            self.send_header("Content-Type", "text/plain")
            self.end_headers()
            self.wfile.write(
                b"Return to your terminal to finish." if code else b"No authorisation."
            )

    with HTTPServer(("127.0.0.1", 3000), Callback) as server:
        server.timeout = 1
        if not webbrowser.open("https://accounts.spotify.com/authorize?" + query):
            raise RuntimeError("Run on the computer where you use your browser.")
        deadline = time.monotonic() + 180
        while code is None and time.monotonic() < deadline:
            server.handle_request()
    if not code:
        raise RuntimeError("Spotify authorisation cancelled or timed out.")
    form = urlencode(
        dict(
            grant_type="authorization_code",
            code=code,
            client_id=client,
            redirect_uri=CALLBACK,
            code_verifier=verifier,
        )
    )
    with urlopen("https://accounts.spotify.com/api/token", form.encode(), timeout=20) as response:
        return json.load(response)["access_token"]


def _post(path: str, token: str, body: dict[str, object]) -> dict[str, object]:
    request = Request(API + path, json.dumps(body).encode(), {"Content-Type": "application/json"})
    request.add_unredirected_header("Authorization", "Bearer " + token)
    with urlopen(request, timeout=30) as response:
        return json.load(response)


def _publish(uris: list[str], token: str, record: Path) -> str:
    # Reserve the mix before the first write. A lost response might still mean success.
    record.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    with record.open("x") as journal:
        journal.write("Creation attempted. Check Spotify before retrying.\n")
        journal.flush()
        result = _post(
            "/me/playlists", token, {"name": f"Trad Atlas · {len(uris)} tracks", "public": True}
        )
        key = str(result["id"])
        if not re.fullmatch("[A-Za-z0-9]{22}", key):
            raise ValueError("Unexpected Spotify playlist ID.")
        link = "https://open.spotify.com/playlist/" + key
        journal.write(link + "\n")
        journal.flush()
        print("Created", link)
        for offset in range(0, len(uris), 100):
            batch = uris[offset : offset + 100]
            _post(f"/playlists/{key}/items", token, {"uris": batch})
            journal.write(f"Confirmed {offset + len(batch)} of {len(uris)} tracks.\n")
            journal.flush()
        journal.write("Complete.\n")
    return link


def spotify(*, publish: bool = False) -> str:
    """Preview a copied Trad Atlas mix locally. Publish only after explicit confirmation.

    Args:
        publish: Offer to create a public playlist in the Spotify account you authorise.

    Returns:
        Preview status, previous publication record or Spotify link.
    """
    tracks = _tracks(input("Paste your Trad Atlas mix link: ").strip())
    uris = ["spotify:track:" + str(t.spotify) for t in tracks]
    for i, t in enumerate(tracks, 1):
        print(f"{i}. {t.title} — {t.album}")
    if not publish:
        return f"{len(tracks)} tracks. Preview only. Nothing sent to Spotify."
    digest = hashlib.sha256("\n".join(uris).encode()).hexdigest()
    record = Path.home() / ".trad-atlas" / "spotify" / (digest + ".txt")
    if record.exists():
        return f"Already attempted on this computer. No new writes. {record}\n" + record.read_text()
    client = input("Spotify Client ID (not the secret): ").strip()
    if not re.fullmatch("[A-Za-z0-9]{32}", client):
        raise ValueError("Check the Client ID in your Spotify app settings.")
    print("Check the Spotify account in your browser before granting access.")
    token = _authorise(client)
    if input(f"Create a PUBLIC playlist with {len(tracks)} tracks? Type PUBLISH: ") != "PUBLISH":
        return "Cancelled. No playlist created."
    try:
        return _publish(uris, token, record)
    except (OSError, ValueError, KeyError) as error:
        raise RuntimeError(f"Stopped. Check Spotify and {record} before retrying.") from error
