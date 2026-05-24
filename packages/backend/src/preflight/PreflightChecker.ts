import {
    PREFLIGHT_CHECK_IDS,
    PREFLIGHT_CHECK_LABELS,
    PREFLIGHT_DEFAULT_REMEDIATIONS,
    type PreflightCheckResult,
    type PreflightSummary,
} from '@lightdash/common';
import { LightdashConfig } from '../config/parseConfig';
import Logger from '../logging/logger';
import {
    PreflightCheckError,
} from './types';

export type PreflightProcessType = 'api' | 'scheduler' | 'worker';

export type PreflightCheckerOptions = {
    lightdashConfig: LightdashConfig;
    port: number;
    processType: PreflightProcessType;
    /** Skip checks that require outbound network / service reachability */
    offline?: boolean;
    /** Skip port-availability checks */
    skipPorts?: boolean;
};

/**
 * Start-time self-check for every dependency a Lightdash process needs before
 * it can safely accept work.  Mirrors the shell-level `scripts/healthcheck.sh`
 * but runs inside the Node.js process so it can:
 *   - check DB connectivity with the real Knex config
 *   - check NATS connectivity with the real NatsClient config
 *   - inspect the parsed LightdashConfig for required fields
 *   - fail the process *before* the HTTP server / worker starts listening
 *
 * Usage:
 *   const checker = new PreflightChecker({ lightdashConfig, port: 8080, processType: 'api' });
 *   const summary = await checker.runAll();
 *   checker.throwIfCriticalFailures(summary);  // throws PreflightCheckError
 */
export class PreflightChecker {
    private readonly config: LightdashConfig;
    private readonly port: number;
    private readonly processType: PreflightProcessType;
    private readonly offline: boolean;
    private readonly skipPorts: boolean;

    constructor(options: PreflightCheckerOptions) {
        this.config = options.lightdashConfig;
        this.port = options.port;
        this.processType = options.processType;
        this.offline = options.offline ?? false;
        this.skipPorts = options.skipPorts ?? false;
    }

    // ------------------------------------------------------------------
    // Public API
    // ------------------------------------------------------------------

    async runAll(): Promise<PreflightSummary> {
        const results: PreflightCheckResult[] = [];

        Logger.info(
            `[preflight] Running preflight checks for ${this.processType} on port ${this.port}`,
        );

        results.push(this.checkLightdashSecret());
        results.push(this.checkSiteUrl());
        results.push(this.checkNodeVersion());
        results.push(this.checkPnpmVersion());

        if (!this.skipPorts) {
            results.push(await this.checkPortAvailable());
        }

        if (!this.offline) {
            results.push(await this.checkDatabaseConnection());

            if (this.config.natsWorker.enabled) {
                results.push(this.checkNatsConfig());
            } else if (this.processType === 'worker') {
                results.push({
                    id: PREFLIGHT_CHECK_IDS.NATS_CONFIG,
                    label: PREFLIGHT_CHECK_LABELS[PREFLIGHT_CHECK_IDS.NATS_CONFIG],
                    status: 'fail',
                    message:
                        'NATS_ENABLED must be true to run the NATS worker process',
                    remediation:
                        PREFLIGHT_DEFAULT_REMEDIATIONS[PREFLIGHT_CHECK_IDS.NATS_CONFIG],
                    source: this.processType,
                });
            }

            if (this.processType === 'worker' && this.config.natsWorker.enabled) {
                results.push(await this.checkNatsConnection());
            }
        }

        const summary: PreflightSummary = {
            processType: this.processType,
            port: this.port,
            results,
            generatedAt: new Date().toISOString(),
            passCount: results.filter((r) => r.status === 'pass').length,
            warnCount: results.filter((r) => r.status === 'warn').length,
            failCount: results.filter((r) => r.status === 'fail').length,
        };

        this.logSummary(summary);
        return summary;
    }

    /**
     * Throws if any critical check failed.  Non-critical warnings are logged but
     * don't block startup.
     */
    throwIfCriticalFailures(summary: PreflightSummary): void {
        if (summary.failCount > 0) {
            throw new PreflightCheckError(summary);
        }
    }

    // ------------------------------------------------------------------
    // Individual checks
    // ------------------------------------------------------------------

    private checkLightdashSecret(): PreflightCheckResult {
        const secret = this.config.lightdashSecret;
        if (!secret || secret.length < 8) {
            return {
                id: PREFLIGHT_CHECK_IDS.VAR_SECRET,
                label: PREFLIGHT_CHECK_LABELS[PREFLIGHT_CHECK_IDS.VAR_SECRET],
                status: 'fail',
                message: 'LIGHTDASH_SECRET is missing or too short (min 8 chars)',
                remediation:
                    PREFLIGHT_DEFAULT_REMEDIATIONS[PREFLIGHT_CHECK_IDS.VAR_SECRET],
                source: this.processType,
            };
        }
        return {
            id: PREFLIGHT_CHECK_IDS.VAR_SECRET,
            label: PREFLIGHT_CHECK_LABELS[PREFLIGHT_CHECK_IDS.VAR_SECRET],
            status: 'pass',
            message: 'LIGHTDASH_SECRET is set',
            source: this.processType,
        };
    }

