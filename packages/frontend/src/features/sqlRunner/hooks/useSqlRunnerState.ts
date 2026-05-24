import { useMemo } from 'react';
import { cartesianChartSelectors, selectCompleteConfigByKind, selectPivotChartDataByKind } from '../../../../components/DataViz/store/selectors';
import { useOrganization } from '../../../../hooks/organization/useOrganization';
import useApp from '../../../../providers/App/useApp';
import { DEFAULT_SQL_LIMIT } from '../constants';
import {
    selectActiveChartType,
    selectActiveEditorTab,
    selectResultsTableConfig,
    selectSavedSqlChart,
    selectSqlQueryResults,
} from '../store/sqlRunnerSlice';
import { useAppSelector } from '../store/hooks';
import { selectSqlRunnerResultsRunner } from '../store/sqlRunnerSlice';

export const useSqlRunnerState = () => {
    const savedSqlChart = useAppSelector(selectSavedSqlChart);
    const projectUuid = useAppSelector((state) => state.sqlRunner.projectUuid);
    const isLoadingSqlQuery = useAppSelector(
        (state) => state.sqlRunner.queryIsLoading,
    );
    const editorHighlightError = useAppSelector(
        (state) => state.sqlRunner.editorHighlightError,
    );
    const mode = useAppSelector((state) => state.sqlRunner.mode);
    const resultsTableConfig = useAppSelector(selectResultsTableConfig);
    const limit = useAppSelector((state) => state.sqlRunner.limit);
    const selectedChartType = useAppSelector(selectActiveChartType);
    const activeEditorTab = useAppSelector(selectActiveEditorTab);
    const queryResults = useAppSelector(selectSqlQueryResults);
    const hasQueryResults = useMemo(() => !!queryResults, [queryResults]);
    const resultsRunner = useAppSelector(selectSqlRunnerResultsRunner);
    const hasUnrunChanges = useAppSelector(
        (state) => state.sqlRunner.hasUnrunChanges,
    );
    const hasErrors = useAppSelector(
        (state) =>
            !!cartesianChartSelectors.getErrors(state, selectedChartType),
    );
    const name = useAppSelector((state) => state.sqlRunner.name);
    const description = useAppSelector((state) => state.sqlRunner.description);
    const sql = useAppSelector((state) => state.sqlRunner.sql);

    const { data: organization } = useOrganization();
    const chartColors =
        savedSqlChart?.resolvedColorPalette.colors ?? organization?.chartColors;
    const { health } = useApp();

    const currentVizConfig = useAppSelector((state) =>
        selectCompleteConfigByKind(state, selectedChartType),
    );

    const pivotedChartInfo = useAppSelector((state) =>
        selectPivotChartDataByKind(state, selectedChartType),
    );

    const defaultQueryLimit = useMemo(() => {
        return health.data?.query.defaultLimit ?? DEFAULT_SQL_LIMIT;
    }, [health]);

    const maxColumnLimit = useMemo(
        () => health.data?.pivotTable.maxColumnLimit,
        [health],
    );

    const hasReachedPivotColumnLimit = useMemo(
        () =>
            pivotedChartInfo?.data?.columnCount &&
            maxColumnLimit &&
            pivotedChartInfo.data.columnCount > maxColumnLimit,
        [pivotedChartInfo, maxColumnLimit],
    );

    return {
        savedSqlChart,
        projectUuid,
        isLoadingSqlQuery,
        editorHighlightError,
        mode,
        resultsTableConfig,
        limit,
        selectedChartType,
        activeEditorTab,
        queryResults,
        hasQueryResults,
        resultsRunner,
        hasUnrunChanges,
        hasErrors,
        name,
        description,
        sql,
        chartColors,
        currentVizConfig,
        pivotedChartInfo,
        defaultQueryLimit,
        maxColumnLimit,
        hasReachedPivotColumnLimit,
    };
};
