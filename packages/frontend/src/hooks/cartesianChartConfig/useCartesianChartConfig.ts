import {
    CartesianSeriesType,
    FeatureFlags,
    getSeriesId,
    isNumericItem,
    StackType,
    XAxisSort,
    type CartesianChart,
    type CompleteCartesianChartLayout,
    type ConditionalFormattingConfig,
    type EchartsGrid,
    type EchartsLegend,
    type ItemsMap,
    type MetricQuery,
    type RowLimit,
    type Series,
    type SeriesMetadata,
    type TableCalculationMetadata,
    type TooltipSortBy,
} from '@lightdash/common';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { type ReferenceLineField } from '../../components/common/ReferenceLine';
import type { InfiniteQueryResults } from '../useQueryResults';
import { useServerFeatureFlag } from '../useServerOrClientFeatureFlag';
import {
    addSeriesToLayout,
    removeSeriesFromState,
    setFlipAxisInLayout,
    setLegendInConfig,
    setGridInConfig,
    setXAxisNameInConfig,
    setYAxisNameInConfig,
    setYAxisMinInConfig,
    setYAxisMaxInConfig,
    setXAxisMinInConfig,
    setXAxisMinOffsetInConfig,
    setXAxisMaxInConfig,
    setXAxisMaxOffsetInConfig,
    setXFieldInLayout,
    setShowGridXInLayout,
    setShowGridYInLayout,
    setShowXAxisInLayout,
    setShowYAxisInLayout,
    setShowLeftYAxisInLayout,
    setShowRightYAxisInLayout,
    setShowAxisTicksInConfig,
    setConnectNullsInLayout,
    setColorByCategoryInLayout,
    setCategoryColorOverrideInLayout,
    setAllCategoryColorOverridesInLayout,
    setAxisLabelFontSizeInConfig,
    setAxisTitleFontSizeInConfig,
    setXAxisSortInConfig,
    setXAxisLabelRotationInConfig,
    setScrollableChartInConfig,
    setTypeInState,
    setStackingInState,
    replaceSeriesInConfig,
    updateAllGroupedSeriesInConfig,
    updateSingleSeriesInConfig,
    updateYFieldInLayout,
    setTooltipInConfig,
    setTooltipSortInConfig,
} from './cartesianChartConfigReducers';
import {
    EMPTY_CARTESIAN_CHART_CONFIG,
    cleanupColorByCategory,
    generateExpectedSeries,
    getChartTypeFromConfig,
    hasCustomColorsStackingInConfig,
    normalizeCartesianChartConfig,
    updateConditionalFormattingTargets,
    performComprehensiveCleanup,
    normalizeTooltipState,
    normalizeComparisonConfig,
    cleanupStaleComparisonSeries,
    type MetricComparisonConfig,
} from './normalizeCartesianChartConfig';
import { sortDimensions } from './utils';

export const EMPTY_X_AXIS = 'empty_x_axis';

export type CartesianTypeOptions = {
    type: CartesianSeriesType;
    flipAxes: boolean;
    hasAreaStyle: boolean;
};

type Args = {
    initialChartConfig: CartesianChart | undefined;
    pivotKeys: string[] | undefined;
    resultsData:
        | (InfiniteQueryResults & {
              metricQuery?: MetricQuery;
              fields?: ItemsMap;
              resolvedTimezone?: string;
          })
        | undefined;
    setPivotDimensions: React.Dispatch<
        React.SetStateAction<string[] | undefined>
    >;
    columnOrder: string[];
    itemsMap: ItemsMap | undefined;
    stacking: boolean | StackType | undefined;
    cartesianType: CartesianTypeOptions | undefined;
    colorPalette: string[];
    tableCalculationsMetadata?: TableCalculationMetadata[];
    metricComparison?: MetricComparisonConfig;
};

