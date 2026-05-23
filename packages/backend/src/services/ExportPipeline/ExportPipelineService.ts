import {
    applyDimensionOverrides,
    DownloadFileType,
    ExportConfig,
    ExportFormat,
    getColumnOrderFromVizTableConfig,
    getCustomLabelsFromTableConfig,
    getCustomLabelsFromVizTableConfig,
    getDownloadPivotOptions,
    getHiddenFieldsFromVizTableConfig,
    getHiddenTableFields,
    isVizTableConfig,
    LightdashPage,
    type DashboardFilterRule,
    type ParametersValuesMap,
    type ResolvedExportContext,
    ScreenshotContext,
    type DownloadHints,
} from '@lightdash/common';
import { LightdashConfig } from '../../config/parseConfig';
import { DashboardModel } from '../../models/DashboardModel/DashboardModel';
import { SavedChartModel } from '../../models/SavedChartModel';
import { SavedSqlModel } from '../../models/SavedSqlModel';
import { AppModel } from '../../models/AppModel';
import { BaseService } from '../BaseService';

export type ExportPipelineServiceArguments = {
    lightdashConfig: LightdashConfig;
    savedChartModel: SavedChartModel;
    savedSqlModel: SavedSqlModel;
    dashboardModel: DashboardModel;
    appModel: AppModel;
};

export type UnfurlArgs = {
    url: string;
    lightdashPage: LightdashPage;
    imageId: string;
    authUserUuid: string;
    withPdf?: boolean;
    outputFormat?: 'image' | 'pdf';
    gridWidth?: number;
    context: ScreenshotContext;
    contextId?: string;
    selectedTabs: string[] | null;
    sendNowSchedulerFilters?: DashboardFilterRule[];
    sendNowSchedulerParameters?: ParametersValuesMap;
};

export class ExportPipelineService extends BaseService {
    lightdashConfig: LightdashConfig;

    savedChartModel: SavedChartModel;

    savedSqlModel: SavedSqlModel;

    dashboardModel: DashboardModel;

    appModel: AppModel;

    constructor({
        lightdashConfig,
        savedChartModel,
        savedSqlModel,
        dashboardModel,
        appModel,
    }: ExportPipelineServiceArguments) {
        super();
        this.lightdashConfig = lightdashConfig;
        this.savedChartModel = savedChartModel;
        this.savedSqlModel = savedSqlModel;
        this.dashboardModel = dashboardModel;
        this.appModel = appModel;
    }

    async resolve(
        cfg: ExportConfig,
        extra: {
            userUuid: string;
            jobId?: string;
            context?: string;
            schedulerUuid?: string;
        },
    ): Promise<ResolvedExportContext> {
        const { resource, view } = cfg;

        switch (resource.kind) {
            case 'savedChart': {
                const chart = await this.savedChartModel.getSummary(
                    resource.savedChartUuid,
                );
                const url = `${this.lightdashConfig.siteUrl}/projects/${chart.projectUuid}/saved/${resource.savedChartUuid}`;
                const minimalUrl = `${this.lightdashConfig.headlessBrowser.internalLightdashHost}/minimal/projects/${chart.projectUuid}/saved/${resource.savedChartUuid}?context=${extra.context ?? ''}`;
                return {
                    filters: { dimensions: [], metrics: [], tableCalculations: [] },
                    parameters: {},
                    minimalUrl,
                    publicUrl: url,
                    page: {
                        name: chart.name,
                        description: chart.description,
                        pageType: LightdashPage.CHART,
                        organizationUuid: chart.organizationUuid,
                        projectUuid: chart.projectUuid,
                    },
                    downloadHints: this.buildDownloadHints(cfg),
                };
            }
            case 'dashboard': {
                const dashboard = await this.dashboardModel.getByIdOrSlug(
                    resource.dashboardUuid,
                );

                const dashboardFilters = { ...dashboard.filters };
                if (view?.runtimeFilters) {
                    dashboardFilters.dimensions = applyDimensionOverrides(
                        dashboard.filters,
                        view.runtimeFilters,
                    );
                }

                const dashboardParameters: ParametersValuesMap = Object.fromEntries(
                    Object.entries(dashboard.parameters || {}).map(
                        ([key, param]) => [key, param.value],
                    ),
                );
                const finalParameters: ParametersValuesMap = {
                    ...dashboardParameters,
                    ...(view?.runtimeParameters ?? {}),
                };

                const queryParams = new URLSearchParams();
                if (extra.schedulerUuid)
                    queryParams.set('schedulerUuid', extra.schedulerUuid);
                if (resource.selectedTabs)
                    queryParams.set(
                        'selectedTabs',
                        JSON.stringify(resource.selectedTabs),
                    );
                if (extra.context) queryParams.set('context', extra.context);

                const url = `${this.lightdashConfig.siteUrl}/projects/${dashboard.projectUuid}/dashboards/${resource.dashboardUuid}/view`;
                const minimalUrl = `${this.lightdashConfig.headlessBrowser.internalLightdashHost}/minimal/projects/${dashboard.projectUuid}/dashboards/${resource.dashboardUuid}${queryParams.toString() ? `?${queryParams.toString()}` : ''}`;

                return {
                    filters: dashboardFilters,
                    parameters: finalParameters,
                    minimalUrl,
                    publicUrl: url,
                    page: {
                        name: dashboard.name,
                        description: dashboard.description,
                        pageType: LightdashPage.DASHBOARD,
                        organizationUuid: dashboard.organizationUuid,
                        projectUuid: dashboard.projectUuid,
                    },
                    downloadHints: this.buildDownloadHints(cfg),
                };
            }
            case 'savedSql': {
                const chart = await this.savedSqlModel.getByUuid(
                    resource.savedSqlUuid,
                );
                const url = `${this.lightdashConfig.siteUrl}/projects/${chart.projectUuid}/sql-runner/${resource.savedSqlUuid}`;
                const minimalUrl = `${this.lightdashConfig.headlessBrowser.internalLightdashHost}/minimal/projects/${chart.projectUuid}/sql-runner/${resource.savedSqlUuid}`;
                return {
                    filters: { dimensions: [], metrics: [], tableCalculations: [] },
                    parameters: {},
                    minimalUrl,
                    publicUrl: url,
                    page: {
                        name: chart.name,
                        pageType: LightdashPage.SQL_CHART,
                        organizationUuid: chart.organizationUuid,
                        projectUuid: chart.projectUuid,
                    },
                    downloadHints: this.buildDownloadHints(cfg),
                };
            }
            case 'app': {
                const app = await this.appModel.findAppByUuid(resource.appUuid);
                const url = `${this.lightdashConfig.siteUrl}/projects/${app.project_uuid}/apps/${resource.appUuid}/preview`;
                const minimalUrl = `${this.lightdashConfig.headlessBrowser.internalLightdashHost}/minimal/projects/${app.project_uuid}/apps/${resource.appUuid}`;
                return {
                    filters: { dimensions: [], metrics: [], tableCalculations: [] },
                    parameters: {},
                    minimalUrl,
                    publicUrl: url,
                    page: {
                        name: app.name,
                        description: app.description,
                        pageType: LightdashPage.APP,
                        organizationUuid: app.organization_uuid,
                        projectUuid: app.project_uuid,
                    },
                    downloadHints: this.buildDownloadHints(cfg),
                };
            }
            default:
                throw new Error(
                    `Unknown export resource kind: ${(resource as { kind: string }).kind}`,
                );
        }
    }

