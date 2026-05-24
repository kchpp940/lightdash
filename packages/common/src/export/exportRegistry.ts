import { z } from 'zod';
import type { DashboardFilterRule } from '../types/filter';
import type { ParametersValuesMap } from '../types/parameters';
import type { PartialFailure } from '../types/schedulerLog';

export enum ExportFormat {
    CSV = 'csv',
    XLSX = 'xlsx',
    IMAGE = 'image',
    PDF = 'pdf',
    GSHEETS = 'gsheets',
}

export const exportFormatSchema = z.nativeEnum(ExportFormat);

export type ExportFormatType = z.infer<typeof exportFormatSchema>;

export enum ExportMode {
    DIRECT = 'direct',
    SCHEDULED = 'scheduled',
}

export const exportModeSchema = z.nativeEnum(ExportMode);

export type ExportModeType = z.infer<typeof exportModeSchema>;

export const dashboardExportBaseParamsSchema = z.object({
    selectedTabs: z
        .array(z.string())
        .nullable()
        .optional()
        .describe(
            'Tab UUIDs to export. null or undefined means all tabs. Empty array is invalid.',
        ),
    selectedCharts: z
        .array(z.string())
        .nullable()
        .optional()
        .describe('Chart UUIDs to export. null or undefined means all charts.'),
});

export const imageExportParamsSchema = dashboardExportBaseParamsSchema
    .extend({
        format: z.literal(ExportFormat.IMAGE),
        queryFilters: z.string().default(''),
        gridWidth: z.number().int().positive().optional(),
        width: z.number().int().positive().optional(),
        height: z.number().int().positive().optional(),
        isPreview: z.boolean().optional().default(false),
        withPdf: z.boolean().optional().default(false),
    })
    .strict();

export const pdfExportParamsSchema = dashboardExportBaseParamsSchema
    .extend({
        format: z.literal(ExportFormat.PDF),
        queryFilters: z.string().default(''),
        gridWidth: z.number().int().positive().optional(),
        isPreview: z.boolean().optional().default(false),
    })
    .strict();

export const csvExportParamsSchema = dashboardExportBaseParamsSchema
    .extend({
        format: z.literal(ExportFormat.CSV),
        filters: z.record(z.unknown()).optional(),
        dateZoomGranularity: z.string().optional(),
        csvLimit: z.number().int().positive().optional(),
        showTableNames: z.boolean().optional().default(true),
        customLabels: z.boolean().optional().default(false),
        customMetrics: z.boolean().optional().default(false),
        showTableCalculations: z.boolean().optional().default(true),
        rawTable: z.boolean().optional().default(false),
    })
    .strict();

export const xlsxExportParamsSchema = dashboardExportBaseParamsSchema
    .extend({
        format: z.literal(ExportFormat.XLSX),
        filters: z.record(z.unknown()).optional(),
        dateZoomGranularity: z.string().optional(),
        csvLimit: z.number().int().positive().optional(),
        showTableNames: z.boolean().optional().default(true),
        customLabels: z.boolean().optional().default(false),
        customMetrics: z.boolean().optional().default(false),
        showTableCalculations: z.boolean().optional().default(true),
        rawTable: z.boolean().optional().default(false),
    })
    .strict();

export const gsheetsExportParamsSchema = dashboardExportBaseParamsSchema
    .extend({
        format: z.literal(ExportFormat.GSHEETS),
        filters: z.record(z.unknown()).optional(),
        dateZoomGranularity: z.string().optional(),
        csvLimit: z.number().int().positive().optional(),
        showTableNames: z.boolean().optional().default(true),
        customLabels: z.boolean().optional().default(false),
        customMetrics: z.boolean().optional().default(false),
        showTableCalculations: z.boolean().optional().default(true),
        rawTable: z.boolean().optional().default(false),
    })
    .strict();

export const dashboardExportParamsSchema = z.discriminatedUnion('format', [
    imageExportParamsSchema,
    pdfExportParamsSchema,
    csvExportParamsSchema,
    xlsxExportParamsSchema,
    gsheetsExportParamsSchema,
]);

