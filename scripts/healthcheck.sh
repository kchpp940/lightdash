#!/usr/bin/env bash
# ==============================================================================
# Lightdash Local Development Health Check
# ==============================================================================
#
# Pre-flight self-check for every dependency a developer needs before launching
# Lightdash locally. The goal is to fail FAST, BEFORE `pnpm dev` /
# `pnpm pm2:start` actually starts processes that would later surface the same
# problem as a cryptic runtime error in the browser, a SQL query, or a silent
# scheduler failure.
#
# Checks performed (in order, grouped by category).  Every check uses a stable
# `id` shared with the TypeScript PreflightChecker so that shell results and
# in-process results can be aggregated and deduplicated on the frontend dev
# health page.
#
#   1. Toolchain         : node, pnpm, python3, docker, docker compose
#   2. Version pinning   : node matches .nvmrc, pnpm matches packageManager
#   3. Working tree      : node_modules installed, workspace roots exist
#   4. Environment files : .env / .env.development (and .env.development.local)
#   5. Required env vars : PGHOST/PGPORT/PGUSER/PGPASSWORD/PGDATABASE,
#                          LIGHTDASH_SECRET, SITE_URL, PORT, SCHEDULER_PORT
#   6. Port availability : API / scheduler / frontend / debug / spotlight
#   7. Service reachability (via HTTP/TCP):
#        - PostgreSQL   (tcp)
#        - MinIO / S3   (http)
#        - NATS         (tcp)  — note: Lightdash uses NATS for async work;
#                               there is no Redis dependency in this repo.
#        - Mailpit SMTP (tcp)
#        - Headless browser (tcp, optional)
#   8. Container sanity  : `docker compose -f docker/docker-compose.infra.yml`
#                          reports expected services as Up.
#
# Every failure surfaces:
#   - which check failed (stable `id`)
#   - why it failed (`message`)
#   - a concrete, one-line remediation
#
# Usage:
#   ./scripts/healthcheck.sh               # default strict mode (human + JSON sidecar)
#   ./scripts/healthcheck.sh --skip-ports  # skip port availability checks
#   ./scripts/healthcheck.sh --offline     # skip network-dependent checks
#   ./scripts/healthcheck.sh --json        # emit JSON summary to stdout only
#
# The JSON output conforms to PreflightSummary from @lightdash/common, so it
# can be consumed by the frontend /dev/health page alongside results coming
# from the backend /api/v1/health endpoint.
#
# Exit codes:
#   0  all checks passed
#   1  one or more checks failed
#
# Integrates with:
#   pnpm healthcheck        -> this script
#   pnpm dev:healthcheck    -> this script then dev
#   pnpm pm2:start          -> this script then pm2 start (prestart hook)
# ==============================================================================

set -uo pipefail

# Capture PID for liveness checks
SCRIPT_PID=$$

# ------------------------------------------------------------------------------
# Configuration & helpers
# ------------------------------------------------------------------------------

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

SKIP_PORTS=0
OFFLINE=0
JSON_ONLY=0
for arg in "$@"; do
    case "$arg" in
        --skip-ports) SKIP_PORTS=1 ;;
        --offline)    OFFLINE=1 ;;
        --json)       JSON_ONLY=1 ;;
        -h|--help)
            sed -n '2,80p' "$0" | sed 's/^# \{0,1\}//'
            exit 0
            ;;
    esac
done

# ------------------------------------------------------------------------------
# Result collector (in-memory array of JSON objects)
# ------------------------------------------------------------------------------

declare -a JSON_RESULTS=()
PASS_COUNT=0
WARN_COUNT=0
FAIL_COUNT=0

