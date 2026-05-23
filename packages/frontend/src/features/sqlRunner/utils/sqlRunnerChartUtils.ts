import {
    assertUnreachable,
    ChartKind,
    DimensionType,
    FieldType,
    SqlRunnerFieldType,
    type CreateSqlChart,
    type ParametersValuesMap,
    type RawResultRow,
    type SqlChart,
    type SqlRunnerField,
    type UpdateSqlChart,
    type UpdateVersionedSqlChart,
    type VizColumn,
    type VizColumnConfig,
    type VizSortBy,
    type VizTableColumnsConfig,
    type VizTableConfig,
} from '@lightdash/common';
import { SqlRunnerResultsRunnerFrontend } from '../runners/SqlRunnerResultsRunnerFrontend';
import { DEFAULT_SQL_LIMIT } from '../constants';

/**
 * Convert a warehouse {@link DimensionType} to the equivalent
 * {@link SqlRunnerFieldType} used by the SQL runner's result runner.
 */
export const getSqlRunnerFieldTypeFromDimensionType = (
    type: DimensionType,
): SqlRunnerFieldType => {
    switch (type) {
        case DimensionType.STRING:
            return SqlRunnerFieldType.STRING;
        case DimensionType.NUMBER:
            return SqlRunnerFieldType.NUMBER;
        case DimensionType.BOOLEAN:
            return SqlRunnerFieldType.BOOLEAN;
        case DimensionType.DATE:
        case DimensionType.TIMESTAMP:
            return SqlRunnerFieldType.TIME;
        default:
            return assertUnreachable(type, `Unknown field type: ${type}`);
    }
};

/**
 * Build the list of {@link SqlRunnerField} entries used to drive
 * the results runner from the schema-provided {@link VizColumn}s.
 */
export const buildSqlRunnerFields = (
    columns: VizColumn[],
): SqlRunnerField[] =>
    columns.map((column) => ({
        kind: FieldType.DIMENSION,
        name: column.reference,
        type: getSqlRunnerFieldTypeFromDimensionType(
            column.type || DimensionType.STRING,
        ),
        visible: true,
        label: column.reference,
        availableGranularities: [],
        availableOperators: [],
    }));

/**
 * Pure constructor for a {@link SqlRunnerResultsRunnerFrontend}.
 *
 * This is the single entry point used by selectors, hooks, thunks and
 * listeners so every surface builds a runner the same way. Pass an
 * explicit `sortBy` when the caller wants pre-sorted results.
 */
export const buildSqlRunnerResultsRunner = ({
    columns,
    rows,
    projectUuid,
    limit,
    sql,
    sortBy,
    parameterValues,
}: {
    columns: VizColumn[];
    rows: RawResultRow[];
    projectUuid: string;
    limit?: number;
    sql: string;
    sortBy?: VizSortBy[];
    parameterValues: ParametersValuesMap;
}): SqlRunnerResultsRunnerFrontend =>
    new SqlRunnerResultsRunnerFrontend({
        columns,
        rows,
        projectUuid,
        limit,
        sql,
        sortBy,
        parameters: parameterValues,
    });

/**
 * Prefer the column order reported by the warehouse (when available) and
 * fall back to the order of keys in the first row. Both paths produce the
 * same shape of column descriptor so downstream consumers don't care where
 * the list came from.
 */
const buildColumnDescriptors = ({
    rows,
    columns,
}: {
    rows: RawResultRow[];
    columns?: VizColumn[];
}): VizTableConfig['columns'] => {
    if (columns && columns.length > 0) {
        return columns.reduce<VizTableConfig['columns']>((acc, col) => {
            acc[col.reference] = {
                visible: true,
                reference: col.reference,
                label: col.reference,
                frozen: true,
                order: undefined,
            } satisfies VizColumnConfig;
            return acc;
        }, {});
    }
    if (rows.length === 0) return {};
    return Object.keys(rows[0]).reduce<VizTableConfig['columns']>(
        (acc, key) => {
            acc[key] = {
                visible: true,
                reference: key,
                label: key,
                frozen: true,
                order: undefined,
            } satisfies VizColumnConfig;
            return acc;
        },
        {},
    );
};

