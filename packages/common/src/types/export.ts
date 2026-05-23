import type { SchedulerFormat } from './scheduler';
import type {
    DashboardFilterRule,
    DashboardFilters,
} from './filter';
import type { ParametersValuesMap } from './parameters';
import type { PivotConfig } from './pivot';
import type { DateGranularity } from './timeFrames';

export enum ExportFormat {
    IMAGE = 'image',
    PDF = 'pdf',
    CSV = 'csv',
    XLSX = 'xlsx',
    GSHEETS = 'gsheets',
}

export const toExportFormat = (format: SchedulerFormat): ExportFormat => {
    switch (format) {
        case SchedulerFormat.IMAGE:
            return ExportFormat.IMAGE;
        case SchedulerFormat.PDF:
            return ExportFormat.PDF;
        case SchedulerFormat.CSV:
            return ExportFormat.CSV;
        case SchedulerFormat.XLSX:
            return ExportFormat.XLSX;
        case SchedulerFormat.GSHEETS:
            return ExportFormat.GSHEETS;
        default:
            return ExportFormat.CSV;
    }
};

export type ExportResource =
    | { kind: 'savedChart'; savedChartUuid: string }
    | {
          kind: 'dashboard';
          dashboardUuid: string;
          selectedTabs?: string[] | null;
      }
    | { kind: 'savedSql'; savedSqlUuid: string }
    | { kind: 'app'; appUuid: string };

export type ExportViewOptions = {
    customViewportWidth?: number;
    runtimeFilters?: DashboardFilterRule[];
    runtimeParameters?: ParametersValuesMap;
    dateZoomGranularity?: DateGranularity | string;
};

export type ExportDataOptions = {
    formatted?: boolean;
    limit?: 'table' | 'all' | number;
    exportPivotedData?: boolean;
    asAttachment?: boolean;
};

export type ExportGsheetsOptions = {
    gdriveId: string;
    gdriveName: string;
    gdriveOrganizationName: string;
    url: string;
    tabName?: string;
};

export type ExportConfig = {
    format: ExportFormat;
    resource: ExportResource;
    view?: ExportViewOptions;
    data?: ExportDataOptions;
    gsheets?: ExportGsheetsOptions;
    withPdf?: boolean;
};

export type ResolvedExportContext = {
    filters: DashboardFilters;
    parameters: ParametersValuesMap;
    minimalUrl: string;
    publicUrl: string;
    page: {
        name: string;
        description?: string;
        pageType:
            | 'dashboard'
            | 'chart'
            | 'explore'
            | 'sql_chart'
            | 'app';
        organizationUuid: string;
        projectUuid: string;
    };
    downloadHints: DownloadHints;
};

export type DownloadHints = {
    pivotConfig?: PivotConfig;
    exportPivotedData: boolean;
    customLabels?: Record<string, string>;
    hiddenFields?: string[];
    columnOrder?: string[];
    limit?: number | null;
    onlyRaw: boolean;
    fileType: 'csv' | 'xlsx';
};
