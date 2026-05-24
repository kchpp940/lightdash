/**
 * Shared preflight check IDs, status types, and remediation templates.
 *
 * These constants are used by:
 *   - backend/preflight (TS runtime checks in API/scheduler/worker)
 *   - scripts/healthcheck.sh (shell pre-start checks)
 *   - vite health plugin (frontend dev-server checks)
 *   - frontend dev health page (displaying results)
 *
 * Every check MUST use one of these IDs so the same check produces the same
 * `id` regardless of which process emitted it.  This allows the frontend to
 * aggregate results from multiple sources and deduplicate by ID.
 */

// ---------------------------------------------------------------------------
// Check status
// ---------------------------------------------------------------------------

export const PREFLIGHT_CHECK_STATUS = {
    PASS: 'pass',
    FAIL: 'fail',
    WARN: 'warn',
} as const;

export type PreflightCheckStatus =
    (typeof PREFLIGHT_CHECK_STATUS)[keyof typeof PREFLIGHT_CHECK_STATUS];

// ---------------------------------------------------------------------------
// Check IDs (stable identifiers)
// ---------------------------------------------------------------------------

export const PREFLIGHT_CHECK_IDS = {
    // --- Toolchain ---
    TOOL_NODE: 'tool.node',
    TOOL_PNPM: 'tool.pnpm',
    TOOL_PYTHON: 'tool.python3',
    TOOL_DOCKER: 'tool.docker',
    TOOL_DOCKER_COMPOSE: 'tool.docker-compose',

    // --- Version pinning ---
    VERSION_NODE: 'version.node',
    VERSION_PNPM: 'version.pnpm',

    // --- Working tree ---
    TREE_NODE_MODULES: 'tree.node_modules',
    TREE_PACKAGES: 'tree.packages',

    // --- Environment files ---
    ENV_FILE_BASE: 'env.file.base',
    ENV_FILE_DEVELOPMENT: 'env.file.development',
    ENV_FILE_LOCAL: 'env.file.local',

    // --- Environment variables ---
    VAR_SECRET: 'config.secret',
    VAR_SITE_URL: 'config.siteUrl',
    VAR_PG_HOST: 'config.pg.host',
    VAR_PG_PORT: 'config.pg.port',
    VAR_PG_USER: 'config.pg.user',
    VAR_PG_PASSWORD: 'config.pg.password',
    VAR_PG_DATABASE: 'config.pg.database',
    VAR_PORTS: 'config.ports',
    VAR_SITE_URL_PORT_MISMATCH: 'config.siteUrl.portMismatch',

    // --- Port availability ---
    PORT_API: 'port.api',
    PORT_SCHEDULER: 'port.scheduler',
    PORT_FE: 'port.fe',
    PORT_DEBUG: 'port.debug',
    PORT_SPOTLIGHT: 'port.spotlight',
    PORT_SDK_TEST: 'port.sdkTest',

    // --- Service reachability ---
    DB_CONNECTION: 'db.connection',
    S3_REACHABLE: 's3.reachable',
    NATS_CONFIG: 'config.nats',
    NATS_CONNECTION: 'nats.connection',
    MAILPIT_REACHABLE: 'mailpit.reachable',
    BROWSER_REACHABLE: 'browser.reachable',

    // --- Liveness / staleness ---
    LIVENESS: 'liveness',

    // --- Docker compose state ---
    DOCKER_INFRA: 'docker.infra',
} as const;

export type PreflightCheckId =
    (typeof PREFLIGHT_CHECK_IDS)[keyof typeof PREFLIGHT_CHECK_IDS];

// ---------------------------------------------------------------------------
// Default labels (display names)
// ---------------------------------------------------------------------------

