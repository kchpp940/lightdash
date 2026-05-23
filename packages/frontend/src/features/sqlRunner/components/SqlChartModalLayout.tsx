import { Button, Stack, Textarea, TextInput } from '@mantine-8/core';
import { IconPlus } from '@tabler/icons-react';
import { useMemo, type FC, type ReactNode } from 'react';
import MantineIcon from '../../../../components/common/MantineIcon';
import SaveToSpaceForm from '../../../../components/common/modal/ChartCreateModal/SaveToSpaceForm';
import { useSpaceSummaries } from '../../../../hooks/useSpaces';
import type { SpaceSummary } from '@lightdash/common';
import {
    sqlChartFormSchema,
    useSqlChartModalBase,
    type SqlChartFormValues,
} from '../../hooks/useSqlChartModalBase';
import { SqlQueryBeforeSaveAlert } from './SqlQueryBeforeSaveAlert';

export type SqlChartModalStep =
    | 'initialInfo'
    | 'selectDestination'
    | 'warning';

export type SqlChartModalBodyProps = {
    formId: string;
    /** Mantine form instance driven by {@link sqlChartFormSchema}. */
    form: ReturnType<typeof useSqlChartModalBase<string>>['form'];
    /** Resolved list of candidate spaces. */
    spaces: SpaceSummary[];
    projectUuid: string;
    spaceManagement: ReturnType<
        typeof useSqlChartModalBase<string>
    >['spaceManagement'];
    /** The submit handler called with validated form values. */
    onSubmit: (values: SqlChartFormValues) => void | Promise<void>;
    currentStep: SqlChartModalStep;
    /** Render the "unrun changes" warning first. */
    showWarning?: boolean;
    /** Label displayed next to the "New Space" button. */
    selectedSpaceName?: string;
    /** Loading flag forwarded to the space form. */
    isLoading?: boolean;
};

/**
 * Shared body for both the Save and Update SQL chart modals.
 *
 * The outer modal (SaveSqlChartModal / UpdateSqlChartModal) owns the
 * MantineModal chrome so it can set its own title/icon/opened/onClose.
 * This component is responsible only for the step-specific body
 * (warning, name/description form, or space form).
 */
export const SqlChartModalBody: FC<SqlChartModalBodyProps> = ({
    formId,
    onSubmit,
    currentStep,
    showWarning = false,
    form,
    spaces,
    projectUuid,
    spaceManagement,
    selectedSpaceName,
    isLoading,
}) => {
    if (showWarning && currentStep === 'warning') {
        return <SqlQueryBeforeSaveAlert />;
    }
    return (
        <form id={formId} onSubmit={form.onSubmit(onSubmit)}>
            {currentStep === 'initialInfo' && (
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
            {currentStep === 'selectDestination' && (
                <SaveToSpaceForm
                    form={form}
                    spaces={spaces}
                    projectUuid={projectUuid}
                    isLoading={isLoading}
                    spaceManagement={spaceManagement}
                    selectedSpaceName={selectedSpaceName}
                />
            )}
        </form>
    );
};

export type UseSqlChartModalLayoutOptions<TStep extends string> = {
    projectUuid: string;
    initialStep: TStep;
    initialValues?: SqlChartFormValues;
    stepValidators?: Record<string, () => boolean>;
};

/**
 * Prepares the state shared by Save and Update SQL chart modals:
 *  - form + steps via {@link useSqlChartModalBase}
 *  - space summaries
 *  - loading / new-space / ready-to-save flags
 *  - the shared {@link SqlChartModalBody} component
 *
 * The caller wires this into its own MantineModal and is responsible for
 * submitting the resulting payload.
 */
export const useSqlChartModalLayout = <TStep extends string>({
    projectUuid,
    initialStep,
    initialValues,
    stepValidators,
}: UseSqlChartModalLayoutOptions<TStep>) => {
    const { form, modalSteps, spaceManagement } =
        useSqlChartModalBase<TStep>({
            projectUuid,
            initialStep,
            initialValues,
            stepValidators: stepValidators as Parameters<
                typeof useSqlChartModalBase
            >[0]['stepValidators'],
        });

    const { data: spaces = [], isLoading: isLoadingSpace } =
        useSpaceSummaries(projectUuid, true);

    const { isCreatingNewSpace, openCreateSpaceForm } = spaceManagement;

    const shouldShowNewSpaceButton = useMemo(
        () =>
            modalSteps.currentStep ===
                ('selectDestination' as SqlChartModalStep) &&
            !isCreatingNewSpace,
        [modalSteps.currentStep, isCreatingNewSpace],
    );

    const isFormReadyToSave = useMemo(
        () =>
            modalSteps.currentStep ===
                ('selectDestination' as SqlChartModalStep) &&
            !!form.values.name &&
            !!(form.values.newSpaceName || form.values.spaceUuid),
        [
            modalSteps.currentStep,
            form.values.name,
            form.values.newSpaceName,
            form.values.spaceUuid,
        ],
    );

    return {
        form,
        modalSteps,
        spaceManagement,
        spaces,
        isLoadingSpace,
        shouldShowNewSpaceButton,
        isFormReadyToSave,
        openCreateSpaceForm,
        SqlChartModalBody,
        sqlChartFormSchema,
    };
};

export const SqlChartNewSpaceButton: FC<{
    shouldShowNewSpaceButton: boolean;
    openCreateSpaceForm: () => void;
    renderLeftActions?: () => ReactNode;
}> = ({ shouldShowNewSpaceButton, openCreateSpaceForm, renderLeftActions }) => {
    if (renderLeftActions) return <>{renderLeftActions()}</>;
    if (!shouldShowNewSpaceButton) return null;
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
};
