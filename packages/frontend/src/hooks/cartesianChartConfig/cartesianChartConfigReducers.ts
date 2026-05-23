import {
    CartesianSeriesType,
    StackType,
    XAxisSort,
    XAxisSortType,
    type CartesianChartDisplay,
    type EchartsGrid,
    type EchartsLegend,
    type Series,
    type ValueLabelPositionOptions,
    type XAxisSort as XAxisSortEnum,
} from '@lightdash/common';

type EchartsConfigState = {
    legend?: EchartsLegend;
    grid?: EchartsGrid;
    series?: Series[];
    xAxis?: Array<{
        name?: string;
        min?: string;
        max?: string;
        minOffset?: string;
        maxOffset?: string;
        inverse?: boolean;
        rotate?: number;
        sortType?: XAxisSortType;
        enableDataZoom?: boolean;
    }>;
    yAxis?: Array<{
        name?: string;
        min?: string;
        max?: string;
    }>;
    showAxisTicks?: boolean;
    axisLabelFontSize?: number;
    axisTitleFontSize?: number;
    tooltip?: string;
    tooltipSort?: import('@lightdash/common').TooltipSortBy;
};

type LayoutState = {
    xField?: string;
    yField?: string[];
    flipAxes?: boolean;
    showGridX?: boolean;
    showGridY?: boolean;
    showXAxis?: boolean;
    showYAxis?: boolean;
    showLeftYAxis?: boolean;
    showRightYAxis?: boolean;
    connectNulls?: boolean;
    colorByCategory?: boolean;
    categoryColorOverrides?: Record<string, string>;
    stack?: boolean | StackType;
};

const getXAxisSortConfig = (
    sort: XAxisSort,
): Pick<NonNullable<EchartsConfigState['xAxis']>[number], 'inverse' | 'sortType'> => {
    switch (sort) {
        case XAxisSort.DEFAULT:
            return { inverse: false, sortType: XAxisSortType.DEFAULT };
        case XAxisSort.DEFAULT_REVERSED:
            return { inverse: true, sortType: XAxisSortType.DEFAULT };
        case XAxisSort.ASCENDING:
            return { inverse: false, sortType: XAxisSortType.CATEGORY };
        case XAxisSort.DESCENDING:
            return { inverse: true, sortType: XAxisSortType.CATEGORY };
        case XAxisSort.BAR_TOTALS_ASCENDING:
            return { inverse: false, sortType: XAxisSortType.BAR_TOTALS };
        case XAxisSort.BAR_TOTALS_DESCENDING:
            return { inverse: true, sortType: XAxisSortType.BAR_TOTALS };
        default:
            return { inverse: false, sortType: XAxisSortType.DEFAULT };
    }
};

export const setLegendInConfig = (
    prev: EchartsConfigState | undefined,
    legend: EchartsLegend,
): EchartsConfigState => {
    const removePropertiesWithAuto = Object.entries(
        legend,
    ).reduce<EchartsLegend>((acc, [key, value]) => {
        if (value === 'auto') return acc;
        return { ...acc, [key]: value };
    }, {});

    return {
        ...prev,
        legend: removePropertiesWithAuto,
    };
};

export const setGridInConfig = (
    prev: EchartsConfigState | undefined,
    grid: EchartsGrid,
): EchartsConfigState => ({
    ...prev,
    grid,
});

export const setXAxisNameInConfig = (
    prev: EchartsConfigState | undefined,
    name: string,
): EchartsConfigState => {
    const [firstAxis, ...axes] = prev?.xAxis || [];
    return {
        ...prev,
        xAxis: [{ ...firstAxis, name }, ...axes],
    };
};

export const setYAxisNameInConfig = (
    prev: EchartsConfigState | undefined,
    index: number,
    name: string,
): EchartsConfigState => ({
    ...prev,
    yAxis: [
        prev?.yAxis?.[0] || {},
        prev?.yAxis?.[1] || {},
    ].map((axis, axisIndex) =>
        axisIndex === index ? { ...axis, name } : axis,
    ),
});

