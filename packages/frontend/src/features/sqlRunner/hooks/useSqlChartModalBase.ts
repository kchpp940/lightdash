import { useCallback } from 'react';
import { useForm, zodResolver } from '@mantine/form';
import { z } from 'zod';
import { useModalSteps } from '../../../hooks/useModalSteps';
import { useSpaceManagement } from '../../../hooks/useSpaceManagement';
import { saveToSpaceSchema } from '../../../components/common/modal/ChartCreateModal/types';

export const sqlChartFormSchema = z
    .object({
        name: z.string().min(1),
        description: z.string().nullable(),
    })
    .merge(saveToSpaceSchema);

export type SqlChartFormValues = z.infer<typeof sqlChartFormSchema>;

export type SqlChartModalInitialValues = Partial<SqlChartFormValues>;

export type UseSqlChartModalBaseOptions<TStep extends string> = {
    projectUuid: string;
    initialStep: TStep;
    initialValues?: SqlChartModalInitialValues;
    stepValidators?: Partial<Record<TStep, () => boolean>>;
};

/**
 * Shared orchestration for the save/update SQL chart modals. Provides:
 *  - Mantine form wired to the zod schema
 *  - Modal step controller
 *  - Space management helpers (including a helper that creates a new space
 *    when the user supplies a `newSpaceName`)
 *
 * Keeping this shared removes the duplication between
 * SaveSqlChartModal and UpdateSqlChartModal without forcing either
 * modal to know about the other's layout.
 */
export const useSqlChartModalBase = <TStep extends string>({
    projectUuid,
    initialStep,
    initialValues,
    stepValidators,
}: UseSqlChartModalBaseOptions<TStep>) => {
    const form = useForm<SqlChartFormValues>({
        initialValues: {
            name: '',
            description: null,
            spaceUuid: null,
            newSpaceName: null,
            ...initialValues,
        },
        validate: zodResolver(sqlChartFormSchema),
    });

    const modalSteps = useModalSteps<TStep>(initialStep, {
        validators: stepValidators as Record<string, () => boolean>,
    });

    const spaceManagement = useSpaceManagement({ projectUuid });

    /**
     * Resolve the space UUID, creating a new space when the user has asked
     * for one. Falls back to the form value and finally to the first
     * available space passed by the caller.
     */
    const resolveSpaceUuid = useCallback(
        async (
            values: SqlChartFormValues,
            availableSpaces: { uuid: string }[],
        ): Promise<string> => {
            const newSpace = values.newSpaceName
                ? await spaceManagement.handleCreateNewSpace({
                      inheritParentPermissions: false,
                  })
                : undefined;
            return (
                newSpace?.uuid ||
                values.spaceUuid ||
                availableSpaces[0]?.uuid ||
                ''
            );
        },
        [spaceManagement],
    );

    return {
        form,
        modalSteps,
        spaceManagement,
        resolveSpaceUuid,
    };
};
