import {
    DashboardFilterPreset,
    isFilterInteractivityEnabled,
    isParameterInteractivityEnabled,
    type Dashboard,
    type InteractivityOptions,
} from '@lightdash/common';
import { Group } from '@mantine-8/core';
import { type FC } from 'react';
import DashboardFilterPresets from '../../../../../components/common/Dashboard/DashboardFilterPresets/DashboardFilterPresets';
import useDashboardContext from '../../../../../providers/Dashboard/useDashboardContext';
import { DateZoom } from '../../../../../features/dateZoom';
import EmbedDashboardExportPdf from './EmbedDashboardExportPdf';
import EmbedDashboardFilters from './EmbedDashboardFilters';
import EmbedDashboardParameters from './EmbedDashboardParameters';

type Props = {
    dashboard: Dashboard & InteractivityOptions;
    projectUuid: string;
};

const EmbedDashboardHeader: FC<Props> = ({ dashboard, projectUuid }) => {
    const setDashboardFilters = useDashboardContext((c) => c.setDashboardFilters);
    const setDashboardTemporaryFilters = useDashboardContext((c) => c.setDashboardTemporaryFilters);
    const setDateZoomGranularity = useDashboardContext((c) => c.setDateZoomGranularity);
    const setParameter = useDashboardContext((c) => c.setParameter);

    const handleSelectPreset = (preset: DashboardFilterPreset) => {
        if (preset.filters) {
            setDashboardFilters(preset.filters);
        }
        if (preset.temporaryFilters) {
            setDashboardTemporaryFilters(preset.temporaryFilters);
        }
        if (preset.parameters) {
            Object.entries(preset.parameters).forEach(([key, value]) => {
                setParameter(key, value as any);
            });
        }
        if (preset.dateZoomGranularity) {
            setDateZoomGranularity(preset.dateZoomGranularity);
        }
    };

    const hasHeader =
        dashboard.canDateZoom ||
        isParameterInteractivityEnabled(dashboard.parameterInteractivity) ||
        isFilterInteractivityEnabled(dashboard.dashboardFiltersInteractivity);

    // If no header, and exportPagePdf is enabled, show the Export button on the top right corner
    if (!hasHeader && dashboard.canExportPagePdf) {
        return (
            <EmbedDashboardExportPdf
                dashboard={dashboard}
                projectUuid={projectUuid}
                inHeader={false}
            />
        );
    }

    const shouldShowFilters =
        dashboard.dashboardFiltersInteractivity &&
        isFilterInteractivityEnabled(dashboard.dashboardFiltersInteractivity) &&
        !dashboard.dashboardFiltersInteractivity.hidden;
    return (
        <Group
            justify="flex-start"
            align="center"
            wrap="wrap"
            pos="relative"
            m="sm"
            mb="0"
            gap="sm"
        >
            {isParameterInteractivityEnabled(
                dashboard.parameterInteractivity,
            ) && <EmbedDashboardParameters />}
            {dashboard.canDateZoom && <DateZoom isEditMode={false} />}
            <DashboardFilterPresets onSelectPreset={handleSelectPreset} />
            {dashboard.canExportPagePdf && (
                <EmbedDashboardExportPdf
                    dashboard={dashboard}
                    projectUuid={projectUuid}
                    inHeader={true}
                />
            )}
            {shouldShowFilters && <EmbedDashboardFilters />}
        </Group>
    );
};

export default EmbedDashboardHeader;