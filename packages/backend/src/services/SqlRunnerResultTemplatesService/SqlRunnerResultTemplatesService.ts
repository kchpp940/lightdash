import { subject } from '@casl/ability';
import {
    CreateSqlRunnerResultTemplate,
    ForbiddenError,
    SessionUser,
    SqlRunnerResultTemplate,
    UpdateSqlRunnerResultTemplate,
} from '@lightdash/common';
import { LightdashAnalytics } from '../../analytics/LightdashAnalytics';
import { LightdashConfig } from '../../config/parseConfig';
import { ProjectModel } from '../../models/ProjectModel/ProjectModel';
import { SqlRunnerResultTemplatesModel } from '../../models/SqlRunnerResultTemplatesModel';
import { BaseService } from '../BaseService';

type SqlRunnerResultTemplatesServiceArguments = {
    lightdashConfig: LightdashConfig;
    analytics: LightdashAnalytics;
    projectModel: ProjectModel;
    sqlRunnerResultTemplatesModel: SqlRunnerResultTemplatesModel;
};

export class SqlRunnerResultTemplatesService extends BaseService {
    private readonly lightdashConfig: LightdashConfig;

    private readonly analytics: LightdashAnalytics;

    private readonly projectModel: ProjectModel;

    private readonly sqlRunnerResultTemplatesModel: SqlRunnerResultTemplatesModel;

    constructor(args: SqlRunnerResultTemplatesServiceArguments) {
        super();
        this.lightdashConfig = args.lightdashConfig;
        this.analytics = args.analytics;
        this.projectModel = args.projectModel;
        this.sqlRunnerResultTemplatesModel =
            args.sqlRunnerResultTemplatesModel;
    }

    private async hasAccess(
        user: SessionUser,
        projectUuid: string,
    ): Promise<{ organizationUuid: string }> {
        const { organizationUuid } =
            await this.projectModel.getSummary(projectUuid);
        const auditedAbility = this.createAuditedAbility(user);
        if (
            auditedAbility.cannot(
                'manage',
                subject('SqlRunner', {
                    organizationUuid,
                    projectUuid,
                }),
            )
        ) {
            throw new ForbiddenError(
                "You don't have permission to manage SQL Runner result templates",
            );
        }
        return { organizationUuid };
    }

    async list(
        user: SessionUser,
        projectUuid: string,
    ): Promise<SqlRunnerResultTemplate[]> {
        const { organizationUuid } =
            await this.projectModel.getSummary(projectUuid);
        const auditedAbility = this.createAuditedAbility(user);
        if (
            auditedAbility.cannot(
                'view',
                subject('Project', {
                    organizationUuid,
                    projectUuid,
                }),
            )
        ) {
            throw new ForbiddenError(
                "You don't have permission to view SQL Runner result templates",
            );
        }
        return this.sqlRunnerResultTemplatesModel.list(projectUuid);
    }

    async create(
        user: SessionUser,
        projectUuid: string,
        data: CreateSqlRunnerResultTemplate,
    ): Promise<SqlRunnerResultTemplate> {
        const { organizationUuid } = await this.hasAccess(user, projectUuid);
        const template =
            await this.sqlRunnerResultTemplatesModel.create(
                user.userUuid,
                projectUuid,
                data,
            );
        this.analytics.track({
            event: 'sql_runner_result_template.created',
            userId: user.userUuid,
            properties: {
                templateId: template.uuid,
                projectId: projectUuid,
                organizationId: organizationUuid,
            },
        });
        return template;
    }

    async update(
        user: SessionUser,
        projectUuid: string,
        uuid: string,
        data: UpdateSqlRunnerResultTemplate,
    ): Promise<SqlRunnerResultTemplate> {
        const { organizationUuid } = await this.hasAccess(user, projectUuid);
        const template =
            await this.sqlRunnerResultTemplatesModel.update(
                uuid,
                projectUuid,
                data,
            );
        this.analytics.track({
            event: 'sql_runner_result_template.updated',
            userId: user.userUuid,
            properties: {
                templateId: template.uuid,
                projectId: projectUuid,
                organizationId: organizationUuid,
            },
        });
        return template;
    }

    async delete(
        user: SessionUser,
        projectUuid: string,
        uuid: string,
    ): Promise<void> {
        const { organizationUuid } = await this.hasAccess(user, projectUuid);
        await this.sqlRunnerResultTemplatesModel.delete(uuid, projectUuid);
        this.analytics.track({
            event: 'sql_runner_result_template.deleted',
            userId: user.userUuid,
            properties: {
                templateId: uuid,
                projectId: projectUuid,
                organizationId: organizationUuid,
            },
        });
    }
}
