import express, { type Router } from 'express';
import {
    ExportConfig,
    ExportFormat,
    ScreenshotContext,
} from '@lightdash/common';
import {
    allowApiKeyAuthentication,
    isAuthenticated,
    unauthorisedInDemo,
} from '../controllers/authentication';

export const dashboardRouter: Router = express.Router({ mergeParams: true });

dashboardRouter.get(
    '/:dashboardUuidOrSlug',
    allowApiKeyAuthentication,
    isAuthenticated,
    async (req, res, next) => {
        try {
            res.json({
                status: 'ok',
                results: await req.services
                    .getDashboardService()
                    .getByIdOrSlug(req.user!, req.params.dashboardUuidOrSlug, {
                        projectUuid:
                            typeof req.query.projectUuid === 'string'
                                ? req.query.projectUuid
                                : undefined,
                    }),
            });
        } catch (e) {
            next(e);
        }
    },
);

dashboardRouter.get(
    '/:dashboardUuid/views',
    allowApiKeyAuthentication,
    isAuthenticated,
    async (req, res, next) => {
        req.services
            .getAnalyticsService()
            .getDashboardViews(req.params.dashboardUuid)
            .then((results) => {
                res.json({
                    status: 'ok',
                    results,
                });
            })
            .catch(next);
    },
);

dashboardRouter.patch(
    '/:dashboardUuidOrSlug',
    allowApiKeyAuthentication,
    isAuthenticated,
    unauthorisedInDemo,
    async (req, res, next) => {
        try {
            res.json({
                status: 'ok',
                results: await req.services
                    .getDashboardService()
                    .update(
                        req.user!,
                        req.params.dashboardUuidOrSlug,
                        req.body,
                    ),
            });
        } catch (e) {
            next(e);
        }
    },
);

dashboardRouter.patch(
    '/:dashboardUuid/pinning',
    allowApiKeyAuthentication,
    isAuthenticated,
    unauthorisedInDemo,
    async (req, res, next) => {
        try {
            res.json({
                status: 'ok',
                results: await req.services
                    .getDashboardService()
                    .togglePinning(req.user!, req.params.dashboardUuid),
            });
        } catch (e) {
            next(e);
        }
    },
);

dashboardRouter.delete(
    '/:dashboardUuid',
    allowApiKeyAuthentication,
    isAuthenticated,
    unauthorisedInDemo,
    async (req, res, next) => {
        try {
            await req.services
                .getDashboardService()
                .delete(req.user!, req.params.dashboardUuid);
            res.json({
                status: 'ok',
                results: undefined,
            });
        } catch (e) {
            next(e);
        }
    },
);

dashboardRouter.post(
    '/availableFilters',
    allowApiKeyAuthentication,
    isAuthenticated,
    async (req, res, next) => {
        try {
            const results = await req.services
                .getProjectService()
                .getAvailableFiltersForSavedQueries(req.account!, req.body);

            res.json({
                status: 'ok',
                results,
            });
        } catch (e) {
            next(e);
        }
    },
);

dashboardRouter.post(
    '/:dashboardUuid/export',
    allowApiKeyAuthentication,
    isAuthenticated,
    async (req, res, next) => {
        try {
            const dashboardUuid = req.params.dashboardUuid;

            const exportConfig: ExportConfig = {
                format: req.body.format ?? ExportFormat.PDF,
                resource: {
                    kind: 'dashboard',
                    dashboardUuid,
                    selectedTabs: req.body.selectedTabs ?? null,
                },
                view: {
                    customViewportWidth: req.body.gridWidth,
                    runtimeFilters: req.body.filters,
                    runtimeParameters: req.body.parameters,
                },
                data: req.body.data,
                withPdf: req.body.withPdf,
            };

            const pipeline = req.services.getExportPipelineService();
            const ctx = await pipeline.resolve(exportConfig, {
                userUuid: req.user!.userUuid,
                context: ScreenshotContext.EXPORT_DASHBOARD,
            });

            if (
                exportConfig.format === ExportFormat.PDF ||
                exportConfig.format === ExportFormat.IMAGE
            ) {
                const unfurlArgs = pipeline.buildUnfurlArgs(
                    ctx,
                    exportConfig,
                    {
                        imageId: `dashboard-export-${dashboardUuid}`,
                        userUuid: req.user!.userUuid,
                        context: ScreenshotContext.EXPORT_DASHBOARD,
                    },
                );
                const result = await req.services
                    .getUnfurlService()
                    .unfurlImage({
                        ...unfurlArgs,
                        sendNowSchedulerFilters:
                            exportConfig.view?.runtimeFilters,
                        sendNowSchedulerParameters:
                            exportConfig.view?.runtimeParameters,
                    });
                res.json({
                    status: 'ok',
                    results: result.imageUrl,
                });
            } else if (
                exportConfig.format === ExportFormat.CSV ||
                exportConfig.format === ExportFormat.XLSX
            ) {
                const payload = pipeline.buildExportCsvDashboardPayload(
                    exportConfig,
                    ctx,
                    { userUuid: req.user!.userUuid },
                );
                const results = await req.services
                    .getCsvService()
                    .scheduleExportCsvDashboard(
                        req.account!,
                        dashboardUuid,
                        payload.dashboardFilters,
                        payload.selectedTabs,
                        payload.dateZoomGranularity,
                    );
                res.json({
                    status: 'ok',
                    results,
                });
            } else {
                res.json({
                    status: 'ok',
                    results: await req.services
                        .getUnfurlService()
                        .exportDashboard(
                            dashboardUuid,
                            req.body.queryFilters ?? '',
                            req.body.gridWidth,
                            req.user!,
                            req.body.selectedTabs,
                        ),
                });
            }
        } catch (e) {
            next(e);
        }
    },
);

dashboardRouter.post(
    '/:dashboardUuid/exportCsv',
    allowApiKeyAuthentication,
    isAuthenticated,
    async (req, res, next) => {
        try {
            const { selectedTabs, filters, dateZoomGranularity } = req.body;
            const validatedSelectedTabs =
                Array.isArray(selectedTabs) &&
                selectedTabs.length > 0 &&
                selectedTabs.every((t: unknown) => typeof t === 'string')
                    ? (selectedTabs as string[])
                    : null;

            const exportConfig: ExportConfig = {
                format: ExportFormat.CSV,
                resource: {
                    kind: 'dashboard',
                    dashboardUuid: req.params.dashboardUuid,
                    selectedTabs: validatedSelectedTabs,
                },
                view: {
                    runtimeFilters: filters,
                    dateZoomGranularity,
                },
            };

            const pipeline = req.services.getExportPipelineService();
            const ctx = await pipeline.resolve(exportConfig, {
                userUuid: req.user!.userUuid,
                context: ScreenshotContext.EXPORT_DASHBOARD,
            });
            const payload = pipeline.buildExportCsvDashboardPayload(
                exportConfig,
                ctx,
                { userUuid: req.user!.userUuid },
            );
            const results = await req.services
                .getCsvService()
                .scheduleExportCsvDashboard(
                    req.account!,
                    req.params.dashboardUuid,
                    payload.dashboardFilters,
                    payload.selectedTabs,
                    payload.dateZoomGranularity,
                );

            res.json({
                status: 'ok',
                results,
            });
        } catch (e) {
            next(e);
        }
    },
);