add_result() {
    local status="$1" id="$2" message="$3" remediation="${4:-}"
    local json
    json=$(printf '{"id":"%s","status":"%s","message":"%s","source":"shell"' \
        "$id" "$status" "$(escape_json "$message")")
    if [ -n "$remediation" ]; then
        json+="$(printf ',"remediation":"%s"' "$(escape_json "$remediation")")"
    fi
    json+="}"
    JSON_RESULTS+=("$json")
    case "$status" in
        pass) PASS_COUNT=$((PASS_COUNT + 1)) ;;
        warn) WARN_COUNT=$((WARN_COUNT + 1)) ;;
        fail) FAIL_COUNT=$((FAIL_COUNT + 1)) ;;
    esac
}

escape_json() {
    local s="$1"
    s="${s//\\/\\\\}"
    s="${s//\"/\\\"}"
    s="${s//$'\n'/\\n}"
    s="${s//$'\t'/\\t}"
    printf '%s' "$s"
}

# ------------------------------------------------------------------------------
# ANSI colors (only when stdout is a tty AND not in JSON-only mode)
# ------------------------------------------------------------------------------

if [ -t 1 ] && [ "$JSON_ONLY" -eq 0 ]; then
    C_RED=$'\033[31m'
    C_GREEN=$'\033[32m'
    C_YELLOW=$'\033[33m'
    C_CYAN=$'\033[36m'
    C_BOLD=$'\033[1m'
    C_RESET=$'\033[0m'
else
    C_RED=""; C_GREEN=""; C_YELLOW=""; C_CYAN=""; C_BOLD=""; C_RESET=""
fi

section() {
    if [ "$JSON_ONLY" -eq 0 ]; then
        echo ""
        echo "${C_BOLD}${C_CYAN}━━━ $1 ━━━${C_RESET}"
    fi
}

pass_print() { echo "  ${C_GREEN}✔${C_RESET} $1"; }
warn_print() { echo "  ${C_YELLOW}!${C_RESET} $1"; }
fail_print() { echo "  ${C_RED}✖${C_RESET} $1"; }
remediation_print() { echo "    ${C_YELLOW}↳${C_RESET} $1"; }

# Unified check callers — record JSON result AND print human line
check_pass() { local id="$1" msg="$2"; add_result "pass" "$id" "$msg"; if [ "$JSON_ONLY" -eq 0 ]; then pass_print "$msg"; fi; }
check_warn() { local id="$1" msg="$2" rem="${3:-}"; add_result "warn" "$id" "$msg" "$rem"; if [ "$JSON_ONLY" -eq 0 ]; then warn_print "$msg"; [ -n "$rem" ] && remediation_print "$rem"; fi; }
check_fail() { local id="$1" msg="$2" rem="${3:-}"; add_result "fail" "$id" "$msg" "$rem"; if [ "$JSON_ONLY" -eq 0 ]; then fail_print "$msg"; [ -n "$rem" ] && remediation_print "$rem"; fi; }

has_cmd() { command -v "$1" >/dev/null 2>&1; }

# semver-ish compare: expects x.y.z; returns 0 if $1 >= $2
version_gte() {
    printf '%s\n%s\n' "$2" "$1" | sort -V -C
}

# tcp port open? returns 0 if LISTENING
tcp_listening() {
    local port="$1"
    if has_cmd lsof; then
        lsof -iTCP:"$port" -sTCP:LISTEN -P -n >/dev/null 2>&1
    elif has_cmd ss; then
        ss -ltn "sport = :$port" 2>/dev/null | grep -q ":$port"
    elif has_cmd netstat; then
        netstat -an 2>/dev/null | grep -E "LISTEN" | grep -q ":$port "
    else
        (exec 3<>/dev/tcp/127.0.0.1/"$port") 2>/dev/null && { exec 3>&- 3<&-; return 0; } || return 1
    fi
}

# tcp reachable (connect once, no LISTEN requirement)
tcp_reachable() {
    local host="$1" port="$2"
    (exec 3<>/dev/tcp/"$host"/"$port") 2>/dev/null && { exec 3>&- 3<&-; return 0; } || return 1
}

# ------------------------------------------------------------------------------
# Load environment the same way ecosystem.config.js does
# ------------------------------------------------------------------------------

