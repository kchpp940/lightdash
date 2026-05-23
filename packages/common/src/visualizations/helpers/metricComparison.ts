import { toNumber } from 'lodash';
import { type Format } from '../../types/field';
import {
    applyCustomFormat,
    CustomFormatType,
    formatNumberValue,
} from '../../utils/formatting';
import { ChartType, hashFieldReference } from '../../types/savedCharts';
import {
    buildPopAdditionalMetric,
    buildPopAdditionalMetricName,
    getPopPeriodLabel,
    isSupportedPeriodOverPeriodGranularity,
    type PeriodOverPeriodComparison,
} from '../../types/periodOverPeriodComparison';
import { type TimeFrames } from '../../types/timeFrames';
import { type AdditionalMetric, type MetricQuery } from '../../types/metricQuery';
import { type ItemsMap } from '../../types/field';
import { getItemId, getItemMap, isMetric } from '../../utils/item';
import { type Explore } from '../../types/explore';
import {
    MetricComparisonMode,
    type MetricComparisonConfig,
} from '../types';
import { formatCartesianTooltipRow } from './styles/tooltipStyles';

export type ComparisonDeltaResult = {
    delta: number | null;
    rate: number | null;
    compareValue: number | null;
};

export function computeComparisonDelta(
    currentValue: unknown,
    compareValue: unknown,
): ComparisonDeltaResult {
    const current = toNumber(currentValue);
    const compare = toNumber(compareValue);

    if (!Number.isFinite(current) || !Number.isFinite(compare)) {
        return { delta: null, rate: null, compareValue: null };
    }

    const delta = current - compare;
    const rate = compare === 0 ? null : delta / compare;

    return { delta, rate, compareValue: compare };
}

export function formatDeltaValue(delta: number | null, format?: Format): string {
    if (delta === null || !Number.isFinite(delta)) return '';

    if (format === Format.PERCENT) {
        const pct = applyCustomFormat(delta, {
            type: CustomFormatType.PERCENT,
        });
        return delta > 0 ? `+${pct}` : pct;
    }

    const formatted = formatNumberValue(delta, {
        type: CustomFormatType.NUMBER,
        round: 2,
    });
    return delta > 0 ? `+${formatted}` : formatted;
}

export function formatRateValue(rate: number | null): string {
    if (rate === null || !Number.isFinite(rate)) return '';

    const pct = applyCustomFormat(rate, {
        type: CustomFormatType.PERCENT,
        round: 2,
    });
    return rate > 0 ? `+${pct}` : pct;
}

export function getDeltaIndicator(delta: number | null): string {
    if (delta === null || !Number.isFinite(delta)) return '';
    if (delta > 0) return '▲';
    if (delta < 0) return '▼';
    return '■';
}

export function getRateIndicator(rate: number | null): string {
    if (rate === null || !Number.isFinite(rate)) return '';
    if (rate > 0) return '▲';
    if (rate < 0) return '▼';
    return '■';
}

export function buildComparisonTooltipLines(params: {
    config: MetricComparisonConfig;
    currentValue: unknown;
    compareValue: unknown;
    baseSeriesColor: string;
    format?: Format;
}): string[] {
    const { config, currentValue, compareValue, baseSeriesColor, format } =
        params;

    const lines: string[] = [];

    if (config.showComparisonSeries && compareValue !== undefined) {
        const compareFormatted =
            typeof compareValue === 'number'
                ? formatNumberValue(compareValue, {
                      type: CustomFormatType.NUMBER,
                      round: 2,
                  })
                : String(compareValue ?? '');
        lines.push(
            formatCartesianTooltipRow(
                baseSeriesColor,
                '↳ Compare',
                compareFormatted,
            ),
        );
    }

    const { delta, rate } = computeComparisonDelta(currentValue, compareValue);

    if (config.showDelta && delta !== null) {
        const indicator = getDeltaIndicator(delta);
        const deltaStr = formatDeltaValue(delta, format);
        lines.push(
            formatCartesianTooltipRow(
                baseSeriesColor,
                `↳ Delta ${indicator}`,
                deltaStr,
            ),
        );
    }

    if (config.showRate && rate !== null) {
        const indicator = getRateIndicator(rate);
        const rateStr = formatRateValue(rate);
        lines.push(
            formatCartesianTooltipRow(
                baseSeriesColor,
                `↳ Change ${indicator}`,
                rateStr,
            ),
        );
    }

    return lines;
}

export function getComparisonSeriesName(
    config: MetricComparisonConfig,
    baseLabel: string,
): string {
    switch (config.mode) {
        case MetricComparisonMode.PREVIOUS_PERIOD:
            return `${baseLabel} (Previous ${config.granularity ?? 'Period'})`;
        case MetricComparisonMode.YEAR_OVER_YEAR:
            return `${baseLabel} (Year-over-Year)`;
        case MetricComparisonMode.CUSTOM_COLUMN:
            return `${baseLabel} vs ${config.compareColumnRef ?? ''}`;
        default:
            return `${baseLabel} (Compare)`;
    }
}

