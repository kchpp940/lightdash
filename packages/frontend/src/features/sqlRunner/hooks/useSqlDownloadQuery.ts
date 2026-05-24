import { MAX_SAFE_INTEGER } from '@lightdash/common';
import { useCallback } from 'react';
import { selectPivotChartDataByKind } from '../../../../components/DataViz/store/selectors';
import {
    selectLimit,
    selectProjectUuid,
    selectQueryUuid,
    selectSql,
} from '../store/sqlRunnerSlice';
import { useAppSelector } from '../store/hooks';
import { selectActiveChartType } from '../store/sqlRunnerSlice';
import { executeSqlQuery } from '../../queryRunner/executeQuery';

export const useSqlDownloadQuery = () => {
    const queryUuid = useAppSelector(selectQueryUuid);
    const limit = useAppSelector(selectLimit);
    const projectUuid = useAppSelector(selectProjectUuid);
    const sql = useAppSelector(selectSql);
    const selectedChartType = useAppSelector(selectActiveChartType);

    const pivotedChartInfo = useAppSelector((state) =>
        selectPivotChartDataByKind(state, selectedChartType),
    );

    const getDownloadQueryUuid = useCallback(
        async (downloadLimit: number | null) => {
            if (!queryUuid || limit === null || limit !== downloadLimit) {
                const newQuery = await executeSqlQuery(
                    projectUuid,
                    sql,
                    downloadLimit === null
                        ? MAX_SAFE_INTEGER
                        : (downloadLimit ?? limit),
                );
                return newQuery.queryUuid;
            }
            return queryUuid;
        },
        [sql, projectUuid, limit, queryUuid],
    );

    const getDownloadPivotQueryUuid = useCallback(async () => {
        if (!pivotedChartInfo?.data?.queryUuid) {
            throw new Error('No query uuid to download');
        }
        return pivotedChartInfo.data.queryUuid;
    }, [pivotedChartInfo]);

    return {
        getDownloadQueryUuid,
        getDownloadPivotQueryUuid,
    };
};
