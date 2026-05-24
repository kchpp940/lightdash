import {
    Box,
    Stack,
    Text,
    Tooltip,
} from '@mantine/core';
import { IconGripHorizontal } from '@tabler/icons-react';
import { useRef, useState, type FC } from 'react';
import {
    Panel,
    PanelGroup,
    PanelResizeHandle,
    type ImperativePanelHandle,
} from 'react-resizable-panels';
import MantineIcon from '../../../components/common/MantineIcon';
import { useSqlRunnerContent } from '../../hooks/useSqlRunnerContent';
import { ContentHeader } from './ContentPanel/ContentHeader';
import { ContentInputSection } from './ContentPanel/ContentInputSection';
import { ContentResultsSection } from './ContentPanel/ContentResultsSection';

export const ContentPanel: FC = () => {
    const content = useSqlRunnerContent();

    const [panelSizes, setPanelSizes] = useState<number[]>([100, 0]);
    const resultsPanelRef = useRef<ImperativePanelHandle>(null);

    return (
        <Stack spacing="none" style={{ flex: 1, overflow: 'hidden' }}>
            <Tooltip.Group>
                <ContentHeader content={content} />

                <PanelGroup
                    direction="vertical"
                    onLayout={(sizes) => setPanelSizes(sizes)}
                >
                    <Panel
                        id="sql-runner-panel-sql-or-charts"
                        order={1}
                        minSize={30}
                        style={{ display: 'flex', flexDirection: 'column' }}
                    >
                        <ContentInputSection content={content} />
                    </Panel>

                    <Box
                        hidden={content.results.hideResultsPanel}
                        component={PanelResizeHandle}
                        h={15}
                        sx={(theme) => ({
                            transition: 'background-color 0.2s ease-in-out',
                            cursor: 'row-resize',
                            display: content.results.hideResultsPanel
                                ? 'none'
                                : 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            '&:hover': {
                                backgroundColor: theme.colors.ldGray[2],
                            },
                            '&[data-resize-handle-state="drag"]': {
                                backgroundColor: theme.colors.ldGray[3],
                            },
                            borderLeft: `1px solid ${theme.colors.ldGray[3]}`,
                            gap: 5,
                        })}
                    >
                        <MantineIcon
                            color="gray"
                            icon={IconGripHorizontal}
                            size={12}
                        />

                        {content.results.showLimitText && (
                            <>
                                <Text fz="xs" fw={400} c="ldGray.7">
                                    Showing first{' '}
                                    {content.results.defaultQueryLimit} rows
                                </Text>
                                <MantineIcon
                                    color="gray"
                                    icon={IconGripHorizontal}
                                    size={12}
                                />
                            </>
                        )}
                    </Box>

                    <Panel
                        id="sql-runner-panel-results"
                        order={2}
                        defaultSize={panelSizes[1]}
                        maxSize={500}
                        ref={resultsPanelRef}
                        style={{
                            display: content.results.hideResultsPanel
                                ? 'none'
                                : 'flex',
                            flexDirection: 'column',
                        }}
                        className="sentry-block ph-no-capture"
                    >
                        <ContentResultsSection content={content} />
                    </Panel>
                </PanelGroup>
            </Tooltip.Group>
        </Stack>
    );
};
