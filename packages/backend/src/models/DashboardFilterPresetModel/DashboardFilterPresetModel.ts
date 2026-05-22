import {
    CreateDashboardFilterPreset,
    DashboardFilterPreset,
    NotFoundError,
    SessionUser,
    UpdateDashboardFilterPreset,
} from '@lightdash/common';
import { Knex } from 'knex';
import {
    DashboardsTableName,
    DashboardFilterPresetsTableName,
    DashboardFilterPresetsTable,
    DashboardTable,
} from '../../database/entities/dashboards';
import { UserTableName } from '../../database/entities/users';

type DashboardFilterPresetModelArguments = {
    database: Knex;
};

export class DashboardFilterPresetModel {
    private readonly database: Knex;

    constructor(args: DashboardFilterPresetModelArguments) {
        this.database = args.database;
    }

    async getAllForDashboard(
        dashboardUuid: string,
    ): Promise<DashboardFilterPreset[]> {
        const presets = await this.database(DashboardFilterPresetsTableName)
            .select([
                `${DashboardFilterPresetsTableName}.dashboard_filter_preset_uuid as uuid`,
                `${DashboardsTableName}.dashboard_uuid`,
                `${DashboardFilterPresetsTableName}.name`,
                `${DashboardFilterPresetsTableName}.description`,
                `${DashboardFilterPresetsTableName}.filters`,
                `${DashboardFilterPresetsTableName}.temporary_filters`,
                `${DashboardFilterPresetsTableName}.parameters`,
                `${DashboardFilterPresetsTableName}.date_zoom_granularity`,
                `${DashboardFilterPresetsTableName}.created_by_user_uuid`,
                `${UserTableName}.first_name as created_by_first_name`,
                `${UserTableName}.last_name as created_by_last_name`,
                `${DashboardFilterPresetsTableName}.created_at`,
                `${DashboardFilterPresetsTableName}.updated_at`,
            ])
            .innerJoin(
                DashboardsTableName,
                `${DashboardFilterPresetsTableName}.dashboard_id`,
                `${DashboardsTableName}.dashboard_id`,
            )
            .leftJoin(
                UserTableName,
                `${DashboardFilterPresetsTableName}.created_by_user_uuid`,
                `${UserTableName}.user_uuid`,
            )
            .where(`${DashboardsTableName}.dashboard_uuid`, dashboardUuid)
            .orderBy(
                `${DashboardFilterPresetsTableName}.created_at`,
                'asc',
            );

        return presets.map((preset) => ({
            uuid: preset.uuid,
            dashboardUuid: preset.dashboard_uuid,
            name: preset.name,
            description: preset.description,
            filters: preset.filters,
            temporaryFilters: preset.temporary_filters,
            parameters: preset.parameters,
            dateZoomGranularity: preset.date_zoom_granularity,
            createdByUser: preset.created_by_user_uuid
                ? {
                      userUuid: preset.created_by_user_uuid,
                      firstName: preset.created_by_first_name ?? '',
                      lastName: preset.created_by_last_name ?? '',
                  }
                : null,
            createdAt: preset.created_at,
            updatedAt: preset.updated_at,
        }));
    }