    private checkSiteUrl(): PreflightCheckResult {
        const siteUrl = this.config.siteUrl;
        if (!siteUrl) {
            return {
                id: PREFLIGHT_CHECK_IDS.VAR_SITE_URL,
                label: PREFLIGHT_CHECK_LABELS[PREFLIGHT_CHECK_IDS.VAR_SITE_URL],
                status: 'fail',
                message: 'SITE_URL is not configured',
                remediation:
                    PREFLIGHT_DEFAULT_REMEDIATIONS[PREFLIGHT_CHECK_IDS.VAR_SITE_URL],
                source: this.processType,
            };
        }
        return {
            id: PREFLIGHT_CHECK_IDS.VAR_SITE_URL,
            label: PREFLIGHT_CHECK_LABELS[PREFLIGHT_CHECK_IDS.VAR_SITE_URL],
            status: 'pass',
            message: `SITE_URL is ${siteUrl}`,
            source: this.processType,
        };
    }

    private checkNodeVersion(): PreflightCheckResult {
        const current = process.versions.node;
        const required = this.readNvmrc();
        if (!required) {
            return {
                id: PREFLIGHT_CHECK_IDS.VERSION_NODE,
                label: PREFLIGHT_CHECK_LABELS[PREFLIGHT_CHECK_IDS.VERSION_NODE],
                status: 'warn',
                message: '.nvmrc not found — cannot verify Node.js version',
                remediation:
                    'Create a .nvmrc file at the project root with the required Node.js version',
                source: this.processType,
            };
        }
        const [reqMajor, reqMinor] = required.split('.').map(Number);
        const [curMajor, curMinor] = current.split('.').map(Number);

        const meets =
            curMajor > reqMajor ||
            (curMajor === reqMajor && curMinor >= reqMinor);

        if (!meets) {
            return {
                id: PREFLIGHT_CHECK_IDS.VERSION_NODE,
                label: PREFLIGHT_CHECK_LABELS[PREFLIGHT_CHECK_IDS.VERSION_NODE],
                status: 'fail',
                message: `Node.js ${current} is below required ${required}`,
                remediation: `Switch Node.js version: nvm install ${required} && nvm use ${required}`,
                source: this.processType,
            };
        }
        return {
            id: PREFLIGHT_CHECK_IDS.VERSION_NODE,
            label: PREFLIGHT_CHECK_LABELS[PREFLIGHT_CHECK_IDS.VERSION_NODE],
            status: 'pass',
            message: `Node.js ${current} (requires >=${required})`,
            source: this.processType,
        };
    }

    private checkPnpmVersion(): PreflightCheckResult {
        return {
            id: PREFLIGHT_CHECK_IDS.VERSION_PNPM,
            label: PREFLIGHT_CHECK_LABELS[PREFLIGHT_CHECK_IDS.VERSION_PNPM],
            status: 'pass',
            message:
                'pnpm version check delegated to scripts/healthcheck.sh (corepack shim makes in-process checks unreliable)',
            source: this.processType,
        };
    }

    private async checkPortAvailable(): Promise<PreflightCheckResult> {
        const portIdMap: Record<PreflightProcessType, keyof typeof PREFLIGHT_CHECK_IDS> = {
            api: 'PORT_API',
            scheduler: 'PORT_SCHEDULER',
            worker: 'PORT_API',
        };
        const checkId = PREFLIGHT_CHECK_IDS[portIdMap[this.processType]];

        try {
            const inUse = await this.isPortListening(this.port);
            if (inUse) {
                const envVar =
                    this.processType === 'api'
                        ? 'PORT'
                        : this.processType === 'scheduler'
                          ? 'SCHEDULER_PORT'
                          : 'NATS_WORKER_PORT';
                return {
                    id: checkId,
                    label: PREFLIGHT_CHECK_LABELS[checkId],
                    status: 'fail',
                    message: `Port ${this.port} is already in use — cannot start ${this.processType}`,
                    remediation: `Kill the process using port ${this.port}, or set ${envVar} to a free port`,
                    source: this.processType,
                };
            }
            return {
                id: checkId,
                label: PREFLIGHT_CHECK_LABELS[checkId],
                status: 'pass',
                message: `Port ${this.port} is free`,
                source: this.processType,
            };
        } catch {
            return {
                id: checkId,
                label: PREFLIGHT_CHECK_LABELS[checkId],
                status: 'warn',
                message: `Could not check port ${this.port} availability`,
                remediation: 'Manually verify the port is free with: lsof -iTCP:PORT -sTCP:LISTEN',
                source: this.processType,
            };
        }
    }

