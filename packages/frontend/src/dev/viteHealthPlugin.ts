/**
 * Vite plugin that exposes a `/__health` endpoint with frontend dev-server
 * preflight results.  Results use the same PreflightSummary shape as the
 * backend /api/v1/health and shell scripts/healthcheck.sh, so the frontend
 * dev health page can aggregate all sources.
 */
import type { Plugin } from 'vite';
import {
    PREFLIGHT_CHECK_IDS,
    PREFLIGHT_CHECK_LABELS,
    PREFLIGHT_DEFAULT_REMEDIATIONS,
    type PreflightCheckResult,
    type PreflightSummary,
} from '@lightdash/common';
import * as fs from 'fs';
import * as path from 'path';
import * as net from 'net';

type CheckFn = () => Promise<PreflightCheckResult> | PreflightCheckResult;

function checkPortListening(port: number): Promise<boolean> {
    return new Promise((resolve) => {
        const server = net.createServer();
        server.once('error', () => resolve(true));
        server.once('listening', () => {
            server.close(() => resolve(false));
        });
        server.listen(port, '127.0.0.1');
    });
}

export default function devHealthPlugin(): Plugin {
    const projectRoot = process.cwd();
    const fePort = parseInt(process.env.FE_PORT || '3000', 10);
    const bePort = parseInt(process.env.PORT || '8080', 10);

    const checks: Record<string, CheckFn> = {
        [PREFLIGHT_CHECK_IDS.PORT_FE]: async () => {
            const inUse = await checkPortListening(fePort);
            if (inUse) {
                return {
                    id: PREFLIGHT_CHECK_IDS.PORT_FE,
                    label: PREFLIGHT_CHECK_LABELS[PREFLIGHT_CHECK_IDS.PORT_FE],
                    status: 'warn',
                    message: `Frontend port ${fePort} appears to be in use — this server may fail to bind`,
                    remediation: `Kill the process on port ${fePort}, or set FE_PORT to a free port`,
                    source: 'vite',
                };
            }
            return {
                id: PREFLIGHT_CHECK_IDS.PORT_FE,
                label: PREFLIGHT_CHECK_LABELS[PREFLIGHT_CHECK_IDS.PORT_FE],
                status: 'pass',
                message: `Frontend port ${fePort} is available`,
                source: 'vite',
            };
        },

        [PREFLIGHT_CHECK_IDS.PORT_API]: async () => {
            const inUse = await checkPortListening(bePort);
            if (inUse) {
                return {
                    id: PREFLIGHT_CHECK_IDS.PORT_API,
                    label: PREFLIGHT_CHECK_LABELS[PREFLIGHT_CHECK_IDS.PORT_API],
                    status: 'pass',
                    message: `Backend API port ${bePort} is in use (backend is running) — proxy will work`,
                    source: 'vite',
                };
            }
            return {
                id: PREFLIGHT_CHECK_IDS.PORT_API,
                label: PREFLIGHT_CHECK_LABELS[PREFLIGHT_CHECK_IDS.PORT_API],
                status: 'warn',
                message: `Backend API port ${bePort} is not listening — /api proxy will fail until backend starts`,
                remediation: `Start the backend: pnpm backend-dev  (check the backend preflight results for details)`,
                source: 'vite',
            };
        },

        [PREFLIGHT_CHECK_IDS.VAR_SITE_URL]: () => {
            const siteUrl = process.env.SITE_URL;
            if (!siteUrl) {
                return {
                    id: PREFLIGHT_CHECK_IDS.VAR_SITE_URL,
                    label: PREFLIGHT_CHECK_LABELS[PREFLIGHT_CHECK_IDS.VAR_SITE_URL],
                    status: 'warn',
                    message: 'SITE_URL is not set — OAuth callbacks and email links may break',
                    remediation: PREFLIGHT_DEFAULT_REMEDIATIONS[PREFLIGHT_CHECK_IDS.VAR_SITE_URL],
                    source: 'vite',
                };
            }
            return {
                id: PREFLIGHT_CHECK_IDS.VAR_SITE_URL,
                label: PREFLIGHT_CHECK_LABELS[PREFLIGHT_CHECK_IDS.VAR_SITE_URL],
                status: 'pass',
                message: `SITE_URL is ${siteUrl}`,
                source: 'vite',
            };
        },

        [PREFLIGHT_CHECK_IDS.VAR_SITE_URL_PORT_MISMATCH]: () => {
            const siteUrl = process.env.SITE_URL;
            if (!siteUrl) return {
                id: PREFLIGHT_CHECK_IDS.VAR_SITE_URL_PORT_MISMATCH,
                label: PREFLIGHT_CHECK_LABELS[PREFLIGHT_CHECK_IDS.VAR_SITE_URL_PORT_MISMATCH],
                status: 'pass',
                message: 'SITE_URL not set — skipping port mismatch check',
                source: 'vite',
            };
            try {
                const url = new URL(siteUrl);
                const sitePort = url.port || (url.protocol === 'https:' ? '443' : '80');
                if (sitePort !== String(fePort)) {
                    return {
                        id: PREFLIGHT_CHECK_IDS.VAR_SITE_URL_PORT_MISMATCH,
                        label: PREFLIGHT_CHECK_LABELS[PREFLIGHT_CHECK_IDS.VAR_SITE_URL_PORT_MISMATCH],
                        status: 'warn',
                        message: `SITE_URL port (${sitePort}) differs from FE_PORT (${fePort})`,
                        remediation: `Either set FE_PORT=${sitePort} or update SITE_URL to use port ${fePort}`,
                        source: 'vite',
                    };
                }
            } catch {
                // malformed URL — handled by other checks
            }
            return {
                id: PREFLIGHT_CHECK_IDS.VAR_SITE_URL_PORT_MISMATCH,
                label: PREFLIGHT_CHECK_LABELS[PREFLIGHT_CHECK_IDS.VAR_SITE_URL_PORT_MISMATCH],
                status: 'pass',
                message: 'SITE_URL port matches FE_PORT',
                source: 'vite',
            };
        },

        [PREFLIGHT_CHECK_IDS.TREE_NODE_MODULES]: () => {
            if (fs.existsSync(path.join(projectRoot, 'node_modules'))) {
                return {
                    id: PREFLIGHT_CHECK_IDS.TREE_NODE_MODULES,
                    label: PREFLIGHT_CHECK_LABELS[PREFLIGHT_CHECK_IDS.TREE_NODE_MODULES],
                    status: 'pass',
                    message: 'node_modules/ present',
                    source: 'vite',
                };
            }
            return {
                id: PREFLIGHT_CHECK_IDS.TREE_NODE_MODULES,
                label: PREFLIGHT_CHECK_LABELS[PREFLIGHT_CHECK_IDS.TREE_NODE_MODULES],
                status: 'fail',
                message: 'node_modules/ missing — dependencies not installed',
                remediation: PREFLIGHT_DEFAULT_REMEDIATIONS[PREFLIGHT_CHECK_IDS.TREE_NODE_MODULES],
                source: 'vite',
            };
        },
    };

    let cachedSummary: PreflightSummary | null = null;

    async function runChecks(): Promise<PreflightSummary> {
        const results: PreflightCheckResult[] = [];
        for (const check of Object.values(checks)) {
            results.push(await check());
        }
        return {
            processType: 'vite',
            port: fePort,
            results,
            generatedAt: new Date().toISOString(),
            passCount: results.filter((r) => r.status === 'pass').length,
            warnCount: results.filter((r) => r.status === 'warn').length,
            failCount: results.filter((r) => r.status === 'fail').length,
        };
    }

    return {
        name: 'lightdash-dev-health',
        configureServer(server) {
            server.middlewares.use('/__health', async (_req, res) => {
                try {
                    cachedSummary = await runChecks();
                    res.setHeader('Content-Type', 'application/json');
                    res.setHeader('Access-Control-Allow-Origin', '*');
                    res.end(JSON.stringify(cachedSummary));
                } catch (err) {
                    res.statusCode = 500;
                    res.end(JSON.stringify({ error: String(err) }));
                }
            });
        },
        buildStart() {
            // Also cache on build start for environments where configureServer
            // isn't called (e.g. preview mode)
            runChecks().then((s) => {
                cachedSummary = s;
            });
        },
    };
}
