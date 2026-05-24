import { Button, Stack, Textarea, TextInput } from '@mantine-8/core';
import { IconChartBar, IconPlus } from '@tabler/icons-react';
import { type FC } from 'react';
import MantineIcon from '../../../components/common/MantineIcon';
import MantineModal, {
    type MantineModalProps,
} from '../../../components/common/MantineModal';
import SaveToSpaceForm from '../../../components/common/modal/ChartCreateModal/SaveToSpaceForm';
import {
    useUpdateSqlChartForm,
    UpdateChartModalStep,
} from '../hooks/useUpdateSqlChartForm';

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
    const {
        form,
        modalSteps,
        spaces,
        spaceManagement,
        isLoading,
        isFormReadyToSave,
        shouldShowNewSpaceButton,
        openCreateSpaceForm,
        handleOnSubmit,
    } = useUpdateSqlChartForm({
        projectUuid,
        savedSqlUuid,
        slug,
    });

    const handleSubmitWithSuccess = form.onSubmit(async (values) => {
        await handleOnSubmit(values);
        onSuccess();
    });

    const renderActions = () => {
        if (modalSteps.currentStep === UpdateChartModalStep.InitialInfo) {
            return (
                <Button
                    onClick={() =>
                        modalSteps.goToStep(
                            UpdateChartModalStep.SelectDestination,
                        )
                    }
                    disabled={!form.values.name}
                >
                    Next
                </Button>
            );
        }

        return (
            <>
                <Button
                    onClick={() =>
                        modalSteps.goToStep(UpdateChartModalStep.InitialInfo)
                    }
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

    const renderLeftActions = () => {
        if (shouldShowNewSpaceButton) {
            return (
                <Button
                    variant="subtle"
                    size="xs"
                    leftSection={<MantineIcon icon={IconPlus} />}
                    onClick={openCreateSpaceForm}
                >
                    New Space
                </Button>
            );
        }
        return null;
    };

    return (
        <MantineModal
            opened={opened}
            onClose={onClose}
            title="Update chart"
            icon={IconChartBar}
            leftActions={renderLeftActions()}
            actions={renderActions()}
        >
            <form
                id={UPDATE_CHART_FORM_ID}
                onSubmit={form.onSubmit(handleSubmitWithSuccess)}
            >
                {modalSteps.currentStep ===
                    UpdateChartModalStep.InitialInfo && (
                    <Stack gap="xs">
                        <TextInput
                            label="Chart name"
                            placeholder="eg. How many weekly active users do we have?"
                            required
                            {...form.getInputProps('name')}
                        />
                        <Textarea
                            label="Description"
                            {...form.getInputProps('description')}
                        />
                    </Stack>
                )}

                {modalSteps.currentStep ===
                    UpdateChartModalStep.SelectDestination && (
                    <SaveToSpaceForm
                        form={form}
                        spaces={spaces}
                        projectUuid={projectUuid}
                        isLoading={isLoading}
                        spaceManagement={spaceManagement}
                        selectedSpaceName={
                            spaces.find(
                                (space) => space.uuid === form.values.spaceUuid,
                            )?.name
                        }
                    />
                )}
            </form>
        </MantineModal>
    );
};
