import {
    Account,
    DashboardExportParams,
    DashboardExportRequest,
    DashboardExportResult,
    ExportErrorResult,
    ExportFormat,
    ExportResultType,
    ExportSuccessResult,
    getExportFormatDefinition,
    isExportFormat,
    isSchedulerCsvOptions,
    isSchedulerImageOptions,
    LightdashPage,
    SchedulerExportContext,
    SchedulerExportResult,
    safeValidateExportParams,
    UnifiedExportResponse,
    validateSelectedTabsParam,
} from '@lightdash/common';
import { nanoid } from 'nanoid';
import { LightdashAnalytics } from '../analytics/LightdashAnalytics';
import { LightdashConfig } from '../config/parseConfig';
import { CsvService } from './CsvService/CsvService';
import {
    ScreenshotContext,
    UnfurlService,
} from './UnfurlService/UnfurlService';

const EXPORT_ERROR_MESSAGES: Record<string, string> = {
    VALIDATION_ERROR: 'Export parameters are invalid',
    UNSUPPORTED_FORMAT: 'Unsupported export format',
    GENERATION_ERROR: 'Failed to generate export',
    UPLOAD_ERROR: 'Failed to upload export file',
};

function createExportError(
    format: ExportFormat,
    code: string,
    message: string,
    details?: Record<string, unknown>,
): ExportErrorResult {
    return {
        format,
        success: false,
        error: { code, message, details },
    };
}

function createExportSuccess(
    format: ExportFormat,
    data: Record<string, unknown>,
): ExportSuccessResult {
    return {
        format,
        success: true,
        data,
    };
}

type ExportServiceArguments = {
    lightdashConfig: LightdashConfig;
    analytics: LightdashAnalytics;
    csvService: CsvService;
    unfurlService: UnfurlService;
};

export class ExportService {
    lightdashConfig: LightdashConfig;

    analytics: LightdashAnalytics;

    csvService: CsvService;

    unfurlService: UnfurlService;

    constructor({
        lightdashConfig,
        analytics,
        csvService,
        unfurlService,
    }: ExportServiceArguments) {
        this.lightdashConfig = lightdashConfig;
        this.analytics = analytics;
        this.csvService = csvService;
        this.unfurlService = unfurlService;
    }

    validateExportRequest(
        params: unknown,
    ):
        | { valid: true; data: DashboardExportParams }
        | { valid: false; error: string } {
        if (!params || typeof params !== 'object') {
            return { valid: false, error: 'Export params must be an object' };
        }

        const p = params as Record<string, unknown>;
        const format = p.format;

        if (!isExportFormat(format)) {
            return {
                valid: false,
                error: `Unsupported export format: ${String(format)}`,
            };
        }

        const validation = safeValidateExportParams(params);
        if (!validation.success) {
            return { valid: false, error: validation.error.message };
        }

        return { valid: true, data: validation.data };
    }

    async executeDashboardExport(
        request: DashboardExportRequest,
        account: Account,
    ): Promise<DashboardExportResult> {
        const validation = safeValidateExportParams(request.params);
        if (!validation.success) {
            return createExportError(
                request.params.format,
                'VALIDATION_ERROR',
                validation.error.message,
                { issues: validation.error.issues },
            );
        }

        const params = validation.data;

        if (params.selectedTabs) {
            const tabValidation = validateSelectedTabsParam(params.selectedTabs);
            if (!tabValidation.success) {
                return createExportError(
                    params.format,
                    'VALIDATION_ERROR',
                    tabValidation.error,
                );
            }
        }

        const dashboardUuid = request.dashboardUuid;

        switch (params.format) {
            case ExportFormat.IMAGE:
                return this.executeImageExport(
                    dashboardUuid,
                    account,
                    params,
                );
            case ExportFormat.PDF:
                return this.executePdfExport(
                    dashboardUuid,
                    account,
                    params,
                );
            case ExportFormat.CSV:
                return this.executeCsvExport(
                    dashboardUuid,
                    account,
                    params,
                );
            case ExportFormat.GSHEETS:
                return this.executeGsheetsExport(
                    dashboardUuid,
                    account,
                    params,
                );
            default:
                return createExportError(
                    params.format,
                    'UNSUPPORTED_FORMAT',
                    `Format ${params.format} is not supported for direct export`,
                );
        }
    }

    private async executeImageExport(
        dashboardUuid: string,
        account: Account,
        params: Extract<DashboardExportParams, { format: ExportFormat.IMAGE }>,
    ): Promise<DashboardExportResult> {
        try {
            const imageUrl = await this.unfurlService.exportDashboard(
                dashboardUuid,
                params.queryFilters,
                params.gridWidth,
                account,
                params.selectedTabs ?? null,
            );
            return createExportSuccess(ExportFormat.IMAGE, {
                imageUrl,
                width: params.width,
                height: params.height,
            });
        } catch (err: unknown) {
            const message =
                err instanceof Error ? err.message : 'Unknown error';
            return createExportError(
                ExportFormat.IMAGE,
                'GENERATION_ERROR',
                message,
            );
        }
    }

