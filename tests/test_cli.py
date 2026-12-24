"""Exercise the installed command and its Python interface."""

import csv
import subprocess

import pytest

from trad_atlas.cli import coverage, validate


@pytest.mark.parametrize(
    "command, descriptions",
    [
        ("validate", ["Stable ID"]),
        ("refresh gigs", ["Destination JSON", "Fetch and check feeds"]),
        ("analytics export", ["First UTC day", "Last UTC day"]),
        ("report listening", ["listening picks"]),
        ("report coverage", ["TSV"]),
        ("report missing-sources", ["research gaps"]),
    ],
)
def test_help(command: str, descriptions: list[str]) -> None:
    """Ensure installed help describes arguments without running output handlers."""
    result = subprocess.run(
        ["trad-atlas", *command.split(), "--help"],
        capture_output=True,
        text=True,
        check=True,
        timeout=10,
        stdin=subprocess.DEVNULL,
    )
    assert all(description in result.stdout for description in descriptions)
    assert "day,type,path" not in result.stdout
    assert "id\tpeople" not in result.stdout


def test_coverage(capsys: pytest.CaptureFixture[str]) -> None:
    """Preserve missing counts in Python and only render question marks in the TSV."""
    rows = coverage()
    assert not capsys.readouterr().out
    assert any(row[-1] is None for row in rows)
    output = subprocess.check_output(["trad-atlas", "report", "coverage"], text=True)
    header, *values = csv.reader(output.splitlines(), delimiter="\t")
    assert header == ["id", "people", "listings", "songkick", "bandsintown"]
    assert values == [["?" if v is None else str(v) for v in row] for row in rows]


def test_validation() -> None:
    """Ensure an unknown ID fails and a valid ID returns a usable summary."""
    with pytest.raises(ValueError, match="Unknown mapped act"):
        validate(act="no-such-act")
    summary = validate(act="8564714-talisk")
    assert "credit rows" in summary
    result = subprocess.check_output(
        ["trad-atlas", "validate", "--act", "8564714-talisk"], text=True
    )
    assert " ".join(result.split()) == summary


def test_listening_report() -> None:
    """Show incomplete profiles without treating off-map acts as missing."""
    output = subprocess.check_output(["trad-atlas", "report", "listening"], text=True)
    assert "recordings" in output and "on Spotify" in output
    assert "related-vulfpeck" not in output
    assert "8564714-talisk" not in output