ENV_DEVELOPMENT="$PROJECT_ROOT/.env.development"
ENV_DEVELOPMENT_LOCAL="$PROJECT_ROOT/.env.development.local"
ENV_BASE="$PROJECT_ROOT/.env"

load_env_file() {
    local f="$1"
    if [ -f "$f" ]; then
        # shellcheck disable=SC1090
        set -a
        # shellcheck source=/dev/null
        . "$f"
        set +a
    fi
}

load_env_file "$ENV_BASE"
load_env_file "$ENV_DEVELOPMENT"
load_env_file "$ENV_DEVELOPMENT_LOCAL"

# ------------------------------------------------------------------------------
# Derived defaults (must match ecosystem.config.js + vite.config.ts)
# ------------------------------------------------------------------------------

API_PORT="${PORT:-8080}"
SCHEDULER_PORT_ENV="${SCHEDULER_PORT:-8081}"
FE_PORT="${FE_PORT:-3000}"
DEBUG_PORT="${DEBUG_PORT:-9229}"
SPOTLIGHT_PORT="${SPOTLIGHT_PORT:-8969}"
SDK_TEST_PORT="${SDK_TEST_PORT:-3030}"

# Database
PGHOST="${PGHOST:-localhost}"
PGPORT="${PGPORT:-5432}"
PGUSER="${PGUSER:-postgres}"
PGPASSWORD="${PGPASSWORD:-}"
PGDATABASE="${PGDATABASE:-postgres}"

# S3 / MinIO
S3_ENDPOINT="${S3_ENDPOINT:-http://localhost:9000}"
MINIO_PORT="$(echo "$S3_ENDPOINT" | sed -E 's#^https?://[^:]+:##; s#/.*##')"
MINIO_PORT="${MINIO_PORT:-9000}"

# NATS
NATS_ENABLED="${NATS_ENABLED:-false}"
NATS_URL="${NATS_URL:-nats://localhost:4222}"
NATS_HOST="$(echo "$NATS_URL" | sed -E 's#^nats://##; s#:.*##')"
NATS_PORT="$(echo "$NATS_URL" | sed -E 's#^nats://[^:]+:##; s#/.*##')"
NATS_PORT="${NATS_PORT:-4222}"

# Headless browser
BROWSER_HOST="${HEADLESS_BROWSER_HOST:-localhost}"
BROWSER_PORT="${HEADLESS_BROWSER_PORT:-3001}"

# Mailpit
MAILPIT_SMTP_PORT="${EMAIL_SMTP_PORT:-1025}"

if [ "$JSON_ONLY" -eq 0 ]; then
    echo "${C_BOLD}Lightdash Local Dev Health Check${C_RESET}"
    echo "  Project root : $PROJECT_ROOT"
    echo "  Instance ID  : ${LD_INSTANCE_ID:-<default>}"
    echo "  API port     : $API_PORT   (frontend proxy target)"
    echo "  FE port      : $FE_PORT"
    echo "  Scheduler    : $SCHEDULER_PORT_ENV"
fi

# ==============================================================================
# 1. Toolchain
# ==============================================================================
section "1. Toolchain"

if has_cmd node; then
    NODE_VERSION="$(node -v | sed 's/^v//')"
    check_pass "tool.node" "node v$NODE_VERSION"
else
    check_fail "tool.node" "node not found in PATH" \
        "Install Node.js 20.19+ (see .nvmrc). With nvm: nvm install && nvm use"
fi

if has_cmd pnpm; then
    PNPM_VERSION="$(CI=1 COREPACK_ENABLE_STRICT=0 COREPACK_ENABLE_AUTO_PIN=0 COREPACK_ROOT=0 pnpm -v </dev/null 2>/dev/null || true)"
    if [ -n "$PNPM_VERSION" ]; then
        check_pass "tool.pnpm" "pnpm $PNPM_VERSION"
    else
        check_warn "tool.pnpm" "pnpm shim present (version check skipped — corepack may prompt in interactive shells)"
    fi
