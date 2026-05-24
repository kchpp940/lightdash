import type { Space, SpaceSummary, SqlChart } from '@lightdash/common';
import { useForm, zodResolver } from '@mantine/form';
import { useCallback, useEffect } from 'react';
import { useModalSteps } from '../../../../hooks/useModalSteps';
import { useSpaceManagement } from '../../../../hooks/useSpaceManagement';
import { useSpaceSummaries } from '../../../../hooks/useSpaces';
import {
    useSavedSqlChart,
    useUpdateSqlChartMutation,
} from './useSavedSqlCharts';
import { useSqlRunnerState } from './useSqlRunnerState';
import { useAppDispatch } from '../store/hooks';
import { setSavedChartData } from '../store/sqlRunnerSlice';
import { sqlChartFormSchema, type SqlChartFormValues } from './sqlChartFormSchema';
import {
    buildUpdateChartPayload,
    buildUpdateUnversionedPayload,
} from '../utils/saveChartPayload';

export enum UpdateChartModalStep {
    InitialInfo = 'initialInfo',
    SelectDestination = 'selectDestination',
}

type UseUpdateSqlChartFormArgs = {
    projectUuid: string;
    savedSqlUuid: string;
    slug: string;
};

export const useUpdateSqlChartForm = ({
    projectUuid,
    savedSqlUuid,
    slug,
}: UseUpdateSqlChartFormArgs) => {
    const dispatch = useAppDispatch();
    const state = useSqlRunnerState();
    const savedSqlChart = state.savedSqlChart;

    const { data, isLoading: isChartLoading, isSuccess: isChartSuccess } =
        useSavedSqlChart({
            projectUuid,
            uuid: savedSqlUuid,
        });

    const { data: spaces = [], isLoading: isSpacesLoading } =
        useSpaceSummaries(projectUuid, true);

    const spaceManagement = useSpaceManagement({
        projectUuid,
        defaultSpaceUuid: data?.space.uuid,
    });

    const { isCreatingNewSpace, openCreateSpaceForm } = spaceManagement;

    const form = useForm<SqlChartFormValues>({
        initialValues: {
            name: '',
            description: null,
            spaceUuid: null,
            newSpaceName: null,
        },
        validate: zodResolver(sqlChartFormSchema),
    });

    const modalSteps = useModalSteps<UpdateChartModalStep>(
        UpdateChartModalStep.InitialInfo,
        {
            validators: {
                [UpdateChartModalStep.InitialInfo]: () => !!form.values.name,
            },
        },
    );

    const { mutateAsync: updateChart, isLoading: isSavingChart } =
        useUpdateSqlChartMutation(projectUuid, savedSqlUuid, slug);

    useEffect(() => {
        if (isChartSuccess && data) {
            const values = {
                name: data.name,
                description: data.description,
                spaceUuid: data.space.uuid,
                newSpaceName: null,
            };

            form.setValues(values);
            form.resetDirty(values);
        }
    }, [data, isChartSuccess, form]);

    const handleOnSubmit = useCallback(
        async ({
            name,
            description,
            spaceUuid,
            newSpaceName,
        }: SqlChartFormValues) => {
            let newSpace = newSpaceName
                ? await spaceManagement.handleCreateNewSpace({
                      inheritParentPermissions: false,
                  })
                : undefined;

            const resolvedSpaceUuid =
                newSpace?.uuid || spaceUuid || spaces[0]?.uuid;

            if (resolvedSpaceUuid) {
                const unversionedData = buildUpdateUnversionedPayload({
                    name,
                    description,
                    spaceUuid: resolvedSpaceUuid,
                });
                await updateChart(buildUpdateChartPayload(unversionedData));
            }

            if (!savedSqlChart) return;

            const newSavedSqlChart: SqlChart = { ...savedSqlChart };
            newSavedSqlChart.name = name;
            newSavedSqlChart.description = description;
            if (
                newSpace?.uuid ||
                spaceUuid !== savedSqlChart?.space.uuid
            ) {
                let updatedSpace: Space | SpaceSummary;
                if (newSpace?.uuid) {
                    updatedSpace = newSpace;
                } else {
                    updatedSpace = spaces.find(
                        (space) => space.uuid === spaceUuid,
                    )!;
                }
                newSavedSqlChart.space = {
                    name: updatedSpace.name,
                    userAccess:
                        'userAccess' in updatedSpace
                            ? updatedSpace.userAccess
                            : savedSqlChart.space.userAccess,
                    uuid: updatedSpace.uuid,
                };
            }
            dispatch(setSavedChartData(newSavedSqlChart));
            modalSteps.goToStep(UpdateChartModalStep.InitialInfo);
        },
        [
            savedSqlChart,
            spaceManagement,
            updateChart,
            spaces,
            dispatch,
            modalSteps,
        ],
    );

    const shouldShowNewSpaceButton =
        modalSteps.currentStep === UpdateChartModalStep.SelectDestination &&
        !isCreatingNewSpace;

    const isFormReadyToSave =
        modalSteps.currentStep === UpdateChartModalStep.SelectDestination &&
        !!form.values.name &&
        !!(form.values.newSpaceName || form.values.spaceUuid);

    const isLoading =
        isSavingChart ||
        isChartLoading ||
        isSpacesLoading ||
        spaceManagement.createSpaceMutation.isLoading;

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
    };
};