    private async executePdfExport(
        dashboardUuid: string,
        account: Account,
        params: Extract<DashboardExportParams, { format: ExportFormat.PDF }>,
    ): Promise<DashboardExportResult> {
        try {
            const imageUrl = await this.unfurlService.exportDashboard(
                dashboardUuid,
                params.queryFilters,
                params.gridWidth,
                account,
                params.selectedTabs ?? null,
            );
            return createExportSuccess(ExportFormat.PDF, {
                imageUrl,
            });
        } catch (err: unknown) {
            const message =
                err instanceof Error ? err.message : 'Unknown error';
            return createExportError(
                ExportFormat.PDF,
                'GENERATION_ERROR',
                message,
            );
        }
    }

    private async executeCsvExport(
        dashboardUuid: string,
        account: Account,
        params: Extract<DashboardExportParams, { format: ExportFormat.CSV }>,
    ): Promise<DashboardExportResult> {
        try {
            const result = await this.csvService.scheduleExportCsvDashboard(
                account,
                dashboardUuid,
                params.filters ?? {},
                params.selectedTabs ?? null,
                params.dateZoomGranularity,
            );
            return createExportSuccess(ExportFormat.CSV, {
                jobId: result.jobId,
            });
        } catch (err: unknown) {
            const message =
                err instanceof Error ? err.message : 'Unknown error';
            return createExportError(
                ExportFormat.CSV,
                'GENERATION_ERROR',
                message,
            );
        }
    }

    private async executeGsheetsExport(
        dashboardUuid: string,
        account: Account,
        params: Extract<DashboardExportParams, { format: ExportFormat.GSHEETS }>,
    ): Promise<DashboardExportResult> {
        try {
            const def = getExportFormatDefinition(ExportFormat.GSHEETS);
            if (!def?.capabilities.includes('googleDrive')) {
                return createExportError(
                    ExportFormat.GSHEETS,
                    'UPLOAD_ERROR',
                    'Google Drive integration not available',
                );
            }

            const result = await this.csvService.scheduleExportCsvDashboard(
                account,
                dashboardUuid,
                params.filters ?? {},
                params.selectedTabs ?? null,
                params.dateZoomGranularity,
            );
            return createExportSuccess(ExportFormat.GSHEETS, {
                jobId: result.jobId,
            });
        } catch (err: unknown) {
            const message =
                err instanceof Error ? err.message : 'Unknown error';
            return createExportError(
                ExportFormat.GSHEETS,
                'GENERATION_ERROR',
                message,
            );
        }
    }

    getExportErrorMessage(code: string): string {
        return EXPORT_ERROR_MESSAGES[code] ?? 'Export failed';
    }

    async executeDashboardExportUnified(
        request: DashboardExportRequest,
        account: Account,
    ): Promise<UnifiedExportResponse> {
        const result = await this.executeDashboardExport(request, account);

        if (!result.success) {
            throw new Error(result.error.message);
        }

        const format = result.format;
        const data = result.data;

        switch (format) {
            case ExportFormat.IMAGE:
                return {
                    format,
                    resultType: ExportResultType.IMAGE_URL,
                    url: data.imageUrl as string,
                    width: data.width as number,
                    height: data.height as number,
                };
            case ExportFormat.PDF:
                return {
                    format,
                    resultType: ExportResultType.PDF_URL,
                    url: data.imageUrl as string,
                };
            case ExportFormat.CSV:
            case ExportFormat.GSHEETS:
                return {
                    format,
                    resultType: ExportResultType.JOB_ID,
                    jobId: data.jobId as string,
                };
            default:
                throw new Error(`Unsupported format: ${format}`);
        }
    }

    validateSchedulerExport(
        context: SchedulerExportContext,
    ): { valid: true } | { valid: false; error: string } {
        if (!isExportFormat(context.format)) {
            return {
                valid: false,
                error: `Unsupported export format: ${context.format}`,
            };
        }

        const def = getExportFormatDefinition(context.format);
        if (!def) {
            return {
                valid: false,
                error: `No definition found for format: ${context.format}`,
            };
        }

        if (context.selectedTabs) {
            const tabValidation = validateSelectedTabsParam(
                context.selectedTabs,
            );
            if (!tabValidation.success) {
                return {
                    valid: false,
                    error: tabValidation.error,
                };
            }
        }

        return { valid: true };
    }