export const setYAxisMinInConfig = (
    prev: EchartsConfigState | undefined,
    index: number,
    min: string | undefined,
): EchartsConfigState => ({
    ...prev,
    yAxis: [
        prev?.yAxis?.[0] || {},
        prev?.yAxis?.[1] || {},
    ].map((axis, axisIndex) =>
        axisIndex === index ? { ...axis, min } : axis,
    ),
});

export const setYAxisMaxInConfig = (
    prev: EchartsConfigState | undefined,
    index: number,
    max: string | undefined,
): EchartsConfigState => ({
    ...prev,
    yAxis: [
        prev?.yAxis?.[0] || {},
        prev?.yAxis?.[1] || {},
    ].map((axis, axisIndex) =>
        axisIndex === index ? { ...axis, max } : axis,
    ),
});

export const setXAxisMinInConfig = (
    prev: EchartsConfigState | undefined,
    index: number,
    min: string | undefined,
): EchartsConfigState => ({
    ...prev,
    xAxis: [
        prev?.xAxis?.[0] || {},
        prev?.xAxis?.[1] || {},
    ].map((axis, axisIndex) =>
        axisIndex === index ? { ...axis, min } : axis,
    ),
});

export const setXAxisMinOffsetInConfig = (
    prev: EchartsConfigState | undefined,
    index: number,
    minOffset: string | undefined,
): EchartsConfigState => ({
    ...prev,
    xAxis: [
        prev?.xAxis?.[0] || {},
        prev?.xAxis?.[1] || {},
    ].map((axis, axisIndex) =>
        axisIndex === index ? { ...axis, minOffset } : axis,
    ),
});

export const setXAxisMaxInConfig = (
    prev: EchartsConfigState | undefined,
    index: number,
    max: string | undefined,
): EchartsConfigState => ({
    ...prev,
    xAxis: [
        prev?.xAxis?.[0] || {},
        prev?.xAxis?.[1] || {},
    ].map((axis, axisIndex) =>
        axisIndex === index ? { ...axis, max } : axis,
    ),
});

export const setXAxisMaxOffsetInConfig = (
    prev: EchartsConfigState | undefined,
    index: number,
    maxOffset: string | undefined,
): EchartsConfigState => ({
    ...prev,
    xAxis: [
        prev?.xAxis?.[0] || {},
        prev?.xAxis?.[1] || {},
    ].map((axis, axisIndex) =>
        axisIndex === index ? { ...axis, maxOffset } : axis,
    ),
});

export const setXFieldInLayout = (
    prev: LayoutState | undefined,
    xField: string | undefined,
): LayoutState => ({
    ...prev,
    xField,
});

export const setShowGridXInLayout = (
    prev: LayoutState | undefined,
    show: boolean,
): LayoutState => ({
    ...prev,
    showGridX: show,
});

export const setShowGridYInLayout = (
    prev: LayoutState | undefined,
    show: boolean,
): LayoutState => ({
    ...prev,
    showGridY: show,
});

export const setShowXAxisInLayout = (
    prev: LayoutState | undefined,
    hide: boolean,
): LayoutState => ({
    ...prev,
    showXAxis: hide,
});

export const setShowYAxisInLayout = (
    prev: LayoutState | undefined,
    hide: boolean,
): LayoutState => ({
    ...prev,
    showYAxis: hide,
});

export const setShowLeftYAxisInLayout = (
    prev: LayoutState | undefined,
    show: boolean,
): LayoutState => ({
    ...prev,
    showLeftYAxis: show,
});

export const setShowRightYAxisInLayout = (
    prev: LayoutState | undefined,
    show: boolean,
): LayoutState => ({
    ...prev,
    showRightYAxis: show,
});

export const setShowAxisTicksInConfig = (
    prev: EchartsConfigState | undefined,
    show: boolean,
): EchartsConfigState => ({
    ...prev,
    showAxisTicks: show,
});

