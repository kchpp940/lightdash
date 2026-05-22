import { Knex } from 'knex';

const DashboardsTable = 'dashboards';
const UsersTable = 'users';
const DashboardFilterPresetsTable = 'dashboard_filter_presets';

export async function up(knex: Knex): Promise<void> {
    if (!(await knex.schema.hasTable(DashboardFilterPresetsTable))) {
        await knex.schema.createTable(
            DashboardFilterPresetsTable,
            (table) => {
                table
                    .uuid('dashboard_filter_preset_uuid')
                    .notNullable()
                    .defaultTo(knex.raw('uuid_generate_v4()'))
                    .primary();

                table
                    .integer('dashboard_id')
                    .notNullable()
                    .references('dashboard_id')
                    .inTable(DashboardsTable)
                    .onDelete('CASCADE')
                    .index();

                table.text('name').notNullable();

                table.text('description').nullable();

                table.jsonb('filters').notNullable();

                table.jsonb('temporary_filters').nullable();

                table.jsonb('parameters').nullable();

                table.text('date_zoom_granularity').nullable();

                table
                    .uuid('created_by_user_uuid')
                    .nullable()
                    .references('user_uuid')
                    .inTable(UsersTable)
                    .onDelete('SET NULL');

                table
                    .timestamp('created_at')
                    .notNullable()
                    .defaultTo(knex.fn.now());

                table
                    .timestamp('updated_at')
                    .notNullable()
                    .defaultTo(knex.fn.now());

                table.index(
                    ['dashboard_id', 'name'],
                    'dashboard_filter_presets_dashboard_name_idx',
                );
            },
        );
    }
}

export async function down(knex: Knex): Promise<void> {
    await knex.schema.dropTableIfExists(DashboardFilterPresetsTable);
}