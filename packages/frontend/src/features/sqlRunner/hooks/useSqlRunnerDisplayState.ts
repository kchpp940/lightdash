import { ChartKind, isVizTableConfig } from '@lightdash/common';
import { useMemo } from 'react';
import { selectCompleteConfigByKind } from '../../../../components/DataViz/store/selectors';
import { DEFAULT_SQL_LIMIT } from '../constants';
import {
    EditorTabs,
    selectActiveChartType,
    selectActiveEditorTab,
    selectSqlQueryResults,
} from '../store/sqlRunnerSlice';
import { useAppSelector } from '../store/hooks';

export const useSqlRunnerDisplayState = () => {
    const activeEditorTab = useAppSelector(selectActiveEditorTab);
    const selectedChartType = useAppSelector(selectActiveChartType);
    const queryResults = useAppSelector(selectSqlQueryResults);

    const currentVizConfig = useAppSelector((state) =>
        selectCompleteConfigByKind(state, selectedChartType),
    );

    const showTable = useMemo(
        () => isVizTableConfig(currentVizConfig),
        [currentVizConfig],
    );

    const showLimitText = useMemo(() => {
        return (
            queryResults?.results &&
            activeEditorTab === EditorTabs.SQL &&
            queryResults.results.length >= DEFAULT_SQL_LIMIT
        );
    }, [queryResults, activeEditorTab]);

    const showSqlResultsTable = useMemo(() => {
        return !!(
            (queryResults?.results && activeEditorTab === EditorTabs.SQL) ||
            currentVizConfig?.type === ChartKind.TABLE
        );
    }, [queryResults, activeEditorTab, currentVizConfig]);

    const showChartResultsTable = useMemo(() => {
        return !!(
            queryResults?.results &&
            activeEditorTab === EditorTabs.VISUALIZATION &&
            currentVizConfig?.type !== ChartKind.TABLE
        );
    }, [queryResults, activeEditorTab, currentVizConfig]);

    const canSetSqlLimit = useMemo(
        () => activeEditorTab === EditorTabs.VISUALIZATION,
        [activeEditorTab],
    );

    const hideResultsPanel = useMemo(
        () =>
            activeEditorTab === EditorTabs.VISUALIZATION &&
            selectedChartType === ChartKind.TABLE,
        [activeEditorTab, selectedChartType],
    );

    return {
        showTable,
        showLimitText,
        showSqlResultsTable,
        showChartResultsTable,
        canSetSqlLimit,
        hideResultsPanel,
    };
};