export type DashboardExportParams = z.infer<
    typeof dashboardExportParamsSchema
>;

export type ImageExportParams = z.infer<typeof imageExportParamsSchema>;
export type PdfExportParams = z.infer<typeof pdfExportParamsSchema>;
export type CsvExportParams = z.infer<typeof csvExportParamsSchema>;
export type XlsxExportParams = z.infer<typeof xlsxExportParamsSchema>;
export type GsheetsExportParams = z.infer<typeof gsheetsExportParamsSchema>;

export type ExportValidationResult =
    | { success: true; value: string[] | null }
    | { success: false; error: string };

export function validateSelectedTabsParam(
    selectedTabs: unknown,
): ExportValidationResult {
    if (selectedTabs === null || selectedTabs === undefined) {
        return { success: true, value: null };
    }
    if (Array.isArray(selectedTabs)) {
        if (selectedTabs.length === 0) {
            return {
                success: false,
                error: 'selectedTabs cannot be an empty array',
            };
        }
        const allStrings = selectedTabs.every((t) => typeof t === 'string');
        if (!allStrings) {
            return {
                success: false,
                error: 'selectedTabs must contain only strings',
            };
        }
        return { success: true, value: selectedTabs as string[] };
    }
    return {
        success: false,
        error: 'selectedTabs must be an array of strings or null',
    };
}

export type ExportCapability =
    | 'headlessBrowser'
    | 'fileStorage'
    | 'googleDrive'
    | 'email';

export type SchedulerExportConfig = {
    downloadFileType: 'csv' | 'xlsx';
    fileExtension: string;
    supportsPivot: boolean;
    supportsCustomLabels: boolean;
    supportsHiddenFields: boolean;
    supportsColumnOrder: boolean;
};

export type ExportFormatDefinition = {
    format: ExportFormat;
    label: string;
    description: string;
    mode: ExportMode;
    capabilities: ExportCapability[];
    paramsSchema: z.ZodTypeAny;
    schedulerTask?: string;
    schedulerExportConfig?: SchedulerExportConfig;
};

export const EXPORT_FORMAT_REGISTRY: Record<
    ExportFormat,
    ExportFormatDefinition
> = {
    [ExportFormat.IMAGE]: {
        format: ExportFormat.IMAGE,
        label: 'Image',
        description: 'Export dashboard as a screenshot image',
        mode: ExportMode.DIRECT,
        capabilities: ['headlessBrowser'],
        paramsSchema: imageExportParamsSchema,
    },
    [ExportFormat.PDF]: {
        format: ExportFormat.PDF,
        label: 'PDF',
        description: 'Export dashboard as a PDF document',
        mode: ExportMode.DIRECT,
        capabilities: ['headlessBrowser'],
        paramsSchema: pdfExportParamsSchema,
    },
    [ExportFormat.CSV]: {
        format: ExportFormat.CSV,
        label: 'CSV',
        description: 'Export dashboard charts as CSV files in a ZIP',
        mode: ExportMode.SCHEDULED,
        capabilities: ['fileStorage'],
        paramsSchema: csvExportParamsSchema,
        schedulerExportConfig: {
            downloadFileType: 'csv',
            fileExtension: '.csv',
            supportsPivot: true,
            supportsCustomLabels: true,
            supportsHiddenFields: true,
            supportsColumnOrder: true,
        },
    },
    [ExportFormat.XLSX]: {
        format: ExportFormat.XLSX,
        label: 'XLSX',
        description: 'Export dashboard charts as Excel files in a ZIP',
        mode: ExportMode.SCHEDULED,
        capabilities: ['fileStorage'],
        paramsSchema: xlsxExportParamsSchema,
        schedulerExportConfig: {
            downloadFileType: 'xlsx',
            fileExtension: '.xlsx',
            supportsPivot: true,
            supportsCustomLabels: true,
            supportsHiddenFields: true,
            supportsColumnOrder: true,
        },
    },
    [ExportFormat.GSHEETS]: {
        format: ExportFormat.GSHEETS,
        label: 'Google Sheets',
        description: 'Export dashboard data to a Google Sheet',
        mode: ExportMode.SCHEDULED,
        capabilities: ['googleDrive', 'fileStorage'],
        paramsSchema: gsheetsExportParamsSchema,
        schedulerExportConfig: {
            downloadFileType: 'csv',
            fileExtension: '.csv',
            supportsPivot: true,
            supportsCustomLabels: true,
            supportsHiddenFields: true,
            supportsColumnOrder: true,
        },
    },
};

