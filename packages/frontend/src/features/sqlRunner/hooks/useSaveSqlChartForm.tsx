import { ChartKind } from '@lightdash/common';
import { useForm, zodResolver } from '@mantine/form';
import { useCallback, useEffect, useMemo } from 'react';
import { selectCompleteConfigByKind } from '../../../../components/DataViz/store/selectors';
import { useModalSteps } from '../../../../hooks/useModalSteps';
import { useSpaceManagement } from '../../../../hooks/useSpaceManagement';
import { useSpaceSummaries } from '../../../../hooks/useSpaces';
import { useCreateSqlChartMutation } from './useSavedSqlCharts';
import { useSqlRunnerState } from './useSqlRunnerState';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { EditorTabs, updateName } from '../store/sqlRunnerSlice';
import { sqlChartFormSchema, type SqlChartFormValues } from './sqlChartFormSchema';
import { buildSaveChartPayload } from '../utils/saveChartPayload';

export enum SaveChartModalStep {
    Warning = 'warning',
    InitialInfo = 'initialInfo',
    SelectDestination = 'selectDestination',
}

export const useSaveSqlChartForm = () => {
    const dispatch = useAppDispatch();
    const state = useSqlRunnerState();

    const saveVizConfig = useAppSelector((s) =>
        selectCompleteConfigByKind(
            s,
            state.activeEditorTab === EditorTabs.SQL
                ? ChartKind.TABLE
                : state.selectedChartType,
        ),
    );

    const initialStep = state.hasUnrunChanges
        ? SaveChartModalStep.Warning
        : SaveChartModalStep.InitialInfo;

    const form = useForm<SqlChartFormValues>({
        initialValues: {
            name: '',
            description: null,
            spaceUuid: null,
            newSpaceName: null,
        },
        validate: zodResolver(sqlChartFormSchema),
    });

    const modalSteps = useModalSteps<SaveChartModalStep>(initialStep, {
        validators: {
            [SaveChartModalStep.InitialInfo]: () => !!form.values.name,
        },
    });

    const {
        data: spaces = [],
        isLoading: isLoadingSpace,
        isSuccess: isSuccessSpace,
    } = useSpaceSummaries(state.projectUuid, true);

    const spaceManagement = useSpaceManagement({
        projectUuid: state.projectUuid,
    });

    const { handleCreateNewSpace, isCreatingNewSpace, openCreateSpaceForm } =
        spaceManagement;

    useEffect(() => {
        if (isSuccessSpace && spaces) {
            const values = {
                name: state.name,
                description: state.description,
                spaceUuid: spaces[0]?.uuid,
                newSpaceName: null,
            };
            form.setValues(values);
            form.resetDirty(values);
        }
    }, [state.name, state.description, spaces, isSuccessSpace, form]);

    const {
        mutateAsync: createSavedSqlChart,
        isLoading: isCreatingSavedSqlChart,
    } = useCreateSqlChartMutation(state.projectUuid);

    const handleOnSubmit = useCallback(async () => {
        if (spaces.length === 0) {
            return;
        }
        let newSpace = form.values.newSpaceName
            ? await handleCreateNewSpace({
                  inheritParentPermissions: false,
              })
            : undefined;
        const spaceUuid =
            newSpace?.uuid || form.values.spaceUuid || spaces[0].uuid;

        const payload = buildSaveChartPayload({
            formValues: form.values,
            spaceUuid,
            sql: state.sql,
            limit: state.limit,
            config: saveVizConfig,
        });

        if (payload) {
            try {
                await createSavedSqlChart(payload);
                dispatch(updateName(form.values.name));
            } catch (_) {
            }
        }
    }, [
        spaces,
        form.values,
        handleCreateNewSpace,
        state.sql,
        state.limit,
        saveVizConfig,
        createSavedSqlChart,
        dispatch,
    ]);

    const isFormReadyToSave = useMemo(
        () =>
            modalSteps.currentStep === SaveChartModalStep.SelectDestination &&
            !!form.values.name &&
            !!(form.values.newSpaceName || form.values.spaceUuid) &&
            !!state.sql,
        [
            modalSteps.currentStep,
            form.values.name,
            form.values.newSpaceName,
            form.values.spaceUuid,
            state.sql,
        ],
    );

    const isLoading =
        isLoadingSpace ||
        isCreatingSavedSqlChart ||
        spaceManagement.createSpaceMutation.isLoading;

    const shouldShowNewSpaceButton =
        modalSteps.currentStep === SaveChartModalStep.SelectDestination &&
        !isCreatingNewSpace;

    return {
        form,
        modalSteps,
        spaces,
        spaceManagement,
        isLoading,
        isFormReadyToSave,
        shouldShowNewSpaceButton,
        openCreateSpaceForm,
        handleOnSubmit,
        projectUuid: state.projectUuid,
    };
};
