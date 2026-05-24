import { useEffect } from 'react';
import {
    EditorTabs,
    selectFetchResultsOnLoad,
    setActiveEditorTab,
} from '../store/sqlRunnerSlice';
import { useAppDispatch, useAppSelector } from '../store/hooks';

type UseSqlRunnerOnLoadArgs = {
    handleRunQuery: (sqlToUse: string) => Promise<void>;
    hasQueryResults: boolean;
    sql: string;
};

export const useSqlRunnerOnLoad = ({
    handleRunQuery,
    hasQueryResults,
    sql,
}: UseSqlRunnerOnLoadArgs) => {
    const dispatch = useAppDispatch();
    const fetchResultsOnLoad = useAppSelector(selectFetchResultsOnLoad);
    const mode = useAppSelector((state) => state.sqlRunner.mode);

    useEffect(
        function handleEditModeOnLoad() {
            if (fetchResultsOnLoad && !hasQueryResults) {
                void handleRunQuery(sql);
            } else if (
                fetchResultsOnLoad &&
                hasQueryResults &&
                mode === 'default'
            ) {
                dispatch(setActiveEditorTab(EditorTabs.VISUALIZATION));
            }
        },
        [fetchResultsOnLoad, handleRunQuery, hasQueryResults, dispatch, sql, mode],
    );
};
