# Trad Atlas

[Explore the maps](https://jamesowers.github.io/trad-atlas/) · [Sources](https://jamesowers.github.io/trad-atlas/about.html) · [Development standards](docs/development.md) · [Maintenance](docs/maintaining.md) · [Architecture and deployment](docs/operations.md)

Use Git, uv, Node 24 with npm and Chrome on macOS or Linux. The project pins Python in .python-version and installs Just through uv. Set CHROMIUM_PATH to use a local Chromium executable instead of Chrome.

```sh
uv run --locked just setup
uv run --locked pre-commit install
uv run --locked just dev
```

Open [the local site](http://localhost:5173/trad-atlas/). After changing canonical data restart the dev command or run `uv run --locked trad-atlas generate`.

```sh
uv run --locked just validate
uv run --locked just check
uv run --locked just test
uv run --locked just build
uv run --locked pre-commit run --all-files
```

Use `uv run --locked trad-atlas --help` for maintenance commands. Public records live in data/. Commit schema and generated type changes with the Python models. Only web/dist goes to Pages. Use a separate PR for each change and wait for review.

[Publish a reviewed mix from your own Spotify account](docs/spotify.md) using a local command.

## Licence and reuse

Trad Atlas is source-available. The [software licence](LICENSES/PolyForm-Noncommercial-1.0.0.txt) is PolyForm Noncommercial 1.0.0. [CC BY-NC-SA 4.0](LICENSES/CC-BY-NC-SA-4.0.txt) covers original writing, documentation and protected catalogue material. Credit [Trad Atlas by James Owers-Bardsley](https://jamesowers.github.io/trad-atlas/).

Bands, independent musicians and folk festivals can use excerpts and static images to promote their own work, including ticketed events. Read the [community permission and attribution instructions](LICENSES/Trad-Atlas.txt) and [third-party notices](LICENSES/Third-party.txt). For other commercial uses outside these grants, [request permission publicly](https://github.com/JamesOwers/trad-atlas/issues/new?title=Commercial%20use%20request) without disclosing private details.

See [contribution terms](docs/development.md#contributing-material) before submitting work.
