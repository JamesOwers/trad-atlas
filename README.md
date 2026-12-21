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
