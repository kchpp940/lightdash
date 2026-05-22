import {
    CreateDashboardFilterPreset,
    DashboardFilterPreset,
    UpdateDashboardFilterPreset,
} from '@lightdash/common';
import {
    Body,
    Delete,
    Get,
    Middlewares,
    OperationId,
    Patch,
    Path,
    Post,
    Route,
    Tags,
} from '@tsoa/runtime';
import * as express from 'express';
import { allowApiKeyAuthentication, isAuthenticated } from '../authentication';
import { Transaction } from '../middleware/transaction';
import { GetUser, WriteMethods } from '../middleware/authorization';
import { DashboardService } from '../services/DashboardService/DashboardService';
import { SessionUser } from '../services/SessionService';
import { ServiceRepository } from '../services/ServiceRepository';

@Route('/api/v2/projects/{projectUuid}/dashboards/{dashboardUuid}/filter-presets')
@Tags('DashboardFilterPresets')
@Middlewares([allowApiKeyAuthentication, isAuthenticated])
export class DashboardFilterPresetController {
    @Get('/')
    @OperationId('GetDashboardFilterPresets')
    @WriteMethods
    @Middlewares([Transaction])
    async getFilterPresets(
        @GetUser() user: SessionUser,
        @Path('projectUuid') projectUuid: string,
        @Path('dashboardUuid') dashboardUuid: string,
    ): Promise<DashboardFilterPreset[]> {
        return ServiceRepository.get()
            .getDashboardService()
            .getAllFilterPresets(user, dashboardUuid);
    }

    @Get('{presetUuid}')
    @OperationId('GetDashboardFilterPreset')
    @WriteMethods
    @Middlewares([Transaction])
    async getFilterPreset(
        @GetUser() user: SessionUser,
        @Path('projectUuid') projectUuid: string,
        @Path('dashboardUuid') dashboardUuid: string,
        @Path('presetUuid') presetUuid: string,
    ): Promise<DashboardFilterPreset> {
        return ServiceRepository.get()
            .getDashboardService()
            .getFilterPreset(user, dashboardUuid, presetUuid);
    }

    @Post('/')
    @OperationId('CreateDashboardFilterPreset')
    @WriteMethods
    @Middlewares([Transaction])
    async createFilterPreset(
        @GetUser() user: SessionUser,
        @Path('projectUuid') projectUuid: string,
        @Path('dashboardUuid') dashboardUuid: string,
        @Body() body: CreateDashboardFilterPreset,
    ): Promise<DashboardFilterPreset> {
        return ServiceRepository.get()
            .getDashboardService()
            .createFilterPreset(user, dashboardUuid, body);
    }

    @Patch('{presetUuid}')
    @OperationId('UpdateDashboardFilterPreset')
    @WriteMethods
    @Middlewares([Transaction])
    async updateFilterPreset(
        @GetUser() user: SessionUser,
        @Path('projectUuid') projectUuid: string,
        @Path('dashboardUuid') dashboardUuid: string,
        @Path('presetUuid') presetUuid: string,
        @Body() body: UpdateDashboardFilterPreset,
    ): Promise<DashboardFilterPreset> {
        return ServiceRepository.get()
            .getDashboardService()
            .updateFilterPreset(user, dashboardUuid, presetUuid, body);
    }

    @Delete('{presetUuid}')
    @OperationId('DeleteDashboardFilterPreset')
    @WriteMethods
    @Middlewares([Transaction])
    async deleteFilterPreset(
        @GetUser() user: SessionUser,
        @Path('projectUuid') projectUuid: string,
        @Path('dashboardUuid') dashboardUuid: string,
        @Path('presetUuid') presetUuid: string,
    ): Promise<void> {
        return ServiceRepository.get()
            .getDashboardService()
            .deleteFilterPreset(user, dashboardUuid, presetUuid);
    }
}