else
    check_fail "tool.pnpm" "pnpm not found in PATH" \
        "Install pnpm: corepack enable && corepack prepare pnpm@10.33.0 --activate"
fi

if has_cmd python3; then
    check_pass "tool.python3" "python3 $(python3 --version 2>&1 | awk '{print $2}')"
else
    check_fail "tool.python3" "python3 not found in PATH" \
        "Install python3 via your OS package manager (e.g. brew install python)"
fi

if has_cmd docker; then
    DOCKER_VERSION="$(docker --version 2>/dev/null | awk '{print $3}' | tr -d ',')"
    check_pass "tool.docker" "docker $DOCKER_VERSION"
else
    check_fail "tool.docker" "docker not found in PATH" \
        "Install Docker Desktop (macOS/Windows) or docker engine (Linux)"
fi

if docker compose version >/dev/null 2>&1; then
    DC_VERSION="$(docker compose version 2>/dev/null | awk '{print $4}')"
    check_pass "tool.docker-compose" "docker compose $DC_VERSION"
else
    check_fail "tool.docker-compose" "'docker compose' plugin not available" \
        "Install the Docker Compose v2 plugin (bundled with Docker Desktop)"
fi

# ==============================================================================
# 2. Version pinning
# ==============================================================================
section "2. Version pinning"

NVMRC="$PROJECT_ROOT/.nvmrc"
if [ -f "$NVMRC" ] && has_cmd node; then
    NVMRC_VER="$(cat "$NVMRC" | tr -d '[:space:]')"
    NODE_MAJOR_MINOR="$(node -v | sed -E 's/^v([0-9]+\.[0-9]+).*/\1/')"
    if [ "$NODE_MAJOR_MINOR" = "$NVMRC_VER" ] || version_gte "$NODE_MAJOR_MINOR" "$NVMRC_VER"; then
        check_pass "version.node" "node $NODE_MAJOR_MINOR matches .nvmrc ($NVMRC_VER)"
    else
        check_fail "version.node" "node $NODE_MAJOR_MINOR does not match .nvmrc ($NVMRC_VER)" \
            "Switch with: nvm install $NVMRC_VER && nvm use $NVMRC_VER"
    fi
fi

if has_cmd pnpm && [ -f "$PROJECT_ROOT/package.json" ]; then
    PKGMGR="$(grep -E '"packageManager"' "$PROJECT_ROOT/package.json" | head -1 | sed -E 's/.*"pnpm@([0-9.]+).*/\1/')"
    if [ -n "$PKGMGR" ] && [ -n "${PNPM_VERSION:-}" ] && [ "$PNPM_VERSION" != "$PKGMGR" ]; then
        check_warn "version.pnpm" "pnpm $PNPM_VERSION differs from packageManager (pnpm@$PKGMGR)" \
            "corepack enable && corepack prepare pnpm@$PKGMGR --activate"
    elif [ -n "${PNPM_VERSION:-}" ]; then
        check_pass "version.pnpm" "pnpm $PNPM_VERSION matches packageManager"
    fi
fi

# ==============================================================================
# 3. Working tree
# ==============================================================================
section "3. Working tree"

if [ -d "$PROJECT_ROOT/node_modules" ]; then
    check_pass "tree.node_modules" "node_modules/ present"
else
    check_fail "tree.node_modules" "node_modules/ missing" \
        "Run: pnpm install  (from $PROJECT_ROOT)"
fi

for ws in common backend frontend warehouses formula; do
    if [ -d "$PROJECT_ROOT/packages/$ws" ]; then
        check_pass "tree.packages" "packages/$ws/ present"
    else
        check_fail "tree.packages" "packages/$ws/ missing — workspace may be incomplete" \
            "Re-clone the repo or restore the missing package directory"
    fi
done

# ==============================================================================
# 4. Environment files
# ==============================================================================
section "4. Environment files"

