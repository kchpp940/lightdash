import { formatSql } from '@lightdash/common';
import { useHotkeys } from '@mantine/hooks';
import { useCallback, useMemo } from 'react';
import {
    selectLimit,
    selectParameterValues,
    selectProjectUuid,
    selectSql,
    setSql,
} from '../store/sqlRunnerSlice';
import { prepareAndFetchChartData, runSqlQuery } from '../store/thunks';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { EditorTabs } from '../store/sqlRunnerSlice';

export const useSqlQueryRunner = () => {
    const dispatch = useAppDispatch();
    const sql = useAppSelector(selectSql);
    const limit = useAppSelector(selectLimit);
    const projectUuid = useAppSelector(selectProjectUuid);
    const parameterValues = useAppSelector(selectParameterValues);
    const warehouseConnectionType = useAppSelector(
        (state) => state.sqlRunner.warehouseConnectionType,
    );
    const activeEditorTab = useAppSelector(
        (state) => state.sqlRunner.activeEditorTab,
    );
    const queryResults = useAppSelector(
        (state) => state.sqlRunner.queryResults,
    );
    const hasQueryResults = useMemo(() => !!queryResults, [queryResults]);

    const handleRunQuery = useCallback(
        async (sqlToUse: string) => {
            if (!sqlToUse || !limit) return;

            if (
                activeEditorTab === EditorTabs.VISUALIZATION &&
                hasQueryResults
            ) {
                await dispatch(
                    prepareAndFetchChartData({ forceRefresh: true }),
                );
            } else {
                await dispatch(
                    runSqlQuery({
                        sql: sqlToUse,
                        limit,
                        projectUuid,
                        parameterValues,
                    }),
                );
                if (activeEditorTab === EditorTabs.VISUALIZATION) {
                    await dispatch(
                        prepareAndFetchChartData({ forceRefresh: true }),
                    );
                }
            }
        },
        [
            activeEditorTab,
            dispatch,
            projectUuid,
            limit,
            parameterValues,
            hasQueryResults,
        ],
    );

    const handleFormatSql = useCallback(() => {
        if (!sql) return;
        dispatch(setSql(formatSql(sql, warehouseConnectionType)));
    }, [sql, warehouseConnectionType, dispatch]);

    useHotkeys([
        ['mod + enter', () => handleRunQuery, { preventDefault: true }],
    ]);

    return {
        handleRunQuery,
        handleFormatSql,
        sql,
        limit,
    };
};
