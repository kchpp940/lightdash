export {
    PreflightChecker,
    type PreflightCheckerOptions,
    type PreflightProcessType,
} from './PreflightChecker';
export {
    PreflightCheckError,
    type PreflightCheckResult,
    type PreflightCheckStatus,
    type PreflightSummary,
} from './types';

import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import {
    PREFLIGHT_CHECK_IDS,
    PREFLIGHT_CHECK_LABELS,
    PREFLIGHT_DEFAULT_REMEDIATIONS,
    PREFLIGHT_TTL_MS,
    PREFLIGHT_STALE_MS,
    type PreflightCheckResult as CommonCheckResult,
    type PreflightSummary as CommonSummary,
    type PreflightSource,
} from '@lightdash/common';

// Re-export CommonSummary as PreflightSummary for backwards compatibility
export type PreflightSummary = CommonSummary;

/**
 * The `.preflight/` directory lives at the monorepo project root (two levels
 * above `packages/backend/src/preflight/`).  It's shared by healthcheck.sh,
 * the API process, the scheduler process, and the worker process so that the
 * frontend /dev/health page can read all results from a single aggregated
 * endpoint.
 */
function getPreflightDir(): string {
    return path.resolve(__dirname, '../../../../.preflight');
}

function ensureDir(dir: string): void {
    if (!fs.existsSync(dir)) {
        try {
            fs.mkdirSync(dir, { recursive: true });
        } catch {
            // swallow — disk may be read-only in some environments
        }
    }
}

// ---------------------------------------------------------------------------
// Module-level in-memory registry (kept for HealthService /api/v1/health)
// ---------------------------------------------------------------------------

let latestSummary: PreflightSummary | null = null;

export function getLatestPreflightSummary(): PreflightSummary | null {
    return latestSummary;
}

export function setLatestPreflightSummary(summary: PreflightSummary): void {
    latestSummary = summary;
}

// ---------------------------------------------------------------------------
// PID liveness check
// ---------------------------------------------------------------------------

/**
 * Check if a PID is still alive on the same host.
 * Uses `process.kill(pid, 0)` which sends signal 0 (no-op) and returns true
 * if the process exists, false otherwise.
 */
function isPidAlive(pid: number, hostname?: string): boolean {
    // If hostname is set and differs from current host, we can't check remotely
    if (hostname && hostname !== os.hostname()) {
        // For remote hosts we can't check — assume alive if file is fresh
        return true;
    }
    try {
        process.kill(pid, 0);
        return true;
    } catch {
        return false;
    }
}

function makeLivenessResult(
    status: 'pass' | 'fail' | 'warn',
    message: string,
    remediation?: string,
): CommonCheckResult {
    return {
        id: PREFLIGHT_CHECK_IDS.LIVENESS,
        label: PREFLIGHT_CHECK_LABELS[PREFLIGHT_CHECK_IDS.LIVENESS],
        status,
        message,
        remediation,
        source: 'api', // liveness is always checked by the API reader
    };
}

// ---------------------------------------------------------------------------
// Disk persistence
// ---------------------------------------------------------------------------

/**
 * Write a preflight summary to `.preflight/{source}.json`.
 * The file is JSON with a trailing newline so it's `cat`-friendly.
 * Includes `pid` and `hostname` for liveness checking.
 */
export function writePreflightToDisk(summary: PreflightSummary): void {
    const dir = getPreflightDir();
    ensureDir(dir);

    const enriched: PreflightSummary = {
        ...summary,
        pid: process.pid,
        hostname: os.hostname(),
    };

    const file = path.join(dir, `${summary.processType}.json`);
    try {
        fs.writeFileSync(file, JSON.stringify(enriched, null, 2) + '\n', 'utf-8');
    } catch {
        // swallow — disk write failure should not break the process
    }
}