export const PREFLIGHT_CHECK_LABELS: Record<PreflightCheckId, string> = {
    [PREFLIGHT_CHECK_IDS.TOOL_NODE]: 'Node.js',
    [PREFLIGHT_CHECK_IDS.TOOL_PNPM]: 'pnpm',
    [PREFLIGHT_CHECK_IDS.TOOL_PYTHON]: 'python3',
    [PREFLIGHT_CHECK_IDS.TOOL_DOCKER]: 'Docker',
    [PREFLIGHT_CHECK_IDS.TOOL_DOCKER_COMPOSE]: 'Docker Compose',
    [PREFLIGHT_CHECK_IDS.VERSION_NODE]: 'Node.js version',
    [PREFLIGHT_CHECK_IDS.VERSION_PNPM]: 'pnpm version',
    [PREFLIGHT_CHECK_IDS.TREE_NODE_MODULES]: 'node_modules/',
    [PREFLIGHT_CHECK_IDS.TREE_PACKAGES]: 'Workspace packages',
    [PREFLIGHT_CHECK_IDS.ENV_FILE_BASE]: '.env file',
    [PREFLIGHT_CHECK_IDS.ENV_FILE_DEVELOPMENT]: '.env.development file',
    [PREFLIGHT_CHECK_IDS.ENV_FILE_LOCAL]: '.env.development.local file',
    [PREFLIGHT_CHECK_IDS.VAR_SECRET]: 'LIGHTDASH_SECRET',
    [PREFLIGHT_CHECK_IDS.VAR_SITE_URL]: 'SITE_URL',
    [PREFLIGHT_CHECK_IDS.VAR_PG_HOST]: 'PGHOST',
    [PREFLIGHT_CHECK_IDS.VAR_PG_PORT]: 'PGPORT',
    [PREFLIGHT_CHECK_IDS.VAR_PG_USER]: 'PGUSER',
    [PREFLIGHT_CHECK_IDS.VAR_PG_PASSWORD]: 'PGPASSWORD',
    [PREFLIGHT_CHECK_IDS.VAR_PG_DATABASE]: 'PGDATABASE',
    [PREFLIGHT_CHECK_IDS.VAR_PORTS]: 'Port env vars',
    [PREFLIGHT_CHECK_IDS.VAR_SITE_URL_PORT_MISMATCH]: 'SITE_URL vs FE_PORT',
    [PREFLIGHT_CHECK_IDS.PORT_API]: 'API port',
    [PREFLIGHT_CHECK_IDS.PORT_SCHEDULER]: 'Scheduler port',
    [PREFLIGHT_CHECK_IDS.PORT_FE]: 'Frontend port',
    [PREFLIGHT_CHECK_IDS.PORT_DEBUG]: 'Debug port',
    [PREFLIGHT_CHECK_IDS.PORT_SPOTLIGHT]: 'Spotlight port',
    [PREFLIGHT_CHECK_IDS.PORT_SDK_TEST]: 'SDK test port',
    [PREFLIGHT_CHECK_IDS.DB_CONNECTION]: 'Database connection',
    [PREFLIGHT_CHECK_IDS.S3_REACHABLE]: 'MinIO / S3',
    [PREFLIGHT_CHECK_IDS.NATS_CONFIG]: 'NATS configuration',
    [PREFLIGHT_CHECK_IDS.NATS_CONNECTION]: 'NATS connection',
    [PREFLIGHT_CHECK_IDS.MAILPIT_REACHABLE]: 'Mailpit SMTP',
    [PREFLIGHT_CHECK_IDS.BROWSER_REACHABLE]: 'Headless browser',
    [PREFLIGHT_CHECK_IDS.LIVENESS]: 'Process liveness',
    [PREFLIGHT_CHECK_IDS.DOCKER_INFRA]: 'Docker infra state',
};

// ---------------------------------------------------------------------------
// Default remediation templates (used as fallback when a check doesn't
// provide a process-specific one)
// ---------------------------------------------------------------------------

export const PREFLIGHT_DEFAULT_REMEDIATIONS: Partial<
    Record<PreflightCheckId, string>
