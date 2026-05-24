import express, { type Router } from 'express';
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
            const { dashboardUuid } = req.params;
            const projectUuid =
                typeof req.query.projectUuid === 'string'
                    ? req.query.projectUuid
                    : undefined;

            const format = (req.body.format ?? 'image') as string;

            const exportParams = {
                format,
                ...req.body,
            };

            const result = await req.services
                .getExportService()
                .executeDashboardExportUnified(
                    {
                        projectUuid: projectUuid ?? '',
                        dashboardUuid,
                        params: exportParams,
                    },
                    req.account!,
                );

            res.json({
                status: 'ok',
                results: result,
            });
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
            const { dashboardUuid } = req.params;
            const projectUuid =
                typeof req.query.projectUuid === 'string'
                    ? req.query.projectUuid
                    : undefined;

            const result = await req.services
                .getExportService()
                .executeDashboardExportUnified(
                    {
                        projectUuid: projectUuid ?? '',
                        dashboardUuid,
                        params: {
                            format: 'csv',
                            ...req.body,
                        },
                    },
                    req.account!,
                );

            res.json({
                status: 'ok',
                results: result,
            });
        } catch (e) {
            next(e);
        }
    },
);
