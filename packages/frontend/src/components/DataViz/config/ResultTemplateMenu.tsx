import {
    ActionIcon,
    Button,
    Group,
    Loader,
    Menu,
    Modal,
    Stack,
    Text,
    Textarea,
    TextInput,
} from '@mantine/core';
import {
    IconLayoutTemplate,
    IconPlus,
    IconTrash,
} from '@tabler/icons-react';
import {
    type FC,
    useCallback,
    useMemo,
    useState,
} from 'react';
import {
    type SqlRunnerResultTemplate,
    type SqlRunnerResultTemplateColumnConfig,
    type VizTableConfig,
} from '@lightdash/common';
import MantineIcon from '../../common/MantineIcon';
import useToaster from '../../../hooks/toaster/useToaster';
import { applyResultTemplateColumns } from '../store/tableVisSlice';
import {
    useAppDispatch as useVizDispatch,
    useAppSelector as useVizSelector,
} from '../../../features/sqlRunner/store/hooks';
import {
    useCreateSqlRunnerResultTemplateMutation,
    useDeleteSqlRunnerResultTemplateMutation,
    useSqlRunnerResultTemplates,
} from '../../../features/sqlRunner/hooks/useSqlRunnerResultTemplates';

const extractColumnsFromConfig = (
    columnsConfig: VizTableConfig['columns'] | undefined,
): SqlRunnerResultTemplateColumnConfig[] => {
    if (!columnsConfig) return [];
    return Object.entries(columnsConfig)
        .sort(([, a], [, b]) => (a.order ?? 0) - (b.order ?? 0))
        .map(([reference, col]) => ({
            reference,
            label: col.label ?? reference,
            visible: col.visible,
            frozen: col.frozen,
            order: col.order,
            aggregation: col.aggregation,
            displayStyle: col.displayStyle,
            barConfig: col.barConfig,
            formatOptions: col.formatOptions,
        }));
};

const SaveTemplateModal: FC<{
    projectUuid: string;
    columnsConfig: VizTableConfig['columns'] | undefined;
    onClose: () => void;
}> = ({ projectUuid, columnsConfig, onClose }) => {
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const { showToastSuccess, showToastError } = useToaster();
    const createMutation = useCreateSqlRunnerResultTemplateMutation(
        projectUuid,
        {
            onSuccess: () => {
                showToastSuccess({
                    title: 'Template saved',
                });
                onClose();
            },
        },
    );

    const handleSubmit = () => {
        if (!name.trim()) {
            showToastError({
                title: 'Please enter a template name',
            });
            return;
        }
        createMutation.mutate({
            name: name.trim(),
            description: description.trim() || null,
            columns: extractColumnsFromConfig(columnsConfig),
        });
    };

    return (
        <Modal
            opened
            title="Save result template"
            onClose={onClose}
            centered
            zIndex={3000}
            size="md"
        >
            <Stack spacing="md">
                <TextInput
                    label="Template name"
                    placeholder="e.g. Daily revenue report"
                    required
                    value={name}
                    onChange={(e) => setName(e.currentTarget.value)}
                />
                <Textarea
                    label="Description"
                    placeholder="Optional"
                    minRows={2}
                    value={description}
                    onChange={(e) => setDescription(e.currentTarget.value)}
                />
                <Group position="right">
                    <Button
                        onClick={handleSubmit}
                        loading={createMutation.isLoading}
                        disabled={!name.trim()}
                    >
                        Save template
                    </Button>
                </Group>
            </Stack>
        </Modal>
    );
};

