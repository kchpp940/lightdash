import {
    MetricComparisonMode,
    TimeFrames,
    isSupportedPeriodOverPeriodGranularity,
    periodOverPeriodGranularityLabels,
    type MetricComparisonConfig,
} from '@lightdash/common';
import {
    Alert,
    Checkbox,
    Select,
    Stack,
    Text,
    Tooltip,
} from '@mantine/core';
import { useMemo } from 'react';
import { Config } from '../../VisualizationConfigs/common/Config';

const COMPARISON_MODE_OPTIONS = [
    {
        value: MetricComparisonMode.PREVIOUS_PERIOD,
        label: 'Previous Period',
        description: 'Compare with the previous period (e.g. last week, last month)',
    },
    {
        value: MetricComparisonMode.YEAR_OVER_YEAR,
        label: 'Year-over-Year',
        description: 'Compare with the same period in the previous year',
    },
    {
        value: MetricComparisonMode.CUSTOM_COLUMN,
        label: 'Custom Column',
        description: 'Compare with another metric column in the results',
    },
];

const GRANULARITY_OPTIONS = Object.values(TimeFrames)
    .filter(isSupportedPeriodOverPeriodGranularity)
    .map((granularity) => ({
        value: granularity,
        label: periodOverPeriodGranularityLabels[granularity] || granularity,
    }));

type Props = {
    baseSeriesRef: string;
    config: MetricComparisonConfig | undefined;
    availableMetrics: string[];
    timeDimensions?: { value: string; label: string }[];
    onChange: (config: MetricComparisonConfig | undefined) => void;
};

