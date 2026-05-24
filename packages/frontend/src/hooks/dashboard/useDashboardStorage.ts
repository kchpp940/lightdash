import {
    type CreateDashboardChartTile,
    type DashboardFilters,
    type DashboardTab,
    type DashboardTile,
} from '@lightdash/common';
import { useCallback, useEffect, useState } from 'react';
import { DASHBOARD_STORAGE_KEYS } from '../../providers/Dashboard/dashboardStateAdapter/dashboardStateStorage';

const getIsEditingDashboardChart = () => {
    return (
        !!sessionStorage.getItem(DASHBOARD_STORAGE_KEYS.FROM_DASHBOARD) ||
        !!sessionStorage.getItem(DASHBOARD_STORAGE_KEYS.DASHBOARD_UUID)
    );
};

const useDashboardStorage = () => {
    const [isEditingDashboardChart, setIsEditingDashboardChart] = useState(
        getIsEditingDashboardChart(),
    );

    // Update isEditingDashboardChart when storage changes, so that NavBar can update accordingly
    useEffect(() => {
        const handleStorage = () => {
            setIsEditingDashboardChart(getIsEditingDashboardChart());
        };

        window.addEventListener('storage', handleStorage);
        return () => window.removeEventListener('storage', handleStorage);
    }, []);

    const clearIsEditingDashboardChart = useCallback(() => {
        sessionStorage.removeItem(DASHBOARD_STORAGE_KEYS.FROM_DASHBOARD);
        sessionStorage.removeItem(DASHBOARD_STORAGE_KEYS.DASHBOARD_UUID);
        // Trigger storage event to update NavBar
        window.dispatchEvent(new Event('storage'));
    }, []);

    const getEditingDashboardInfo = useCallback(() => {
        const dashboardUuid = sessionStorage.getItem(
            DASHBOARD_STORAGE_KEYS.DASHBOARD_UUID,
        );
        return {
            name: sessionStorage.getItem(DASHBOARD_STORAGE_KEYS.FROM_DASHBOARD),
            dashboardUuid,
            activeTabUuid: dashboardUuid
                ? sessionStorage.getItem(
                      DASHBOARD_STORAGE_KEYS.ACTIVE_TAB(dashboardUuid),
                  )
                : null,
        };
    }, []);

    const setDashboardChartInfo = useCallback(
        (dashboardData: { name: string; dashboardUuid: string }) => {
            sessionStorage.setItem(
                DASHBOARD_STORAGE_KEYS.FROM_DASHBOARD,
                dashboardData.name,
            );
            sessionStorage.setItem(
                DASHBOARD_STORAGE_KEYS.DASHBOARD_UUID,
                dashboardData.dashboardUuid,
            );
            // Trigger storage event to update NavBar
            window.dispatchEvent(new Event('storage'));
        },
        [],
    );

    const getHasDashboardChanges = useCallback(() => {
        const dashboardUuid = sessionStorage.getItem(
            DASHBOARD_STORAGE_KEYS.DASHBOARD_UUID,
        );
        if (!dashboardUuid) return false;
        try {
            return JSON.parse(
                sessionStorage.getItem(
                    DASHBOARD_STORAGE_KEYS.HAS_CHANGES(dashboardUuid),
                ) ?? 'false',
            );
        } catch {
            return false;
        }
    }, []);

    const getDashboardActiveTabUuid = useCallback((dashboardUuid: string) => {
        return sessionStorage.getItem(
            DASHBOARD_STORAGE_KEYS.ACTIVE_TAB(dashboardUuid),
        );
    }, []);

    const clearDashboardStorage = useCallback(() => {
        const dashboardUuid = sessionStorage.getItem(
            DASHBOARD_STORAGE_KEYS.DASHBOARD_UUID,
        );
        sessionStorage.removeItem(DASHBOARD_STORAGE_KEYS.FROM_DASHBOARD);
        sessionStorage.removeItem(DASHBOARD_STORAGE_KEYS.DASHBOARD_UUID);
        if (dashboardUuid) {
            sessionStorage.removeItem(
                DASHBOARD_STORAGE_KEYS.UNSAVED_TILES(dashboardUuid),
            );
            sessionStorage.removeItem(
                DASHBOARD_STORAGE_KEYS.TABS(dashboardUuid),
            );
            sessionStorage.removeItem(
                DASHBOARD_STORAGE_KEYS.UNSAVED_FILTERS(dashboardUuid),
            );
            sessionStorage.removeItem(
                DASHBOARD_STORAGE_KEYS.ACTIVE_TAB(dashboardUuid),
            );
            sessionStorage.removeItem(
                DASHBOARD_STORAGE_KEYS.HAS_CHANGES(dashboardUuid),
            );
        }
        // Trigger storage event to update NavBar
        window.dispatchEvent(new Event('storage'));
    }, []);

    const storeDashboard = useCallback(
        (
            dashboardTiles: DashboardTile[] | undefined,
            dashboardFilters: DashboardFilters,
            haveTilesChanged: boolean,
            haveFiltersChanged: boolean,
            dashboardUuid: string | undefined,
            dashboardName: string | undefined,
            activeTabUuid?: string,
            dashboardTabs?: DashboardTab[],
        ) => {
            if (!dashboardUuid) return;
            sessionStorage.setItem(
                DASHBOARD_STORAGE_KEYS.FROM_DASHBOARD,
                dashboardName ?? '',
            );
            sessionStorage.setItem(
                DASHBOARD_STORAGE_KEYS.DASHBOARD_UUID,
                dashboardUuid,
            );
            sessionStorage.setItem(
                DASHBOARD_STORAGE_KEYS.UNSAVED_TILES(dashboardUuid),
                JSON.stringify(dashboardTiles ?? []),
            );
            if (dashboardTabs && dashboardTabs.length > 0) {
                sessionStorage.setItem(
                    DASHBOARD_STORAGE_KEYS.TABS(dashboardUuid),
                    JSON.stringify(dashboardTabs),
                );
            }
            if (
                dashboardFilters.dimensions.length > 0 ||
                dashboardFilters.metrics.length > 0
            ) {
                sessionStorage.setItem(
                    DASHBOARD_STORAGE_KEYS.UNSAVED_FILTERS(dashboardUuid),
                    JSON.stringify(dashboardFilters),
                );
            }
            sessionStorage.setItem(
                DASHBOARD_STORAGE_KEYS.HAS_CHANGES(dashboardUuid),
                JSON.stringify(haveTilesChanged || haveFiltersChanged),
            );
            if (activeTabUuid) {
                sessionStorage.setItem(
                    DASHBOARD_STORAGE_KEYS.ACTIVE_TAB(dashboardUuid),
                    activeTabUuid,
                );
            }
            // Trigger storage event to update NavBar
            window.dispatchEvent(new Event('storage'));
        },
        [],
    );

    const getUnsavedDashboardTiles = useCallback(
        (dashboardUuid: string): DashboardTile[] => {
            try {
                return JSON.parse(
                    sessionStorage.getItem(
                        DASHBOARD_STORAGE_KEYS.UNSAVED_TILES(dashboardUuid),
                    ) ?? '[]',
                );
            } catch {
                return [];
            }
        },
        [],
    );

    const setUnsavedDashboardTiles = useCallback(
        (
            dashboardUuid: string,
            unsavedDashboardTiles: Array<
                DashboardTile | CreateDashboardChartTile
            >,
        ) => {
            sessionStorage.setItem(
                DASHBOARD_STORAGE_KEYS.UNSAVED_TILES(dashboardUuid),
                JSON.stringify(unsavedDashboardTiles),
            );
        },
        [],
    );

    return {
        storeDashboard,
        clearDashboardStorage,
        isEditingDashboardChart,
        getIsEditingDashboardChart,
        getEditingDashboardInfo,
        setDashboardChartInfo,
        clearIsEditingDashboardChart,
        getHasDashboardChanges,
        getUnsavedDashboardTiles,
        setUnsavedDashboardTiles,
        getDashboardActiveTabUuid,
    };
};

export default useDashboardStorage;