export const setConnectNullsInLayout = (
    prev: LayoutState | undefined,
    connect: boolean,
): LayoutState => ({
    ...prev,
    connectNulls: connect,
});

export const setColorByCategoryInLayout = (
    prev: LayoutState | undefined,
    enabled: boolean,
): LayoutState => ({
    ...prev,
    colorByCategory: enabled,
});

export const setCategoryColorOverrideInLayout = (
    prev: LayoutState | undefined,
    categoryValue: string,
    color: string,
): LayoutState => ({
    ...prev,
    categoryColorOverrides: {
        ...prev?.categoryColorOverrides,
        [categoryValue]: color,
    },
});

export const setAllCategoryColorOverridesInLayout = (
    prev: LayoutState | undefined,
    overrides: Record<string, string>,
): LayoutState => ({
    ...prev,
    categoryColorOverrides: overrides,
});

export const setAxisLabelFontSizeInConfig = (
    prev: EchartsConfigState | undefined,
    fontSize: number | undefined,
): EchartsConfigState => ({
    ...prev,
    axisLabelFontSize: fontSize,
});

export const setAxisTitleFontSizeInConfig = (
    prev: EchartsConfigState | undefined,
    fontSize: number | undefined,
): EchartsConfigState => ({
    ...prev,
    axisTitleFontSize: fontSize,
});

export const setXAxisSortInConfig = (
    prev: EchartsConfigState | undefined,
    sort: XAxisSort,
): EchartsConfigState => {
    const [firstAxis, ...axes] = prev?.xAxis || [];
    const { inverse, sortType } = getXAxisSortConfig(sort);
    return {
        ...prev,
        xAxis: [{ ...firstAxis, inverse, sortType }, ...axes],
    };
};

export const setXAxisLabelRotationInConfig = (
    prev: EchartsConfigState | undefined,
    rotation: number,
): EchartsConfigState => {
    const [firstAxis, ...axes] = prev?.xAxis || [];
    return {
        ...prev,
        xAxis: [{ ...firstAxis, rotate: rotation }, ...axes],
    };
};

export const setScrollableChartInConfig = (
    prev: EchartsConfigState | undefined,
    enableDataZoom: boolean,
): EchartsConfigState => {
    const [firstAxis, ...axes] = prev?.xAxis || [];
    return {
        ...prev,
        xAxis: [{ ...firstAxis, enableDataZoom }, ...axes],
    };
};

export type AddSeriesResult = {
    layout: LayoutState;
    clearConditionalFormattings: boolean;
};

export const addSeriesToLayout = (
    prev: LayoutState | undefined,
    yField: string,
): AddSeriesResult => {
    const yFields = prev?.yField || [];
    const shouldClearColors = yFields.length >= 1;

    return {
        layout: {
            ...prev,
            yField: [...yFields, yField],
            ...(shouldClearColors && {
                colorByCategory: undefined,
                categoryColorOverrides: undefined,
            }),
        },
        clearConditionalFormattings: shouldClearColors,
    };
};

export type RemoveSeriesResult = {
    echartsConfig: EchartsConfigState;
    layout: LayoutState;
};

export const removeSeriesFromState = (
    prevConfig: EchartsConfigState | undefined,
    prevLayout: LayoutState | undefined,
    index: number,
): RemoveSeriesResult => {
    let newConfig = prevConfig;
    if (prevConfig?.series && prevConfig.series[index]) {
        const newSeries = [...prevConfig.series];
        newSeries[index] = {
            ...newSeries[index],
            color: undefined,
        };
        newConfig = {
            ...prevConfig,
            series: newSeries,
        };
    }

    return {
        echartsConfig: newConfig ?? {},
        layout: {
            ...prevLayout,
            yField: prevLayout?.yField
                ? [
                      ...prevLayout.yField.slice(0, index),
                      ...prevLayout.yField.slice(index + 1),
                  ]
                : [],
        },
    };
};

export const updateYFieldInLayout = (
    prev: LayoutState | undefined,
    index: number,
    fieldId: string,
): LayoutState => ({
    ...prev,
    yField: prev?.yField?.map((field, i) =>
        i === index ? fieldId : field,
    ),
});