for f in "$ENV_BASE" "$ENV_DEVELOPMENT"; do
    bname="$(basename "$f")"
    if [ -f "$f" ]; then
        if [ "$bname" = ".env" ]; then
            check_pass "env.file.base" "$bname present"
        else
            check_pass "env.file.development" "$bname present"
        fi
    else
        if [ "$bname" = ".env" ]; then
            check_fail "env.file.base" "$bname missing" \
                "Copy from the template: cp .env.example $bname"
        else
            check_fail "env.file.development" "$bname missing" \
                "Copy from the template: cp .env.development.example $bname  (or check docs for the latest .env template)"
        fi
    fi
done

if [ -f "$ENV_DEVELOPMENT_LOCAL" ]; then
    check_pass "env.file.local" ".env.development.local present (local overrides)"
else
    check_warn "env.file.local" ".env.development.local missing — using defaults only" \
        "Create it if you need to override PORT / FE_PORT / secrets locally"
fi

# ==============================================================================
# 5. Required env vars
# ==============================================================================
section "5. Required env vars"

check_var() {
    local id="$1" name="$2" value="$3" hint="$4"
    if [ -z "${value:-}" ]; then
        check_fail "$id" "$name is unset or empty" "$hint"
    else
        local shown="${value:0:6}…"
        check_pass "$id" "$name is set ($shown)"
    fi
}

check_var "config.secret" "LIGHTDASH_SECRET" "${LIGHTDASH_SECRET:-}" \
    "Set LIGHTDASH_SECRET in .env.development — used to sign session tokens"
check_var "config.siteUrl" "SITE_URL" "${SITE_URL:-}" \
    "Set SITE_URL (e.g. http://localhost:3000) — required for OAuth callbacks and scheduled deliveries"
check_var "config.pg.host" "PGHOST" "${PGHOST:-}" \
    "Set PGHOST — Postgres hostname (default: localhost)"
check_var "config.pg.port" "PGPORT" "${PGPORT:-}" \
    "Set PGPORT — Postgres port (default: 5432)"
check_var "config.pg.user" "PGUSER" "${PGUSER:-}" \
    "Set PGUSER — Postgres user (default: postgres)"
check_var "config.pg.password" "PGPASSWORD" "${PGPASSWORD:-}" \
    "Set PGPASSWORD — Postgres password (default: password)"
check_var "config.pg.database" "PGDATABASE" "${PGDATABASE:-}" \
    "Set PGDATABASE — Postgres database name (default: postgres)"

# Validate PORTs are integers
for var in PORT SCHEDULER_PORT FE_PORT DEBUG_PORT SPOTLIGHT_PORT SDK_TEST_PORT PGPORT; do
    val="${!var:-}"
    if [ -n "$val" ] && ! [[ "$val" =~ ^[0-9]+$ ]]; then
        check_fail "config.ports" "$var=$val is not an integer port number" \
            "Set it to a numeric port, e.g. $var=8080"
    fi
done

# Cross-validate FE_PORT vs SITE_URL
if [ -n "${SITE_URL:-}" ] && [ -n "${FE_PORT:-}" ]; then
    SITE_PORT="$(echo "$SITE_URL" | sed -E 's#^https?://[^:]+:?##; s#/.*##')"
    if [ -n "$SITE_PORT" ] && [ "$SITE_PORT" != "$FE_PORT" ]; then
        check_warn "config.siteUrl.portMismatch" \
            "SITE_URL port ($SITE_PORT) differs from FE_PORT ($FE_PORT)" \
            "OAuth callbacks / email links will go to $SITE_URL while Vite listens on :$FE_PORT"
    fi
fi

