import {
    QueryExecutionContext,
    type DashboardFilters,
    type DashboardParameters,
    type DateGranularity,
    type ExecuteAsyncDashboardChartRequestParams,
    type ExecuteAsyncMetricQueryRequestParams,
    type MetricQuery,
    type ParametersValuesMap,
    type SortField,
    type DateZoom as ApiDateZoom,
} from '@lightdash/common';

export const EMPTY_PARAMETERS_VALUES: ParametersValuesMap = {};

export const buildDateZoomQueryParam = (
    granularity: DateGranularity | string | undefined,
): ApiDateZoom | undefined => {
    if (!granularity) return undefined;
    return { granularity };
};

export const convertDashboardParametersToQueryParams = (
    parameters: DashboardParameters,
): ParametersValuesMap => {
    return Object.entries(parameters).reduce((acc, [key, parameter]) => {
        if (
            parameter.value !== null &&
            parameter.value !== undefined &&
            parameter.value !== ''
        ) {
            acc[key] = parameter.value;
        }
        return acc;
    }, {} as ParametersValuesMap);
};

export const convertQueryParamsToDashboardParameters = (
    params: ParametersValuesMap,
): DashboardParameters => {
    return Object.fromEntries(
        Object.entries(params).map(([key, value]) => [
            key,
            { parameterName: key, value },
        ]),
    );
};

export type DashboardChartQueryInput = {
    tileUuid: string;
    chartUuid: string;
    dashboardUuid: string;
    dashboardFilters: DashboardFilters;
    dashboardSorts: SortField[];
    dateZoomGranularity?: DateGranularity | string;
    parameterValues?: ParametersValuesMap;
    invalidateCache?: boolean;
    context?: QueryExecutionContext;
    pivotResults?: boolean;
};

export const buildDashboardChartQueryParams = (
    input: DashboardChartQueryInput,
): ExecuteAsyncDashboardChartRequestParams => ({
    context: input.context ?? QueryExecutionContext.DASHBOARD,
    tileUuid: input.tileUuid,
    chartUuid: input.chartUuid,
    dashboardUuid: input.dashboardUuid,
    dashboardFilters: input.dashboardFilters,
    dashboardSorts: input.dashboardSorts,
    dateZoom: buildDateZoomQueryParam(input.dateZoomGranularity),
    invalidateCache: input.invalidateCache,
    parameters: input.parameterValues ?? EMPTY_PARAMETERS_VALUES,
    pivotResults: input.pivotResults,
});

export type MetricQueryInput = {
    query: MetricQuery;
    tableId: string;
    dateZoomGranularity?: DateGranularity | string;
    parameterValues?: ParametersValuesMap;
    invalidateCache?: boolean;
    usePreAggregateCache?: boolean;
    context?: QueryExecutionContext;
    timezone?: string;
};

export const buildMetricQueryParams = (
    input: MetricQueryInput,
): ExecuteAsyncMetricQueryRequestParams => ({
    context: input.context ?? QueryExecutionContext.EXPLORE,
    query: {
        ...input.query,
        exploreName: input.tableId,
        timezone: input.timezone,
    },
    dateZoom: buildDateZoomQueryParam(input.dateZoomGranularity),
    invalidateCache: input.invalidateCache,
    usePreAggregateCache: input.usePreAggregateCache,
    parameters: input.parameterValues ?? EMPTY_PARAMETERS_VALUES,
});

export const countAppliedParameters = (
    parameterValues: ParametersValuesMap,
): number =>
    Object.values(parameterValues).filter(
        (value) => value !== null && value !== '' && value !== undefined,
    ).length;

export const getMissingRequiredParameters = (
    parameterReferences: Set<string>,
    parameters: DashboardParameters,
    parameterDefinitions: Record<
        string,
        { default?: unknown }
    >,
): string[] => {
    if (!parameterReferences.size) return [];
    return Array.from(parameterReferences).filter(
        (parameterName) =>
            !parameters[parameterName] &&
            !parameterDefinitions[parameterName]?.default,
    );
};
