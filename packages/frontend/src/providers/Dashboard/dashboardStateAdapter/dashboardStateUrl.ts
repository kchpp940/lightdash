import {
    compressDashboardFiltersToParam,
    convertDashboardFiltersParamToDashboardFilters,
    DateGranularity,
    type DashboardFilters,
    type DashboardFiltersFromSearchParam,
    type DashboardParameters,
    type ParametersValuesMap,
} from '@lightdash/common';

export const DASHBOARD_URL_PARAMS = {
    FILTERS: 'filters',
    TEMP_FILTERS: 'tempFilters',
    DATE_ZOOM: 'dateZoom',
    TIMEZONE: 'timezone',
    PARAMETERS: 'params',
} as const;

const PARAMETERS_SEPARATOR = ',';
const PARAMETER_KV_SEPARATOR = '=';

export type DashboardUrlState = {
    filters?: DashboardFilters;
    temporaryFilters?: DashboardFilters;
    dateZoom?: DateGranularity | string;
    timezone?: string;
    parameters?: ParametersValuesMap;
};

const EMPTY_COMPRESSED_FILTERS: DashboardFiltersFromSearchParam = {
    dimensions: [],
    metrics: [],
    tableCalculations: [],
};

const parseFiltersParam = (
    raw: string | null,
): DashboardFilters | undefined => {
    if (!raw) return undefined;
    try {
        const parsed = JSON.parse(raw) as DashboardFiltersFromSearchParam;
        return convertDashboardFiltersParamToDashboardFilters(parsed);
    } catch {
        return undefined;
    }
};

const parseDateZoomParam = (
    raw: string | null,
): DateGranularity | string | undefined => {
    if (!raw) return undefined;
    const standardMatch = Object.values(DateGranularity).find(
        (granularity) =>
            granularity.toLowerCase() === raw.toLowerCase(),
    );
    return standardMatch ?? raw;
};

const parseParametersParam = (
    raw: string | null,
): ParametersValuesMap | undefined => {
    if (!raw) return undefined;
    try {
        return Object.fromEntries(
            raw
                .split(PARAMETERS_SEPARATOR)
                .filter(Boolean)
                .map((pair) => {
                    const [name, ...rest] = pair.split(PARAMETER_KV_SEPARATOR);
                    return [name, rest.join(PARAMETER_KV_SEPARATOR)];
                })
                .filter(([name]) => Boolean(name)),
        );
    } catch {
        return undefined;
    }
};

export const parseDashboardUrlState = (
    search: string | URLSearchParams,
): DashboardUrlState => {
    const params =
        search instanceof URLSearchParams
            ? search
            : new URLSearchParams(search);
    return {
        filters: parseFiltersParam(params.get(DASHBOARD_URL_PARAMS.FILTERS)),
        temporaryFilters: parseFiltersParam(
            params.get(DASHBOARD_URL_PARAMS.TEMP_FILTERS),
        ),
        dateZoom: parseDateZoomParam(params.get(DASHBOARD_URL_PARAMS.DATE_ZOOM)),
        timezone: params.get(DASHBOARD_URL_PARAMS.TIMEZONE) ?? undefined,
        parameters: parseParametersParam(
            params.get(DASHBOARD_URL_PARAMS.PARAMETERS),
        ),
    };
};

const hasDashboardFilters = (filters?: DashboardFilters): boolean =>
    !!(
        filters &&
        (filters.dimensions?.length > 0 ||
            filters.metrics?.length > 0 ||
            filters.tableCalculations?.length > 0)
    );

const encodeFiltersParam = (
    filters?: DashboardFilters,
): string | undefined => {
    if (!hasDashboardFilters(filters)) return undefined;
    const compressed = compressDashboardFiltersToParam(
        filters ?? EMPTY_COMPRESSED_FILTERS,
    );
    return JSON.stringify(compressed);
};

const encodeDateZoomParam = (
    dateZoom?: DateGranularity | string,
): string | undefined => (dateZoom ? dateZoom.toLowerCase() : undefined);

const hasParameters = (params?: ParametersValuesMap): boolean =>
    !!(
        params &&
        Object.values(params).some(
            (value) =>
                value !== null &&
                value !== undefined &&
                value !== '' &&
                !(Array.isArray(value) && value.length === 0),
        )
    );

const encodeParametersParam = (
    params?: ParametersValuesMap,
): string | undefined => {
    if (!hasParameters(params)) return undefined;
    const pairs = Object.entries(params)
        .filter(
            ([, value]) =>
                value !== null &&
                value !== undefined &&
                value !== '' &&
                !(Array.isArray(value) && value.length === 0),
        )
        .map(
            ([name, value]) =>
                `${encodeURIComponent(name)}${PARAMETER_KV_SEPARATOR}${encodeURIComponent(
                    String(value),
                )}`,
        );
    return pairs.length > 0 ? pairs.join(PARAMETERS_SEPARATOR) : undefined;
};

export const buildDashboardUrlSearch = (
    state: DashboardUrlState,
    existingSearch?: string | URLSearchParams,
): string => {
    const params =
        existingSearch instanceof URLSearchParams
            ? new URLSearchParams(existingSearch)
            : existingSearch
              ? new URLSearchParams(existingSearch)
              : new URLSearchParams();

    const filtersParam = encodeFiltersParam(state.filters);
    const tempFiltersParam = encodeFiltersParam(state.temporaryFilters);
    const dateZoomParam = encodeDateZoomParam(state.dateZoom);
    const parametersParam = encodeParametersParam(state.parameters);

    if (filtersParam) {
        params.set(DASHBOARD_URL_PARAMS.FILTERS, filtersParam);
    } else {
        params.delete(DASHBOARD_URL_PARAMS.FILTERS);
    }

    if (tempFiltersParam) {
        params.set(DASHBOARD_URL_PARAMS.TEMP_FILTERS, tempFiltersParam);
    } else {
        params.delete(DASHBOARD_URL_PARAMS.TEMP_FILTERS);
    }

    if (dateZoomParam) {
        params.set(DASHBOARD_URL_PARAMS.DATE_ZOOM, dateZoomParam);
    } else {
        params.delete(DASHBOARD_URL_PARAMS.DATE_ZOOM);
    }

    if (parametersParam) {
        params.set(DASHBOARD_URL_PARAMS.PARAMETERS, parametersParam);
    } else {
        params.delete(DASHBOARD_URL_PARAMS.PARAMETERS);
    }

    if (state.timezone) {
        params.set(DASHBOARD_URL_PARAMS.TIMEZONE, state.timezone);
    } else {
        params.delete(DASHBOARD_URL_PARAMS.TIMEZONE);
    }

    return params.toString();
};

export const readDateZoomFromUrl = (
    search: string | URLSearchParams,
): DateGranularity | string | undefined => parseDashboardUrlState(search).dateZoom;

export const readTemporaryFiltersFromUrl = (
    search: string | URLSearchParams,
): DashboardFilters | undefined =>
    parseDashboardUrlState(search).temporaryFilters;

export const readSavedFilterOverridesFromUrl = (
    search: string | URLSearchParams,
): DashboardFilters | undefined => parseDashboardUrlState(search).filters;

export const readTimezoneFromUrl = (
    search: string | URLSearchParams,
): string | undefined => parseDashboardUrlState(search).timezone;

export const readParametersFromUrl = (
    search: string | URLSearchParams,
): ParametersValuesMap | undefined =>
    parseDashboardUrlState(search).parameters;

export const convertDashboardParametersToUrlParams = (
    params: DashboardParameters,
): ParametersValuesMap => {
    return Object.entries(params).reduce((acc, [key, param]) => {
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
