import {
    CreateSqlRunnerResultTemplate,
    SqlRunnerResultTemplate,
    UpdateSqlRunnerResultTemplate,
} from '@lightdash/common';
import { Knex } from 'knex';
import { LightdashConfig } from '../config/parseConfig';
import {
    DbSqlRunnerResultTemplate,
    SqlRunnerResultTemplatesTableName,
} from '../database/entities/sqlRunnerResultTemplates';
import { UserTableName } from '../database/entities/users';

type SelectSqlRunnerResultTemplate = DbSqlRunnerResultTemplate & {
    created_by_user_first_name: string | null;
    created_by_user_last_name: string | null;
};

export class SqlRunnerResultTemplatesModel {
    private database: Knex;

    private lightdashConfig: LightdashConfig;

    constructor(args: { database: Knex; lightdashConfig: LightdashConfig }) {
        this.database = args.database;
        this.lightdashConfig = args.lightdashConfig;
    }

    static convertSelect(
        row: SelectSqlRunnerResultTemplate,
    ): SqlRunnerResultTemplate {
        return {
            uuid: row.uuid,
            name: row.name,
            description: row.description,
            projectUuid: row.project_uuid,
            columns: row.columns,
            createdAt: row.created_at,
            updatedAt: row.updated_at,
            createdBy: row.created_by_user_uuid
                ? {
                      userUuid: row.created_by_user_uuid,
                      firstName: row.created_by_user_first_name ?? '',
                      lastName: row.created_by_user_last_name ?? '',
                  }
                : null,
        };
    }

    async list(projectUuid: string): Promise<SqlRunnerResultTemplate[]> {
        const rows = await this.database
            .from(SqlRunnerResultTemplatesTableName)
            .leftJoin(
                UserTableName,
                `${SqlRunnerResultTemplatesTableName}.created_by_user_uuid`,
                `${UserTableName}.user_uuid`,
            )
            .select<SelectSqlRunnerResultTemplate[]>([
                `${SqlRunnerResultTemplatesTableName}.*`,
                `${UserTableName}.first_name as created_by_user_first_name`,
                `${UserTableName}.last_name as created_by_user_last_name`,
            ])
            .where(
                `${SqlRunnerResultTemplatesTableName}.project_uuid`,
                projectUuid,
            )
            .orderBy(
                `${SqlRunnerResultTemplatesTableName}.created_at`,
                'desc',
            );
        return rows.map(SqlRunnerResultTemplatesModel.convertSelect);
    }

    async getByUuid(
        uuid: string,
        projectUuid: string,
    ): Promise<SqlRunnerResultTemplate> {
        const rows = await this.database
            .from(SqlRunnerResultTemplatesTableName)
            .leftJoin(
                UserTableName,
                `${SqlRunnerResultTemplatesTableName}.created_by_user_uuid`,
                `${UserTableName}.user_uuid`,
            )
            .select<SelectSqlRunnerResultTemplate[]>([
                `${SqlRunnerResultTemplatesTableName}.*`,
                `${UserTableName}.first_name as created_by_user_first_name`,
                `${UserTableName}.last_name as created_by_user_last_name`,
            ])
            .where(`${SqlRunnerResultTemplatesTableName}.uuid`, uuid)
            .andWhere(
                `${SqlRunnerResultTemplatesTableName}.project_uuid`,
                projectUuid,
            );
        const [row] = rows;
        if (!row) {
            throw new Error('SQL Runner result template not found');
        }
        return SqlRunnerResultTemplatesModel.convertSelect(row);
    }

    async create(
        userUuid: string,
        projectUuid: string,
        data: CreateSqlRunnerResultTemplate,
    ): Promise<SqlRunnerResultTemplate> {
        const [{ uuid }] = await this.database(
            SqlRunnerResultTemplatesTableName,
        )
            .insert(
                {
                    name: data.name,
                    description: data.description ?? null,
                    project_uuid: projectUuid,
                    columns: data.columns,
                    created_by_user_uuid: userUuid,
                },
                ['uuid'],
            );
        return this.getByUuid(uuid, projectUuid);
    }

    async update(
        uuid: string,
        projectUuid: string,
        data: UpdateSqlRunnerResultTemplate,
    ): Promise<SqlRunnerResultTemplate> {
        await this.database(SqlRunnerResultTemplatesTableName)
            .update({
                ...(data.name !== undefined ? { name: data.name } : {}),
                ...(data.description !== undefined
                    ? { description: data.description }
                    : {}),
                ...(data.columns !== undefined ? { columns: data.columns } : {}),
                updated_at: new Date(),
            })
            .where('uuid', uuid)
            .andWhere('project_uuid', projectUuid);
        return this.getByUuid(uuid, projectUuid);
    }

    async delete(uuid: string, projectUuid: string): Promise<void> {
        await this.database(SqlRunnerResultTemplatesTableName)
            .where('uuid', uuid)
            .andWhere('project_uuid', projectUuid)
            .delete();
    }
}
