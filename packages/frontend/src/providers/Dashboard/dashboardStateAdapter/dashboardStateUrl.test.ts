/// <reference types="vitest/globals" />
import {
    DateGranularity,
    FilterOperator,
} from '@lightdash/common';
import {
    buildDashboardUrlSearch,
    parseDashboardUrlState,
    readDateZoomFromUrl,
    readSavedFilterOverridesFromUrl,
    readTemporaryFiltersFromUrl,
    readTimezoneFromUrl,
} from './dashboardStateUrl';

const dimFilter = {
    id: 'dim-1',
    label: 'Status',
    target: { fieldId: 'orders_status', tableName: 'orders' },
    operator: FilterOperator.EQUALS,
    values: ['completed'],
    disabled: false,
    required: false,
};

describe('parseDashboardUrlState', () => {
    test('returns empty state for empty search', () => {
        expect(parseDashboardUrlState('')).toEqual({
            filters: undefined,
            temporaryFilters: undefined,
            dateZoom: undefined,
            timezone: undefined,
        });
    });

    test('parses dateZoom from lowercase Day', () => {
        expect(
            parseDashboardUrlState('dateZoom=day').dateZoom,
        ).toBe(DateGranularity.DAY);
    });

    test('parses dateZoom preserving custom granularity casing', () => {
        expect(
            parseDashboardUrlState('dateZoom=slt_week').dateZoom,
        ).toBe('slt_week');
    });

    test('reads timezone param', () => {
        expect(readTimezoneFromUrl('timezone=America%2FNew_York')).toBe(
            'America/New_York',
        );
    });
});

describe('readParametersFromUrl', () => {
    test('returns undefined when param absent', () => {
        expect(parseDashboardUrlState('').parameters).toBeUndefined();
    });

    test('parses parameters from key=value format', () => {
        const params = parseDashboardUrlState('params=status%3Dcompleted').parameters;
        expect(params).toEqual({ status: 'completed' });
    });

    test('parses multiple parameters', () => {
        const params = parseDashboardUrlState(
            'params=status%3Dcompleted%2Cpriority%3Dhigh',
        ).parameters;
        expect(params).toEqual({ status: 'completed', priority: 'high' });
    });
});

describe('readTemporaryFiltersFromUrl', () => {
    test('returns undefined when param absent', () => {
        expect(readTemporaryFiltersFromUrl('')).toBeUndefined();
    });

    test('parses temp filters from JSON compressed form', () => {
        const search = `tempFilters=${encodeURIComponent(
            JSON.stringify({
                dimensions: [
                    {
                        id: 'dim-1',
                        target: {
                            fieldId: 'orders_status',
                            tableName: 'orders',
                        },
                        operator: FilterOperator.EQUALS,
                        values: ['completed'],
                    },
                ],
                metrics: [],
                tableCalculations: [],
            }),
        )}`;
        const filters = readTemporaryFiltersFromUrl(search);
        expect(filters?.dimensions[0]?.id).toBe('dim-1');
        expect(filters?.dimensions[0]?.values).toEqual(['completed']);
    });
});

describe('readSavedFilterOverridesFromUrl', () => {
    test('returns undefined when param absent', () => {
        expect(readSavedFilterOverridesFromUrl('')).toBeUndefined();
    });

    test('parses overrides from JSON compressed form', () => {
        const search = `filters=${encodeURIComponent(
            JSON.stringify({
                dimensions: [
                    {
                        id: 'dim-1',
                        target: {
                            fieldId: 'orders_status',
                            tableName: 'orders',
                        },
                        operator: FilterOperator.EQUALS,
                        values: ['pending'],
                    },
                ],
                metrics: [],
                tableCalculations: [],
            }),
        )}`;
        const filters = readSavedFilterOverridesFromUrl(search);
        expect(filters?.dimensions[0]?.values).toEqual(['pending']);
    });
});

describe('readDateZoomFromUrl', () => {
    test('matches standard granularities case-insensitively', () => {
        expect(readDateZoomFromUrl('dateZoom=DAY')).toBe(DateGranularity.DAY);
        expect(readDateZoomFromUrl('dateZoom=month')).toBe(
            DateGranularity.MONTH,
        );
    });

    test('returns raw value for unknown granularity', () => {
        expect(readDateZoomFromUrl('dateZoom=slt_week')).toBe('slt_week');
    });

    test('returns undefined when absent', () => {
        expect(readDateZoomFromUrl('')).toBeUndefined();
    });
});

describe('buildDashboardUrlSearch', () => {
    test('preserves unrelated params', () => {
        const search = buildDashboardUrlSearch(
            { dateZoom: DateGranularity.DAY },
            'foo=bar',
        );
        expect(search).toContain('foo=bar');
        expect(search).toContain('dateZoom=day');
    });

    test('removes dateZoom when undefined', () => {
        const search = buildDashboardUrlSearch(
            { dateZoom: undefined },
            'dateZoom=day&foo=bar',
        );
        expect(search).not.toContain('dateZoom');
        expect(search).toContain('foo=bar');
    });

    test('sets and removes filters param', () => {
        const search = buildDashboardUrlSearch(
            {
                filters: {
                    dimensions: [dimFilter],
                    metrics: [],
                    tableCalculations: [],
                },
            },
            'foo=bar',
        );
        expect(search).toContain('filters=');

        const cleared = buildDashboardUrlSearch(
            { filters: undefined },
            search,
        );
        expect(cleared).not.toContain('filters=');
        expect(cleared).toContain('foo=bar');
    });

    test('round-trips dateZoom + filters + tempFilters + timezone + parameters', () => {
        const state = {
            dateZoom: DateGranularity.WEEK,
            filters: {
                dimensions: [dimFilter],
                metrics: [],
                tableCalculations: [],
            },
            temporaryFilters: {
                dimensions: [
                    {
                        ...dimFilter,
                        id: 'dim-2',
                        values: ['cancelled'],
                    },
                ],
                metrics: [],
                tableCalculations: [],
            },
            timezone: 'UTC',
            parameters: { status: 'completed', limit: '100' },
        };
        const search = buildDashboardUrlSearch(state);
        const parsed = parseDashboardUrlState(search);
        expect(parsed.dateZoom).toBe(DateGranularity.WEEK);
        expect(parsed.timezone).toBe('UTC');
        expect(parsed.filters?.dimensions[0]?.id).toBe('dim-1');
        expect(parsed.temporaryFilters?.dimensions[0]?.id).toBe('dim-2');
        expect(parsed.parameters).toEqual({ status: 'completed', limit: '100' });
    });
});
