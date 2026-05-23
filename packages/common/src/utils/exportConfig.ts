import type {
    SchedulerCsvOptions,
    SchedulerGsheetsOptions,
    SchedulerImageOptions,
    SchedulerOptions,
} from '../types/scheduler';
import {
    isSchedulerCsvOptions,
    isSchedulerGsheetsOptions,
    isSchedulerImageOptions,
} from '../types/scheduler';
import type {
    ExportConfig,
    ExportResource,
} from '../types/export';
import { toExportFormat } from '../types/export';
import type { SchedulerFormat } from '../types/scheduler';
import type { DashboardFilterRule } from '../types/filter';
import type { ParametersValuesMap } from '../types/parameters';

export type ToExportConfigExtra = {
    savedChartUuid?: string | null;
    dashboardUuid?: string | null;
    savedSqlUuid?: string | null;
    appUuid?: string | null;
    selectedTabs?: string[] | null;
    customViewportWidth?: number;
    filters?: DashboardFilterRule[];
    parameters?: ParametersValuesMap;
};

const buildExportResource = (
    extra: ToExportConfigExtra,
): ExportResource => {
    if (extra.savedChartUuid) {
        return { kind: 'savedChart', savedChartUuid: extra.savedChartUuid };
    }
    if (extra.dashboardUuid) {
        return {
            kind: 'dashboard',
            dashboardUuid: extra.dashboardUuid,
            selectedTabs: extra.selectedTabs,
        };
    }
    if (extra.savedSqlUuid) {
        return { kind: 'savedSql', savedSqlUuid: extra.savedSqlUuid };
    }
    if (extra.appUuid) {
        return { kind: 'app', appUuid: extra.appUuid };
    }
    throw new Error(
        'At least one of savedChartUuid, dashboardUuid, savedSqlUuid, appUuid must be provided',
    );
};

export const toExportConfig = (
    format: SchedulerFormat,
    options: SchedulerOptions,
    extra: ToExportConfigExtra,
): ExportConfig => {
    const resource = buildExportResource(extra);

    const base: ExportConfig = {
        format: toExportFormat(format),
        resource,
        view: {
            customViewportWidth: extra.customViewportWidth,
            runtimeFilters: extra.filters,
            runtimeParameters: extra.parameters,
        },
    };

    if (isSchedulerCsvOptions(options)) {
        const csvOpts = options as SchedulerCsvOptions;
        base.data = {
            formatted: csvOpts.formatted,
            limit: csvOpts.limit,
            asAttachment: csvOpts.asAttachment,
            exportPivotedData: csvOpts.exportPivotedData,
        };
    } else if (isSchedulerGsheetsOptions(options)) {
        base.gsheets = options as SchedulerGsheetsOptions;
    } else if (isSchedulerImageOptions(options)) {
        base.withPdf = (options as SchedulerImageOptions).withPdf;
    }

    return base;
};
