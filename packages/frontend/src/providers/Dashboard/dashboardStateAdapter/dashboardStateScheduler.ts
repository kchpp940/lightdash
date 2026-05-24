import {
    applyDimensionOverrides,
    compressDashboardFiltersToParam,
    type DashboardFilterRule,
    type DashboardFilters,
    type DashboardParameters,
    type ParametersValuesMap,
} from '@lightdash/common';

export const EMPTY_SCHEDULER_FILTERS: DashboardFilterRule[] = [];
export const EMPTY_SCHEDULER_PARAMETERS: ParametersValuesMap = {};

export const convertSchedulerFiltersToDashboardFilters = (
    schedulerFilters: DashboardFilterRule[] | undefined,
): DashboardFilters => ({
    dimensions: schedulerFilters ?? [],
    metrics: [],
    tableCalculations: [],
});

export const convertDashboardFiltersToSchedulerFilters = (
    filters: DashboardFilters,
): DashboardFilterRule[] => filters.dimensions ?? [];

export const convertSchedulerParametersToDashboardParameters = (
    schedulerParameters: ParametersValuesMap | undefined,
): DashboardParameters => {
    if (!schedulerParameters) return {};
    return Object.fromEntries(
        Object.entries(schedulerParameters).map(([key, value]) => [
            key,
            { parameterName: key, value },
        ]),
    );
};

export const convertDashboardParametersToSchedulerParameters = (
    parameters: DashboardParameters,
): ParametersValuesMap => {
    return Object.entries(parameters).reduce((acc, [key, param]) => {
        if (
            param.value !== null &&
            param.value !== undefined &&
            param.value !== ''
        ) {
            acc[key] = param.value;
        }
        return acc;
    }, {} as ParametersValuesMap);
};

export const hasSchedulerParameters = (
    params: ParametersValuesMap | undefined,
): boolean =>
    !!params &&
    Object.values(params).some(
        (value) => value !== null && value !== '' && value !== undefined,
    );

export const hasSchedulerFilters = (
    filters: DashboardFilterRule[] | undefined,
): boolean => !!filters && filters.length > 0;

export const buildSchedulerFilterQueryString = (
    dashboardFilters: DashboardFilterRule[],
    schedulerFilters: DashboardFilterRule[] | undefined,
): string => {
    if (!schedulerFilters) return '';
    const overriddenDimensions = applyDimensionOverrides(
        dashboardFilters,
        schedulerFilters,
    );
    const compressed = compressDashboardFiltersToParam({
        dimensions: overriddenDimensions,
        metrics: [],
        tableCalculations: [],
    });
    return `?filters=${encodeURIComponent(JSON.stringify(compressed))}`;
};