    buildDownloadHints(cfg: ExportConfig): DownloadHints {
        const { format, data } = cfg;
        const fileType: 'csv' | 'xlsx' =
            format === ExportFormat.XLSX ? 'xlsx' : 'csv';
        const onlyRaw = data?.formatted === false;
        const limit = this.resolveLimit(data?.limit);

        return {
            exportPivotedData: data?.exportPivotedData ?? true,
            limit,
            onlyRaw,
            fileType,
        };
    }

    async buildChartDownloadHints(
        cfg: ExportConfig,
        savedChartUuid: string,
    ): Promise<DownloadHints> {
        const base = this.buildDownloadHints(cfg);
        const chart = await this.savedChartModel.get(savedChartUuid);
        const { pivotConfig, exportPivotedData } = getDownloadPivotOptions(
            chart,
            base.exportPivotedData,
        );
        return {
            ...base,
            pivotConfig,
            exportPivotedData,
            customLabels: getCustomLabelsFromTableConfig(
                chart.chartConfig.config,
            ),
            hiddenFields: getHiddenTableFields(chart.chartConfig),
            columnOrder: chart.tableConfig.columnOrder,
        };
    }

    async buildSqlChartDownloadHints(
        cfg: ExportConfig,
        savedSqlUuid: string,
    ): Promise<DownloadHints> {
        const base = this.buildDownloadHints(cfg);
        const chart = await this.savedSqlModel.getByUuid(savedSqlUuid);
        const vizConfig = isVizTableConfig(chart.config) ? chart.config : undefined;
        return {
            ...base,
            customLabels: getCustomLabelsFromVizTableConfig(vizConfig),
            hiddenFields: getHiddenFieldsFromVizTableConfig(vizConfig),
            columnOrder: getColumnOrderFromVizTableConfig(vizConfig),
        };
    }

    buildUnfurlArgs(
        ctx: ResolvedExportContext,
        cfg: ExportConfig,
        extra: {
            imageId: string;
            userUuid: string;
            context: ScreenshotContext;
            contextId?: string;
        },
    ): UnfurlArgs {
        const { view, format, withPdf } = cfg;
        return {
            url: ctx.minimalUrl,
            lightdashPage: ctx.page.pageType,
            imageId: extra.imageId,
            authUserUuid: extra.userUuid,
            withPdf:
                format === ExportFormat.PDF ? false : withPdf ?? false,
            outputFormat: format === ExportFormat.PDF ? 'pdf' : 'image',
            gridWidth: view?.customViewportWidth,
            context: extra.context,
            contextId: extra.contextId,
            selectedTabs:
                cfg.resource.kind === 'dashboard'
                    ? cfg.resource.selectedTabs ?? null
                    : null,
        };
    }

    buildExportCsvDashboardPayload(
        cfg: ExportConfig,
        ctx: ResolvedExportContext,
        extra: {
            userUuid: string;
        },
    ) {
        if (cfg.resource.kind !== 'dashboard') {
            throw new Error(
                'buildExportCsvDashboardPayload only supports dashboard resources',
            );
        }
        return {
            dashboardUuid: cfg.resource.dashboardUuid,
            dashboardFilters: ctx.filters,
            dateZoomGranularity: cfg.view?.dateZoomGranularity,
            selectedTabs: cfg.resource.selectedTabs ?? null,
            organizationUuid: ctx.page.organizationUuid,
            projectUuid: ctx.page.projectUuid,
            userUuid: extra.userUuid,
            schedulerUuid: undefined,
        };
    }

    toDownloadFileType(
        hints: DownloadHints,
    ): DownloadFileType.CSV | DownloadFileType.XLSX {
        return hints.fileType === 'xlsx'
            ? DownloadFileType.XLSX
            : DownloadFileType.CSV;
    }

    private resolveLimit(
        limit: 'table' | 'all' | number | undefined,
    ): number | null | undefined {
        switch (limit) {
            case 'table':
            case undefined:
                return undefined;
            case 'all':
                return null;
            default:
                return limit;
        }
    }
}
