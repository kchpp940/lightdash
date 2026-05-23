import type { SqlChart } from '@lightdash/common';
import { Button } from '@mantine-8/core';
import { IconChartBar } from '@tabler/icons-react';
import { useCallback, useEffect, useMemo, type FC } from 'react';
import MantineModal, {
    type MantineModalProps,
} from '../../../../components/common/MantineModal';
import {
    SqlChartModalBody,
    SqlChartNewSpaceButton,
    useSqlChartModalLayout,
    type SqlChartModalStep,
} from './SqlChartModalLayout';
import {
    resolveSqlChartSpaceUuid,
} from '../../hooks/useSqlChartSave';
import { sqlRunnerChartState } from '../../utils/sqlRunnerChartUtils';
import { useSavedSqlChart, useUpdateSqlChartMutation } from '../../hooks/useSavedSqlCharts';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { setSavedChartData } from '../../store/sqlRunnerSlice';

type Props = Pick<MantineModalProps, 'opened' | 'onClose'> & {
    projectUuid: string;
    savedSqlUuid: string;
    slug: string;
    onSuccess: () => void;
};

const UPDATE_CHART_FORM_ID = 'update-sql-chart-form';

export const UpdateSqlChartModal: FC<Props> = ({
    projectUuid,
    savedSqlUuid,
    slug,
    opened,
    onClose,
    onSuccess,
}) => {
    const dispatch = useAppDispatch();
    const savedSqlChart = useAppSelector(
        (state) => state.sqlRunner.savedSqlChart,
    );

    const { data, isLoading: isChartLoading, isSuccess: isChartSuccess } =
        useSavedSqlChart({
            projectUuid,
            uuid: savedSqlUuid,
        });

    const initialValues = useMemo(
        () =>
            data
                ? {
                      name: data.name,
                      description: data.description,
                      spaceUuid: data.space.uuid,
                  }
                : undefined,
        [data],
    );

    const {
        form,
        modalSteps,
        spaceManagement,
        spaces,
        isLoadingSpace,
        shouldShowNewSpaceButton,
        isFormReadyToSave,
        openCreateSpaceForm,
    } = useSqlChartModalLayout<SqlChartModalStep>({
        projectUuid,
        initialStep: 'initialInfo',
        initialValues,
        stepValidators: {
            initialInfo: () => !!form.values.name,
        },
    });

    const { handleCreateNewSpace } = spaceManagement;
    const { mutateAsync: updateChart, isLoading: isSavingChart } =
        useUpdateSqlChartMutation(projectUuid, savedSqlUuid, slug);

    // Pre-fill the form from the saved chart once the query succeeds.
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
    }, [data, form, isChartSuccess]);

    const handleOnSubmit = useCallback(
        form.onSubmit(async (values) => {
            if (spaces.length === 0) return;
            const spaceUuid = await resolveSqlChartSpaceUuid({
                newSpaceName: values.newSpaceName,
                spaceUuid: values.spaceUuid,
                spaces,
                handleCreateNewSpace,
            });
            await updateChart(
                sqlRunnerChartState.buildUpdatePayload({
                    name: values.name,
                    description: values.description ?? null,
                    spaceUuid,
                }),
            );

            const newSavedSqlChart = { ...savedSqlChart } as SqlChart;
            newSavedSqlChart.name = values.name;
            newSavedSqlChart.description = values.description ?? null;
            if (spaceUuid !== savedSqlChart?.space.uuid) {
                const updatedSpace = spaces.find(
                    (space) => space.uuid === spaceUuid,
                )!;
                newSavedSqlChart.space = {
                    name: updatedSpace.name,
                    userAccess:
                        'userAccess' in updatedSpace
                            ? updatedSpace.userAccess
                            : savedSqlChart?.space.userAccess,
                    uuid: updatedSpace.uuid,
                };
            }
            dispatch(setSavedChartData(newSavedSqlChart));
            modalSteps.goToStep('initialInfo');
            onSuccess();
        }),
        [
            spaces,
            handleCreateNewSpace,
            updateChart,
            savedSqlChart,
            dispatch,
            modalSteps,
            onSuccess,
            form,
        ],
    );

    const isLoading =
        isSavingChart ||
        isChartLoading ||
        isLoadingSpace ||
        !!spaceManagement.createSpaceMutation.isLoading;

    const selectedSpaceName = spaces.find(
        (space) => space.uuid === form.values.spaceUuid,
    )?.name;

    const renderActions = () => {
        const currentStep = modalSteps.currentStep;
        if (currentStep === 'initialInfo') {
            return (
                <Button
                    onClick={() => modalSteps.goToStep('selectDestination')}
                    disabled={!form.values.name}
                >
                    Next
                </Button>
            );
        }
        return (
            <>
                <Button
                    onClick={() => modalSteps.goToStep('initialInfo')}
                    variant="outline"
                >
                    Back
                </Button>
                <Button
                    type="submit"
                    form={UPDATE_CHART_FORM_ID}
                    disabled={!isFormReadyToSave}
                    loading={isLoading}
                >
                    Save
                </Button>
            </>
        );
    };

    const renderLeftActions = () => (
        <SqlChartNewSpaceButton
            shouldShowNewSpaceButton={shouldShowNewSpaceButton}
            openCreateSpaceForm={openCreateSpaceForm}
        />
    );

    // Silence unused-var warnings on types re-exported for documentation.
    void Space;
    void SpaceSummary;

    return (
        <MantineModal
            opened={opened}
            onClose={onClose}
            title="Update chart"
            icon={IconChartBar}
            leftActions={renderLeftActions()}
            actions={renderActions()}
        >
            <SqlChartModalBody
                formId={UPDATE_CHART_FORM_ID}
                form={form}
                spaces={spaces}
                projectUuid={projectUuid}
                spaceManagement={spaceManagement}
                onSubmit={handleOnSubmit}
                currentStep={modalSteps.currentStep}
                selectedSpaceName={selectedSpaceName}
                isLoading={isLoading}
            />
        </MantineModal>
    );
};
