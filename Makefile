# Preparação oficial do projeto (issue #16).
#
# Requer um shell POSIX. No Windows rode make pelo Git Bash ou MSYS2 — o
# "bash" de C:\Windows\System32 é o atalho do WSL e não serve aqui.
SHELL := sh
.DEFAULT_GOAL := help

WEB_DIR := web

# "npm" do PATH é um script com shebang bash e, no Windows, cai no bash do
# WSL; o shim .cmd roda pelo próprio shell.
ifeq ($(OS),Windows_NT)
NPM := npm.cmd
else
NPM := npm
endif

.PHONY: help setup run test

help: ## lista os alvos disponíveis
	@awk 'BEGIN {FS = ":.*## "}; /^[a-zA-Z_-]+:.*## / {printf "  make %-6s %s\n", $$1, $$2}' $(MAKEFILE_LIST)

setup: ## prepara a máquina do zero (pré-requisitos, .env, Postgres, migrations, dependências)
	@set -eu; \
	ok=1; \
	need() { \
		command -v "$$1" >/dev/null 2>&1 || { echo "  falta: $$1 — $$2" >&2; ok=0; }; \
	}; \
	need docker "Docker Desktop com o plugin Compose (https://docs.docker.com/engine/install/)"; \
	need go "Go 1.25+ (https://go.dev/dl/)"; \
	need node "Node.js 22+ (https://nodejs.org)"; \
	need npm "npm (vem com o Node.js)"; \
	docker compose version >/dev/null 2>&1 || { echo "  falta: plugin 'docker compose' — instale o Docker Desktop" >&2; ok=0; }; \
	if command -v go >/dev/null 2>&1; then \
		v=$$(go env GOVERSION | sed 's/^go//'); \
		ma=$${v%%.*}; resto=$${v#*.}; mi=$${resto%%.*}; \
		if [ -z "$$v" ] || [ "$$ma" -lt 1 ] || { [ "$$ma" -eq 1 ] && [ "$$mi" -lt 25 ]; }; then \
			echo "  falta: Go 1.25+ (encontrado $${v:-desconhecido})" >&2; ok=0; \
		fi; \
	fi; \
	[ "$$ok" = 1 ] || { echo "Instale o que falta e rode 'make setup' de novo." >&2; exit 1; }; \
	if [ -f .env ]; then \
		echo "==> .env já existe, mantido como está"; \
		if grep -q 'acelerapages:acelerapages@' .env; then \
			echo "    aviso: seu .env ainda usa a senha padrão antiga (issue #44)."; \
			echo "    Para trocar: 'docker compose down -v', apague o .env e rode 'make setup' de novo."; \
		fi; \
	else \
		tr -d '\r' < .env.example > .env; \
		pw=$$(openssl rand -hex 16 2>/dev/null || head -c 16 /dev/urandom | od -An -tx1 | tr -d ' \n'); \
		tmpenv=$$(mktemp); sed "s/CHANGE_ME_POSTGRES_PASSWORD/$$pw/g" .env > "$$tmpenv"; mv "$$tmpenv" .env; \
		echo "==> .env criado a partir do .env.example (senha do Postgres gerada)"; \
	fi; \
	echo "==> subindo o Postgres e esperando ficar healthy"; \
	docker compose up -d --wait; \
	echo "==> aplicando migrations"; \
	tmp=$$(mktemp); tr -d '\r' < .env > "$$tmp"; set -a; . "$$tmp"; set +a; rm -f "$$tmp"; \
	go run ./cmd/migrate; \
	echo "==> baixando dependências do backend"; \
	go mod download; \
	echo "==> baixando dependências do front"; \
	( cd $(WEB_DIR) && $(NPM) ci ); \
	echo ""; \
	echo "Pronto. Rode 'make run'."

run: ## sobe a API (:8080) e o front (:5173) sobre o ambiente preparado
	@set -eu; \
	[ -f .env ] || { echo "Rode 'make setup' antes de 'make run'." >&2; exit 1; }; \
	tmp=$$(mktemp); tr -d '\r' < .env > "$$tmp"; set -a; . "$$tmp"; set +a; rm -f "$$tmp"; \
	( cd $(WEB_DIR) && $(NPM) run dev ) & web_pid=$$!; \
	go run ./cmd/api & api_pid=$$!; \
	trap 'kill $$web_pid $$api_pid 2>/dev/null || true' EXIT INT TERM; \
	echo "==> API em http://localhost:8080, front em http://localhost:5173 (Ctrl+C para parar)"; \
	wait

test: ## roda a suíte completa (backend + front)
	go test ./...
	( cd $(WEB_DIR) && $(NPM) test )
