/**
 * Preflight check result types — backend-specific wrappers around the shared
 * types from @lightdash/common.
 */

import {
    type PreflightCheckResult as CommonResult,
    type PreflightSummary as CommonSummary,
} from '@lightdash/common';

export type PreflightCheckStatus = 'pass' | 'fail' | 'warn';

export type PreflightCheckResult = CommonResult;

export type PreflightSummary = CommonSummary;

export class PreflightCheckError extends Error {
    constructor(
        public readonly summary: PreflightSummary,
    ) {
        const fails = summary.results.filter((r) => r.status === 'fail');
        const lines = fails.map(
            (r) => `  ✖ [${r.id}] ${r.message}${r.remediation ? ` — ${r.remediation}` : ''}`,
        );
        super(
            `Preflight check failed for ${summary.processType} ` +
                `(${summary.failCount} failure(s), ${summary.warnCount} warning(s)):\n` +
                lines.join('\n'),
        );
        this.name = 'PreflightCheckError';
    }
}
