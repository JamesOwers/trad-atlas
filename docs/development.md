# Development standards

Start with the [setup commands](../README.md). Work from the repository root. Read the issue and its acceptance criteria, check for an existing branch and continue its PR. Reproduce a reported defect before changing code. Keep each change focused and record open design decisions in the issue.

## Designing a command

Trad Atlas is an installable Python project. The [project metadata](../pyproject.toml) declares Cyclopts as a runtime dependency and exposes the app directly through the console entry point. Use the installed command after `uv sync --locked`. For example, inspect a command and check an act with these calls.

```sh
uv run --locked trad-atlas --help
uv run --locked trad-atlas validate --help
uv run --locked trad-atlas validate --act 8564714-talisk
```

- Decorate the typed operation directly with `@app.command` or the corresponding group decorator. Register sub-apps once. Keep the function callable from Python. Avoid standalone scripts, forwarding wrappers, variadic argument lists and manual parsing.
- Choose descriptive verbs for new commands. Preserve published command paths. Cyclopts derives kebab-case commands and flags from Python names. Use a bare `*` to make subsequent parameters keyword-only, as in [validate](../src/trad_atlas/cli.py). Use `/` for positional-only arguments and typed lists for repeated values. Give an optional value a default of `None` when absence has meaning.
- Start the Google-style docstring with the action. Describe every parameter under `Args:` using its Python name, units, expected format and relevant interactions. Document return values and meaningful exceptions. Inspect the generated help. Keep examples executable and point readers to help for the full reference.
- Plain type hints suffice for ordinary options. Reserve `Annotated` with Cyclopts metadata for a requirement the name and type cannot express, such as a short alias. Pydantic constraints in [models.py](../src/trad_atlas/models.py) enforce data rules and feed schema generation.
- Return useful values and raise exceptions on failure. Use Cyclopts result actions for presentation. CSV and TSV require plain writers so terminal wrapping and markup cannot change fields. Handle the empty result from help without emitting a header. Keep diagnostics on stderr. Credentials belong in a private prompt and must never enter arguments, logs, fixtures or public assets.

## Writing and testing code

Follow the [Google Python](https://google.github.io/styleguide/pyguide.html) and [shell](https://google.github.io/styleguide/shellguide.html) guides. Type arguments and returns, prefer precise types to Any and keep TypeScript strict. Document public interfaces. Explain the reason for a constraint in comments when the code cannot convey it.

Keep defaults and configuration in one place. Pass inputs explicitly. Prefer a maintained parser for structured formats. Let downstream validation catch invalid input unless an earlier check prevents expensive work or explains a failure better. Keep cross-record invariants in the catalogue model. Remove redundant wrappers and unused features before review.

Use small, deterministic doctests for examples that need no network, credentials or writes. In pytest explain the regression each test guards against. Test ordinary functions directly, then exercise the installed entry point for help, parsing, output formats and exit status. Test private and network operations with fixtures. Keep documentation examples safe to copy and describe side effects before commands that write data.

## Switching views

The tabs follow a chosen act, including one opened by a shared link. An example on a fresh page leaves the tabs neutral. A dash marks the current view.

| From | Sound map | Geographic map | Musician network | Shared stages | Find festivals |
| --- | --- | --- | --- | --- | --- |
| Sound map | — | Fit act | Act | Act | Comparison |
| Geographic map | Act | — | Act | Selected festival or act | Comparison and selected festival |
| Musician network | Selected act | Fit selected act | — | Selected act | Comparison |
| Shared stages | Selected act | Festival or act | Selected act | — | Comparison and selected festival |
| Find festivals | Single act | Festival or matches | Single act | Festival or single favourite | — |

- Act links use catalogue IDs. Unsupported destinations open without a selection. A musician alone, multiple favourites or multiple map filters do not imply one act. The networks use the selected card even when the graph stays anchored elsewhere.
- Carry the full validated favourites list in links across views. Find festivals uses that list first and starts with the chosen eligible act only if the list is empty. An explicit profile action can add the act. Festival cards open the named edition or previous location with the list intact.
- Profile links target their named act, musician, festival or event even on an example page. Standalone guide examples and mix links remain independent.
- Only the two maps share the multi-region origin filter. Omit it if it hides the chosen act. Dates, viewport, location, search text and network controls stay local. Back uses the source page’s own URL. Build fresh destination URLs instead of copying query strings.

## Automation and review

Keep Python tools in the locked development group. Run the local system hooks and the [full checks](operations.md#direct-commands) before review. Ruff checks annotations and Google docstrings. The type checker, generated contract checks and browser regressions cover different failure modes.

Pin external actions to a reviewed commit with the release tag alongside. Share repeated setup in a local composite action, use explicit Bash, restrict permissions and bound network retries. Cancel superseded PR checks without cancelling independent releases. Exercise changed workflows on the branch and check the actual job results. Keep production publishing out of PR runs.

Include the reason for the change, checks performed, limitations and issue link in the PR. Update this guide when conventions change. Keep the [deployment procedure](operations.md#pages-cutover-and-rollback) separate from routine review.

## Contributing material

By submitting a contribution you agree to make your original work available under the [applicable project terms](../LICENSE), including the [community promotion permission](../LICENSES/Trad-Atlas.txt) for covered content. You retain your rights. Only contribute material you have authority to share. Identify any third-party material and its terms in the PR. Link to supporting sources and write original summaries.

Keep external licence texts separate from project permissions. When changing bundled dependencies, check the upstream notices against [Third-party.txt](../LICENSES/Third-party.txt). Vite publishes the contents of LICENSES at the site root. Keep that directory limited to public licence files. A separate commercial agreement may need consent from other rights holders.
