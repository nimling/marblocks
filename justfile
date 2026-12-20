set dotenv-load

default:
    @just --list

install:
    pnpm install
    go install github.com/nimling/sbump/cmd@latest
    mv "$(go env GOPATH)/bin/cmd" "$(go env GOPATH)/bin/sbump"

dev:
    pnpm exec nimpress dev

build:
    pnpm run build:lib
    pnpm run build:core
    pnpm run build:svelte
    pnpm run build:react
    pnpm run build:element
    pnpm run build:collab
    pnpm run build:plugins
    pnpm run build:formats
    pnpm run build:reader
    pnpm run build:reader:svelte
    pnpm run build:reader:react
    pnpm run build:reader:element

test:
    pnpm exec vitest run
    bash scripts/check-pack.sh

docs-build:
    pnpm exec nimpress build

lint:
    pnpm exec nimpress lint

deploy:
    sbump patch --json package.json@.version --push-version --auto