/**
 * Unified entry point for deriving the default
 * {@link VizTableColumnsConfig} used to render the results tab.
 *
 * When a warehouse-provided column list is available we use it (preserving
 * the server order); otherwise we fall back to the order of keys in the
 * first row. This is the same helper used by:
 *  - The slice on `runSqlQuery.fulfilled`
 *  - `useSqlRunnerResults` (views)
 *  - Saved-chart restore (when the saved payload carries column info)
 */
export const buildSqlRunnerTableConfig = ({
    rows,
    columns,
}: {
    rows: RawResultRow[];
    columns?: VizColumn[];
}): VizTableColumnsConfig | undefined => {
    if (!rows || rows.length === 0) return undefined;
    return { columns: buildColumnDescriptors({ rows, columns }) };
};

/**
 * Legacy alias retained so existing callers keep compiling. Prefer
 * {@link buildSqlRunnerTableConfig} which also accepts the warehouse
 * column list.
 */
export const buildDefaultResultsTableConfig = (
    results: RawResultRow[],
): VizTableColumnsConfig | undefined =>
    buildSqlRunnerTableConfig({ rows: results });

/**
 * Derive the initial {@link ChartKind} to use when restoring a saved
 * chart. Falls back to {@link ChartKind.VERTICAL_BAR} when the saved
 * config does not carry a type.
 */
export const getInitialChartKind = (
    config: SqlChart['config'],
): ChartKind => config.type || ChartKind.VERTICAL_BAR;

/**
 * Build the payload for creating a SQL chart. Centralises the
 * "fallback to DEFAULT_SQL_LIMIT" behaviour so the same defaulting is
 * applied regardless of which surface triggers the save.
 */
export const buildCreateSqlChartPayload = (
    input: Omit<CreateSqlChart, 'limit'> & { limit?: number },
): CreateSqlChart => ({
    ...input,
    limit: input.limit ?? DEFAULT_SQL_LIMIT,
});

/**
 * Build the versioned portion of the payload used when updating a SQL
 * chart (i.e. the data that changes with each SQL run). Returns
 * `undefined` if there is nothing to update so callers can skip the
 * network call entirely.
 */
export const buildUpdateSqlChartVersionedPayload = (input: {
    sql?: string;
    limit?: number;
    config?: UpdateVersionedSqlChart['config'];
}): UpdateSqlChart['versionedData'] | undefined => {
    const hasChanges =
        input.sql !== undefined ||
        input.limit !== undefined ||
        input.config !== undefined;
    if (!hasChanges) return undefined;
    return {
        sql: input.sql!,
        limit: input.limit ?? DEFAULT_SQL_LIMIT,
        config: input.config!,
    };
};

/**
 * Merge the update chart unversioned fields (name, description, spaceUuid)
 * into a single {@link UpdateSqlChart} payload. Kept as a pure function so
 * the update modal can compose it with additional versioned changes.
 */
export const buildUpdateSqlChartPayload = (input: {
    name: string;
    description: string | null;
    spaceUuid: string;
}): UpdateSqlChart => ({
    unversionedData: {
        name: input.name,
        description: input.description,
        spaceUuid: input.spaceUuid,
    },
});

/**
 * Unified entry point that combines the four concerns of the SQL-runner
 * chart state flow so every surface (view, thunk, listener, restore hook)
 * reaches the same helpers:
 *
 *  1. `buildSqlRunnerResultsRunner` — shared runner constructor.
 *  2. `buildSqlRunnerTableConfig` — shared table-config derivation.
 *  3. `buildCreateSqlChartPayload` / `buildUpdateSqlChartPayload` /
 *     `buildUpdateSqlChartVersionedPayload` — shared save/update payload
 *     builders.
 *  4. `getInitialChartKind` — shared saved-chart restore helper.
 *
 * Keeping this in a single module means any future change to how runners,
 * table configs or payloads are built happens in one place.
 */
export const sqlRunnerChartState = {
    buildResultsRunner: buildSqlRunnerResultsRunner,
    buildFields: buildSqlRunnerFields,
    buildDefaultTableConfig: buildSqlRunnerTableConfig,
    buildCreatePayload: buildCreateSqlChartPayload,
    buildUpdatePayload: buildUpdateSqlChartPayload,
    buildUpdateVersionedPayload: buildUpdateSqlChartVersionedPayload,
    getInitialChartKind,
    getSqlRunnerFieldTypeFromDimensionType,
};
