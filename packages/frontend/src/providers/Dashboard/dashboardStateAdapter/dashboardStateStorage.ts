export const DASHBOARD_STORAGE_KEYS = {
    UNSAVED_FILTERS: (dashboardUuid: string) =>
        `unsavedDashboardFilters:${dashboardUuid}`,
    UNSAVED_TILES: (dashboardUuid: string) =>
        `unsavedDashboardTiles:${dashboardUuid}`,
    TABS: (dashboardUuid: string) => `dashboardTabs:${dashboardUuid}`,
    ACTIVE_TAB: (dashboardUuid: string) => `activeTabUuid:${dashboardUuid}`,
    HAS_CHANGES: (dashboardUuid: string) =>
        `hasDashboardChanges:${dashboardUuid}`,
    FROM_DASHBOARD: 'fromDashboard',
    DASHBOARD_UUID: 'dashboardUuid',
    SEND_NOW_SCHEDULER_FILTERS: 'sendNowSchedulerFilters',
    SEND_NOW_SCHEDULER_PARAMETERS: 'sendNowSchedulerParameters',
} as const;