    private async checkDatabaseConnection(): Promise<PreflightCheckResult> {
        const start = performance.now();
        try {
            const { default: knexConfig } = await import('../knexfile');
            const { knex } = await import('knex');
            const env =
                process.env.NODE_ENV === 'development'
                    ? 'development'
                    : 'production';
            const db = knex(knexConfig[env]);

            try {
                await db.raw('SELECT 1');
                const durationMs = Math.round(performance.now() - start);
                return {
                    id: PREFLIGHT_CHECK_IDS.DB_CONNECTION,
                    label: PREFLIGHT_CHECK_LABELS[PREFLIGHT_CHECK_IDS.DB_CONNECTION],
                    status: 'pass',
                    message: `Database connection OK (${durationMs}ms)`,
                    durationMs,
                    source: this.processType,
                };
            } finally {
                await db.destroy();
            }
        } catch (error: unknown) {
            const durationMs = Math.round(performance.now() - start);
            const message =
                error instanceof Error ? error.message : String(error);
            return {
                id: PREFLIGHT_CHECK_IDS.DB_CONNECTION,
                label: PREFLIGHT_CHECK_LABELS[PREFLIGHT_CHECK_IDS.DB_CONNECTION],
                status: 'fail',
                message: `Database connection failed: ${message}`,
                remediation:
                    PREFLIGHT_DEFAULT_REMEDIATIONS[PREFLIGHT_CHECK_IDS.DB_CONNECTION],
                durationMs,
                source: this.processType,
            };
        }
    }

    private checkNatsConfig(): PreflightCheckResult {
        const url = this.config.natsWorker.url;
        if (!url) {
            return {
                id: PREFLIGHT_CHECK_IDS.NATS_CONFIG,
                label: PREFLIGHT_CHECK_LABELS[PREFLIGHT_CHECK_IDS.NATS_CONFIG],
                status: 'fail',
                message: 'NATS_URL is not configured but NATS_ENABLED is true',
                remediation:
                    PREFLIGHT_DEFAULT_REMEDIATIONS[PREFLIGHT_CHECK_IDS.NATS_CONFIG],
                source: this.processType,
            };
        }
        return {
            id: PREFLIGHT_CHECK_IDS.NATS_CONFIG,
            label: PREFLIGHT_CHECK_LABELS[PREFLIGHT_CHECK_IDS.NATS_CONFIG],
            status: 'pass',
            message: `NATS_URL is ${url}`,
            source: this.processType,
        };
    }

    private async checkNatsConnection(): Promise<PreflightCheckResult> {
        const start = performance.now();
        try {
            const { connect } = await import('nats');
            const url = this.config.natsWorker.url!;
            const nc = await connect({
                servers: url,
                timeout: 5000,
            });
            await nc.close();
            const durationMs = Math.round(performance.now() - start);
            return {
                id: PREFLIGHT_CHECK_IDS.NATS_CONNECTION,
                label: PREFLIGHT_CHECK_LABELS[PREFLIGHT_CHECK_IDS.NATS_CONNECTION],
                status: 'pass',
                message: `NATS connection OK (${durationMs}ms)`,
                durationMs,
                source: this.processType,
            };
        } catch (error: unknown) {
            const durationMs = Math.round(performance.now() - start);
            const message =
                error instanceof Error ? error.message : String(error);
            return {
                id: PREFLIGHT_CHECK_IDS.NATS_CONNECTION,
                label: PREFLIGHT_CHECK_LABELS[PREFLIGHT_CHECK_IDS.NATS_CONNECTION],
                status: 'fail',
                message: `NATS connection failed: ${message}`,
                remediation:
                    PREFLIGHT_DEFAULT_REMEDIATIONS[PREFLIGHT_CHECK_IDS.NATS_CONNECTION],
                durationMs,
                source: this.processType,
            };
        }
    }

    // ------------------------------------------------------------------
    // Helpers
    // ------------------------------------------------------------------

    private readNvmrc(): string | null {
        try {
            const fs = require('fs') as typeof import('fs');
            const path = require('path') as typeof import('path');
            const nvmrcPath = path.resolve(
                __dirname,
                '../../../../.nvmrc',
            );
            if (fs.existsSync(nvmrcPath)) {
                return fs
                    .readFileSync(nvmrcPath, 'utf-8')
                    .trim();
            }
        } catch {
            // fall through
        }
        return null;
    }

    private async isPortListening(port: number): Promise<boolean> {
        const net = await import('net');
        return new Promise((resolve) => {
            const server = net.createServer();
            server.once('error', () => {
                resolve(true);
            });
            server.once('listening', () => {
                server.close(() => resolve(false));
            });
            server.listen(port, '127.0.0.1');
        });
    }

    private logSummary(summary: PreflightSummary): void {
        const pass = summary.passCount;
        const warn = summary.warnCount;
        const fail = summary.failCount;
        Logger.info(
            `[preflight] Summary for ${summary.processType}: ${pass} passed, ${warn} warnings, ${fail} failures`,
        );
        for (const r of summary.results) {
            if (r.status === 'fail') {
                Logger.error(
                    `[preflight] ✖ [${r.id}] ${r.message}${r.remediation ? ` — ${r.remediation}` : ''}`,
                );
            } else if (r.status === 'warn') {
                Logger.warn(
                    `[preflight] ⚠ [${r.id}] ${r.message}${r.remediation ? ` — ${r.remediation}` : ''}`,
                );
            }
        }
    }
}