export const MetricComparisonConfig = ({
    baseSeriesRef,
    config,
    availableMetrics,
    timeDimensions,
    onChange,
}: Props) => {
    const isEnabled = !!config;
    const hasTimeDimensions =
        timeDimensions && timeDimensions.length > 0;

    const filteredModeOptions = useMemo(() => {
        return COMPARISON_MODE_OPTIONS.map((opt) => {
            const isTimeBasedMode =
                opt.value === MetricComparisonMode.PREVIOUS_PERIOD ||
                opt.value === MetricComparisonMode.YEAR_OVER_YEAR;
            if (isTimeBasedMode && !hasTimeDimensions) {
                return {
                    ...opt,
                    disabled: true,
                    label: `${opt.label} (requires time dimension)`,
                };
            }
            return opt;
        });
    }, [hasTimeDimensions]);

    const handleToggle = (checked: boolean) => {
        if (checked) {
            const defaultMode = hasTimeDimensions
                ? MetricComparisonMode.PREVIOUS_PERIOD
                : MetricComparisonMode.CUSTOM_COLUMN;
            const defaultConfig: MetricComparisonConfig = {
                baseSeriesRef,
                mode: defaultMode,
                showDelta: true,
                showRate: true,
                showComparisonSeries: false,
            };
            if (
                defaultMode === MetricComparisonMode.PREVIOUS_PERIOD ||
                defaultMode === MetricComparisonMode.YEAR_OVER_YEAR
            ) {
                defaultConfig.granularity =
                    defaultMode === MetricComparisonMode.YEAR_OVER_YEAR
                        ? TimeFrames.YEAR
                        : TimeFrames.MONTH;
                defaultConfig.periodOffset = 1;
                defaultConfig.timeDimensionId = timeDimensions?.[0]?.value;
            } else if (defaultMode === MetricComparisonMode.CUSTOM_COLUMN) {
                const otherMetrics = availableMetrics.filter(
                    (m) => m !== baseSeriesRef,
                );
                defaultConfig.compareColumnRef = otherMetrics[0];
            }
            onChange(defaultConfig);
        } else {
            onChange(undefined);
        }
    };

    const handleModeChange = (mode: MetricComparisonMode | null) => {
        if (!mode || !config) return;
        const newConfig: MetricComparisonConfig = {
            ...config,
            mode,
        };
        if (mode === MetricComparisonMode.PREVIOUS_PERIOD) {
            newConfig.granularity =
                config.granularity ?? TimeFrames.MONTH;
            newConfig.periodOffset = config.periodOffset ?? 1;
            if (!config.timeDimensionId && hasTimeDimensions) {
                newConfig.timeDimensionId = timeDimensions?.[0]?.value;
            }
        } else if (mode === MetricComparisonMode.YEAR_OVER_YEAR) {
            newConfig.granularity =
                config.granularity ?? TimeFrames.YEAR;
            newConfig.periodOffset = config.periodOffset ?? 1;
            if (!config.timeDimensionId && hasTimeDimensions) {
                newConfig.timeDimensionId = timeDimensions?.[0]?.value;
            }
        } else if (mode === MetricComparisonMode.CUSTOM_COLUMN) {
            const otherMetrics = availableMetrics.filter(
                (m) => m !== baseSeriesRef,
            );
            newConfig.compareColumnRef =
                config.compareColumnRef ?? otherMetrics[0];
        }
        onChange(newConfig);
    };

    const handleGranularityChange = (granularity: TimeFrames | null) => {
        if (!config || !granularity) return;
        if (!isSupportedPeriodOverPeriodGranularity(granularity)) return;
        onChange({ ...config, granularity });
    };

    const handlePeriodOffsetChange = (value: string | null) => {
        if (!config) return;
        const offset = value ? parseInt(value, 10) : 1;
        onChange({ ...config, periodOffset: offset });
    };

    const handleCompareColumnChange = (compareColumnRef: string | null) => {
        if (!config) return;
        if (compareColumnRef === baseSeriesRef) return;
        onChange({ ...config, compareColumnRef: compareColumnRef ?? undefined });
    };

    const handleShowDelta = (checked: boolean) => {
        if (!config) return;
        onChange({ ...config, showDelta: checked });
    };

    const handleShowRate = (checked: boolean) => {
        if (!config) return;
        onChange({ ...config, showRate: checked });
    };

    const handleShowComparisonSeries = (checked: boolean) => {
        if (!config) return;
        onChange({ ...config, showComparisonSeries: checked });
    };

    const showGranularitySelect =
        config?.mode === MetricComparisonMode.PREVIOUS_PERIOD ||
        config?.mode === MetricComparisonMode.YEAR_OVER_YEAR;

    const showCompareColumnSelect =
        config?.mode === MetricComparisonMode.CUSTOM_COLUMN;

    const isTimeBasedConfigInvalid =
        showGranularitySelect &&
        (!config?.timeDimensionId || !hasTimeDimensions);

    const customColumnOptions = useMemo(
        () =>
            availableMetrics
                .filter((m) => m !== baseSeriesRef)
                .map((m) => ({ value: m, label: m })),
        [availableMetrics, baseSeriesRef],
    );

    return (
        <Stack spacing="xs" mt="xs">
            <Config.Group>
                <Config.Label>Compare</Config.Label>
                <Checkbox
                    checked={isEnabled}
                    onChange={(e) => handleToggle(e.currentTarget.checked)}
                    size="sm"
                />
            </Config.Group>

            {isEnabled && config && (
                <>
                    <Config.Group>
                        <Config.Label>Mode</Config.Label>
                        <Select
                            data={filteredModeOptions}
                            value={config.mode}
                            onChange={handleModeChange}
                            size="xs"
                            style={{ flex: 1 }}
                        />
                    </Config.Group>

                    {isTimeBasedConfigInvalid && (
                        <Alert color="red" size="xs" title="Configuration required">
                            {!hasTimeDimensions
                                ? 'This chart needs a time dimension to use period comparison. Add a time dimension to the x-axis.'
                                : 'Please select a time dimension for the comparison.'}
                        </Alert>
                    )}

                    {showGranularitySelect && hasTimeDimensions && (
                        <Config.Group>
                            <Config.Label>Time Dimension</Config.Label>
                            <Select
                                data={timeDimensions || []}
                                value={config.timeDimensionId ?? null}
                                onChange={(value) => {
                                    if (value) {
                                        onChange({ ...config, timeDimensionId: value });
                                    }
                                }}
                                size="xs"
                                style={{ flex: 1 }}
                            />
                        </Config.Group>
                    )}

                    {showGranularitySelect && (
                        <Config.Group>
                            <Config.Label>Granularity</Config.Label>
                            <Select
                                data={GRANULARITY_OPTIONS}
                                value={config.granularity ?? null}
                                onChange={handleGranularityChange}
                                size="xs"
                                style={{ flex: 1 }}
                            />
                        </Config.Group>
                    )}

                    {showGranularitySelect && (
                        <Config.Group>
                            <Config.Label>Period Offset</Config.Label>
                            <Select
                                data={[
                                    { value: '1', label: '1 period ago' },
                                    { value: '2', label: '2 periods ago' },
                                    { value: '3', label: '3 periods ago' },
                                    { value: '4', label: '4 periods ago' },
                                    { value: '5', label: '5 periods ago' },
                                ]}
                                value={String(config.periodOffset ?? 1)}
                                onChange={handlePeriodOffsetChange}
                                size="xs"
                                style={{ flex: 1 }}
                            />
                        </Config.Group>
                    )}

                    {showCompareColumnSelect && (
                        <Config.Group>
                            <Config.Label>Compare With</Config.Label>
                            <Select
                                data={
                                    customColumnOptions.length > 0
                                        ? customColumnOptions
                                        : [
                                              {
                                                  value: '',
                                                  label: 'No other metrics available',
                                                  disabled: true,
                                              },
                                          ]
                                }
                                value={config.compareColumnRef ?? null}
                                onChange={handleCompareColumnChange}
                                size="xs"
                                style={{ flex: 1 }}
                            />
                        </Config.Group>
                    )}

                    <Config.Group>
                        <Config.Label>Delta</Config.Label>
                        <Checkbox
                            checked={config.showDelta ?? true}
                            onChange={(e) =>
                                handleShowDelta(e.currentTarget.checked)
                            }
                            size="sm"
                        />
                    </Config.Group>

                    <Config.Group>
                        <Config.Label>Change Rate</Config.Label>
                        <Checkbox
                            checked={config.showRate ?? true}
                            onChange={(e) =>
                                handleShowRate(e.currentTarget.checked)
                            }
                            size="sm"
                        />
                    </Config.Group>

                    <Config.Group>
                        <Config.Label>Show Compare Series</Config.Label>
                        <Tooltip
                            label="Display the comparison values as a separate series on the chart"
                            position="right"
                            withArrow
                        >
                            <Checkbox
                                checked={config.showComparisonSeries ?? false}
                                onChange={(e) =>
                                    handleShowComparisonSeries(
                                        e.currentTarget.checked,
                                    )
                                }
                                size="sm"
                            />
                        </Tooltip>
                    </Config.Group>
                </>
            )}
        </Stack>
    );
};
