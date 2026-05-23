import {
    QueryExecutionContext,
    type ParametersValuesMap,
    type PivotChartData,
    type RawResultRow,
    type ResultColumns,
    type VizColumn,
    type VizSortBy,
} from '@lightdash/common';
import { BaseResultsRunner } from '../../queryRunner/BaseResultsRunner';
import { getPivotQueryFunctionForSqlQuery } from '../../queryRunner/sqlRunnerPivotQueries';
import { buildSqlRunnerFields } from '../utils/sqlRunnerChartUtils';

export class SqlRunnerResultsRunnerFrontend extends BaseResultsRunner {
    constructor({
        columns,
        rows,
        projectUuid,
        limit,
        sql,
        sortBy,
        parameters,
    }: {
        columns: VizColumn[];
        rows: RawResultRow[];
        projectUuid: string;
        limit?: number;
        sql: string;
        sortBy?: VizSortBy[];
        parameters: ParametersValuesMap;
    }) {
        const fields = buildSqlRunnerFields(columns);
        super({
            fields,
            rows,
            columnNames: fields.map((field) => field.name),
            runPivotQuery: getPivotQueryFunctionForSqlQuery({
                projectUuid,
                limit,
                sql,
                fields,
                sortBy,
                context: QueryExecutionContext.SQL_RUNNER,
                parameters,
            }),
        });
    }
}

export class SqlChartResultsRunner extends BaseResultsRunner {
    constructor({
        pivotChartData,
        originalColumns,
    }: {
        pivotChartData: PivotChartData;
        originalColumns: ResultColumns;
    }) {
        const fields = buildSqlRunnerFields(Object.values(originalColumns));
        super({
            fields,
            rows: pivotChartData.results,
            columnNames: fields.map((field) => field.name),
            runPivotQuery: async () => pivotChartData,
        });
    }
}