export function isComparisonConfigValid(
    config: MetricComparisonConfig,
): boolean {
    if (!config.baseSeriesRef) return false;

    switch (config.mode) {
        case MetricComparisonMode.PREVIOUS_PERIOD:
        case MetricComparisonMode.YEAR_OVER_YEAR:
            // Need timeDimensionId for PoP/YoY
            if (!config.timeDimensionId) return false;
            // Granularity must be supported by PoP
            if (!config.granularity) return false;
            if (!isSupportedPeriodOverPeriodGranularity(config.granularity as TimeFrames)) return false;
            return true;
        case MetricComparisonMode.CUSTOM_COLUMN:
            // Need compareColumnRef and it must differ from baseSeriesRef
            if (!config.compareColumnRef) return false;
            if (config.compareColumnRef === config.baseSeriesRef) return false;
            return true;
        default:
            return false;
    }
}

/**
 * Filter out invalid metric comparison configs.
 * Only returns configs that pass isComparisonConfigValid.
 * Optionally validates against available metrics for CUSTOM_COLUMN mode.
 */
export function filterValidMetricComparisons(
    comparisons: MetricComparisonConfig[] | undefined,
    availableMetrics?: string[],
): MetricComparisonConfig[] {
    if (!comparisons || comparisons.length === 0) return [];

    return comparisons.filter((config) => {
        if (!isComparisonConfigValid(config)) return false;

        // For CUSTOM_COLUMN, ensure compareColumnRef is in available metrics if provided
        if (
            config.mode === MetricComparisonMode.CUSTOM_COLUMN &&
            availableMetrics &&
            availableMetrics.length > 0
        ) {
            if (!availableMetrics.includes(config.compareColumnRef!)) {
                return false;
            }
        }

        return true;
    });
}

/**
 * Compute the compare column key for a metric comparison config
 * in the Explorer (non-SQL Runner) path.
 *
 * For PoP/YoY modes: derives the PoP metric name from the base series
 * reference, granularity, and period offset, then hashes it.
 * For CUSTOM_COLUMN: hashes the compareColumnRef directly.
 */
export function getComparisonColumnKey(
    config: MetricComparisonConfig,
    timeDimensionId?: string,
): string | undefined {
    if (!config.baseSeriesRef) return undefined;

    const baseParts = config.baseSeriesRef.split('.');
    if (baseParts.length < 2) return undefined;
    const tableName = baseParts[0];
    const baseMetricName = baseParts.slice(1).join('.');

    if (
        config.mode === MetricComparisonMode.PREVIOUS_PERIOD ||
        config.mode === MetricComparisonMode.YEAR_OVER_YEAR
    ) {
        const effectiveTimeDimId = config.timeDimensionId || timeDimensionId;
        if (!config.granularity || !effectiveTimeDimId) return undefined;
        const popName = buildPopAdditionalMetricName({
            baseMetricName,
            timeDimensionId: effectiveTimeDimId,
            granularity: config.granularity as TimeFrames,
            periodOffset: config.periodOffset ?? 1,
        });
        return hashFieldReference(`${tableName}.${popName}`);
    }

    if (
        config.mode === MetricComparisonMode.CUSTOM_COLUMN &&
        config.compareColumnRef
    ) {
        return hashFieldReference(config.compareColumnRef);
    }

    return undefined;
}

/**
 * Build the metric comparison metadata for a series,
 * including the compareColumnKey for tooltip lookups.
 */
export function buildSeriesComparisonMetadata(
    config: MetricComparisonConfig,
    timeDimensionId?: string,
): (MetricComparisonConfig & { compareColumnKey: string }) | undefined {
    const compareColumnKey = getComparisonColumnKey(
        config,
        timeDimensionId,
    );
    if (!compareColumnKey) return undefined;
    return { ...config, compareColumnKey };
}

/**
 * Find the effective granularity for a comparison config.
 * Year-over-Year defaults to YEAR granularity.
 */
export function getEffectiveGranularity(
    config: MetricComparisonConfig,
): TimeFrames | undefined {
    if (config.mode === MetricComparisonMode.YEAR_OVER_YEAR) {
        return TimeFrames.YEAR;
    }
    return config.granularity as TimeFrames | undefined;
}

/**
 * Get the human-readable comparison label for display.
 */
export function getComparisonLabel(
    config: MetricComparisonConfig,
): string {
    switch (config.mode) {
        case MetricComparisonMode.PREVIOUS_PERIOD:
            return getPopPeriodLabel(
                config.granularity as TimeFrames,
                config.periodOffset ?? 1,
            );
        case MetricComparisonMode.YEAR_OVER_YEAR:
            return 'Previous Year';
        case MetricComparisonMode.CUSTOM_COLUMN:
            return config.compareColumnRef ?? 'Compare';
        default:
            return 'Compare';
    }
}

/**
 * Generate AdditionalMetric[] from metric comparison configs.
 * Only generates metrics for PREVIOUS_PERIOD and YEAR_OVER_YEAR modes.
 * For CUSTOM_COLUMN mode, the compare data is already in the query results.
 */