    async getById(
        dashboardUuid: string,
        presetUuid: string,
    ): Promise<DashboardFilterPreset> {
        const [preset] = await this.database(DashboardFilterPresetsTableName)
            .select([
                `${DashboardFilterPresetsTableName}.dashboard_filter_preset_uuid as uuid`,
                `${DashboardsTableName}.dashboard_uuid`,
                `${DashboardFilterPresetsTableName}.name`,
                `${DashboardFilterPresetsTableName}.description`,
                `${DashboardFilterPresetsTableName}.filters`,
                `${DashboardFilterPresetsTableName}.temporary_filters`,
                `${DashboardFilterPresetsTableName}.parameters`,
                `${DashboardFilterPresetsTableName}.date_zoom_granularity`,
                `${DashboardFilterPresetsTableName}.created_by_user_uuid`,
                `${UserTableName}.first_name as created_by_first_name`,
                `${UserTableName}.last_name as created_by_last_name`,
                `${DashboardFilterPresetsTableName}.created_at`,
                `${DashboardFilterPresetsTableName}.updated_at`,
            ])
            .innerJoin(
                DashboardsTableName,
                `${DashboardFilterPresetsTableName}.dashboard_id`,
                `${DashboardsTableName}.dashboard_id`,
            )
            .leftJoin(
                UserTableName,
                `${DashboardFilterPresetsTableName}.created_by_user_uuid`,
                `${UserTableName}.user_uuid`,
            )
            .where(`${DashboardsTableName}.dashboard_uuid`, dashboardUuid)
            .andWhere(
                `${DashboardFilterPresetsTableName}.dashboard_filter_preset_uuid`,
                presetUuid,
            );

        if (!preset) {
            throw new NotFoundError(
                `Dashboard filter preset not found: ${presetUuid}`,
            );
        }

        return {
            uuid: preset.uuid,
            dashboardUuid: preset.dashboard_uuid,
            name: preset.name,
            description: preset.description,
            filters: preset.filters,
            temporaryFilters: preset.temporary_filters,
            parameters: preset.parameters,
            dateZoomGranularity: preset.date_zoom_granularity,
            createdByUser: preset.created_by_user_uuid
                ? {
                      userUuid: preset.created_by_user_uuid,
                      firstName: preset.created_by_first_name ?? '',
                      lastName: preset.created_by_last_name ?? '',
                  }
                : null,
            createdAt: preset.created_at,
            updatedAt: preset.updated_at,
        };
    }

    async create(
        dashboardUuid: string,
        data: CreateDashboardFilterPreset,
        user: SessionUser,
    ): Promise<DashboardFilterPreset> {
        const [dashboard] = await this.database(DashboardsTableName)
            .select<Pick<DashboardTable['base'], 'dashboard_id'>>([
                'dashboard_id',
            ])
            .where('dashboard_uuid', dashboardUuid);

        if (!dashboard) {
            throw new NotFoundError(`Dashboard not found: ${dashboardUuid}`);
        }

        const [createdPreset] = await this.database(
            DashboardFilterPresetsTableName,
        )
            .insert({
                dashboard_id: dashboard.dashboard_id,
                name: data.name,
                description: data.description ?? null,
                filters: data.filters,
                temporary_filters: data.temporaryFilters ?? null,
                parameters: data.parameters ?? null,
                date_zoom_granularity: data.dateZoomGranularity ?? null,
                created_by_user_uuid: user.userUuid,
            })
            .returning('*');

        return this.getById(
            dashboardUuid,
            createdPreset.dashboard_filter_preset_uuid,
        );
    }

    async update(
        dashboardUuid: string,
        presetUuid: string,
        data: UpdateDashboardFilterPreset,
    ): Promise<DashboardFilterPreset> {
        const updateData: Partial<{
            name: string;
            description: string | null;
            filters: any;
            temporary_filters: any;
            parameters: any;
            date_zoom_granularity: string | null;
            updated_at: Date;
        }> = {
            updated_at: new Date(),
        };

        if (data.name !== undefined) {
            updateData.name = data.name;
        }
        if (data.description !== undefined) {
            updateData.description = data.description ?? null;
        }
        if (data.filters !== undefined) {
            updateData.filters = data.filters;
        }
        if (data.temporaryFilters !== undefined) {
            updateData.temporary_filters = data.temporaryFilters ?? null;
        }
        if (data.parameters !== undefined) {
            updateData.parameters = data.parameters ?? null;
        }
        if (data.dateZoomGranularity !== undefined) {
            updateData.date_zoom_granularity =
                data.dateZoomGranularity ?? null;
        }

        await this.database(DashboardFilterPresetsTableName)
            .update(updateData)
            .where('dashboard_filter_preset_uuid', presetUuid);

        return this.getById(dashboardUuid, presetUuid);
    }

    async delete(
        dashboardUuid: string,
        presetUuid: string,
    ): Promise<void> {
        const [dashboard] = await this.database(DashboardsTableName)
            .select<Pick<DashboardTable['base'], 'dashboard_id'>>([
                'dashboard_id',
            ])
            .where('dashboard_uuid', dashboardUuid);

        if (!dashboard) {
            throw new NotFoundError(`Dashboard not found: ${dashboardUuid}`);
        }

        const deleted = await this.database(DashboardFilterPresetsTableName)
            .delete()
            .where('dashboard_filter_preset_uuid', presetUuid)
            .andWhere('dashboard_id', dashboard.dashboard_id);

        if (!deleted) {
            throw new NotFoundError(
                `Dashboard filter preset not found: ${presetUuid}`,
            );
        }
    }
}