export const getAllExportFormats = (): ExportFormatDefinition[] =>
    Object.values(EXPORT_FORMAT_REGISTRY);

export function getExportFormatDefinition(
    format: ExportFormat,
): ExportFormatDefinition | undefined {
    return EXPORT_FORMAT_REGISTRY[format];
}

export const getExportFormatsForMode = (
    mode: ExportMode,
): ExportFormatDefinition[] =>
    getAllExportFormats().filter((def) => def.mode === mode);

export const getExportFormatsForCapability = (
    capability: ExportCapability,
): ExportFormatDefinition[] =>
    getAllExportFormats().filter((def) =>
        def.capabilities.includes(capability),
    );

export function validateExportParams(
    params: unknown,
): DashboardExportParams {
    return dashboardExportParamsSchema.parse(params);
}

export function safeValidateExportParams(
    params: unknown,
):
    | { success: true; data: DashboardExportParams }
    | { success: false; error: z.ZodError } {
    const result = dashboardExportParamsSchema.safeParse(params);
    if (result.success) {
        return { success: true, data: result.data };
    }
    return { success: false, error: result.error };
}

export const isExportFormat = (value: string): value is ExportFormat =>
    Object.values(ExportFormat).includes(value as ExportFormat);

export enum SchedulerFormatCompat {
    CSV = 'csv',
    XLSX = 'xlsx',
    IMAGE = 'image',
    GSHEETS = 'gsheets',
    PDF = 'pdf',
}

export const schedulerFormatToExportFormat = (
    format: SchedulerFormatCompat,
): ExportFormat => {
    return format as unknown as ExportFormat;
};

export const exportFormatToSchedulerFormat = (
    format: ExportFormat,
): SchedulerFormatCompat => {
    return format as unknown as SchedulerFormatCompat;
};

export type DashboardExportRequest = {
    projectUuid: string;
    dashboardUuid: string;
    params: DashboardExportParams;
};

export type ExportSuccessResult = {
    format: ExportFormat;
    success: true;
    data: Record<string, unknown>;
};

export type ExportErrorResult = {
    format: ExportFormat;
    success: false;
    error: {
        code: string;
        message: string;
        details?: Record<string, unknown>;
    };
};

export type DashboardExportResult = ExportSuccessResult | ExportErrorResult;

export enum ExportResultType {
    IMAGE_URL = 'image_url',
    PDF_URL = 'pdf_url',
    DOWNLOAD_URL = 'download_url',
    JOB_ID = 'job_id',
}

export type UnifiedExportResponse = {
    format: ExportFormat;
    resultType: ExportResultType;
    url?: string;
    jobId?: string;
    fileName?: string;
    width?: number;
    height?: number;
};

export type SchedulerExportContext = {
    userUuid: string;
    savedChartUuid?: string;
    dashboardUuid?: string;
    appUuid?: string;
    format: ExportFormat;
    options?: Record<string, unknown>;
    selectedTabs: string[] | null;
    schedulerUuid?: string;
    filters?: DashboardFilterRule[];
    parameters?: ParametersValuesMap;
    customViewportWidth?: number;
};

export type SchedulerExportImageResult = {
    imageUrl?: string;
    imageS3Key?: string;
    pdfFile?: { source: string; fileName: string };
};

export type SchedulerExportCsvResult = {
    csvUrl?: {
        path: string;
        filename: string;
        localPath: string;
        truncated: boolean;
    };
    csvUrls?: {
        path: string;
        filename: string;
        localPath: string;
        truncated: boolean;
    }[];
    failures?: PartialFailure[];
};

export type SchedulerExportResult = SchedulerExportImageResult &
    SchedulerExportCsvResult;
