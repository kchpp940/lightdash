import { Knex } from 'knex';

const SQL_RUNNER_RESULT_TEMPLATES_TABLE_NAME = 'sql_runner_result_templates';

export async function up(knex: Knex): Promise<void> {
    if (!(await knex.schema.hasTable(SQL_RUNNER_RESULT_TEMPLATES_TABLE_NAME))) {
        await knex.schema.createTable(
            SQL_RUNNER_RESULT_TEMPLATES_TABLE_NAME,
            (table) => {
                table
                    .uuid('uuid')
                    .notNullable()
                    .defaultTo(knex.raw('uuid_generate_v4()'))
                    .primary();
                table.text('name').notNullable();
                table.text('description').nullable();
                table.uuid('project_uuid').notNullable();
                table.jsonb('columns').notNullable();
                table
                    .timestamp('created_at', { useTz: false })
                    .notNullable()
                    .defaultTo(knex.fn.now());
                table
                    .timestamp('updated_at', { useTz: false })
                    .notNullable()
                    .defaultTo(knex.fn.now());
                table.uuid('created_by_user_uuid').nullable();

                table.foreign('project_uuid').references('projects.project_uuid');
                table
                    .foreign('created_by_user_uuid')
                    .references('users.user_uuid')
                    .onDelete('SET NULL');

                table.index(
                    'project_uuid',
                    'sql_runner_result_templates_project_uuid_idx',
                );
                table.index(
                    'created_by_user_uuid',
                    'sql_runner_result_templates_created_by_user_uuid_idx',
                );
            },
        );
    }
}

export async function down(knex: Knex): Promise<void> {
    await knex.schema.dropTableIfExists(SQL_RUNNER_RESULT_TEMPLATES_TABLE_NAME);
}
