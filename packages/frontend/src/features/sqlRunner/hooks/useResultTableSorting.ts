import { getFirstIndexColumns, isVizTableConfig } from '@lightdash/common';
import { useCallback, useMemo } from 'react';
import type { VizTableHeaderSortConfig } from '@lightdash/common';
import { updateChartSortBy } from '../../../../components/DataViz/store/actions/commonChartActions';
import {
    selectCompleteConfigByKind,
    selectPivotChartDataByKind,
} from '../../../../components/DataViz/store/selectors';
import { selectActiveChartType } from '../store/sqlRunnerSlice';
import { useAppDispatch, useAppSelector } from '../store/hooks';

export const useResultTableSorting = () => {
    const dispatch = useAppDispatch();
    const selectedChartType = useAppSelector(selectActiveChartType);

    const currentVizConfig = useAppSelector((state) =>
        selectCompleteConfigByKind(state, selectedChartType),
    );

    const pivotedChartInfo = useAppSelector((state) =>
        selectPivotChartDataByKind(state, selectedChartType),
    );

    const handleTableHeaderClick = useCallback(
        (fieldName: string) => {
            dispatch(updateChartSortBy(fieldName));
        },
        [dispatch],
    );

    const sortConfig: VizTableHeaderSortConfig | undefined = useMemo(() => {
        if (!currentVizConfig || isVizTableConfig(currentVizConfig)) {
            return undefined;
        }

        const isPivoted =
            currentVizConfig.fieldConfig?.groupBy &&
            currentVizConfig.fieldConfig?.groupBy.length > 0;

        return pivotedChartInfo?.data?.tableData?.columns.reduce<VizTableHeaderSortConfig>(
            (acc, col) => {
                if (
                    isPivoted &&
                    getFirstIndexColumns(pivotedChartInfo.data?.indexColumn)
                        ?.reference !== col
                ) {
                    return acc;
                }

                const columnSort = currentVizConfig?.fieldConfig?.sortBy?.find(
                    (sort) => sort.reference === col,
                );

                return {
                    ...acc,
                    [col]: {
                        direction: columnSort?.direction,
                    },
                };
            },
            {},
        );
    }, [currentVizConfig, pivotedChartInfo]);

    return {
        sortConfig,
        handleTableHeaderClick,
    };
};
