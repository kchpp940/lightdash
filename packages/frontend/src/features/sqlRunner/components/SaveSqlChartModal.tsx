import { Button, Stack, Textarea, TextInput } from '@mantine-8/core';
import { IconChartBar, IconPlus } from '@tabler/icons-react';
import { type FC } from 'react';
import MantineIcon from '../../../components/common/MantineIcon';
import MantineModal, {
    type MantineModalProps,
} from '../../../components/common/MantineModal';
import SaveToSpaceForm from '../../../components/common/modal/ChartCreateModal/SaveToSpaceForm';
import { useSaveSqlChartForm, SaveChartModalStep } from '../hooks/useSaveSqlChartForm';
import { SqlQueryBeforeSaveAlert } from './SqlQueryBeforeSaveAlert';

type Props = Pick<MantineModalProps, 'opened' | 'onClose'>;

const SAVE_CHART_FORM_ID = 'save-sql-chart-form';

export const SaveSqlChartModal: FC<Props> = ({ opened, onClose }) => {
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
        projectUuid,
    } = useSaveSqlChartForm();

    const renderActions = () => {
        if (modalSteps.currentStep === SaveChartModalStep.Warning) {
            return (
                <Button
                    onClick={() =>
                        modalSteps.goToStep(SaveChartModalStep.InitialInfo)
                    }
                >
                    Next
                </Button>
            );
        }

        if (modalSteps.currentStep === SaveChartModalStep.InitialInfo) {
            return (
                <Button
                    onClick={() =>
                        modalSteps.goToStep(
                            SaveChartModalStep.SelectDestination,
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
                        modalSteps.goToStep(SaveChartModalStep.InitialInfo)
                    }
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

    const handleSubmitWithClose = async () => {
        await handleOnSubmit();
        onClose();
    };

    return (
        <MantineModal
            opened={opened}
            onClose={onClose}
            title="Save Chart"
            icon={IconChartBar}
            cancelLabel={
                modalSteps.currentStep === SaveChartModalStep.Warning
                    ? false
                    : undefined
            }
            leftActions={renderLeftActions()}
            actions={renderActions()}
        >
            {modalSteps.currentStep === SaveChartModalStep.Warning && (
                <SqlQueryBeforeSaveAlert />
            )}

            {modalSteps.currentStep !== SaveChartModalStep.Warning && (
                <form
                    id={SAVE_CHART_FORM_ID}
                    onSubmit={form.onSubmit(handleSubmitWithClose)}
                >
                    {modalSteps.currentStep ===
                        SaveChartModalStep.InitialInfo && (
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
                                value={form.values.description ?? ''}
                            />
                        </Stack>
                    )}

                    {modalSteps.currentStep ===
                        SaveChartModalStep.SelectDestination && (
                        <SaveToSpaceForm
                            form={form}
                            spaces={spaces}
                            projectUuid={projectUuid}
                            isLoading={isLoading}
                            spaceManagement={spaceManagement}
                            selectedSpaceName={
                                spaces.find(
                                    (space) =>
                                        space.uuid === form.values.spaceUuid,
                                )?.name
                            }
                        />
                    )}
                </form>
            )}
        </MantineModal>
    );
};