> = {
    [PREFLIGHT_CHECK_IDS.TOOL_NODE]:
        'Install Node.js (see .nvmrc). With nvm: nvm install && nvm use',
    [PREFLIGHT_CHECK_IDS.TOOL_PNPM]:
        'Install pnpm: corepack enable && corepack prepare pnpm@10.33.0 --activate',
    [PREFLIGHT_CHECK_IDS.TOOL_PYTHON]:
        'Install python3 via your OS package manager (e.g. brew install python)',
    [PREFLIGHT_CHECK_IDS.TOOL_DOCKER]:
        'Install Docker Desktop (macOS/Windows) or docker engine (Linux)',
    [PREFLIGHT_CHECK_IDS.TOOL_DOCKER_COMPOSE]:
        'Install the Docker Compose v2 plugin (bundled with Docker Desktop)',
    [PREFLIGHT_CHECK_IDS.VERSION_NODE]:
        'Switch Node.js version: nvm install <required> && nvm use <required>',
    [PREFLIGHT_CHECK_IDS.VERSION_PNPM]:
        'Update pnpm: corepack enable && corepack prepare pnpm@10.33.0 --activate',
    [PREFLIGHT_CHECK_IDS.TREE_NODE_MODULES]:
        'Run: pnpm install  (from project root)',
    [PREFLIGHT_CHECK_IDS.TREE_PACKAGES]:
        'Re-clone the repo or restore the missing package directory',
    [PREFLIGHT_CHECK_IDS.ENV_FILE_BASE]:
        'Create the .env file (copy from .env.example or check docs)',
    [PREFLIGHT_CHECK_IDS.ENV_FILE_DEVELOPMENT]:
        'Create .env.development (see docs for the latest template)',
    [PREFLIGHT_CHECK_IDS.ENV_FILE_LOCAL]:
        'Create .env.development.local if you need local overrides',
    [PREFLIGHT_CHECK_IDS.VAR_SECRET]:
        'Set LIGHTDASH_SECRET in your environment (e.g. in .env.development)',
    [PREFLIGHT_CHECK_IDS.VAR_SITE_URL]:
        'Set SITE_URL (e.g. http://localhost:3000) — required for OAuth callbacks',
    [PREFLIGHT_CHECK_IDS.VAR_PG_HOST]:
        'Set PGHOST — Postgres hostname (default: localhost)',
    [PREFLIGHT_CHECK_IDS.VAR_PG_PORT]:
        'Set PGPORT — Postgres port (default: 5432)',
    [PREFLIGHT_CHECK_IDS.VAR_PG_USER]:
        'Set PGUSER — Postgres user (default: postgres)',
    [PREFLIGHT_CHECK_IDS.VAR_PG_PASSWORD]:
        'Set PGPASSWORD — Postgres password (default: password)',
    [PREFLIGHT_CHECK_IDS.VAR_PG_DATABASE]:
        'Set PGDATABASE — Postgres database name (default: postgres)',
    [PREFLIGHT_CHECK_IDS.DB_CONNECTION]:
        'Ensure PostgreSQL is running. With Docker: docker compose -f docker/docker-compose.infra.yml up -d db-dev',
    [PREFLIGHT_CHECK_IDS.S3_REACHABLE]:
        'Start MinIO: docker compose -f docker/docker-compose.infra.yml up -d minio',
    [PREFLIGHT_CHECK_IDS.NATS_CONFIG]:
        'Set NATS_URL=nats://localhost:4222 in your environment',
    [PREFLIGHT_CHECK_IDS.NATS_CONNECTION]:
        'Start NATS: docker compose -f docker/docker-compose.infra.yml up -d nats',
    [PREFLIGHT_CHECK_IDS.MAILPIT_REACHABLE]:
        'Start Mailpit: docker compose -f docker/docker-compose.infra.yml up -d mailpit',
    [PREFLIGHT_CHECK_IDS.BROWSER_REACHABLE]:
        'Start headless browser: docker compose -f docker/docker-compose.infra.yml up -d headless-browser',
    [PREFLIGHT_CHECK_IDS.DOCKER_INFRA]:
        'Start infra: docker compose -f docker/docker-compose.infra.yml up -d',
    [PREFLIGHT_CHECK_IDS.LIVENESS]:
        'Re-run the process to refresh preflight data, or delete .preflight/{source}.json if stale',
};

// ---------------------------------------------------------------------------
// Source process (who emitted the check)
// ---------------------------------------------------------------------------

export const PREFLIGHT_SOURCES = {
    SHELL: 'shell',
    API: 'api',
    SCHEDULER: 'scheduler',
    WORKER: 'worker',
    VITE: 'vite',
} as const;

export type PreflightSource =
    (typeof PREFLIGHT_SOURCES)[keyof typeof PREFLIGHT_SOURCES];

// ---------------------------------------------------------------------------
// TTL (time-to-live) for preflight results on disk
// ---------------------------------------------------------------------------

/** Preflight files older than this (ms) are considered stale. */
export const PREFLIGHT_TTL_MS = 5 * 60 * 1000; // 5 minutes

/** Preflight files older than this (ms) are considered dead (process gone). */
export const PREFLIGHT_STALE_MS = 30 * 60 * 1000; // 30 minutes

// ---------------------------------------------------------------------------
// Unified result shape (shared by shell, TS, and frontend)
// ---------------------------------------------------------------------------

export type PreflightCheckResult = {
    /** Stable check ID from PREFLIGHT_CHECK_IDS */
    id: PreflightCheckId;
    /** Display name (falls back to PREFLIGHT_CHECK_LABELS if omitted) */
    label?: string;
    status: PreflightCheckStatus;
    /** What the check found */
    message: string;
    /** Concrete, one-line fix — present when status !== 'pass' */
    remediation?: string;
    /** Optional duration in ms */
    durationMs?: number;
    /** Which process emitted this result */
    source?: PreflightSource;
};

export type PreflightSummary = {
    processType: PreflightSource;
    port?: number;
    results: PreflightCheckResult[];
    generatedAt: string;
    passCount: number;
    warnCount: number;
    failCount: number;
    /** PID of the process that wrote this file (for liveness check) */
    pid?: number;
    /** Hostname where the process ran */
    hostname?: string;
    /** Whether the liveness check passed (added by reader, not writer) */
    liveness?: PreflightCheckResult;
};
