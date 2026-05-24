import type {
    DashboardFilters,
    DashboardParameterValue,
    DashboardParameters,
    DateGranularity,
} from '@lightdash/common';

export type DashboardStateAdapter = {
    filters: DashboardFilters;
    temporaryFilters: DashboardFilters;
    parameters: DashboardParameters;
    dateZoom?: DateGranularity | string;
    timezone?: string;
};

export const EMPTY_DASHBOARD_FILTERS: DashboardFilters = {
    dimensions: [],
    metrics: [],
    tableCalculations: [],
};

export const EMPTY_DASHBOARD_STATE: DashboardStateAdapter = {
    filters: EMPTY_DASHBOARD_FILTERS,
    temporaryFilters: EMPTY_DASHBOARD_FILTERS,
    parameters: {},
};

export const createDashboardState = (
    overrides: Partial<DashboardStateAdapter> = {},
): DashboardStateAdapter => ({
    ...EMPTY_DASHBOARD_STATE,
    ...overrides,
});

export const hasFiltersApplied = (state: DashboardStateAdapter): boolean =>
    state.filters.dimensions.length > 0 ||
    state.filters.metrics.length > 0 ||
    state.filters.tableCalculations.length > 0;

export const hasTemporaryFiltersApplied = (
    state: DashboardStateAdapter,
): boolean =>
    state.temporaryFilters.dimensions.length > 0 ||
    state.temporaryFilters.metrics.length > 0 ||
    state.temporaryFilters.tableCalculations.length > 0;

export const hasParametersApplied = (
    state: DashboardStateAdapter,
): boolean => Object.keys(state.parameters).length > 0;

export const parameterValueToSerializable = (
    value: DashboardParameterValue['value'],
): string | number | string[] | number[] | undefined => {
    if (value === null || value === undefined || value === '') return undefined;
    return value;
};
