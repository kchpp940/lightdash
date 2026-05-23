import { type VizSortBy } from '@lightdash/common';
import { useMemo } from 'react';
import { sqlRunnerChartState } from '../utils/sqlRunnerChartUtils';
import { useAppSelector } from '../store/hooks';
import {
    selectColumns,
    selectLimit,
    selectParameterValues,
    selectProjectUuid,
    selectRows,
    selectSql,
    selectSqlRunnerTableConfig,
} from '../store/sqlRunnerSlice';

/**
 * Reads the current sql-runner slice state and derives two connected values
 * without writing to the store:
 *
 * 1. `resultsRunner` — a fresh results runner built via
 *    {@link sqlRunnerChartState.buildResultsRunner} from the current
 *    `columns`, `rows`, `sql`, `limit` and `parameterValues`. Callers can
 *    pass an explicit `sortBy`.
 *
 * 2. `tableConfig` — the effective {@link VizTableColumnsConfig} as
 *    derived by {@link selectSqlRunnerTableConfig}. That selector falls
 *    back to {@link sqlRunnerChartState.buildDefaultTableConfig} when the
 *    user has not yet customized columns, so the results tab and the
 *    saved-chart restore path both agree on default column visibility.
 *
 * Keeping these derivations in a dedicated hook means the page and
 * {@link ContentPanel} no longer need to know how the runner is wired
 * together, and the slice selectors stay focused on primitive reads.
 */
export const useSqlRunnerResults = (sortBy?: VizSortBy[]) => {
    const columns = useAppSelector(selectColumns);
    const rows = useAppSelector(selectRows);
    const projectUuid = useAppSelector(selectProjectUuid);
    const limit = useAppSelector(selectLimit);
    const sql = useAppSelector(selectSql);
    const parameterValues = useAppSelector(selectParameterValues);
    const tableConfig = useAppSelector(selectSqlRunnerTableConfig);

    const resultsRunner = useMemo(
        () =>
            sqlRunnerChartState.buildResultsRunner({
                columns: columns || [],
                rows: rows || [],
                projectUuid,
                limit,
                sql,
                sortBy,
                parameterValues,
            }),
        [columns, rows, projectUuid, limit, sql, sortBy, parameterValues],
    );

    const hasResults = useMemo(
        () => !!columns && !!rows && columns.length > 0 && rows.length > 0,
        [columns, rows],
    );

    return {
        resultsRunner,
        tableConfig,
        hasResults,
        columns,
        rows,
    };
};