export type SetTypeResult = {
    layout: LayoutState;
    echartsConfig: EchartsConfigState;
};

export const setTypeInState = (
    prevLayout: LayoutState | undefined,
    prevConfig: EchartsConfigState | undefined,
    type: Series['type'],
    flipAxes: boolean,
    hasAreaStyle: boolean,
): SetTypeResult => ({
    layout: {
        ...prevLayout,
        flipAxes,
    },
    echartsConfig: prevConfig
        ? {
              ...prevConfig,
              series: prevConfig.series?.map((series) => ({
                  ...series,
                  type,
                  areaStyle: hasAreaStyle ? {} : undefined,
              })),
              xAxis: prevConfig.xAxis?.map((axis) => ({
                  ...axis,
                  sortType:
                      type !== CartesianSeriesType.BAR &&
                      axis.sortType === XAxisSortType.BAR_TOTALS
                          ? XAxisSortType.DEFAULT
                          : axis.sortType,
              })),
          }
        : {},
});

export const setFlipAxisInLayout = (
    prev: LayoutState | undefined,
    flipAxes: boolean,
): LayoutState => ({
    ...prev,
    flipAxes,
});

export const updateAllGroupedSeriesInConfig = (
    prev: EchartsConfigState | undefined,
    fieldKey: string,
    updateSeries: Partial<Series>,
): EchartsConfigState => {
    if (!prev) return {};
    return {
        ...prev,
        series: prev.series?.map((series) =>
            series.encode.yRef.field === fieldKey
                ? { ...series, ...updateSeries }
                : series,
        ),
    };
};

export const updateSingleSeriesInConfig = (
    prev: EchartsConfigState | undefined,
    updatedSeries: Series,
    getSeriesId: (s: Series) => string,
): EchartsConfigState => ({
    ...prev,
    series: (prev?.series || []).map((currentSeries) =>
        getSeriesId(currentSeries) === getSeriesId(updatedSeries)
            ? { ...currentSeries, ...updatedSeries }
            : currentSeries,
    ),
});

export const replaceSeriesInConfig = (
    prev: EchartsConfigState | undefined,
    series: Series[],
): EchartsConfigState => {
    if (prev) {
        return {
            ...prev,
            series,
        };
    }
    return prev ?? {};
};

export type SetStackingResult = {
    isStacked: boolean;
    layout: LayoutState;
    echartsConfig: EchartsConfigState;
};

export const setStackingInState = (
    prevLayout: LayoutState | undefined,
    prevConfig: EchartsConfigState | undefined,
    stack: boolean | StackType,
    pivotKeys: string[] | undefined,
): SetStackingResult => {
    const yFields = prevLayout?.yField || [];
    const isPivoted = pivotKeys && pivotKeys.length > 0;

    const stackBoolean =
        stack === StackType.NORMAL ||
        stack === StackType.PERCENT ||
        stack === true;

    const stackValue =
        stack === true
            ? StackType.NORMAL
            : stack === false
              ? StackType.NONE
              : stack;

    return {
        isStacked: stackBoolean,
        layout: {
            ...prevLayout,
            stack: stackValue,
        },
        echartsConfig: prevConfig
            ? {
                  ...prevConfig,
                  series: prevConfig.series?.map((series) => {
                      const { field } = series.encode.yRef;
                      if (yFields.includes(field)) {
                          return {
                              ...series,
                              stack: stackBoolean
                                  ? isPivoted
                                      ? field
                                      : 'stack-all-series'
                                  : undefined,
                          };
                      }
                      return series;
                  }),
              }
            : {},
    };
};

export const setSeriesLabelInConfig = (
    prev: EchartsConfigState | undefined,
    reference: string,
    label: string,
): EchartsConfigState => {
    if (!prev) return {};
    return {
        ...prev,
        series: prev.series?.map((series) =>
            series.encode.yRef.field === reference ||
            (series.encode.yRef.pivotValues?.some(
                (pv) => pv.field === reference,
            ) ??
                false)
                ? { ...series, label }
                : series,
        ),
    };
};

