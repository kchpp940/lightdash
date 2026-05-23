import {
    CartesianSeriesType,
    StackType,
    getSeriesId,
    isCompleteEchartsConfig,
    isCompleteLayout,
    type CartesianChart,
    type ConditionalFormattingConfig,
    type Series,
    type SeriesMetadata,
    type RowLimit,
    type TooltipSortBy,
} from '@lightdash/common';
import type { ReferenceLineField } from '../../components/common/ReferenceLine';
import type { InfiniteQueryResults } from '../useQueryResults';
import {
    applyReferenceLines,
    getExpectedSeriesMap,
    isPivotSeriesOrderDeterminedByQuery,
    mergeExistingAndExpectedSeries,
    type GetExpectedSeriesMapArgs,
} from './utils';

export type MetricComparisonConfig = {
    type: 'previous_period' | 'different_metric';
    metricId?: string;
    label?: string;
};

export type DirtyCartesianChartState = {
    layout?: Partial<CartesianChart['layout']>;
    echartsConfig?: Partial<CartesianChart['eChartsConfig']>;
    metadata?: Record<string, SeriesMetadata>;
    conditionalFormattings?: ConditionalFormattingConfig[];
    rowLimit?: RowLimit;
    columnLimit?: number;
    tooltip?: string;
    tooltipSort?: import('@lightdash/common').TooltipSortBy;
    metricComparison?: MetricComparisonConfig;
};

export const EMPTY_CARTESIAN_CHART_CONFIG: CartesianChart = {
    layout: {},
    eChartsConfig: {
        showAxisTicks: false,
    },
};

export const normalizeCartesianChartConfig = (
    state: DirtyCartesianChartState,
): CartesianChart => {
    const {
        layout,
        echartsConfig,
        metadata,
        conditionalFormattings,
        rowLimit,
        columnLimit,
        tooltip,
        tooltipSort,
        metricComparison,
    } = state;

    let normalizedLayout = layout;
    let normalizedEchartsConfig = echartsConfig;

    if (metricComparison) {
        const normalized = normalizeComparisonConfig(
            echartsConfig,
            layout,
            metricComparison,
        );
        normalizedLayout = normalized.layout;
        normalizedEchartsConfig = normalized.echartsConfig;
    }

    normalizedEchartsConfig = cleanupStaleComparisonSeries(
        normalizedEchartsConfig,
        normalizedLayout,
        metricComparison,
    );

    return {
        layout: isCompleteLayout(normalizedLayout)
            ? normalizedLayout
            : EMPTY_CARTESIAN_CHART_CONFIG.layout,
        eChartsConfig: isCompleteEchartsConfig(normalizedEchartsConfig)
            ? {
                  ...normalizedEchartsConfig,
                  series: (normalizedEchartsConfig.series || []).filter(
                      (serie) => !serie.isFilteredOut,
                  ),
                  tooltip,
                  tooltipSort,
              }
            : EMPTY_CARTESIAN_CHART_CONFIG.eChartsConfig,
        conditionalFormattings: conditionalFormattings ?? [],
        metadata,
        rowLimit,
        columnLimit,
    };
};

export type GenerateSeriesArgs = {
    layout: Partial<CartesianChart['layout']> | undefined;
    echartsConfig: Partial<CartesianChart['eChartsConfig']> | undefined;
    resultsData: InfiniteQueryResults | undefined;
    pivotKeys: string[] | undefined;
    isStacked: boolean;
    availableDimensions: string[];
    itemsMap: import('@lightdash/common').ItemsMap | undefined;
    columnLimit?: number;
    referenceLines?: ReferenceLineField[];
};

