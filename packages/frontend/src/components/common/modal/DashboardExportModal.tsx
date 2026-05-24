import {
    type Dashboard,
    ExportFormat,
    ExportMode,
    getExportFormatsForMode,
} from '@lightdash/common';
import {
    Button,
    Checkbox,
    Group,
    Input,
    MultiSelect,
    SegmentedControl,
    Stack,
    Text,
    Tooltip,
} from '@mantine-8/core';
import {
    IconCsv,
    IconFileExport,
    IconHelpCircle,
    IconLayoutDashboard,
    IconScreenshot,
} from '@tabler/icons-react';
import { useCallback, useMemo, useState, type FC } from 'react';
import { useLocation } from 'react-router';
import { PreviewAndCustomizeScreenshot } from '../../../features/preview';
import { CUSTOM_WIDTH_OPTIONS } from '../../../features/scheduler/constants';
import { useExportDashboardUnified } from '../../../hooks/dashboard/useDashboard';
import useDashboardContext from '../../../providers/Dashboard/useDashboardContext';
import Callout from '../Callout';
import MantineIcon from '../MantineIcon';
import MantineModal, { type MantineModalProps } from '../MantineModal';

type DashboardExportModalProps = Pick<
    MantineModalProps,
    'opened' | 'onClose'
> & {
    gridWidth: number;
    dashboard: Dashboard;
};