export function getAdditionalMetricsFromComparisons(
    metricComparisons: MetricComparisonConfig[] | undefined,
    itemsMap: ItemsMap | undefined,
): AdditionalMetric[] {
    if (!metricComparisons || metricComparisons.length === 0 || !itemsMap) {
        return [];
    }

    const result: AdditionalMetric[] = [];

    for (const config of metricComparisons) {
        if (
            config.mode !== MetricComparisonMode.PREVIOUS_PERIOD &&
            config.mode !== MetricComparisonMode.YEAR_OVER_YEAR
        ) {
            continue;
        }

        // Find the base metric in itemsMap
        const baseMetric = itemsMap[config.baseSeriesRef];
        if (!baseMetric || !isMetric(baseMetric)) continue;

        // Need timeDimensionId for PoP/YoY
        if (!config.timeDimensionId) continue;
        if (!config.granularity) continue;

        const { additionalMetric } = buildPopAdditionalMetric({
            metric: baseMetric,
            timeDimensionId: config.timeDimensionId,
            granularity: config.granularity as TimeFrames,
            periodOffset: config.periodOffset ?? 1,
        });

        result.push(additionalMetric);
    }

    return result;
}

/**
 * Merge metric comparison-derived additional metrics with existing additional metrics.
 * Avoids duplicates by checking for matching baseMetricId and timeDimensionId.
 */
export function mergeAdditionalMetricsFromComparisons(
    existingAdditionalMetrics: AdditionalMetric[] | undefined,
    metricComparisons: MetricComparisonConfig[] | undefined,
    itemsMap: ItemsMap | undefined,
): AdditionalMetric[] {
    const existing = existingAdditionalMetrics ?? [];
    const comparisonMetrics = getAdditionalMetricsFromComparisons(
        metricComparisons,
        itemsMap,
    );

    if (comparisonMetrics.length === 0) return existing;

    // Filter out existing PoP metrics that would be replaced by comparison metrics
    const filteredExisting = existing.filter((am) => {
        if (am.generationType !== 'periodOverPeriod') return true;
        // Check if there's a matching comparison metric that would replace it
        return !comparisonMetrics.some(
            (cm) =>
                cm.generationType === 'periodOverPeriod' &&
                (cm as PeriodOverPeriodComparison).baseMetricId ===
                    (am as PeriodOverPeriodComparison).baseMetricId &&
                (cm as PeriodOverPeriodComparison).timeDimensionId ===
                    (am as PeriodOverPeriodComparison).timeDimensionId &&
                (cm as PeriodOverPeriodComparison).granularity ===
                    (am as PeriodOverPeriodComparison).granularity &&
                (cm as PeriodOverPeriodComparison).periodOffset ===
                    (am as PeriodOverPeriodComparison).periodOffset,
        );
    });

    return [...filteredExisting, ...comparisonMetrics];
}

/**
 * Extract metricComparisons from a Cartesian chart config and merge them into
 * the metricQuery's additionalMetrics. This ensures that saved charts with
 * metric comparison mode always have the correct PoP/YoY additional metrics
 * when queries are executed (Explorer, Dashboard, Embed, Export).
 *
 * Only valid comparison configs are processed. Invalid configs are silently
 * dropped to prevent query failures.
 *
 * @param metricQuery - The current metric query
 * @param chartConfig - The chart configuration (may contain metricComparisons)
 * @param explore - The explore instance, used to build ItemsMap
 * @returns A new MetricQuery with merged additionalMetrics
 */
export function mergeMetricComparisonsIntoMetricQuery(
    metricQuery: MetricQuery,
    chartConfig: { type: string; config?: Record<string, unknown> } | undefined,
    explore: Explore | undefined,
): MetricQuery {
    if (
        !chartConfig ||
        chartConfig.type !== ChartType.LINE && chartConfig.type !== ChartType.BAR
    ) {
        return metricQuery;
    }

    const cartesianConfig = chartConfig.config as
        | { metricComparisons?: MetricComparisonConfig[] }
        | undefined;
    const metricComparisons = cartesianConfig?.metricComparisons;

    if (!metricComparisons || metricComparisons.length === 0) {
        return metricQuery;
    }

    if (!explore) {
        return metricQuery;
    }

    // Filter out invalid comparison configs before processing
    const validComparisons = filterValidMetricComparisons(metricComparisons);
    if (validComparisons.length === 0) {
        return metricQuery;
    }

    const itemsMap = getItemMap(
        explore,
        metricQuery.additionalMetrics,
        [],
        [],
    );

    const mergedAdditionalMetrics = mergeAdditionalMetricsFromComparisons(
        metricQuery.additionalMetrics,
        validComparisons,
        itemsMap,
    );

    if (
        mergedAdditionalMetrics.length ===
        (metricQuery.additionalMetrics?.length ?? 0)
    ) {
        return metricQuery;
    }

    return {
        ...metricQuery,
        additionalMetrics: mergedAdditionalMetrics,
    };
}