const useCartesianChartConfig = ({
    initialChartConfig,
    pivotKeys,
    resultsData,
    setPivotDimensions,
    columnOrder,
    itemsMap,
    stacking,
    cartesianType,
    tableCalculationsMetadata,
    metricComparison,
}: Args) => {
    const [columnLimit, setColumnLimit] = useState<number | undefined>(
        initialChartConfig?.columnLimit,
    );

    const [dirtyLayout, setDirtyLayout] = useState<
        Partial<CartesianChart['layout']> | undefined
    >(initialChartConfig?.layout);
    const [dirtyMetadata, setDirtyMetadata] = useState<
        CartesianChart['metadata'] | undefined
    >(initialChartConfig?.metadata);
    const [conditionalFormattings, setConditionalFormattings] = useState<
        ConditionalFormattingConfig[]
    >(initialChartConfig?.conditionalFormattings ?? []);

    const [dirtyEchartsConfig, setDirtyEchartsConfig] = useState<
        Partial<CartesianChart['eChartsConfig']> | undefined
    >(
        initialChartConfig?.eChartsConfig
            ? {
                  ...EMPTY_CARTESIAN_CHART_CONFIG.eChartsConfig,
                  ...initialChartConfig.eChartsConfig,
              }
            : initialChartConfig?.eChartsConfig,
    );

    const isInitiallyStacked = useMemo(() => {
        // First check the layout's stack property (persisted setting)
        const layoutStack = initialChartConfig?.layout?.stack;
        if (layoutStack !== undefined) {
            return layoutStack !== StackType.NONE && layoutStack !== false;
        }
        // Fall back to checking if any series has stack property
        return (dirtyEchartsConfig?.series || []).some(
            (series: Series) => series.stack !== undefined,
        );
    }, [dirtyEchartsConfig?.series, initialChartConfig?.layout?.stack]);

    const [isStacked, setIsStacked] = useState<boolean>(isInitiallyStacked);

    const [rowLimit, setRowLimit] = useState<RowLimit | undefined>(
        initialChartConfig?.rowLimit,
    );

    const setLegend = useCallback(
        (legend: EchartsLegend) =>
            setDirtyEchartsConfig((prev) => setLegendInConfig(prev, legend)),
        [],
    );

    const setGrid = useCallback(
        (grid: EchartsGrid) =>
            setDirtyEchartsConfig((prev) => setGridInConfig(prev, grid)),
        [],
    );

    const setXAxisName = useCallback(
        (name: string) =>
            setDirtyEchartsConfig((prev) => setXAxisNameInConfig(prev, name)),
        [],
    );

    const setYAxisName = useCallback(
        (index: number, name: string) =>
            setDirtyEchartsConfig((prev) =>
                setYAxisNameInConfig(prev, index, name),
            ),
        [],
    );

    const setYMinValue = useCallback(
        (index: number, value: string | undefined) =>
            setDirtyEchartsConfig((prev) =>
                setYAxisMinInConfig(prev, index, value),
            ),
        [],
    );

    const setYMaxValue = useCallback(
        (index: number, value: string | undefined) =>
            setDirtyEchartsConfig((prev) =>
                setYAxisMaxInConfig(prev, index, value),
            ),
        [],
    );

    const setXMinValue = useCallback(
        (index: number, value: string | undefined) =>
            setDirtyEchartsConfig((prev) =>
                setXAxisMinInConfig(prev, index, value),
            ),
        [],
    );

    const setXMinOffsetValue = useCallback(
        (index: number, value: string | undefined) =>
            setDirtyEchartsConfig((prev) =>
                setXAxisMinOffsetInConfig(prev, index, value),
            ),
        [],
    );

    const setXMaxValue = useCallback(
        (index: number, value: string | undefined) =>
            setDirtyEchartsConfig((prev) =>
                setXAxisMaxInConfig(prev, index, value),
            ),
        [],
    );

    const setXMaxOffsetValue = useCallback(
        (index: number, value: string | undefined) =>
            setDirtyEchartsConfig((prev) =>
                setXAxisMaxOffsetInConfig(prev, index, value),
            ),
        [],
    );

    const setXField = useCallback(
        (xField: string | undefined) =>
            setDirtyLayout((prev) => setXFieldInLayout(prev, xField)),
        [],
    );

    const setShowGridX = useCallback(
        (show: boolean) =>
            setDirtyLayout((prev) => setShowGridXInLayout(prev, show)),
        [],
    );
    const setShowGridY = useCallback(
        (show: boolean) =>
            setDirtyLayout((prev) => setShowGridYInLayout(prev, show)),
        [],
    );
    const setShowXAxis = useCallback(
        (hide: boolean) =>
            setDirtyLayout((prev) => setShowXAxisInLayout(prev, hide)),
        [],
    );
    const setShowYAxis = useCallback(
        (hide: boolean) =>
            setDirtyLayout((prev) => setShowYAxisInLayout(prev, hide)),
        [],
    );
    const setShowLeftYAxis = useCallback(
        (show: boolean) =>
            setDirtyLayout((prev) => setShowLeftYAxisInLayout(prev, show)),
        [],
    );
    const setShowRightYAxis = useCallback(
        (show: boolean) =>
            setDirtyLayout((prev) => setShowRightYAxisInLayout(prev, show)),
        [],
    );
    const setShowAxisTicks = useCallback(
        (show: boolean) =>
            setDirtyEchartsConfig((prev) =>
                setShowAxisTicksInConfig(prev, show),
            ),
        [],
    );

    const setConnectNulls = useCallback(
        (connect: boolean) =>
            setDirtyLayout((prev) => setConnectNullsInLayout(prev, connect)),
        [],
    );

    const setColorByCategory = useCallback(
        (enabled: boolean) =>
            setDirtyLayout((prev) =>
                setColorByCategoryInLayout(prev, enabled),
            ),
        [],
    );

    const setCategoryColorOverride = useCallback(
        (categoryValue: string, color: string) =>
            setDirtyLayout((prev) =>
                setCategoryColorOverrideInLayout(prev, categoryValue, color),
            ),
        [],
    );

    const setAllCategoryColorOverrides = useCallback(
        (overrides: Record<string, string>) =>
            setDirtyLayout((prev) =>
                setAllCategoryColorOverridesInLayout(prev, overrides),
            ),
        [],
    );

    const onSetConditionalFormattings = useCallback(
        (configs: ConditionalFormattingConfig[]) => {
            setConditionalFormattings(configs);

            if (configs.length > 0) {
                setDirtyLayout((prev) => ({
                    ...prev,
                    colorByCategory: undefined,
                }));
            }
        },
        [],
    );

    const setAxisLabelFontSize = useCallback(
        (fontSize: number | undefined) =>
            setDirtyEchartsConfig((prev) =>
                setAxisLabelFontSizeInConfig(prev, fontSize),
            ),
        [],
    );

    const setAxisTitleFontSize = useCallback(
        (fontSize: number | undefined) =>
            setDirtyEchartsConfig((prev) =>
                setAxisTitleFontSizeInConfig(prev, fontSize),
            ),
        [],
    );

    const setXAxisSort = useCallback(
        (sort: XAxisSort) =>
            setDirtyEchartsConfig((prev) => setXAxisSortInConfig(prev, sort)),
        [],
    );
    const setXAxisLabelRotation = useCallback(
        (rotation: number) =>
            setDirtyEchartsConfig((prev) =>
                setXAxisLabelRotationInConfig(prev, rotation),
            ),
        [],
    );
    const setScrollableChart = useCallback(
        (enableDataZoom: boolean) =>
            setDirtyEchartsConfig((prev) =>
                setScrollableChartInConfig(prev, enableDataZoom),
            ),
        [],
    );
    const addSingleSeries = useCallback((yField: string) => {
        const { layout, clearConditionalFormattings } =
            addSeriesToLayout(dirtyLayout, yField);
        setDirtyLayout(layout);
        if (clearConditionalFormattings) {
            setConditionalFormattings((prev) => (prev.length > 0 ? [] : prev));
        }
    }, [dirtyLayout]);

    const removeSingleSeries = useCallback((index: number) => {
        const { echartsConfig, layout } = removeSeriesFromState(
            dirtyEchartsConfig,
            dirtyLayout,
            index,
        );
        setDirtyEchartsConfig(echartsConfig);
        setDirtyLayout(layout);
    }, [dirtyEchartsConfig, dirtyLayout]);

    const updateYField = useCallback(
        (index: number, fieldId: string) =>
            setDirtyLayout((prev) =>
                updateYFieldInLayout(prev, index, fieldId),
            ),
        [],
    );

    const setType = useCallback(
        (type: Series['type'], flipAxes: boolean, hasAreaStyle: boolean) => {
            const { layout, echartsConfig } = setTypeInState(
                dirtyLayout,
                dirtyEchartsConfig,
                type,
                flipAxes,
                hasAreaStyle,
            );
            setDirtyLayout(layout);
            setDirtyEchartsConfig(echartsConfig);
        },
        [dirtyLayout, dirtyEchartsConfig],
    );

    useEffect(() => {
        if (cartesianType !== undefined) {
            setType(
                cartesianType.type,
                cartesianType.flipAxes,
                cartesianType.hasAreaStyle,
            );
        }
    }, [cartesianType, setType]);

    const setFlipAxis = useCallback(
        (flipAxes: boolean) =>
            setDirtyLayout((prev) => setFlipAxisInLayout(prev, flipAxes)),
        [],
    );

    const updateAllGroupedSeries = useCallback(
        (fieldKey: string, updateSeries: Partial<Series>) =>
            setDirtyEchartsConfig((prev) =>
                updateAllGroupedSeriesInConfig(prev, fieldKey, updateSeries),
            ),
        [],
    );

    const updateSingleSeries = useCallback((updatedSeries: Series) => {
        setDirtyEchartsConfig((prev) =>
            updateSingleSeriesInConfig(prev, updatedSeries, getSeriesId),
        );
    }, []);

    const getSingleSeries = useCallback(
        (series: Series) =>
            dirtyEchartsConfig?.series?.find(
                (s) => getSeriesId(s) === getSeriesId(series),
            ),
        [dirtyEchartsConfig?.series],
    );

    const updateSeries = useCallback((series: Series[]) => {
        setDirtyEchartsConfig((prev) => replaceSeriesInConfig(prev, series));
    }, []);

    const setStacking = useCallback(
        (stack: boolean | StackType) => {
            const { isStacked: newIsStacked, layout, echartsConfig } =
                setStackingInState(dirtyLayout, dirtyEchartsConfig, stack, pivotKeys);
            setIsStacked(newIsStacked);
            setDirtyLayout(layout);
            setDirtyEchartsConfig(echartsConfig);
        },
        [dirtyLayout, dirtyEchartsConfig, pivotKeys],
    );

    useEffect(() => {
        // If the xField is a table calculation and its type is a number, do not stack
        // This is computed on first load and also when the table calculation is updated in edit mode
        if (stacking === false) return;
        const tableCalculation =
            resultsData?.metricQuery?.tableCalculations?.find(
                (tc) => tc.name === dirtyLayout?.xField,
            );
        if (tableCalculation) {
            const isNumber = isNumericItem(tableCalculation);
            if (isNumber) setStacking(false);
        }
    }, [
        dirtyLayout?.xField,
        resultsData?.metricQuery?.tableCalculations,
        stacking,
        setStacking,
    ]);

    useEffect(() => {
        if (stacking !== undefined) {
            setStacking(stacking);
        }
    }, [stacking, setStacking]);

    const sortedDimensions = useMemo(() => {
        return sortDimensions(
            resultsData?.metricQuery?.dimensions || [],
            itemsMap,
            columnOrder,
        );
    }, [resultsData?.metricQuery?.dimensions, itemsMap, columnOrder]);

    const [availableFields, availableDimensions, availableMetrics] =
        useMemo(() => {
            const metrics = resultsData?.metricQuery?.metrics || [];
            const tableCalculations =
                resultsData?.metricQuery?.tableCalculations.map(
                    ({ name }) => name,
                ) || [];

            return [
                [...sortedDimensions, ...metrics, ...tableCalculations],
                [...sortedDimensions],
                metrics,
            ];
        }, [resultsData, sortedDimensions]);

    /**
     * Is valid when the field is a table calculation in the metadata with the current name
     */
    const isFieldValidTableCalculation = useCallback(
        (fieldName: string) => {
            return Boolean(
                tableCalculationsMetadata?.some((tc) => tc.name === fieldName),
            );
        },
        [tableCalculationsMetadata],
    );

    /**
     * Returns the index of the table calculation metadata with the old name
     */
    const getOldTableCalculationMetadataIndex = useCallback(
        (fieldName: string) => {
            return (
                tableCalculationsMetadata?.findIndex(
                    (tc) => tc.oldName === fieldName,
                ) ?? -1
            );
        },
        [tableCalculationsMetadata],
    );

    /**
     * When table calculations update, their name changes, so we need to update the selected fields
     * If the xField is a table calculation with the old name in the metadata, return the current name otherwise return xField
     */
    const getXField = useCallback(
        (xField?: string) => {
            if (!tableCalculationsMetadata || !xField) return xField;

            const xFieldTcIndex = getOldTableCalculationMetadataIndex(xField);

            return xFieldTcIndex !== -1
                ? tableCalculationsMetadata[xFieldTcIndex].name
                : xField;
        },
        [getOldTableCalculationMetadataIndex, tableCalculationsMetadata],
    );

    /**
     * When table calculations update, their name changes, so we need to update the selected fields
     * If any yField is a table calculation with the old name in the metadata, return the current name otherwise return yField
     */
    const getYFields = useCallback(
        (yFields?: string[]) => {
            if (!tableCalculationsMetadata || !yFields) return yFields;

            return yFields.map((yField) => {
                const yFieldTcIndex =
                    getOldTableCalculationMetadataIndex(yField);

                return yFieldTcIndex !== -1
                    ? tableCalculationsMetadata[yFieldTcIndex].name
                    : yField;
            });
        },
        [getOldTableCalculationMetadataIndex, tableCalculationsMetadata],
    );

    const { data: useSqlPivotResults } = useServerFeatureFlag(
        FeatureFlags.UseSqlPivotResults,
    );

    // Set fallout layout values
    // https://www.notion.so/lightdash/Default-chart-configurations-5d3001af990d4b6fa990dba4564540f6
    useEffect(() => {
        if (availableFields.length > 0) {
            setDirtyLayout((prev) => {
                /**
                 * Get the fields with the current table calculation names when they are a table calculation with the old name
                 * otherwise keep the fields as they are
                 */
                const xField = getXField(prev?.xField);
                const yFields = getYFields(prev?.yField);

                const isCurrentXFieldValid: boolean =
                    xField === EMPTY_X_AXIS ||
                    (!!xField &&
                        (availableFields.includes(xField) ||
                            isFieldValidTableCalculation(xField)));

                const currentValidYFields = yFields
                    ? yFields.filter(
                          (y) =>
                              availableFields.includes(y) ||
                              isFieldValidTableCalculation(y),
                      )
                    : [];

                const isCurrentYFieldsValid: boolean =
                    currentValidYFields.length > 0;

                // current configuration is still valid
                if (isCurrentXFieldValid && isCurrentYFieldsValid) {
                    return {
                        ...prev,
                        xField,
                        yField: currentValidYFields,
                    };
                }

                // try to fix partially invalid configuration
                if (
                    (isCurrentXFieldValid && !isCurrentYFieldsValid) ||
                    (!isCurrentXFieldValid && isCurrentYFieldsValid)
                ) {
                    const usedFields: string[] = [];

                    if (isCurrentXFieldValid && xField) {
                        usedFields.push(xField);
                    }

                    if (isCurrentYFieldsValid) {
                        usedFields.push(...currentValidYFields);
                    }

                    const fallbackXField = availableFields.filter(
                        (f) => !usedFields.includes(f),
                    )[0];

                    if (!isCurrentXFieldValid && fallbackXField) {
                        return {
                            ...prev,
                            xField: fallbackXField,
                            yField: currentValidYFields,
                        };
                    }

                    const fallbackYFields = [
                        ...availableMetrics,
                        ...availableDimensions,
                    ].filter((f) => !usedFields.includes(f))[0];

                    if (!isCurrentYFieldsValid && fallbackYFields) {
                        return {
                            ...prev,
                            xField,
                            yField: [fallbackYFields],
                        };
                    }
                }

                let newXField: string | undefined = undefined;
                let newYFields: string[] = [];
                let newPivotFields: string[] = [];

                // one metric , one dimension
                if (
                    availableMetrics.length === 1 &&
                    availableDimensions.length === 1
                ) {
                    newXField = availableDimensions[0];
                    newYFields = [availableMetrics[0]];
                }

                // one metric, two dimensions
                else if (
                    availableMetrics.length === 1 &&
                    availableDimensions.length === 2
                ) {
                    newXField = availableDimensions[0];
                    newYFields = [availableMetrics[0]];
                    newPivotFields = [availableDimensions[1]];
                }

                // 1+ metrics, one dimension
                else if (
                    availableMetrics.length > 1 &&
                    availableDimensions.length === 1
                ) {
                    //Max 4 metrics in Y-axis
                    newXField = availableDimensions[0];
                    newYFields = availableMetrics.slice(0, 4);
                }

                // 2+ dimensions and 1+ metrics
                else if (
                    availableMetrics.length >= 1 &&
                    availableDimensions.length >= 2
                ) {
                    //Max 4 metrics in Y-axis
                    newXField = availableDimensions[0];
                    newYFields = availableMetrics.slice(0, 4);
                    newPivotFields = [availableDimensions[1]];
                }

                // 2+ metrics with no dimensions
                else if (
                    availableMetrics.length >= 2 &&
                    availableDimensions.length === 0
                ) {
                    newXField = availableMetrics[0];
                    newYFields = [availableMetrics[1]];
                }

                // 2+ dimensions with no metrics
                else if (
                    availableMetrics.length === 0 &&
                    availableDimensions.length >= 2
                ) {
                    newXField = availableDimensions[0];
                    newYFields = [availableDimensions[1]];
                }

                // Only add pivot dimensions when:
                // 1. We have a suggestion (newPivotFields is non-empty)
                // 2. Not using sql pivot results
                // 3. No existing pivot is set
                // 4. We have itemsMap (fields are loaded)
                if (
                    newPivotFields.length > 0 &&
                    itemsMap !== undefined &&
                    !useSqlPivotResults?.enabled &&
                    !pivotKeys
                ) {
                    setPivotDimensions(newPivotFields);
                }

                // Don't update if we don't have a valid configuration
                // This prevents infinite loops when insufficient fields are selected
                if (!newXField || newYFields.length === 0) {
                    return prev;
                }

                return {
                    ...prev,
                    xField: newXField,
                    yField: newYFields,
                };
            });
        }
    }, [
        availableDimensions,
        availableFields,
        availableMetrics,
        pivotKeys,
        getXField,
        getYFields,
        isFieldValidTableCalculation,
        itemsMap,
        setPivotDimensions,
        useSqlPivotResults,
    ]);

    const selectedReferenceLines: ReferenceLineField[] = useMemo(() => {
        if (dirtyEchartsConfig?.series === undefined) return [];
        return dirtyEchartsConfig.series.reduce<ReferenceLineField[]>(
            (acc, serie) => {
                const data = serie.markLine?.data;
                if (data !== undefined) {
                    const referenceLine = data.map((markData) => {
                        const axis =
                            markData.xAxis !== undefined
                                ? dirtyLayout?.flipAxes
                                    ? serie.encode.yRef
                                    : serie.encode.xRef
                                : dirtyLayout?.flipAxes
                                  ? serie.encode.xRef
                                  : serie.encode.yRef;
                        return {
                            fieldId: axis.field,
                            data: {
                                label: serie.markLine?.label,
                                lineStyle: serie.markLine?.lineStyle,
                                ...markData,
                            },
                        };
                    });

                    return [...acc, ...referenceLine];
                }
                return acc;
            },
            [],
        );
    }, [dirtyEchartsConfig?.series, dirtyLayout?.flipAxes]);

    const [referenceLines, setReferenceLines] = useState<ReferenceLineField[]>(
        selectedReferenceLines,
    );

    const setTooltip = useCallback(
        (tooltip: string | undefined) => {
            setDirtyEchartsConfig((prev) =>
                setTooltipInConfig(prev, tooltip));
        },
        [],
    );

    const setTooltipSort = useCallback(
        (tooltipSort: TooltipSortBy | undefined) => {
            setDirtyEchartsConfig((prev) =>
                setTooltipSortInConfig(prev, tooltipSort));
        },
        [],
    );

    // Track series hidden states to trigger reference line redistribution
    const seriesHiddenStatesKey = useMemo(() => {
        const hiddenStates =
            dirtyEchartsConfig?.series?.map((s) => ({
                id: getSeriesId(s),
                hidden: !!s.hidden,
            })) || [];
        // Use JSON.stringify for stable comparison
        return JSON.stringify(hiddenStates);
    }, [dirtyEchartsConfig?.series]);

    // Generate expected series
    useEffect(() => {
        const result = generateExpectedSeries({
            layout: dirtyLayout,
            echartsConfig: dirtyEchartsConfig,
            resultsData,
            pivotKeys,
            isStacked,
            availableDimensions,
            itemsMap,
            columnLimit,
            referenceLines,
        });
        if (result !== undefined) {
            const { series: newSeries, shouldClearConditionalFormattings } = result;
            setDirtyEchartsConfig((prev) => ({
                ...prev,
                series: newSeries,
            }));
            if (shouldClearConditionalFormattings) {
                setConditionalFormattings((prev) =>
                    prev.length > 0 ? [] : prev,
                );
            }
        }
    }, [
        dirtyLayout,
        pivotKeys,
        resultsData,
        availableDimensions,
        isStacked,
        referenceLines,
        itemsMap,
        seriesHiddenStatesKey,
        columnLimit,
        dirtyEchartsConfig,
    ]);

    const dirtyChartType = useMemo(
        () => getChartTypeFromConfig(dirtyEchartsConfig),
        [dirtyEchartsConfig],
    );

    const hasCustomColorsStacking = useMemo(
        () =>
            hasCustomColorsStackingInConfig(dirtyLayout, dirtyEchartsConfig),
        [dirtyEchartsConfig, dirtyLayout],
    );

    const isCustomColorsEligible = useMemo(
        () =>
            dirtyChartType === CartesianSeriesType.BAR &&
            !pivotKeys?.length &&
            (dirtyLayout?.yField?.length ?? 0) <= 1 &&
            !hasCustomColorsStacking,
        [
            dirtyChartType,
            pivotKeys,
            dirtyLayout?.yField,
            hasCustomColorsStacking,
        ],
    );

    useEffect(() => {
        if (isCustomColorsEligible) return;

        const cleanedLayout = cleanupColorByCategory(
            dirtyLayout,
            dirtyLayout?.yField?.length ?? 0,
            pivotKeys?.length ?? 0,
            dirtyChartType,
            hasCustomColorsStacking,
        );
        if (cleanedLayout !== dirtyLayout) {
            setDirtyLayout(cleanedLayout);
        }
        if (
            !dirtyLayout?.colorByCategory &&
            !dirtyLayout?.categoryColorOverrides &&
            conditionalFormattings.length === 0
        ) {
            return;
        }
        setConditionalFormattings([]);
    }, [
        isCustomColorsEligible,
        dirtyLayout,
        dirtyChartType,
        pivotKeys?.length,
        dirtyLayout?.yField?.length,
        hasCustomColorsStacking,
        conditionalFormattings,
    ]);

    useEffect(() => {
        const targetFieldId = dirtyLayout?.yField?.[0];
        if (
            !isCustomColorsEligible ||
            !targetFieldId ||
            conditionalFormattings.length === 0
        ) {
            return;
        }

        const updated = updateConditionalFormattingTargets(
            conditionalFormattings,
            targetFieldId,
        );
        if (updated !== conditionalFormattings) {
            setConditionalFormattings(updated);
        }
    }, [
        isCustomColorsEligible,
        dirtyLayout?.yField,
        conditionalFormattings,
    ]);

    const validConfig: CartesianChart = useMemo(
        () => {
            const tooltipState = normalizeTooltipState(
                dirtyEchartsConfig,
                dirtyEchartsConfig?.tooltip,
                dirtyEchartsConfig?.tooltipSort,
            );

            let normalizedEchartsConfig = dirtyEchartsConfig;
            let normalizedLayout = dirtyLayout;

            if (metricComparison) {
                const normalized = normalizeComparisonConfig(
                    dirtyEchartsConfig,
                    dirtyLayout,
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

            return normalizeCartesianChartConfig({
                layout: normalizedLayout,
                echartsConfig: normalizedEchartsConfig,
                metadata: dirtyMetadata,
                conditionalFormattings,
                rowLimit,
                columnLimit,
                tooltip: tooltipState.tooltip,
                tooltipSort: tooltipState.tooltipSort,
                metricComparison,
            });
        },
        [
            dirtyLayout,
            dirtyEchartsConfig,
            conditionalFormattings,
            dirtyMetadata,
            rowLimit,
            columnLimit,
            metricComparison,
        ],
    );

    const updateMetadata = useCallback(
        (metadata: Record<string, SeriesMetadata>) => {
            setDirtyMetadata(metadata);
        },
        [],
    );

    return {
        validConfig,
        dirtyChartType,
        dirtyLayout,
        dirtyEchartsConfig,
        dirtyMetadata,
        setXField,
        setType,
        setXAxisName,
        setYAxisName,
        setStacking,
        isStacked,
        addSingleSeries,
        updateSingleSeries,
        getSingleSeries,
        removeSingleSeries,
        updateAllGroupedSeries,
        updateYField,
        setFlipAxis,
        setYMinValue,
        setYMaxValue,
        setXMinValue,
        setXMinOffsetValue,
        setXMaxValue,
        setXMaxOffsetValue,
        setLegend,
        setGrid,
        setShowGridX,
        setShowGridY,
        setShowXAxis,
        setShowYAxis,
        setShowLeftYAxis,
        setShowRightYAxis,
        setShowAxisTicks,
        setConnectNulls,
        setColorByCategory,
        setCategoryColorOverride,
        setAllCategoryColorOverrides,
        conditionalFormattings,
        onSetConditionalFormattings,
        setAxisLabelFontSize,
        setAxisTitleFontSize,
        setXAxisSort,
        setXAxisLabelRotation,
        setScrollableChart,
        updateSeries,
        referenceLines,
        setReferenceLines,
        tooltip: dirtyEchartsConfig?.tooltip,
        setTooltip,
        tooltipSort: dirtyEchartsConfig?.tooltipSort,
        setTooltipSort,
        updateMetadata,
        rowLimit,
        setRowLimit,
        columnLimit,
        setColumnLimit,
    };
};

export default useCartesianChartConfig;
