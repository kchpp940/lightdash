import type {
    CreateSqlChart,
    UpdateSqlChart,
    UpdateUnversionedSqlChart,
} from '@lightdash/common';
import { DEFAULT_SQL_LIMIT } from '../constants';
import type { SqlChartFormValues } from '../hooks/sqlChartFormSchema';

type BuildSaveChartPayloadArgs = {
    formValues: SqlChartFormValues;
    spaceUuid: string;
    sql: string;
    limit: number | null | undefined;
    config: CreateSqlChart['config'];
};

export const buildSaveChartPayload = ({
    formValues,
    spaceUuid,
    sql,
    limit,
    config,
}: BuildSaveChartPayloadArgs): CreateSqlChart | undefined => {
    if (!config || !sql) return undefined;

    return {
        name: formValues.name,
        description: formValues.description ?? '',
        sql,
        limit: limit ?? DEFAULT_SQL_LIMIT,
        config,
        spaceUuid,
    };
};

type BuildUpdateUnversionedPayloadArgs = {
    name: string;
    description: string | null;
    spaceUuid: string;
};

export const buildUpdateUnversionedPayload = ({
    name,
    description,
    spaceUuid,
}: BuildUpdateUnversionedPayloadArgs): UpdateUnversionedSqlChart => {
    return {
        name,
        description: description ?? null,
        spaceUuid,
    };
};

export const buildUpdateChartPayload = (
    unversionedData: UpdateUnversionedSqlChart,
): UpdateSqlChart => {
    return {
        unversionedData,
    };
};
