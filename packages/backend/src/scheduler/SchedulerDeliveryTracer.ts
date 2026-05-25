import ExecutionContext from 'node-execution-context';
import { nanoid } from 'nanoid';
import type { ExecutionContextInfo } from '../logging/winston';

/**
 * Named phases of a scheduled delivery. These are stamped on the execution
 * context so any downstream log line — including query tags emitted by the
 * warehouse clients — is attributable to a specific stage of the delivery
 * pipeline.
 */
export enum SchedulerDeliveryStage {
    CREATED = 'created',
    RENDER_IMAGE = 'render_image',
    GENERATE_CSV = 'generate_csv',
    GENERATE_PDF = 'generate_pdf',
    SEND_EMAIL = 'send_email',
    SEND_SLACK = 'send_slack',
    SEND_MSTEAMS = 'send_msteams',
    SEND_GOOGLE_CHAT = 'send_google_chat',
    UPLOAD_GSHEETS = 'upload_gsheets',
    RETRY = 'retry',
    ERROR = 'error',
}

/**
 * Builds the scheduler sub-context from a partial set of attribution fields.
 * Pure function — used directly in tests; the default updater calls it.
 *
 * Returns `null` when no fields are populated so callers can short-circuit
 * the ExecutionContext write.
 */
export function buildSchedulerLogContext(args: {
    jobId?: string;
    schedulerUuid?: string;
    schedulerName?: string;
    savedSqlUuid?: string | null;
    deliveryTraceId?: string;
    stage?: string;
}): NonNullable<ExecutionContextInfo['scheduler']> | null {
    const schedulerCtx: NonNullable<ExecutionContextInfo['scheduler']> = {};
    if (args.schedulerUuid) schedulerCtx.scheduler_uuid = args.schedulerUuid;
    if (args.schedulerName) schedulerCtx.scheduler_name = args.schedulerName;
    if (args.savedSqlUuid) schedulerCtx.saved_sql_uuid = args.savedSqlUuid;
    if (args.jobId) schedulerCtx.job_id = args.jobId;
    if (args.deliveryTraceId) schedulerCtx.delivery_trace_id = args.deliveryTraceId;
    if (args.stage) schedulerCtx.stage = args.stage;
    return Object.keys(schedulerCtx).length === 0 ? null : schedulerCtx;
}

/**
 * Strategy used to write scheduler attribution into the surrounding log
 * context. Injected so tests can supply a spy; the default writes through
 * the AsyncLocalStorage-backed `ExecutionContext`.
 */
export type SchedulerLogContextUpdater = (
    update: Pick<ExecutionContextInfo, 'scheduler'>,
) => void;

const defaultSchedulerLogContextUpdater: SchedulerLogContextUpdater = (
    update,
) => {
    if (!ExecutionContext.exists()) return;
    ExecutionContext.update(update as unknown as Record<string, unknown>);
};

/**
 * Stamps the current job's log context with scheduler/sync attribution so
 * every downstream log line and warehouse `queryTags` row carries the
 * originating scheduler_uuid, scheduler_name, saved_sql_uuid, job_id, and
 * (when supplied) the delivery_trace_id plus stage.
 *
 * Called once per scheduler task entry point. Replaces any prior scheduler
 * sub-context. Organization context (organization_uuid, organization_name)
 * is set centrally by SchedulerTaskTracer before the task runs.
 *
 * The context updater is injected (default: writes through ExecutionContext)
 * so unit tests can verify the built sub-context without setting up
 * AsyncLocalStorage.
 */
export function setSchedulerJobLogContext(
    args: {
        jobId?: string;
        schedulerUuid?: string;
        schedulerName?: string;
        savedSqlUuid?: string | null;
        deliveryTraceId?: string;
        stage?: string;
    },
    update: SchedulerLogContextUpdater = defaultSchedulerLogContextUpdater,
) {
    const scheduler = buildSchedulerLogContext(args);
    if (!scheduler) return;
    update({ scheduler });
}

/**
 * Unified delivery trace builder that flows through every stage of a
 * scheduled delivery pipeline. Created once in `handleScheduledDelivery`,
 * it generates the stable `deliveryTraceId` and carries all attribution
 * fields (scheduler, target, format, stage, jobId, attempt) with
 * helpers so handlers never hand-write scattered fields.
 *
 * Usage pattern:
 *   const tracer = SchedulerDeliveryTracer.create({ schedulerUuid, ... });
 *   tracer.stamp(SchedulerDeliveryStage.CREATED);
 *   this.analytics.track({ ...tracer.analyticsProps(), ... });
 *   await this.schedulerService.logSchedulerJob({
 *       details: tracer.jobDetails({ extraField }),
 *       ...
 *   });
 *   // for a sub-task (e.g. one Slack target):
 *   const child = tracer.child({ target: channel, stage: SEND_SLACK });
 *   child.stamp();
 */
