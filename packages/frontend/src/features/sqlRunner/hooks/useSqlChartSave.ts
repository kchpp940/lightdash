import {
    ChartKind,
    type CreateSqlChart,
    type SqlChart,
    type SqlChartConfig,
} from '@lightdash/common';
import { useCallback, useMemo } from 'react';
import { selectCompleteConfigByKind } from '../../../components/DataViz/store/selectors';
import { useCreateSqlChartMutation } from './useSavedSqlCharts';
import { sqlRunnerChartState } from '../utils/sqlRunnerChartUtils';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { EditorTabs, updateName } from '../store/sqlRunnerSlice';

export type SqlChartSaveInput = {
    name: string;
    description: string;
    spaceUuid: string;
};

/**
 * Encapsulates the "save a SQL chart" orchestration shared between
 * {@link SaveSqlChartModal} and any future caller:
 *  - Reads the current viz / editor state from the sql-runner slice.
 *  - Resolves the active chart type (table when on the SQL tab).
 *  - Builds the create payload via {@link sqlRunnerChartState.buildCreatePayload}.
 *  - Invokes the create mutation and updates the slice name so the page
 *    header stays in sync.
 *
 * The hook intentionally does NOT render any UI.
 */
export const useSqlChartSave = (
    projectUuid: string,
    { onClose }: { onClose: () => void },
) => {
    const dispatch = useAppDispatch();
    const sql = useAppSelector((state) => state.sqlRunner.sql);
    const limit = useAppSelector((state) => state.sqlRunner.limit);
    const selectedChartType = useAppSelector(
        (state) => state.sqlRunner.selectedChartType,
    );
    const activeEditorTab = useAppSelector(
        (state) => state.sqlRunner.activeEditorTab,
    );
    const currentVizConfig = useAppSelector((state) =>
        selectCompleteConfigByKind(
            state,
            activeEditorTab === EditorTabs.SQL
                ? ChartKind.TABLE
                : selectedChartType,
        ),
    );

    const { mutateAsync: createSavedSqlChart, isLoading } =
        useCreateSqlChartMutation(projectUuid);

    const submitCreate = useCallback(
        async (input: SqlChartSaveInput): Promise<SqlChart | undefined> => {
            if (!currentVizConfig || !sql) return undefined;
            const payload: CreateSqlChart =
                sqlRunnerChartState.buildCreatePayload({
                    name: input.name,
                    description: input.description || '',
                    sql,
                    limit,
                    config: currentVizConfig as SqlChartConfig,
                    spaceUuid: input.spaceUuid,
                });
            const result = await createSavedSqlChart(payload);
            dispatch(updateName(input.name));
            onClose();
            return result;
        },
        [
            currentVizConfig,
            sql,
            createSavedSqlChart,
            limit,
            dispatch,
            onClose,
        ],
    );

    return {
        isLoading,
        sql,
        limit,
        currentVizConfig,
        selectedChartType,
        activeEditorTab,
        submitCreate,
    };
};

/**
 * Resolve the spaceUuid to use for a save/update request. Creates a new
 * space via the provided handler if `newSpaceName` is set, otherwise falls
 * back to the form value and the first available space.
 *
 * The update payload itself is built via
 * {@link sqlRunnerChartState.buildUpdatePayload} so both flows agree on
 * the shape of the request body.
 */
export const resolveSqlChartSpaceUuid = async ({
    newSpaceName,
    spaceUuid,
    spaces,
    handleCreateNewSpace,
}: {
    newSpaceName?: string | null;
    spaceUuid?: string | null;
    spaces: { uuid: string }[];
    handleCreateNewSpace: (opts: {
        inheritParentPermissions: boolean;
    }) => Promise<{ uuid: string } | undefined>;
}): Promise<string> => {
    if (newSpaceName) {
        const newSpace = await handleCreateNewSpace({
            inheritParentPermissions: false,
        });
        if (newSpace?.uuid) return newSpace.uuid;
    }
    return spaceUuid || spaces[0]?.uuid || '';
};

/**
 * Convenience helper for the Save modal: derive the initial form values
 * from the sql-runner slice so users don't have to re-type the chart name
 * if it was already persisted via `setSavedChartData`.
 */
export const useSqlChartSaveInitialValues = () => {
    const name = useAppSelector((state) => state.sqlRunner.name);
    const description = useAppSelector(
        (state) => state.sqlRunner.description,
    );
    const hasUnrunChanges = useAppSelector(
        (state) => state.sqlRunner.hasUnrunChanges,
    );
    return useMemo(
        () => ({
            name,
            description: description ?? null,
            hasUnrunChanges,
        }),
        [name, description, hasUnrunChanges],
    );
};

