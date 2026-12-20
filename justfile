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

test:
    pnpm exec vitest run

docs-build:
    pnpm exec nimpress build

lint:
    pnpm exec nimpress lint

deploy:
    sbump patch --json package.json@.version --push-version --auto
