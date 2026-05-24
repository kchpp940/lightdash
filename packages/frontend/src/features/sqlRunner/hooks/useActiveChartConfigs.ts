import { isVizTableConfig } from '@lightdash/common';
import type { VizTableConfig } from '@lightdash/common';
import { selectCompleteConfigByKind } from '../../../../components/DataViz/store/selectors';
import { useAppSelector } from '../store/hooks';

export const useActiveChartConfigs = () => {
    return useAppSelector((state) => {
        const configsWithTable = state.sqlRunner.activeConfigs
            .map((type) => selectCompleteConfigByKind(state, type))
            .filter(
                (
                    config,
                ): config is NonNullable<typeof config> =>
                    config !== undefined,
            );

        const tableConfig = configsWithTable.find(isVizTableConfig);
        const chartConfigs = configsWithTable.filter(
            (
                c,
            ): c is Exclude<
                NonNullable<ReturnType<typeof selectCompleteConfigByKind>>,
                VizTableConfig
            > => !isVizTableConfig(c),
        );

        return {
            chartConfigs,
            tableConfig,
        };
    });
};
