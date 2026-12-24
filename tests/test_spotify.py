"""Test owner publishing without Spotify access or real credentials."""

import hashlib
import json
import subprocess
from base64 import urlsafe_b64encode
from io import BytesIO
from pathlib import Path
from threading import Thread
from urllib.parse import parse_qs, urlsplit
from urllib.request import urlopen

import pytest

from trad_atlas import spotify

LINK = spotify.MIX + "talisk-echo,elephant-sessions-bloom"


def test_preview() -> None:
    """The installed command previews in order without requesting credentials."""
    result = subprocess.check_output(
        ["trad-atlas", "spotify"], input=LINK + "\n", text=True, timeout=10
    )
    assert result.index("Echo") < result.index("Bloom")
    assert "Preview only" in result


@pytest.mark.parametrize(
    "invalid", ["https://example.org/#mix=talisk-echo", LINK + ",unknown", LINK + ",talisk-echo"]
)
def test_reject_invalid(invalid: str) -> None:
    """Only a known mix on the published atlas may be submitted."""
    with pytest.raises(ValueError):
        spotify._tracks(invalid)


def test_callback() -> None:
    """A wrong state or unrelated path cannot supply a code."""
    assert spotify._callback("/callback?state=wrong&code=test", "ok") is None
    assert spotify._callback("/other?state=ok&code=test", "ok") is None
    assert spotify._callback("/callback?state=ok&error=access_denied", "ok") == ""
    assert spotify._callback("/callback?state=ok&code=test", "ok") == "test"


def test_authorise(monkeypatch: pytest.MonkeyPatch) -> None:
    """Exercise loopback, PKCE binding and minimal scope without contacting Spotify."""
    challenge = ""

    def browser(url: str) -> bool:
        nonlocal challenge
        params = parse_qs(urlsplit(url).query)
        assert params["scope"] == ["playlist-modify-public"]
        assert params["redirect_uri"] == [spotify.CALLBACK]
        challenge = params["code_challenge"][0]

        def callback() -> None:
            with urlopen(
                spotify.CALLBACK + "?code=test&state=" + params["state"][0], timeout=5
            ) as response:
                assert response.status == 200

        Thread(target=callback).start()
        return True

    def exchange(url: str, data: bytes, timeout: int) -> BytesIO:
        assert url == "https://accounts.spotify.com/api/token"
        form = parse_qs(data.decode())
        assert "client_secret" not in form
        proof = hashlib.sha256(form["code_verifier"][0].encode()).digest()
        assert urlsafe_b64encode(proof).decode().rstrip("=") == challenge
        return BytesIO(json.dumps({"access_token": "test"}).encode())

    monkeypatch.setattr(spotify.webbrowser, "open", browser)
    monkeypatch.setattr(spotify, "urlopen", exchange)
    assert spotify._authorise("client") == "test"


def test_publish(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    """One public playlist, ordered batches and no duplicate write on retry."""
    calls = []

    def post(path: str, token: str, body: dict[str, object]) -> dict[str, str]:
        calls.append((path, body))
        return {"id": "a" * 22}

    monkeypatch.setattr(spotify, "_post", post)
    record = tmp_path / "mix.txt"
    uris = [str(i) for i in range(192)]
    assert spotify._publish(uris, "test", record).endswith("a" * 22)
    assert calls[0][0] == "/me/playlists" and calls[0][1]["public"] is True
    assert calls[1][1]["uris"] == uris[:100] and calls[2][1]["uris"] == uris[100:]
    with pytest.raises(FileExistsError):
        spotify._publish(uris, "test", record)
    assert len(calls) == 3


def test_partial(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    """A failed batch leaves the playlist link and no secret in the local record."""

    def post(path: str, token: str, body: dict[str, object]) -> dict[str, str]:
        if path.endswith("/items"):
            raise TimeoutError
        return {"id": "a" * 22}

    monkeypatch.setattr(spotify, "_post", post)
    record = tmp_path / "mix.txt"
    with pytest.raises(TimeoutError):
        spotify._publish(["uri"], "private-token", record)
    assert "https://open.spotify.com/playlist/" in record.read_text()
    assert "Complete." not in record.read_text() and "private-token" not in record.read_text()


def test_cancel(monkeypatch: pytest.MonkeyPatch) -> None:
    """Declining final confirmation cannot create a playlist."""
    replies = iter([LINK, "a" * 32, "no"])
    monkeypatch.setattr("builtins.input", lambda prompt: next(replies))
    monkeypatch.setattr(spotify, "_authorise", lambda client: "test")
    monkeypatch.setattr(spotify, "_publish", lambda *args: pytest.fail("unexpected write"))
    assert "Cancelled" in spotify.spotify(publish=True)