export const ResultTemplateMenu: FC<{
    projectUuid: string;
}> = ({ projectUuid }) => {
    const dispatch = useVizDispatch();
    const { showToastError, showToastSuccess } = useToaster();
    const [isSaveOpen, setIsSaveOpen] = useState(false);

    const columnsConfig = useVizSelector(
        (state) => state.tableVisConfig.columns,
    );

    const { data: templates, isLoading } =
        useSqlRunnerResultTemplates(projectUuid);

    const deleteMutation =
        useDeleteSqlRunnerResultTemplateMutation(projectUuid);

    const sortedTemplates = useMemo(() => {
        if (!templates) return [];
        return [...templates].sort(
            (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
        );
    }, [templates]);

    const handleApplyTemplate = useCallback(
        (template: SqlRunnerResultTemplate) => {
            if (!columnsConfig) return;
            dispatch(
                applyResultTemplateColumns({
                    columns: template.columns,
                }),
            );
            showToastSuccess({
                title: `Template "${template.name}" applied`,
            });
        },
        [columnsConfig, dispatch, showToastSuccess],
    );

    const handleDelete = useCallback(
        (template: SqlRunnerResultTemplate) => {
            deleteMutation.mutateAsync(template.uuid).then(
                () => {
                    showToastSuccess({
                        title: `Template "${template.name}" deleted`,
                    });
                },
                (err) => {
                    showToastError({
                        title: 'Failed to delete template',
                        err,
                    });
                },
            );
        },
        [deleteMutation, showToastError, showToastSuccess],
    );

    return (
        <>
            <Menu
                position="bottom-end"
                withArrow
                shadow="md"
                width={260}
                withinPortal
            >
                <Menu.Target>
                    <Button
                        leftIcon={<MantineIcon icon={IconLayoutTemplate} />}
                        variant="subtle"
                        size="xs"
                        radius="md"
                        sx={{ height: 24 }}
                    >
                        Templates
                    </Button>
                </Menu.Target>
                <Menu.Dropdown>
                    <Menu.Label>Templates</Menu.Label>
                    <Menu.Item
                        icon={<MantineIcon icon={IconPlus} />}
                        onClick={() => setIsSaveOpen(true)}
                        disabled={!columnsConfig}
                    >
                        Save current as template…
                    </Menu.Item>
                    <Menu.Divider />
                    {isLoading && (
                        <Menu.Item disabled>
                            <Group>
                                <Loader size="xs" />
                                <span>Loading templates…</span>
                            </Group>
                        </Menu.Item>
                    )}
                    {!isLoading && sortedTemplates.length === 0 && (
                        <Menu.Item disabled>
                            <Text color="gray.6" size="sm">
                                No saved templates
                            </Text>
                        </Menu.Item>
                    )}
                    {!isLoading &&
                        sortedTemplates.map((template) => (
                            <Menu.Item
                                key={template.uuid}
                                closeMenuOnClick={false}
                                sx={{ p: 0 }}
                            >
                                <Group
                                    position="apart"
                                    noWrap
                                    px="xs"
                                    py="xs"
                                    sx={{ width: '100%' }}
                                >
                                    <Group
                                        noWrap
                                        sx={{
                                            flex: 1,
                                            minWidth: 0,
                                            cursor: 'pointer',
                                        }}
                                        onClick={() =>
                                            handleApplyTemplate(template)
                                        }
                                    >
                                        <Text
                                            lineClamp={1}
                                            sx={{ flex: 1, minWidth: 0 }}
                                        >
                                            {template.name}
                                        </Text>
                                        {template.description && (
                                            <Text
                                                size="xs"
                                                color="gray.6"
                                                lineClamp={1}
                                            >
                                                {template.description}
                                            </Text>
                                        )}
                                    </Group>
                                    <ActionIcon
                                        size="xs"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            handleDelete(template);
                                        }}
                                        title="Delete template"
                                    >
                                        <MantineIcon icon={IconTrash} size={12} />
                                    </ActionIcon>
                                </Group>
                            </Menu.Item>
                        ))}
                </Menu.Dropdown>
            </Menu>
            {isSaveOpen && (
                <SaveTemplateModal
                    projectUuid={projectUuid}
                    columnsConfig={columnsConfig}
                    onClose={() => setIsSaveOpen(false)}
                />
            )}
        </>
    );
};
