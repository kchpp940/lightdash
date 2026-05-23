import { Button } from '@mantine-8/core';
import { IconChartBar } from '@tabler/icons-react';
import { useCallback, useEffect, type FC } from 'react';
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
    useSqlChartSave,
    useSqlChartSaveInitialValues,
} from '../../hooks/useSqlChartSave';
import { useAppSelector } from '../../store/hooks';

type Props = Pick<MantineModalProps, 'opened' | 'onClose'>;

const SAVE_CHART_FORM_ID = 'save-sql-chart-form';

export const SaveSqlChartModal: FC<Props> = ({ opened, onClose }) => {
    const projectUuid = useAppSelector((state) => state.sqlRunner.projectUuid);

    const { hasUnrunChanges, name: initialName, description: initialDescription } =
        useSqlChartSaveInitialValues();

    const initialStep: SqlChartModalStep = hasUnrunChanges
        ? 'warning'
        : 'initialInfo';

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
        initialStep,
        initialValues: {
            name: initialName,
            description: initialDescription,
        },
        stepValidators: {
            initialInfo: () => !!form.values.name,
        },
    });

    const { handleCreateNewSpace } = spaceManagement;
    const { submitCreate, isLoading: isSaving } = useSqlChartSave(
        projectUuid,
        { onClose },
    );

    // Pre-fill the first available space once spaces are loaded.
    useEffect(() => {
        if (spaces.length > 0 && !form.values.spaceUuid) {
            form.setValues((prev) => ({
                ...prev,
                spaceUuid: spaces[0].uuid,
                newSpaceName: null,
            }));
        }
    }, [spaces, form]);

    const handleOnSubmit = useCallback(
        form.onSubmit(async (values) => {
            if (spaces.length === 0) return;
            const spaceUuid = await resolveSqlChartSpaceUuid({
                newSpaceName: values.newSpaceName,
                spaceUuid: values.spaceUuid,
                spaces,
                handleCreateNewSpace,
            });
            await submitCreate({
                name: values.name,
                description: values.description ?? '',
                spaceUuid,
            });
        }),
        [spaces, handleCreateNewSpace, submitCreate, form],
    );

    const isLoading =
        isLoadingSpace || isSaving || !!spaceManagement.createSpaceMutation.isLoading;

    const selectedSpaceName = spaces.find(
        (space) => space.uuid === form.values.spaceUuid,
    )?.name;

    const renderActions = () => {
        const currentStep = modalSteps.currentStep;
        if (currentStep === 'warning') {
            return (
                <Button onClick={() => modalSteps.goToStep('initialInfo')}>
                    Next
                </Button>
            );
        }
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
                    form={SAVE_CHART_FORM_ID}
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

    return (
        <MantineModal
            opened={opened}
            onClose={onClose}
            title="Save Chart"
            icon={IconChartBar}
            cancelLabel={modalSteps.currentStep === 'warning' ? false : undefined}
            leftActions={renderLeftActions()}
            actions={renderActions()}
        >
            <SqlChartModalBody
                formId={SAVE_CHART_FORM_ID}
                form={form}
                spaces={spaces}
                projectUuid={projectUuid}
                spaceManagement={spaceManagement}
                onSubmit={handleOnSubmit}
                currentStep={modalSteps.currentStep}
                showWarning
                selectedSpaceName={selectedSpaceName}
                isLoading={isLoading}
            />
        </MantineModal>
    );
};