export const setSeriesColorInConfig = (
    prev: EchartsConfigState | undefined,
    reference: string,
    color: string,
): EchartsConfigState => {
    if (!prev) return {};
    return {
        ...prev,
        series: prev.series?.map((series) =>
            series.encode.yRef.field === reference ||
            (series.encode.yRef.pivotValues?.some(
                (pv) => pv.field === reference,
            ) ??
                false)
                ? { ...series, color }
                : series,
        ),
    };
};

export const setSeriesValueLabelPositionInConfig = (
    prev: EchartsConfigState | undefined,
    reference: string,
    valueLabelPosition: ValueLabelPositionOptions,
): EchartsConfigState => {
    if (!prev) return {};
    return {
        ...prev,
        series: prev.series?.map((series) =>
            series.encode.yRef.field === reference ||
            (series.encode.yRef.pivotValues?.some(
                (pv) => pv.field === reference,
            ) ??
                false)
                ? { ...series, valueLabelPosition }
                : series,
        ),
    };
};

export const setTooltipInConfig = (
    prev: EchartsConfigState | undefined,
    tooltip: string | undefined,
): EchartsConfigState => ({
    ...prev,
    tooltip,
});

export const setTooltipSortInConfig = (
    prev: EchartsConfigState | undefined,
    tooltipSort: import('@lightdash/common').TooltipSortBy | undefined,
): EchartsConfigState => ({
    ...prev,
    tooltipSort,
});

export const cleanupStaleSeriesColors = (
    prev: EchartsConfigState | undefined,
    validSeriesIds: string[],
): EchartsConfigState => {
    if (!prev?.series) return prev ?? {};
    const validIdsSet = new Set(validSeriesIds);
    return {
        ...prev,
        series: prev.series.map((s) =>
            validIdsSet.has(getSeriesId(s))
                ? s
                : { ...s, color: undefined },
        ),
    };
};

export const mergeSeriesPreservingUserConfig = (
    existingSeries: Series[] | undefined,
    expectedSeries: Series[],
): Series[] => {
    const existingMap = new Map(
        (existingSeries || []).map((s) => [getSeriesId(s), s]),
    );
    return expectedSeries.map((expected) => {
        const existing = existingMap.get(getSeriesId(expected));
        return existing
            ? { ...expected, ...existing, ...expected }
            : expected;
    });
};

export type MetricComparisonState = {
    type?: 'previous_period' | 'different_metric';
    metricId?: string;
    label?: string;
    enabled: boolean;
};

export const setMetricComparisonInConfig = (
    prev: EchartsConfigState | undefined,
    comparison: MetricComparisonState,
): EchartsConfigState => {
    return {
        ...prev,
        series: prev?.series?.map((s, index) => {
            if (index === 1 && comparison.enabled) {
                return {
                    ...s,
                    name: comparison.label || s.name,
                };
            }
            return s;
        }),
    };
};

export const addMetricComparisonSeries = (
    prev: EchartsConfigState | undefined,
    baseSeries: Series,
    comparison: MetricComparisonState,
): EchartsConfigState => {
    if (!comparison.enabled || !comparison.metricId) {
        return prev ?? {};
    }

    const comparisonSeries: Series = {
        ...baseSeries,
        encode: {
            ...baseSeries.encode,
            yRef: {
                field: comparison.metricId,
            },
        },
        name: comparison.label || 'Comparison',
    };

    return {
        ...prev,
        series: [...(prev?.series || []), comparisonSeries],
    };
};

export const removeMetricComparisonSeries = (
    prev: EchartsConfigState | undefined,
): EchartsConfigState => {
    if (!prev?.series || prev.series.length <= 1) {
        return prev ?? {};
    }

    return {
        ...prev,
        series: prev.series.slice(0, 1),
    };
};

export { getXAxisSortConfig };
