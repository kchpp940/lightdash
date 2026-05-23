import {
    CartesianChartDataModel,
    ChartKind,
    isVizCartesianChartConfig,
    isVizPieChartConfig,
    isVizTableConfig,
    PieChartDataModel,
    TableDataModel,
    type AllVizChartConfig,
    type IResultsRunner,
} from '@lightdash/common';

export const getChartConfigAndOptions = (
    resultsRunner: IResultsRunner,
    chartType: ChartKind,
    currentVizConfig?: AllVizChartConfig,
) => {
    switch (chartType) {
        case ChartKind.PIE:
            if (currentVizConfig && !isVizPieChartConfig(currentVizConfig)) {
                throw new Error('Invalid config for pie chart');
            }

            const pieChartDataModel = new PieChartDataModel({
                resultsRunner,
            });

            const pieConfig = pieChartDataModel.mergeConfig(
                chartType,
                currentVizConfig,
            );

            return {
                type: chartType,
                options: pieChartDataModel.getResultOptions(),
                config: pieConfig,
                errors: pieChartDataModel.getConfigErrors(
                    currentVizConfig?.fieldConfig,
                ),
            } as const;
        case ChartKind.TABLE:
            if (currentVizConfig && !isVizTableConfig(currentVizConfig)) {
                throw new Error('Invalid config for table');
            }

            const tableChartDataModel = new TableDataModel({
                resultsRunner,
                columnsConfig: currentVizConfig?.columns,
            });
            return {
                type: chartType,
                options: tableChartDataModel.getResultOptions(),
                config: tableChartDataModel.mergeConfig(chartType),
                errors: undefined,
            } as const;
        case ChartKind.VERTICAL_BAR:
        case ChartKind.LINE:
            if (
                currentVizConfig &&
                !isVizCartesianChartConfig(currentVizConfig)
            ) {
                throw new Error('Invalid config for cartesian chart');
            }

            const cartesianChartModel = new CartesianChartDataModel({
                resultsRunner,
                fieldConfig: currentVizConfig?.fieldConfig,
                type: chartType,
            });

            const cartesianConfig = cartesianChartModel.mergeConfig(
                chartType,
                currentVizConfig,
            );

            return {
                type: chartType,
                options: cartesianChartModel.getChartOptions(),
                config: cartesianConfig,
                errors: cartesianChartModel.getConfigErrors(
                    currentVizConfig?.fieldConfig,
                ),
            } as const;
        default:
            throw new Error(`Not implemented for chart type: ${chartType}`);
    }
};
