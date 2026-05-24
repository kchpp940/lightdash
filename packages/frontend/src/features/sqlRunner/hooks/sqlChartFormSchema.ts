import { z } from 'zod';
import { saveToSpaceSchema } from '../../../../components/common/modal/ChartCreateModal/types';

export const sqlChartFormSchema = z
    .object({
        name: z.string().min(1),
        description: z.string().nullable(),
    })
    .merge(saveToSpaceSchema);

export type SqlChartFormValues = z.infer<typeof sqlChartFormSchema>;
