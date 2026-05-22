import {
    Box,
    Menu,
    Text,
    Tooltip,
    ActionIcon,
    Modal,
    TextInput,
    Button,
    Stack,
    Divider,
    ScrollArea,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import {
    IconPlus,
    IconTrash,
    IconLayoutList,
    IconCheck,
} from '@tabler/icons-react';
import { useMemo, useState } from 'react';
import {
    DashboardFilterPreset,
} from '@lightdash/common';
import {
    useCreateDashboardFilterPresetMutation,
    useDashboardFilterPresets,
    useDeleteDashboardFilterPresetMutation,
} from '../../../../hooks/dashboard/useDashboard';
import useDashboardContext from '../../../../providers/Dashboard/useDashboardContext';
import { useParams } from 'react-router';

type Props = {
    onSelectPreset: (preset: DashboardFilterPreset) => void;
};

const DashboardFilterPresets = ({ onSelectPreset }: Props) => {
    const { projectUuid } = useParams<{ projectUuid: string }>();
    const dashboard = useDashboardContext((c) => c.dashboard);
    const activePresetUuid = useDashboardContext((c) => c.activePresetUuid);
    const setActivePresetUuid = useDashboardContext((c) => c.setActivePresetUuid);
    const dashboardFilters = useDashboardContext((c) => c.dashboardFilters);
    const dashboardTemporaryFilters = useDashboardContext((c) => c.dashboardTemporaryFilters);
    const dashboardParameters = useDashboardContext((c) => c.dashboardParameters);
    const dateZoomGranularity = useDashboardContext((c) => c.dateZoomGranularity);

    const [opened, { open, close }] = useDisclosure(false);
    const [presetName, setPresetName] = useState('');
    const [presetDescription, setPresetDescription] = useState('');

    const { data: presets, isLoading: isLoadingPresets } =
        useDashboardFilterPresets(projectUuid, dashboard?.uuid);

    const createPresetMutation = useCreateDashboardFilterPresetMutation(
        projectUuid,
        dashboard?.uuid,
    );
    const deletePresetMutation = useDeleteDashboardFilterPresetMutation(
        projectUuid,
        dashboard?.uuid,
    );

    const handleCreatePreset = () => {
        if (!dashboard?.uuid || !presetName.trim()) return;

        createPresetMutation.mutate({
            dashboardUuid: dashboard.uuid,
            name: presetName.trim(),
            description: presetDescription.trim() || undefined,
            filters: dashboardFilters,
            temporaryFilters: dashboardTemporaryFilters,
            parameters: dashboardParameters,
            dateZoomGranularity: dateZoomGranularity,
        });

        setPresetName('');
        setPresetDescription('');
        close();
    };

    const handleDeletePreset = (presetUuid: string) => {
        if (presetUuid === activePresetUuid) {
            setActivePresetUuid(undefined);
        }
        deletePresetMutation.mutate(presetUuid);
    };

    const handleSelectPreset = (preset: DashboardFilterPreset) => {
        setActivePresetUuid(preset.uuid);
        onSelectPreset(preset);
    };

    const currentPresetLabel = useMemo(() => {
        if (!presets || presets.length === 0) return 'No presets';
        const activePreset = presets.find((p) => p.uuid === activePresetUuid);
        if (activePreset) return activePreset.name;
        return `${presets.length} preset${presets.length > 1 ? 's' : ''}`;
    }, [presets, activePresetUuid]);

    return (
        <>
            <Menu shadow="md" width={280} position="bottom-start">
                <Menu.Target>
                    <Tooltip label="Filter presets">
                        <Button
                            variant="subtle"
                            size="xs"
                            leftIcon={<IconLayoutList size={16} />}
                            loading={isLoadingPresets}
                            compact
                        >
                            {currentPresetLabel}
                        </Button>
                    </Tooltip>
                </Menu.Target>

                <Menu.Dropdown>
                    <Menu.Label>Filter Presets</Menu.Label>

                    <Menu.Item
                        icon={<IconPlus size={16} />}
                        onClick={open}
                        disabled={!dashboard?.uuid}
                    >
                        Save current as preset...
                    </Menu.Item>

                    <Divider />

                    {presets && presets.length > 0 ? (
                        <ScrollArea.Autosize maxHeight={300} type="hover">
                            {presets.map((preset) => (
                                <Menu.Item
                                    key={preset.uuid}
                                    onClick={() => handleSelectPreset(preset)}
                                    rightSection={
                                        <ActionIcon
                                            size="xs"
                                            variant="subtle"
                                            color="red"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                handleDeletePreset(preset.uuid);
                                            }}
                                            disabled={
                                                deletePresetMutation.isLoading
                                            }
                                        >
                                            <IconTrash size={14} />
                                        </ActionIcon>
                                    }
                                    icon={
                                        preset.uuid === activePresetUuid ? (
                                            <IconCheck size={16} />
                                        ) : null
                                    }
                                >
                                    <Box>
                                        <Text size="sm" fw={500}>
                                            {preset.name}
                                        </Text>
                                        {preset.description && (
                                            <Text
                                                size="xs"
                                                c="dimmed"
                                                lineClamp={1}
                                            >
                                                {preset.description}
                                            </Text>
                                        )}
                                    </Box>
                                </Menu.Item>
                            ))}
                        </ScrollArea.Autosize>
                    ) : (
                        <Menu.Item disabled>No presets saved yet</Menu.Item>
                    )}
                </Menu.Dropdown>
            </Menu>

            <Modal
                opened={opened}
                onClose={close}
                title="Save Filter Preset"
                size="sm"
            >
                <Stack>
                    <TextInput
                        label="Preset name"
                        placeholder="e.g. Last 7 days, Sales Region"
                        value={presetName}
                        onChange={(e) => setPresetName(e.target.value)}
                        required
                        autoFocus
                    />
                    <TextInput
                        label="Description (optional)"
                        placeholder="Brief description of this preset"
                        value={presetDescription}
                        onChange={(e) => setPresetDescription(e.target.value)}
                    />
                    <Button
                        onClick={handleCreatePreset}
                        disabled={!presetName.trim()}
                        loading={createPresetMutation.isLoading}
                    >
                        Save Preset
                    </Button>
                </Stack>
            </Modal>
        </>
    );
};

export default DashboardFilterPresets;