export const DashboardExportModal: FC<DashboardExportModalProps> = ({
    opened,
    onClose,
    gridWidth,
    dashboard,
}) => {
    const [exportType, setExportType] = useState<ExportFormat>(ExportFormat.IMAGE);
    const location = useLocation();

    const directExportFormats = getExportFormatsForMode(ExportMode.DIRECT);

    const exportDashboardMutation = useExportDashboardUnified();

    // CSV export state
    const dashboardFilters = useDashboardContext((c) => c.allFilters);
    const dateZoomGranularity = useDashboardContext(
        (c) => c.dateZoomGranularity,
    );

    // Image export state
    const [previews, setPreviews] = useState<Record<string, string>>({});
    const [previewChoice, setPreviewChoice] = useState<
        (typeof CUSTOM_WIDTH_OPTIONS)[number]['value'] | undefined
    >(CUSTOM_WIDTH_OPTIONS[1].value);

    const isDashboardTabsAvailable =
        dashboard?.tabs !== undefined && dashboard.tabs.length > 0;

    const [allTabsSelected, setAllTabsSelected] = useState(true);
    const [selectedTabs, setSelectedTabs] = useState<string[]>(
        dashboard?.tabs?.map((tab) => tab.uuid) || [],
    );

    // Check if the selected tabs have tiles so we can disable the export button if not
    const hasTilesInSelectedTabs = useCallback(() => {
        if (allTabsSelected) {
            return dashboard.tiles.length > 0;
        }
        return dashboard.tiles.some((tile) =>
            selectedTabs.includes(tile.tabUuid || ''),
        );
    }, [allTabsSelected, dashboard.tiles, selectedTabs]);

    // Helper function to create consistent cache keys
    const getPreviewKey = useCallback(
        (width: string) => {
            return `${width}-${selectedTabs.join('-')}`;
        },
        [selectedTabs],
    );

    // Get the current preview based on the key
    const currentPreview = previewChoice
        ? previews[getPreviewKey(previewChoice)]
        : undefined;

    const getSelectedTabsForExport = useCallback(() => {
        if (
            isDashboardTabsAvailable &&
            !allTabsSelected &&
            selectedTabs.length > 0
        ) {
            return selectedTabs;
        }
        return null;
    }, [isDashboardTabsAvailable, allTabsSelected, selectedTabs]);

    const handleExport = useCallback(() => {
        const tabsForExport = getSelectedTabsForExport();

        if (exportType === ExportFormat.IMAGE) {
            if (
                previewChoice &&
                previews[getPreviewKey(previewChoice)]
            ) {
                window.open(
                    previews[getPreviewKey(previewChoice)],
                    '_blank',
                );
                return;
            }
        }

        const queryParams = new URLSearchParams(location.search);

        const exportParams = {
            dashboard,
            format: exportType,
            selectedTabs: tabsForExport,
            gridWidth: undefined,
            queryFilters:
                exportType === ExportFormat.IMAGE
                    ? `?${queryParams.toString()}`
                    : undefined,
            filters:
                exportType === ExportFormat.CSV
                    ? dashboardFilters
                    : undefined,
            dateZoomGranularity:
                exportType === ExportFormat.CSV
                    ? dateZoomGranularity
                    : undefined,
        };

        exportDashboardMutation.mutate(exportParams);

        if (exportType === ExportFormat.CSV) {
            onClose();
        }
    }, [
        exportType,
        getSelectedTabsForExport,
        exportDashboardMutation,
        dashboard,
        dashboardFilters,
        dateZoomGranularity,
        onClose,
        previewChoice,
        previews,
        getPreviewKey,
        location.search,
    ]);

    const isExportLoading = useMemo(() => {
        return exportDashboardMutation.isLoading;
    }, [exportDashboardMutation.isLoading]);

    const handlePreviewClick = useCallback(async () => {
        const queryParams = new URLSearchParams(location.search);

        const result = await exportDashboardMutation.mutateAsync({
            dashboard,
            format: ExportFormat.IMAGE,
            gridWidth: previewChoice ? parseInt(previewChoice) : undefined,
            queryFilters: `?${queryParams.toString()}`,
            isPreview: true,
            selectedTabs: getSelectedTabsForExport(),
        });

        // Store the preview with the proper key
        if (previewChoice && result.imageUrl) {
            const key = getPreviewKey(previewChoice);
            setPreviews((prev) => ({
                ...prev,
                [key]: result.imageUrl,
            }));
        }
    }, [
        location.search,
        exportDashboardMutation,
        dashboard,
        previewChoice,
        getSelectedTabsForExport,
        getPreviewKey,
    ]);

    const renderActions = () => {
        const exportFormatDef = directExportFormats.find(
            (def) => def.format === exportType,
        );

        return (
            <Button
                loading={isExportLoading}
                onClick={handleExport}
                disabled={!hasTilesInSelectedTabs()}
                leftSection={
                    <MantineIcon
                        icon={
                            exportType === ExportFormat.CSV
                                ? IconCsv
                                : previewChoice
                                  ? IconScreenshot
                                  : IconFileExport
                        }
                    />
                }
            >
                {exportType === ExportFormat.CSV
                    ? `Export ${exportFormatDef?.label ?? 'CSV'}`
                    : 'Export dashboard'}
            </Button>
        );
    };

    return (
        <MantineModal
            opened={opened}
            onClose={onClose}
            title="Export dashboard"
            icon={IconLayoutDashboard}
            size="xl"
            actions={renderActions()}
        >
            <Stack gap="md">
                <Stack gap="xs">
                    <Input.Label>Export format</Input.Label>
                    <SegmentedControl
                        data={directExportFormats.map((def) => ({
                            label: def.label,
                            value: def.format,
                        }))}
                        w="min-content"
                        radius="md"
                        value={exportType}
                        onChange={(value) =>
                            setExportType(value as ExportFormat)
                        }
                    />
                    {exportType === ExportFormat.CSV && (
                        <Text fs="italic" fz="sm" c="dimmed">
                            All charts from all tabs will be exported as tables
                            in a ZIP file.
                        </Text>
                    )}
                </Stack>

                {exportType === ExportFormat.CSV && (
                    <>
                        {!!dateZoomGranularity && (
                            <Callout
                                title="Date zoom is enabled"
                                variant="info"
                            >
                                Your CSV export will include data for the
                                selected date zoom granularity.
                            </Callout>
                        )}
                    </>
                )}

                {isDashboardTabsAvailable && dashboard.tabs.length > 1 && (
                    <Stack gap="xs">
                        <Input.Label>
                            <Group gap="xs">
                                Tabs
                                <Tooltip
                                    withinPortal={true}
                                    maw={400}
                                    variant="xs"
                                    multiline
                                    label="When unchecked, choose specific tabs to include in the export."
                                >
                                    <MantineIcon
                                        icon={IconHelpCircle}
                                        size="md"
                                        display="inline"
                                        color="gray"
                                    />
                                </Tooltip>
                            </Group>
                        </Input.Label>
                        <Checkbox
                            size="sm"
                            label="Include all tabs"
                            labelPosition="right"
                            checked={allTabsSelected}
                            onChange={(e) => {
                                setAllTabsSelected(e.target.checked);
                                if (e.target.checked) {
                                    setSelectedTabs(
                                        dashboard?.tabs?.map(
                                            (tab) => tab.uuid,
                                        ) || [],
                                    );
                                } else {
                                    const firstTabUuid =
                                        dashboard?.tabs?.[0]?.uuid;
                                    setSelectedTabs(
                                        firstTabUuid ? [firstTabUuid] : [],
                                    );
                                }
                            }}
                        />
                        {!allTabsSelected && (
                            <MultiSelect
                                placeholder="Select tabs to include in the export"
                                value={selectedTabs}
                                data={(dashboard?.tabs || []).map((tab) => ({
                                    value: tab.uuid,
                                    label: tab.name,
                                }))}
                                clearButtonProps={{
                                    style: {
                                        display:
                                            selectedTabs.length > 1
                                                ? 'block'
                                                : 'none',
                                    },
                                }}
                                clearable={selectedTabs.length > 1}
                                searchable
                                onChange={setSelectedTabs}
                                required
                                error={
                                    !hasTilesInSelectedTabs()
                                        ? 'There are no tiles in the selected tab(s)'
                                        : undefined
                                }
                            />
                        )}
                    </Stack>
                )}

                {exportType === ExportFormat.IMAGE && (
                    <Stack gap="xs">
                        <PreviewAndCustomizeScreenshot
                            containerWidth={gridWidth}
                            exportMutation={exportDashboardMutation}
                            previewChoice={previewChoice}
                            setPreviewChoice={setPreviewChoice}
                            onPreviewClick={handlePreviewClick}
                            currentPreview={currentPreview}
                            disabled={!hasTilesInSelectedTabs()}
                        />
                    </Stack>
                )}
            </Stack>
        </MantineModal>
    );
};
