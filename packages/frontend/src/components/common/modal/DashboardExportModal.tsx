import {
    type Dashboard,
    type DashboardExportConfig,
    DashboardTileTypes,
    DEFAULT_DASHBOARD_EXPORT_CONFIG,
    SchedulerFormat,
} from '@lightdash/common';
import {
    ActionIcon,
    Box,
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
    IconArrowsSort,
    IconCsv,
    IconFileExport,
    IconFilePdf,
    IconGripVertical,
    IconHelpCircle,
    IconLayoutDashboard,
    IconScreenshot,
} from '@tabler/icons-react';
import { useCallback, useEffect, useMemo, useState, type FC } from 'react';
import { useLocation } from 'react-router';
import {
    DndContext,
    KeyboardSensor,
    PointerSensor,
    closestCenter,
    useSensor,
    useSensors,
    type DragEndEvent,
} from '@dnd-kit/core';
import {
    SortableContext,
    arrayMove,
    sortableKeyboardCoordinates,
    useSortable,
    verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GSheetsIcon } from '../GSheetsIcon';
import { PreviewAndCustomizeScreenshot } from '../../../features/preview';
import { CUSTOM_WIDTH_OPTIONS } from '../../../features/scheduler/constants';
import {
    useExportCsvDashboard,
    useExportDashboard,
} from '../../../hooks/dashboard/useDashboard';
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
    const [exportType, setExportType] =
        useState<'image' | 'csv' | 'pdf' | 'gsheets'>('image');
    const location = useLocation();

    const exportCsvDashboardMutation = useExportCsvDashboard();
    const dashboardFilters = useDashboardContext((c) => c.allFilters);
    const dateZoomGranularity = useDashboardContext(
        (c) => c.dateZoomGranularity,
    );

    const [previews, setPreviews] = useState<Record<string, string>>({});
    const [previewChoice, setPreviewChoice] = useState<
        (typeof CUSTOM_WIDTH_OPTIONS)[number]['value'] | undefined
    >(CUSTOM_WIDTH_OPTIONS[1].value);
    const exportDashboardMutation = useExportDashboard();

    const isDashboardTabsAvailable =
        dashboard?.tabs !== undefined && dashboard.tabs.length > 0;

    const [allTabsSelected, setAllTabsSelected] = useState(true);
    const [selectedTabs, setSelectedTabs] = useState<string[]>(
        dashboard?.tabs?.map((tab) => tab.uuid) || [],
    );

    const [exportConfig, setExportConfig] = useState<DashboardExportConfig>(
        DEFAULT_DASHBOARD_EXPORT_CONFIG,
    );

    const [showTileOrder, setShowTileOrder] = useState(false);

    const exportableTiles = useMemo(
        () =>
            dashboard.tiles.filter(
                (tile) =>
                    tile.type === DashboardTileTypes.SAVED_CHART ||
                    tile.type === DashboardTileTypes.SQL_CHART,
            ),
        [dashboard.tiles],
    );

    const [tileOrder, setTileOrder] = useState<string[]>(
        exportableTiles.map((tile) => tile.uuid),
    );

    useEffect(() => {
        setTileOrder(exportableTiles.map((tile) => tile.uuid));
    }, [exportableTiles]);

    const sensors = useSensors(
        useSensor(PointerSensor, {
            activationConstraint: { distance: 8 },
        }),
        useSensor(KeyboardSensor, {
            coordinateGetter: sortableKeyboardCoordinates,
        }),
    );

    const handleTileDragEnd = (event: DragEndEvent) => {
        const { active, over } = event;
        if (over && active.id !== over.id) {
            setTileOrder((items) => {
                const oldIndex = items.indexOf(String(active.id));
                const newIndex = items.indexOf(String(over.id));
                return arrayMove(items, oldIndex, newIndex);
            });
        }
    };

    const resolvedExportConfig = useMemo<DashboardExportConfig>(() => {
        const config: DashboardExportConfig = { ...exportConfig };
        if (!allTabsSelected && selectedTabs.length > 0) {
            config.tileRange = { type: 'tabs', tabUuids: selectedTabs };
        } else {
            config.tileRange = { type: 'all' };
        }
        if (showTileOrder && tileOrder.length > 0) {
            config.tileOrder = tileOrder;
        } else {
            config.tileOrder = null;
        }
        return config;
    }, [exportConfig, allTabsSelected, selectedTabs, showTileOrder, tileOrder]);

    const handleCsvExport = useCallback(() => {
        exportCsvDashboardMutation.mutate({
            dashboard,
            filters: dashboardFilters,
            dateZoomGranularity: dateZoomGranularity,
            selectedTabs:
                isDashboardTabsAvailable &&
                !allTabsSelected &&
                selectedTabs.length > 0
                    ? selectedTabs
                    : null,
            exportConfig: resolvedExportConfig,
        });
        onClose();
    }, [
        exportCsvDashboardMutation,
        dashboard,
        dashboardFilters,
        dateZoomGranularity,
        isDashboardTabsAvailable,
        allTabsSelected,
        selectedTabs,
        resolvedExportConfig,
        onClose,
    ]);

    const handleImageExport = useCallback(() => {
        if (previewChoice && previews[getPreviewKey(previewChoice)]) {
            window.open(previews[getPreviewKey(previewChoice)], '_blank');
            return;
        }

        const queryParams = new URLSearchParams(location.search);

        exportDashboardMutation.mutate({
            dashboard,
            gridWidth: undefined,
            queryFilters: `?${queryParams.toString()}`,
            selectedTabs:
                isDashboardTabsAvailable &&
                !allTabsSelected &&
                selectedTabs.length > 0
                    ? selectedTabs
                    : null,
            exportConfig: resolvedExportConfig,
            format: 'image',
        });
    }, [
        previewChoice,
        previews,
        getPreviewKey,
        exportDashboardMutation,
        location.search,
        dashboard,
        isDashboardTabsAvailable,
        allTabsSelected,
        selectedTabs,
        resolvedExportConfig,
    ]);

    const handlePdfExport = useCallback(() => {
        const queryParams = new URLSearchParams(location.search);

        exportDashboardMutation.mutate({
            dashboard,
            gridWidth: undefined,
            queryFilters: `?${queryParams.toString()}`,
            selectedTabs:
                isDashboardTabsAvailable &&
                !allTabsSelected &&
                selectedTabs.length > 0
                    ? selectedTabs
                    : null,
            exportConfig: resolvedExportConfig,
            format: 'pdf',
        });
        onClose();
    }, [
        exportDashboardMutation,
        location.search,
        dashboard,
        isDashboardTabsAvailable,
        allTabsSelected,
        selectedTabs,
        resolvedExportConfig,
        onClose,
    ]);

    const handleGsheetsExport = useCallback(() => {
        exportCsvDashboardMutation.mutate({
            dashboard,
            filters: dashboardFilters,
            dateZoomGranularity: dateZoomGranularity,
            selectedTabs:
                isDashboardTabsAvailable &&
                !allTabsSelected &&
                selectedTabs.length > 0
                    ? selectedTabs
                    : null,
            exportConfig: resolvedExportConfig,
            format: SchedulerFormat.GSHEETS,
        });
        onClose();
    }, [
        exportCsvDashboardMutation,
        dashboard,
        dashboardFilters,
        dateZoomGranularity,
        isDashboardTabsAvailable,
        allTabsSelected,
        selectedTabs,
        resolvedExportConfig,
        onClose,
    ]);

    const handlePreviewClick = useCallback(async () => {
        const queryParams = new URLSearchParams(location.search);

        const url = await exportDashboardMutation.mutateAsync({
            dashboard,
            gridWidth: previewChoice ? parseInt(previewChoice) : undefined,
            queryFilters: `?${queryParams.toString()}`,
            isPreview: true,
            selectedTabs:
                isDashboardTabsAvailable &&
                !allTabsSelected &&
                selectedTabs.length > 0
                    ? selectedTabs
                    : null,
            exportConfig: resolvedExportConfig,
        });

        if (previewChoice) {
            const key = getPreviewKey(previewChoice);
            setPreviews((prev) => ({
                ...prev,
                [key]: url,
            }));
        }
    }, [
        location.search,
        exportDashboardMutation,
        dashboard,
        previewChoice,
        isDashboardTabsAvailable,
        allTabsSelected,
        selectedTabs,
        resolvedExportConfig,
        getPreviewKey,
    ]);

    const renderActions = () => {
        if (exportType === 'csv') {
            return (
                <Button
                    onClick={handleCsvExport}
                    leftSection={<MantineIcon icon={IconCsv} />}
                >
                    Export CSV
                </Button>
            );
        }
        if (exportType === 'gsheets') {
            return (
                <Button
                    onClick={handleGsheetsExport}
                    leftSection={<MantineIcon icon={GSheetsIcon} />}
                >
                    Export Google Sheets
                </Button>
            );
        }
        if (exportType === 'pdf') {
            return (
                <Button
                    loading={exportDashboardMutation.isLoading}
                    onClick={handlePdfExport}
                    disabled={!hasTilesInSelectedTabs()}
                    leftSection={<MantineIcon icon={IconFilePdf} />}
                >
                    Export PDF
                </Button>
            );
        }

        return (
            <Button
                loading={exportDashboardMutation.isLoading}
                onClick={handleImageExport}
                disabled={!hasTilesInSelectedTabs()}
                leftSection={
                    <MantineIcon
                        icon={previewChoice ? IconScreenshot : IconFileExport}
                    />
                }
            >
                Export dashboard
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
                        data={[
                            { label: 'Image', value: 'image' },
                            { label: '.csv', value: 'csv' },
                            { label: '.pdf', value: 'pdf' },
                            {
                                label: 'Google Sheets',
                                value: 'gsheets',
                            },
                        ]}
                        w="auto"
                        radius="md"
                        value={exportType}
                        onChange={(value) =>
                            setExportType(
                                value as
                                    | 'image'
                                    | 'csv'
                                    | 'pdf'
                                    | 'gsheets',
                            )
                        }
                    />
                    {exportType === 'csv' && (
                        <Text fs="italic" fz="sm" c="dimmed">
                            All charts from all tabs will be exported as tables
                            in a ZIP file.
                        </Text>
                    )}
                    {exportType === 'pdf' && (
                        <Text fs="italic" fz="sm" c="dimmed">
                            The entire dashboard will be exported as a PDF
                            document.
                        </Text>
                    )}
                    {exportType === 'gsheets' && (
                        <Text fs="italic" fz="sm" c="dimmed">
                            All charts from all tabs will be exported as
                            separate sheets in a Google Spreadsheet.
                        </Text>
                    )}
                </Stack>

                {exportType === 'csv' || exportType === 'gsheets' ? (
                    <>
                        {!!dateZoomGranularity && (
                            <Callout
                                title="Date zoom is enabled"
                                variant="info"
                            >
                                Your export will include data for the
                                selected date zoom granularity.
                            </Callout>
                        )}
                    </>
                ) : null}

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

                <Stack gap="xs">
                    <Input.Label>Export options</Input.Label>
                    <Checkbox
                        size="sm"
                        label="Include filter summary"
                        checked={exportConfig.includeFilterSummary}
                        onChange={(e) =>
                            setExportConfig((prev) => ({
                                ...prev,
                                includeFilterSummary: e.target.checked,
                            }))
                        }
                    />
                    <Checkbox
                        size="sm"
                        label="Preserve current parameters"
                        checked={exportConfig.preserveParameters}
                        onChange={(e) =>
                            setExportConfig((prev) => ({
                                ...prev,
                                preserveParameters: e.target.checked,
                            }))
                        }
                    />
                    <Checkbox
                        size="sm"
                        label="Preserve current timezone"
                        checked={exportConfig.preserveTimezone}
                        onChange={(e) =>
                            setExportConfig((prev) => ({
                                ...prev,
                                preserveTimezone: e.target.checked,
                            }))
                        }
                    />
                    <Checkbox
                        size="sm"
                        label="Customize chart order"
                        checked={showTileOrder}
                        onChange={(e) =>
                            setShowTileOrder(e.target.checked)
                        }
                    />
                    {showTileOrder && exportableTiles.length > 0 && (
                        <Box
                            p="xs"
                            sx={{
                                border: '1px solid #dee2e6',
                                borderRadius: '4px',
                                backgroundColor: '#f8f9fa',
                                maxHeight: '200px',
                                overflowY: 'auto',
                            }}
                        >
                            <Text fz="xs" fw={600} c="dimmed" mb="xs">
                                Drag to reorder charts
                            </Text>
                            <DndContext
                                sensors={sensors}
                                collisionDetection={closestCenter}
                                onDragEnd={handleTileDragEnd}
                            >
                                <SortableContext
                                    items={tileOrder}
                                    strategy={verticalListSortingStrategy}
                                >
                                    <Stack gap={4}>
                                        {tileOrder.map((tileUuid) => {
                                            const tile = exportableTiles.find(
                                                (t) => t.uuid === tileUuid,
                                            );
                                            if (!tile) return null;
                                            const tileTitle =
                                                tile.type ===
                                                    DashboardTileTypes.SAVED_CHART
                                                    ? tile.properties.title ||
                                                      tile.properties.chartName ||
                                                      'Untitled'
                                                    : tile.properties.title ||
                                                      tile.properties.chartName ||
                                                      'Untitled';
                                            return (
                                                <SortableItem
                                                    key={tileUuid}
                                                    id={tileUuid}
                                                    title={tileTitle}
                                                />
                                            );
                                        })}
                                    </Stack>
                                </SortableContext>
                            </DndContext>
                        </Box>
                    )}
                </Stack>

                {exportType === 'image' && (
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

type SortableItemProps = {
    id: string;
    title: string;
};

const SortableItem: FC<SortableItemProps> = ({ id, title }) => {
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
        useSortable({ id });

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.5 : 1,
    };

    return (
        <Box
            ref={setNodeRef}
            style={style}
            {...attributes}
            sx={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '6px 8px',
                backgroundColor: 'white',
                border: '1px solid #dee2e6',
                borderRadius: '4px',
                cursor: 'default',
            }}
        >
            <ActionIcon
                size="sm"
                {...listeners}
                sx={{ cursor: 'grab', flexShrink: 0 }}
            >
                <MantineIcon icon={IconGripVertical} size="sm" />
            </ActionIcon>
            <Text fz="xs" lineClamp={1} style={{ flex: 1 }}>
                {title}
            </Text>
        </Box>
    );
};