export const generateExpectedSeries = (
    args: GenerateSeriesArgs,
): { series: Series[]; shouldClearConditionalFormattings: boolean } | undefined => {
    const {
        layout,
        echartsConfig,
        resultsData,
        pivotKeys,
        isStacked,
        availableDimensions,
        itemsMap,
        columnLimit,
        referenceLines,
    } = args;

    if (!isCompleteLayout(layout) || !resultsData?.hasFetchedAllRows) {
        return undefined;
    }

    const prev = echartsConfig;
    const defaultCartesianType =
        prev?.series?.[0]?.type || CartesianSeriesType.BAR;
    const defaultAreaStyle =
        defaultCartesianType === CartesianSeriesType.LINE
            ? prev?.series?.[0]?.areaStyle
            : undefined;
    const defaultSmooth = prev?.series?.[0]?.smooth;
    const defaultLabel = prev?.series?.[0]?.label;
    const defaultStackLabel = prev?.series?.[0]?.stackLabel;
    const defaultShowSymbol = prev?.series?.[0]?.showSymbol;

    const getExpectedSeriesMapArgs: GetExpectedSeriesMapArgs = {
        defaultSmooth,
        defaultShowSymbol,
        defaultAreaStyle,
        defaultCartesianType,
        availableDimensions,
        isStacked,
        pivotKeys,
        resultsData,
        xField: layout.xField,
        yFields: layout.yField,
        defaultLabel,
        defaultStackLabel,
        itemsMap,
        columnLimit,
    };

    const expectedSeriesMap = getExpectedSeriesMap(getExpectedSeriesMapArgs);
    const sortedByPivot = isPivotSeriesOrderDeterminedByQuery(
        pivotKeys,
        layout.yField,
        resultsData?.metricQuery?.sorts,
    );

    const newSeries = mergeExistingAndExpectedSeries({
        expectedSeriesMap,
        existingSeries: prev?.series || [],
        sortedByPivot,
    });

    const seriesWithReferenceLines = applyReferenceLines(
        newSeries,
        layout,
        referenceLines ?? [],
    );

    const cleanedSeries = seriesWithReferenceLines.map((serie) => ({
        ...serie,
        ...(!serie.yAxisIndex && {
            yAxisIndex: 0,
        }),
    }));

    const chartType = getChartTypeFromConfig(echartsConfig);
    const pivotKeysLength = pivotKeys?.length ?? 0;
    const yFieldLength = layout?.yField?.length ?? 0;
    const hasCustomColorsStacking = hasCustomColorsStackingInConfig(
        layout,
        echartsConfig,
    );

    const shouldClearConditionalFormattings =
        !isCustomColorsEligibleFn(
            chartType,
            pivotKeysLength,
            yFieldLength,
            hasCustomColorsStacking,
        ) &&
        (!!layout?.colorByCategory ||
            !!layout?.categoryColorOverrides);

    return { series: cleanedSeries, shouldClearConditionalFormattings };
};

export const cleanupOldStackingConfig = (
    layout: Partial<CartesianChart['layout']> | undefined,
    echartsConfig: Partial<CartesianChart['eChartsConfig']> | undefined,
    isStacked: boolean,
): { layout: typeof layout; echartsConfig: typeof echartsConfig } => {
    if (!echartsConfig?.series) return { layout, echartsConfig };

    const hasStacking = echartsConfig.series.some((s) => Boolean(s.stack));
    const layoutHasStacking =
        layout?.stack !== undefined && layout.stack !== StackType.NONE;

    if (!isStacked && !hasStacking && !layoutHasStacking) {
        return { layout, echartsConfig };
    }

    return {
        layout: layout
            ? {
                  ...layout,
                  stack: isStacked ? layout.stack : StackType.NONE,
              }
            : layout,
        echartsConfig: {
            ...echartsConfig,
            series: echartsConfig.series.map((s) => ({
                ...s,
                stack: isStacked ? s.stack : undefined,
            })),
        },
    };
};

export const cleanupColorByCategory = (
    layout: Partial<CartesianChart['layout']> | undefined,
    yFieldLength: number,
    pivotKeysLength: number,
    chartType: CartesianSeriesType,
    hasCustomColorsStacking: boolean,
): Partial<CartesianChart['layout']> | undefined => {
    const isCustomColorsEligible =
        chartType === CartesianSeriesType.BAR &&
        pivotKeysLength === 0 &&
        yFieldLength <= 1 &&
        !hasCustomColorsStacking;

    if (isCustomColorsEligible) return layout;

    if (
        !layout?.colorByCategory &&
        !layout?.categoryColorOverrides
    ) {
        return layout;
    }

    return {
        ...layout,
        colorByCategory: undefined,
        categoryColorOverrides: undefined,
    };
};

export const updateConditionalFormattingTargets = (
    conditionalFormattings: ConditionalFormattingConfig[],
    targetFieldId: string | undefined,
): ConditionalFormattingConfig[] => {
    if (
        !targetFieldId ||
        conditionalFormattings.length === 0
    ) {
        return conditionalFormattings;
    }

    const hasOutdatedTargets = conditionalFormattings.some(
        (config) => config.target?.fieldId !== targetFieldId,
    );

    if (!hasOutdatedTargets) return conditionalFormattings;

    return conditionalFormattings.map((config) => ({
        ...config,
        target: { fieldId: targetFieldId },
    }));
};