    async executeSchedulerImageExport(
        context: SchedulerExportContext,
        {
            minimalUrl,
            pageType,
            gridWidth,
            jobId,
        }: {
            minimalUrl: string;
            pageType: LightdashPage;
            gridWidth?: number;
            jobId: string;
        },
    ): Promise<SchedulerExportResult> {
        const imageId = `slack-image-notification-${nanoid()}`;
        const imageOptions =
            context.options && isSchedulerImageOptions(context.options)
                ? context.options
                : undefined;

        const result = await this.unfurlService.unfurlImage({
            url: minimalUrl,
            lightdashPage: pageType,
            imageId,
            authUserUuid: context.userUuid,
            withPdf: imageOptions?.withPdf,
            gridWidth,
            context: ScreenshotContext.SCHEDULED_DELIVERY,
            contextId: jobId,
            selectedTabs: context.selectedTabs,
            sendNowSchedulerFilters: context.filters,
            sendNowSchedulerParameters: context.parameters,
        });

        return {
            imageUrl: result.imageUrl,
            imageS3Key: result.imageUrl ? `${imageId}.png` : undefined,
            pdfFile: result.pdfFile,
        };
    }

    async executeSchedulerPdfExport(
        context: SchedulerExportContext,
        {
            minimalUrl,
            pageType,
            gridWidth,
            jobId,
        }: {
            minimalUrl: string;
            pageType: LightdashPage;
            gridWidth?: number;
            jobId: string;
        },
    ): Promise<SchedulerExportResult> {
        const pdfId = `pdf-notification-${nanoid()}`;

        const result = await this.unfurlService.unfurlImage({
            url: minimalUrl,
            lightdashPage: pageType,
            imageId: pdfId,
            authUserUuid: context.userUuid,
            outputFormat: 'pdf',
            gridWidth,
            context: ScreenshotContext.SCHEDULED_DELIVERY,
            contextId: jobId,
            selectedTabs: context.selectedTabs,
            sendNowSchedulerFilters: context.filters,
            sendNowSchedulerParameters: context.parameters,
        });

        return {
            pdfFile: result.pdfFile,
        };
    }

    getSchedulerExportConfig(format: ExportFormat): {
        downloadFileType: 'csv' | 'xlsx';
        exportPivotedData: boolean;
        fileExtension: string;
        label: string;
        supportsPivot: boolean;
        supportsCustomLabels: boolean;
        supportsHiddenFields: boolean;
        supportsColumnOrder: boolean;
    } {
        const def = getExportFormatDefinition(format);
        const schedulerConfig = def?.schedulerExportConfig;
        return {
            downloadFileType: schedulerConfig?.downloadFileType ?? 'csv',
            exportPivotedData: true,
            fileExtension: schedulerConfig?.fileExtension ?? '.csv',
            label: def?.label ?? format,
            supportsPivot: schedulerConfig?.supportsPivot ?? true,
            supportsCustomLabels: schedulerConfig?.supportsCustomLabels ?? true,
            supportsHiddenFields: schedulerConfig?.supportsHiddenFields ?? true,
            supportsColumnOrder: schedulerConfig?.supportsColumnOrder ?? true,
        };
    }

    validateSchedulerCsvOptions(options: unknown): {
        formatted: boolean;
        limit?: number;
        exportPivotedData: boolean;
    } {
        if (isSchedulerCsvOptions(options)) {
            return {
                formatted: options.formatted !== false,
                limit: options.limit,
                exportPivotedData: options.exportPivotedData !== false,
            };
        }
        return {
            formatted: true,
            exportPivotedData: true,
        };
    }

    getSchedulerCsvLimit(csvOptions: {
        formatted: boolean;
        limit?: 'table' | 'all' | number;
        exportPivotedData: boolean;
    }): number | null | undefined {
        switch (csvOptions.limit) {
            case 'table':
            case undefined:
                return undefined;
            case 'all':
                return null;
            default:
                return csvOptions.limit;
        }
    }

    parseAnalyticsLimit(limit: number | undefined): 'unlimited' | number {
        return limit === undefined ? 'unlimited' : limit;
    }

    wrapSingleChartExportResult(args: {
        chartName: string;
        downloadResult: {
            fileUrl: string;
            s3FileUrl?: string;
        };
    }): {
        filename: string;
        path: string;
        localPath: string;
        truncated: boolean;
    } {
        const { chartName, downloadResult } = args;
        return {
            filename: this.generateFileId(chartName),
            path: downloadResult.fileUrl,
            localPath: downloadResult.s3FileUrl ?? downloadResult.fileUrl,
            truncated: false,
        };
    }

    generateFileId(name: string): string {
        const safeName = name
            .replace(/[^\w\s-]/g, '')
            .trim()
            .slice(0, 60);
        return safeName;
    }

    mergeSchedulerParameters(args: {
        dashboardParameters?: Record<
            string,
            { value: string | number }
        >;
        schedulerParameters?: Record<string, string | number>;
    }): Record<string, string | number> {
        const { dashboardParameters, schedulerParameters } = args;

        const convertedDashboardParameters: Record<string, string | number> =
            Object.fromEntries(
                Object.entries(dashboardParameters ?? {}).map(
                    ([key, param]) => [key, param.value],
                ),
            );

        return {
            ...convertedDashboardParameters,
            ...schedulerParameters,
        };
    }
}
