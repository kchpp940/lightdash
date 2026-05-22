import { SqlRunnerResultTemplateColumnConfig } from '@lightdash/common';
import { Knex } from 'knex';

export const SqlRunnerResultTemplatesTableName =
    'sql_runner_result_templates';

export type DbSqlRunnerResultTemplate = {
    uuid: string;
    name: string;
    description: string | null;
    project_uuid: string;
    columns: SqlRunnerResultTemplateColumnConfig[];
    created_at: Date;
    updated_at: Date;
    created_by_user_uuid: string | null;
};

export type InsertSqlRunnerResultTemplate = Pick<
    DbSqlRunnerResultTemplate,
    'name' | 'description' | 'project_uuid' | 'columns' | 'created_by_user_uuid'
>;

export type UpdateSqlRunnerResultTemplate = Partial<
    Pick<
        DbSqlRunnerResultTemplate,
        'name' | 'description' | 'columns' | 'updated_at'
    >
>;

export type SqlRunnerResultTemplatesTable = Knex.CompositeTableType<
    DbSqlRunnerResultTemplate,
    InsertSqlRunnerResultTemplate,
    UpdateSqlRunnerResultTemplate
>;