export const getChartTypeFromConfig = (
    echartsConfig: Partial<CartesianChart['eChartsConfig']> | undefined,
): CartesianSeriesType => {
    const firstSeriesType =
        echartsConfig?.series?.[0]?.type || CartesianSeriesType.BAR;
    const firstSeriesAreaStyle = echartsConfig?.series?.[0]?.areaStyle;
    return firstSeriesType === CartesianSeriesType.LINE &&
        firstSeriesAreaStyle
        ? CartesianSeriesType.AREA
        : firstSeriesType;
};

export const hasCustomColorsStackingInConfig = (
    layout: Partial<CartesianChart['layout']> | undefined,
    echartsConfig: Partial<CartesianChart['eChartsConfig']> | undefined,
): boolean =>
    (echartsConfig?.series?.some((series) => Boolean(series.stack)) ??
        false) ||
    (layout?.stack !== undefined && layout.stack !== StackType.NONE);

export const cleanupStaleSeriesOnYFieldChange = (
    echartsConfig: Partial<CartesianChart['eChartsConfig']> | undefined,
    layout: Partial<CartesianChart['layout']> | undefined,
): Partial<CartesianChart['eChartsConfig']> | undefined => {
    if (!echartsConfig?.series || !layout?.yField) return echartsConfig;

    const yFieldSet = new Set(layout.yField);
    return {
        ...echartsConfig,
        series: echartsConfig.series.map((s) => {
            const field = s.encode?.yRef?.field;
            if (field && !yFieldSet.has(field)) {
                return { ...s, color: undefined };
            }
            return s;
        }),
    };
};

export const normalizeTooltipState = (
    echartsConfig: Partial<CartesianChart['eChartsConfig']> | undefined,
    tooltip?: string,
    tooltipSort?: TooltipSortBy,
): { tooltip?: string; tooltipSort?: TooltipSortBy } => {
    return {
        tooltip: tooltip ?? echartsConfig?.tooltip,
        tooltipSort: tooltipSort ?? echartsConfig?.tooltipSort,
    };
};

export type ComprehensiveCleanupArgs = {
    layout: Partial<CartesianChart['layout']> | undefined;
    echartsConfig: Partial<CartesianChart['eChartsConfig']> | undefined;
    conditionalFormattings: ConditionalFormattingConfig[];
    isStacked: boolean;
    pivotKeysLength: number;
    chartType: CartesianSeriesType;
};

export type ComprehensiveCleanupResult = {
    layout: Partial<CartesianChart['layout']> | undefined;
    echartsConfig: Partial<CartesianChart['eChartsConfig']> | undefined;
    conditionalFormattings: ConditionalFormattingConfig[];
    shouldClearConditionalFormattings: boolean;
};

export const performComprehensiveCleanup = (
    args: ComprehensiveCleanupArgs,
): ComprehensiveCleanupResult => {
    const {
        layout,
        echartsConfig,
        conditionalFormattings,
        isStacked,
        pivotKeysLength,
        chartType,
    } = args;

    const yFieldLength = layout?.yField?.length ?? 0;
    const hasCustomColorsStacking = hasCustomColorsStackingInConfig(
        layout,
        echartsConfig,
    );

    const cleanedLayout = cleanupColorByCategory(
        layout,
        yFieldLength,
        pivotKeysLength,
        chartType,
        hasCustomColorsStacking,
    );

    const cleanedStacking = cleanupOldStackingConfig(
        cleanedLayout,
        echartsConfig,
        isStacked,
    );

    const cleanedEchartsConfig = cleanupStaleSeriesOnYFieldChange(
        cleanedStacking.echartsConfig,
        cleanedStacking.layout,
    );

    const shouldClearConditionalFormattings =
        !isCustomColorsEligibleFn(
            chartType,
            pivotKeysLength,
            yFieldLength,
            hasCustomColorsStacking,
        ) &&
        (!!layout?.colorByCategory ||
            !!layout?.categoryColorOverrides ||
            conditionalFormattings.length > 0);

    return {
        layout: cleanedStacking.layout,
        echartsConfig: cleanedEchartsConfig,
        conditionalFormattings,
        shouldClearConditionalFormattings,
    };
};