# ==============================================================================
# 6. Port availability (only when --skip-ports is not set)
# ==============================================================================
if [ "$SKIP_PORTS" -eq 0 ]; then
    section "6. Port availability (for Lightdash processes)"
    for port_pair in "port.api:API:$API_PORT" "port.scheduler:SCHEDULER:$SCHEDULER_PORT_ENV" \
                     "port.fe:FE:$FE_PORT" "port.debug:DEBUG:$DEBUG_PORT" \
                     "port.spotlight:SPOTLIGHT:$SPOTLIGHT_PORT" "port.sdkTest:SDK_TEST:$SDK_TEST_PORT"; do
        IFS=':' read -r cid name port <<< "$port_pair"
        if tcp_listening "$port"; then
            owner="$(lsof -tiTCP:"$port" -sTCP:LISTEN -P -n 2>/dev/null | head -1 || echo unknown)"
            check_fail "$cid" "$name port $port is already in use (pid $owner)" \
                "Kill the process, or override via env: PORT for API, SCHEDULER_PORT for scheduler, FE_PORT for frontend, etc."
        else
            check_pass "$cid" "$name port $port is free"
        fi
    done
else
    section "6. Port availability (SKIPPED)"
fi

# ==============================================================================
# 7. Service reachability
# ==============================================================================
if [ "$OFFLINE" -eq 0 ]; then
    section "7. Service reachability"

    # Postgres
    if tcp_reachable "$PGHOST" "$PGPORT"; then
        check_pass "db.connection" "PostgreSQL reachable at $PGHOST:$PGPORT"
    else
        check_fail "db.connection" "PostgreSQL unreachable at $PGHOST:$PGPORT" \
            "Ensure PostgreSQL is running. With Docker: docker compose -f docker/docker-compose.infra.yml up -d db-dev"
    fi

    # MinIO / S3
    MINIO_HOST="$(echo "$S3_ENDPOINT" | sed -E 's#^https?://##; s#:.*##')"
    if tcp_reachable "$MINIO_HOST" "$MINIO_PORT"; then
        check_pass "s3.reachable" "MinIO reachable at $S3_ENDPOINT"
    else
        check_fail "s3.reachable" "MinIO unreachable at $S3_ENDPOINT" \
            "Start MinIO: docker compose -f docker/docker-compose.infra.yml up -d minio"
    fi

    # NATS (only if enabled)
    if [ "${NATS_ENABLED:-false}" = "true" ]; then
        check_pass "config.nats" "NATS_ENABLED=true, NATS_URL=$NATS_URL"
        if tcp_reachable "$NATS_HOST" "$NATS_PORT"; then
            check_pass "nats.connection" "NATS reachable at $NATS_URL"
        else
            check_fail "nats.connection" "NATS_ENABLED=true but NATS unreachable at $NATS_URL" \
                "Start NATS: docker compose -f docker/docker-compose.infra.yml up -d nats"
        fi
    else
        check_warn "config.nats" "NATS_ENABLED is false — async query worker (nats-worker) disabled" \
            "Enable with NATS_ENABLED=true and NATS_URL=nats://localhost:4222 when you need async queries"
    fi

    # Mailpit SMTP
    if tcp_reachable "localhost" "$MAILPIT_SMTP_PORT"; then
        check_pass "mailpit.reachable" "Mailpit SMTP reachable at localhost:$MAILPIT_SMTP_PORT"
    else
        check_warn "mailpit.reachable" "Mailpit SMTP unreachable at localhost:$MAILPIT_SMTP_PORT" \
            "Scheduled email deliveries will fail. Start it: docker compose -f docker/docker-compose.infra.yml up -d mailpit"
    fi

    # Headless browser (optional)
    if tcp_reachable "$BROWSER_HOST" "$BROWSER_PORT"; then
        check_pass "browser.reachable" "Headless browser reachable at $BROWSER_HOST:$BROWSER_PORT"
    else
        check_warn "browser.reachable" "Headless browser unreachable at $BROWSER_HOST:$BROWSER_PORT" \
            "Dashboard exports / scheduled PDF deliveries will fail. Start it: docker compose -f docker/docker-compose.infra.yml up -d headless-browser"
    fi
