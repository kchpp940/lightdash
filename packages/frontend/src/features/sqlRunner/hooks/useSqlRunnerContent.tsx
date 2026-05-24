import { useCallback, useEffect, useState } from 'react';
import type { EChartsInstance } from '../../../../components/EChartsReactWrapper';
import { useActiveChartConfigs } from './useActiveChartConfigs';
import { useResultTableSorting } from './useResultTableSorting';
import { useSqlDownloadQuery } from './useSqlDownloadQuery';
import { useSqlQueryErrorHandler } from './useSqlQueryErrorHandler';
import { useSqlQueryRunner } from './useSqlQueryRunner';
import { useSqlRunnerDisplayState } from './useSqlRunnerDisplayState';
import { useSqlRunnerOnLoad } from './useSqlRunnerOnLoad';
import { useSqlRunnerParameters } from './useSqlRunnerParameters';
import { useSqlRunnerState } from './useSqlRunnerState';
import {
    EditorTabs,
    setActiveEditorTab,
    setEditorHighlightError,
    setSqlLimit,
} from '../store/sqlRunnerSlice';
import { useAppDispatch } from '../store/hooks';

export const useSqlRunnerContent = () => {
    const dispatch = useAppDispatch();
    const state = useSqlRunnerState();

    const [activeEchartsInstance, setActiveEchartsInstance] =
        useState<EChartsInstance>();

    const queryRunner = useSqlQueryRunner();
    const parameters = useSqlRunnerParameters();
    const display = useSqlRunnerDisplayState();
    const sorting = useResultTableSorting();
    const download = useSqlDownloadQuery();
    const activeConfigs = useActiveChartConfigs();

    useSqlQueryErrorHandler();
    useSqlRunnerOnLoad({
        handleRunQuery: queryRunner.handleRunQuery,
        hasQueryResults: state.hasQueryResults,
        sql: queryRunner.sql,
    });

    useEffect(() => {
        if (!state.limit) {
            dispatch(setSqlLimit(state.defaultQueryLimit));
        }
    }, [state.defaultQueryLimit, state.limit, dispatch]);

    const handleEditorTabChange = useCallback(
        (value: EditorTabs) => {
            if (state.isLoadingSqlQuery) return;
            if (
                value === EditorTabs.VISUALIZATION &&
                !state.queryResults?.results
            ) {
                return;
            }
            dispatch(setActiveEditorTab(value));
        },
        [state.isLoadingSqlQuery, state.queryResults?.results, dispatch],
    );

    const handleResetHighlightError = useCallback(() => {
        dispatch(setEditorHighlightError(undefined));
    }, [dispatch]);

    const handleSqlLimitChange = useCallback(
        (newLimit: number) => {
            dispatch(setSqlLimit(newLimit));
        },
        [dispatch],
    );

    return {
        editor: {
            activeEditorTab: state.activeEditorTab,
            mode: state.mode,
            sql: queryRunner.sql,
            limit: state.limit,
            canSetSqlLimit: display.canSetSqlLimit,
            isLoadingSqlQuery: state.isLoadingSqlQuery,
            editorHighlightError: state.editorHighlightError,
            hasUnrunChanges: state.hasUnrunChanges,
            hasErrors: state.hasErrors,
            handleEditorTabChange,
            handleRunQuery: queryRunner.handleRunQuery,
            handleFormatSql: queryRunner.handleFormatSql,
            handleResetHighlightError,
            handleSqlLimitChange,
        },
        results: {
            queryResults: state.queryResults,
            resultsRunner: state.resultsRunner,
            resultsTableConfig: state.resultsTableConfig,
            showSqlResultsTable: display.showSqlResultsTable,
            showChartResultsTable: display.showChartResultsTable,
            showLimitText: display.showLimitText,
            defaultQueryLimit: state.defaultQueryLimit,
            hideResultsPanel: display.hideResultsPanel,
            handleTableHeaderClick: sorting.handleTableHeaderClick,
            sortConfig: sorting.sortConfig,
            getDownloadQueryUuid: download.getDownloadQueryUuid,
        },
        chart: {
            selectedChartType: state.selectedChartType,
            currentVizConfig: state.currentVizConfig,
            pivotedChartInfo: state.pivotedChartInfo,
            chartColors: state.chartColors,
            savedSqlChart: state.savedSqlChart,
            activeConfigs,
            activeEchartsInstance,
            setActiveEchartsInstance,
            showTable: display.showTable,
            hasReachedPivotColumnLimit: state.hasReachedPivotColumnLimit,
            maxColumnLimit: state.maxColumnLimit,
            getDownloadPivotQueryUuid: download.getDownloadPivotQueryUuid,
        },
        parameters: {
            projectParameters: parameters.projectParameters,
            parameterValues: parameters.parameterValues,
            isProjectParametersLoading: parameters.isProjectParametersLoading,
            isProjectParametersError: parameters.isProjectParametersError,
            handleParameterChange: parameters.handleParameterChange,
            clearAllParameters: parameters.clearAllParameters,
        },
        project: {
            projectUuid: state.projectUuid,
        },
    };
};

export type UseSqlRunnerContentResult = ReturnType<
    typeof useSqlRunnerContent
>;