const isCustomColorsEligibleFn = (
    chartType: CartesianSeriesType,
    pivotKeysLength: number,
    yFieldLength: number,
    hasCustomColorsStacking: boolean,
): boolean =>
    chartType === CartesianSeriesType.BAR &&
    pivotKeysLength === 0 &&
    yFieldLength <= 1 &&
    !hasCustomColorsStacking;

export type TooltipParams = {
    tooltip?: string;
    tooltipSort?: TooltipSortBy;
    stack: StackType;
    flipAxes: boolean;
    xFieldId: string;
};

export const extractTooltipParams = (
    config: CartesianChart | undefined,
): TooltipParams | undefined => {
    if (!config) return undefined;
    return {
        tooltip: config.eChartsConfig?.tooltip,
        tooltipSort: config.eChartsConfig?.tooltipSort,
        stack: config.layout?.stack ?? StackType.NONE,
        flipAxes: config.layout?.flipAxes ?? false,
        xFieldId: config.layout?.xField ?? '',
    };
};

export type ComparisonMetadata = {
    isComparison: boolean;
    comparisonType?: 'previous_period' | 'different_metric';
    baseMetricId?: string;
    comparisonMetricId?: string;
    comparisonLabel?: string;
};

export const extractComparisonMetadata = (
    config: CartesianChart | undefined,
): ComparisonMetadata | undefined => {
    if (!config) return undefined;

    const series = config.eChartsConfig?.series || [];
    const yFields = config.layout?.yField || [];

    if (yFields.length <= 1) {
        return {
            isComparison: false,
        };
    }

    const baseSeries = series[0];
    const comparisonSeries = series[1];

    if (!comparisonSeries) {
        return {
            isComparison: false,
            baseMetricId: yFields[0],
        };
    }

    return {
        isComparison: true,
        baseMetricId: yFields[0],
        comparisonMetricId: yFields[1],
        comparisonLabel: comparisonSeries.name,
    };
};

export const normalizeComparisonConfig = (
    echartsConfig: Partial<CartesianChart['eChartsConfig']> | undefined,
    layout: Partial<CartesianChart['layout']> | undefined,
    comparison?: MetricComparisonConfig,
): {
    echartsConfig: Partial<CartesianChart['eChartsConfig']> | undefined;
    layout: Partial<CartesianChart['layout']> | undefined;
} => {
    if (!comparison?.metricId || !layout?.yField?.[0]) {
        return { echartsConfig, layout };
    }

    const baseMetricId = layout.yField[0];
    const comparisonMetricId = comparison.metricId;

    const updatedYField = [baseMetricId, comparisonMetricId];

    const baseSeries = echartsConfig?.series?.[0];
    if (!baseSeries) {
        return {
            echartsConfig,
            layout: layout
                ? { ...layout, yField: updatedYField }
                : layout,
        };
    }

    const comparisonSeries: Series = {
        ...baseSeries,
        encode: {
            ...baseSeries.encode,
            yRef: {
                field: comparisonMetricId,
            },
        },
        name: comparison.label || 'Comparison',
    };

    const updatedSeries = [
        baseSeries,
        ...(echartsConfig?.series?.slice(1) || []).filter(
            (s) => s.encode?.yRef?.field !== comparisonMetricId,
        ),
        comparisonSeries,
    ];

    return {
        echartsConfig: echartsConfig
            ? { ...echartsConfig, series: updatedSeries }
            : echartsConfig,
        layout: layout
            ? { ...layout, yField: updatedYField }
            : layout,
    };
};

export const cleanupStaleComparisonSeries = (
    echartsConfig: Partial<CartesianChart['eChartsConfig']> | undefined,
    layout: Partial<CartesianChart['layout']> | undefined,
    activeComparison?: MetricComparisonConfig,
): Partial<CartesianChart['eChartsConfig']> | undefined => {
    if (!echartsConfig?.series || !layout?.yField) {
        return echartsConfig;
    }

    const validYFieldSet = new Set(layout.yField);

    if (activeComparison?.metricId) {
        validYFieldSet.add(activeComparison.metricId);
    }

    return {
        ...echartsConfig,
        series: echartsConfig.series.filter((s) => {
            const field = s.encode?.yRef?.field;
            return field ? validYFieldSet.has(field) : true;
        }),
    };
};