else
    section "7. Service reachability (SKIPPED — offline mode)"
fi

# ==============================================================================
# 8. Docker compose service sanity
# ==============================================================================
if [ "$OFFLINE" -eq 0 ] && has_cmd docker; then
    section "8. Docker compose service sanity"
    INFRA_FILE="$PROJECT_ROOT/docker/docker-compose.infra.yml"
    if [ -f "$INFRA_FILE" ]; then
        if docker compose -f "$INFRA_FILE" ps --status running >/dev/null 2>&1; then
            UP_LIST="$(docker compose -f "$INFRA_FILE" ps --status running --format '{{.Name}}' 2>/dev/null | tr '\n' ' ')"
            DOWN_LIST="$(docker compose -f "$INFRA_FILE" ps --format '{{.Name}} {{.State}}' 2>/dev/null | awk '$2 !~ /Up|running/ {print $1}' | tr '\n' ' ')"
            if [ -n "$UP_LIST" ]; then
                check_pass "docker.infra" "Infra running: $UP_LIST"
            fi
            if [ -n "$DOWN_LIST" ]; then
                check_fail "docker.infra" "Infra services not Up: $DOWN_LIST" \
                    "Start them: docker compose -f docker/docker-compose.infra.yml up -d"
            fi
        else
            check_warn "docker.infra" "Could not query docker compose state (daemon down?)"
        fi
    else
        check_warn "docker.infra" "$INFRA_FILE not found — skipping infra state check"
    fi
fi

# ==============================================================================
# Output
# ==============================================================================

PREFLIGHT_DIR="$PROJECT_ROOT/.preflight"

generate_json() {
    printf '{'
    printf '"processType":"shell",'
    printf '"generatedAt":"%s",' "$(date -u +%Y-%m-%dT%H:%M:%SZ)"
    printf '"passCount":%d,' "$PASS_COUNT"
    printf '"warnCount":%d,' "$WARN_COUNT"
    printf '"failCount":%d,' "$FAIL_COUNT"
    printf '"pid":%d,' "$SCRIPT_PID"
    printf '"hostname":"%s",' "$(hostname 2>/dev/null || echo unknown)"
    printf '"results":['
    local first=1
    for r in "${JSON_RESULTS[@]}"; do
        if [ $first -eq 0 ]; then printf ','; fi
        printf '%s' "$r"
        first=0
    done
    printf ']}'
}

# Always write to .preflight/shell.json for the backend /api/v1/preflight endpoint
mkdir -p "$PREFLIGHT_DIR"
{
    printf '%s\n' "$(generate_json)"
} > "$PREFLIGHT_DIR/shell.json" 2>/dev/null || true

if [ "$JSON_ONLY" -eq 1 ]; then
    generate_json
else
    echo ""
    echo "${C_BOLD}━━━ Summary ━━━${C_RESET}"
    echo "  Passed   : $PASS_COUNT"
    echo "  Warnings : $WARN_COUNT"
    echo "  Failures : $FAIL_COUNT"
    echo "  Results  : written to .preflight/shell.json"
fi

# ==============================================================================
# Exit
# ==============================================================================
if [ "$FAIL_COUNT" -gt 0 ]; then
    if [ "$JSON_ONLY" -eq 0 ]; then
        echo ""
        echo "${C_RED}${C_BOLD}✖ $FAIL_COUNT check(s) failed — aborting.${C_RESET}"
        echo "  Resolve the issues above, then re-run:  pnpm healthcheck"
    fi
    exit 1
fi

if [ "$JSON_ONLY" -eq 0 ]; then
    echo ""
    echo "${C_GREEN}${C_BOLD}✔ All checks passed.${C_RESET}  You can safely start with:"
    echo "    pnpm dev            # parallel dev servers (common, warehouses, backend, frontend)"
    echo "    pnpm pm2:start       # PM2-managed full stack (api + scheduler + frontend + watchers)"
    echo "    pnpm backend-start   # backend only"
fi
exit 0
