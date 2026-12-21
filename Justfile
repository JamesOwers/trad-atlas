default:
    @just --list

setup:
    uv sync --locked
    npm ci --prefix web
    uv run --locked trad-atlas generate

generate:
    uv run --locked trad-atlas generate
    npm --prefix web run generate

validate: generate
    uv run --locked trad-atlas validate
    git diff --exit-code -- data/schemas/catalogue.json web/src/generated/catalogue.ts

dev:
    uv run --locked trad-atlas generate
    npm --prefix web run dev

check: validate
    uv run --locked ruff check src tests
    uv run --locked ruff format --check src tests
    uv run --locked ty check
    npm --prefix web run typecheck
    npm --prefix web run lint
    npm --prefix web run format

test:
    uv run --locked trad-atlas generate
    uv run --locked pytest
    npm --prefix web test
    npm --prefix web run browser

build: validate
    npm --prefix web run build