/**
 * Read all `.preflight/*.json` files and return an array of summaries.
 *
 * For each file:
 *   - Check mtime vs PREFLIGHT_TTL_MS — if older, mark as `warn` stale
 *   - Check mtime vs PREFLIGHT_STALE_MS — if older, mark as `fail` stale
 *   - Check PID liveness (if pid is present and host matches) — if dead, mark as `fail`
 *   - Stale/dead summaries have their original results preserved but with
 *     a `liveness` field added so the frontend can show why it's stale
 *
 * Missing directory or malformed files are silently skipped.
 */
export function readAllPreflightsFromDisk(): PreflightSummary[] {
    const dir = getPreflightDir();
    if (!fs.existsSync(dir)) return [];

    const now = Date.now();
    const results: PreflightSummary[] = [];

    try {
        const entries = fs.readdirSync(dir);
        for (const entry of entries) {
            if (!entry.endsWith('.json')) continue;
            const file = path.join(dir, entry);

            try {
                const stat = fs.statSync(file);
                const raw = fs.readFileSync(file, 'utf-8');
                const parsed = JSON.parse(raw) as PreflightSummary;
                if (!parsed || !parsed.processType || !Array.isArray(parsed.results)) {
                    continue;
                }

                const ageMs = now - stat.mtime.getTime();
                const ageMinutes = Math.round(ageMs / 60000);

                // --- Liveness checks ---
                let livenessResult: CommonCheckResult | undefined;

                // Check if the PID is still alive
                if (parsed.pid) {
                    const alive = isPidAlive(parsed.pid, parsed.hostname);
                    if (!alive) {
                        livenessResult = makeLivenessResult(
                            'fail',
                            `Process ${parsed.processType} (pid ${parsed.pid}) is no longer running — preflight results may be stale`,
                            `Restart the ${parsed.processType} process or delete .preflight/${parsed.processType}.json if it's no longer needed`,
                        );
                    }
                }

                // Check staleness (only if PID is alive or not recorded)
                if (!livenessResult || livenessResult.status !== 'fail') {
                    if (ageMs > PREFLIGHT_STALE_MS) {
                        livenessResult = makeLivenessResult(
                            'fail',
                            `Preflight data for ${parsed.processType} is ${ageMinutes} minutes old (stale)`,
                            PREFLIGHT_DEFAULT_REMEDIATIONS[PREFLIGHT_CHECK_IDS.LIVENESS],
                        );
                    } else if (ageMs > PREFLIGHT_TTL_MS) {
                        livenessResult = makeLivenessResult(
                            'warn',
                            `Preflight data for ${parsed.processType} is ${ageMinutes} minutes old (consider refreshing)`,
                            PREFLIGHT_DEFAULT_REMEDIATIONS[PREFLIGHT_CHECK_IDS.LIVENESS],
                        );
                    } else {
                        livenessResult = makeLivenessResult(
                            'pass',
                            `Preflight data for ${parsed.processType} is fresh (${ageMinutes < 1 ? '<1' : ageMinutes} min old)`,
                        );
                    }
                }

                parsed.liveness = livenessResult;
                results.push(parsed);
            } catch {
                // skip malformed files
            }
        }
    } catch {
        // swallow
    }

    return results;
}

/**
 * Read a single preflight summary from `.preflight/{source}.json`.
 * Returns `null` if the file doesn't exist or is malformed.
 * Does NOT perform liveness checks (use `readAllPreflightsFromDisk` for that).
 */
export function readPreflightFromDisk(
    source: PreflightSource,
): PreflightSummary | null {
    const file = path.join(getPreflightDir(), `${source}.json`);
    if (!fs.existsSync(file)) return null;
    try {
        const raw = fs.readFileSync(file, 'utf-8');
        return JSON.parse(raw) as PreflightSummary;
    } catch {
        return null;
    }
}

// ---------------------------------------------------------------------------
// runPreflight (with disk persistence)
// ---------------------------------------------------------------------------

export async function runPreflight(
    options: PreflightCheckerOptions,
): Promise<PreflightSummary> {
    const checker = new PreflightChecker(options);
    const summary = await checker.runAll();
    setLatestPreflightSummary(summary);
    writePreflightToDisk(summary);
    checker.throwIfCriticalFailures(summary);
    return summary;
}