export class SchedulerDeliveryTracer {
    readonly deliveryTraceId: string;
    schedulerUuid?: string;
    schedulerName?: string;
    savedSqlUuid?: string | null;
    jobId?: string;
    target?: string;
    targetUuid?: string;
    format?: string;
    stage?: string;
    attempt: number;

    constructor(opts: {
        deliveryTraceId?: string;
        schedulerUuid?: string;
        schedulerName?: string;
        savedSqlUuid?: string | null;
        jobId?: string;
        target?: string;
        targetUuid?: string;
        format?: string;
        stage?: string;
        attempt?: number;
    }) {
        this.deliveryTraceId = opts.deliveryTraceId ?? `deli_${nanoid()}`;
        this.schedulerUuid = opts.schedulerUuid;
        this.schedulerName = opts.schedulerName;
        this.savedSqlUuid = opts.savedSqlUuid;
        this.jobId = opts.jobId;
        this.target = opts.target;
        this.targetUuid = opts.targetUuid;
        this.format = opts.format;
        this.stage = opts.stage;
        this.attempt = opts.attempt ?? 1;
    }

    /**
     * Stamp the current ExecutionContext with this tracer's fields and
     * optionally advance the stage. Mutates `this.stage` if a new stage
     * is passed.
     */
    stamp(
        stage?: SchedulerDeliveryStage | string,
        overrides?: {
            jobId?: string;
            target?: string;
            targetUuid?: string;
            format?: string;
        },
    ) {
        if (stage) this.stage = stage;
        if (overrides?.jobId) this.jobId = overrides.jobId;
        if (overrides?.target) this.target = overrides.target;
        if (overrides?.targetUuid) this.targetUuid = overrides.targetUuid;
        if (overrides?.format) this.format = overrides.format;

        setSchedulerJobLogContext({
            jobId: this.jobId,
            schedulerUuid: this.schedulerUuid,
            schedulerName: this.schedulerName,
            savedSqlUuid: this.savedSqlUuid,
            deliveryTraceId: this.deliveryTraceId,
            stage: this.stage,
        });
    }

    /**
     * Build the shared analytics properties for scheduler_* events.
     * Includes deliveryTraceId, schedulerId, schedulerTargetId, format,
     * jobId, and attempt so every track call is attributable.
     */
    analyticsProps(): {
        deliveryTraceId: string;
        schedulerId?: string;
        schedulerTargetId?: string;
        format?: string;
        jobId?: string;
        attempt: number;
    } {
        return {
            deliveryTraceId: this.deliveryTraceId,
            schedulerId: this.schedulerUuid,
            schedulerTargetId: this.targetUuid,
            format: this.format,
            jobId: this.jobId,
            attempt: this.attempt,
        };
    }

    /**
     * Build the shared `details` object for `logSchedulerJob` calls.
     * Includes deliveryTraceId, format, stage, target, and attempt so
     * every persisted task record is fully attributable.
     */
    jobDetails(
        extra?: Record<string, unknown>,
    ): Record<string, unknown> {
        const base: Record<string, unknown> = {
            deliveryTraceId: this.deliveryTraceId,
            attempt: this.attempt,
        };
        if (this.format) base.format = this.format;
        if (this.stage) base.stage = this.stage;
        if (this.target) base.target = this.target;
        return { ...base, ...extra };
    }

    /**
     * Create a child tracer that inherits the same deliveryTraceId but
     * can override per-task fields (target, format, stage, jobId).
     * Used when fanning out to individual notification targets.
     */
    child(
        overrides?: {
            schedulerUuid?: string;
            schedulerName?: string;
            savedSqlUuid?: string | null;
            jobId?: string;
            target?: string;
            targetUuid?: string;
            format?: string;
            stage?: string;
        },
    ): SchedulerDeliveryTracer {
        return new SchedulerDeliveryTracer({
            deliveryTraceId: this.deliveryTraceId,
            schedulerUuid: overrides?.schedulerUuid ?? this.schedulerUuid,
            schedulerName: overrides?.schedulerName ?? this.schedulerName,
            savedSqlUuid: overrides?.savedSqlUuid ?? this.savedSqlUuid,
            jobId: overrides?.jobId ?? this.jobId,
            target: overrides?.target ?? this.target,
            targetUuid: overrides?.targetUuid ?? this.targetUuid,
            format: overrides?.format ?? this.format,
            stage: overrides?.stage ?? this.stage,
            attempt: this.attempt,
        });
    }

    /** Increment the attempt counter (called before a retry). */
    bumpAttempt() {
        this.attempt += 1;
    }
}
