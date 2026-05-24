import { isVizTableConfig } from '@lightdash/common';
import {
    ActionIcon,
    Group,
    Indicator,
    Paper,
    SegmentedControl,
    Text,
    Tooltip,
} from '@mantine/core';
import {
    IconChartHistogram,
    IconCode,
} from '@tabler/icons-react';
import { type FC } from 'react';
import MantineIcon from '../../../components/common/MantineIcon';
import RunSqlQueryButton from '../../../components/SqlRunner/RunSqlQueryButton';
import { Parameters } from '../../parameters';
import { EditorTabs } from '../../store/sqlRunnerSlice';
import type { UseSqlRunnerContentResult } from '../../hooks/useSqlRunnerContent';
import { ChartDownload } from '../Download/ChartDownload';
import ResultsDownloadButton from '../Download/ResultsDownloadButton';
import { SqlEditorPreferencesPopover } from '../SqlEditorPreferencesPopover';
import { SqlQueryHistory } from '../SqlQueryHistory';

type Props = {
    content: UseSqlRunnerContentResult;
};

export const ContentHeader: FC<Props> = ({ content }) => {
    const { editor, chart, parameters, results, project } = content;

    return (
        <Paper
            shadow="none"
            radius={0}
            px="md"
            py={6}
            sx={(theme) => ({
                borderWidth: '0 0 1px 1px',
                borderStyle: 'solid',
                borderColor: theme.colors.ldGray[3],
            })}
        >
            <Group position="apart">
                <Group position="apart">
                    <Indicator
                        color="red.6"
                        offset={10}
                        disabled={
                            !editor.hasErrors ||
                            editor.mode === 'virtualView'
                        }
                    >
                        <SegmentedControl
                            display={
                                editor.mode === 'virtualView'
                                    ? 'none'
                                    : undefined
                            }
                            size="sm"
                            radius="md"
                            data={[
                                {
                                    value: EditorTabs.SQL,
                                    label: (
                                        <Tooltip
                                            disabled={!editor.hasUnrunChanges}
                                            variant="xs"
                                            withinPortal
                                            label="You haven't run this query yet."
                                        >
                                            <Group spacing={4} noWrap>
                                                <SqlEditorPreferencesPopover />
                                                <Text>SQL</Text>
                                            </Group>
                                        </Tooltip>
                                    ),
                                },
                                {
                                    value: EditorTabs.VISUALIZATION,
                                    label: (
                                        <Tooltip
                                            disabled={
                                                !!results.queryResults?.results
                                            }
                                            variant="xs"
                                            withinPortal
                                            label="Run a query to see the chart"
                                        >
                                            <Group spacing={4} noWrap>
                                                <MantineIcon
                                                    color="ldGray.6"
                                                    icon={IconChartHistogram}
                                                />
                                                <Text>Chart</Text>
                                            </Group>
                                        </Tooltip>
                                    ),
                                },
                            ]}
                            value={editor.activeEditorTab}
                            onChange={editor.handleEditorTabChange}
                        />
                    </Indicator>
                </Group>
                <Group spacing="xs">
                    <Parameters
                        isEditMode={false}
                        parameters={parameters.projectParameters}
                        parameterValues={parameters.parameterValues}
                        onParameterChange={parameters.handleParameterChange}
                        onClearAll={parameters.clearAllParameters}
                        isLoading={parameters.isProjectParametersLoading}
                        isError={parameters.isProjectParametersError}
                    />
                    {editor.activeEditorTab === EditorTabs.SQL && (
                        <SqlQueryHistory />
                    )}
                    <RunSqlQueryButton
                        isLoading={editor.isLoadingSqlQuery}
                        disabled={!editor.sql}
                        onSubmit={() => editor.handleRunQuery(editor.sql)}
                        {...(editor.canSetSqlLimit
                            ? {
                                  onLimitChange: editor.handleSqlLimitChange,
                                  limit: editor.limit,
                              }
                            : {})}
                    />
                    {editor.activeEditorTab === EditorTabs.SQL && (
                        <Tooltip
                            variant="xs"
                            label="Format SQL"
                            withArrow
                            position="bottom"
                        >
                            <ActionIcon
                                onClick={editor.handleFormatSql}
                                disabled={!editor.sql}
                                variant="default"
                            >
                                <MantineIcon icon={IconCode} />
                            </ActionIcon>
                        </Tooltip>
                    )}
                    {editor.activeEditorTab ===
                        EditorTabs.VISUALIZATION &&
                    !isVizTableConfig(chart.currentVizConfig) &&
                    chart.selectedChartType ? (
                        <ChartDownload
                            chartName={chart.savedSqlChart?.name}
                            echartsInstance={chart.activeEchartsInstance!}
                            projectUuid={project.projectUuid}
                            disabled={editor.isLoadingSqlQuery}
                            hideLimitSelection={true}
                            totalResults={
                                results.resultsRunner.getRows().length
                            }
                            columnOrder={
                                chart.pivotedChartInfo?.data?.columns?.map(
                                    (c) => c.reference,
                                ) ?? []
                            }
                            getDownloadQueryUuid={
                                chart.getDownloadPivotQueryUuid
                            }
                        />
                    ) : (
                        editor.mode === 'default' && (
                            <ResultsDownloadButton
                                projectUuid={project.projectUuid}
                                disabled={editor.isLoadingSqlQuery}
                                chartName={chart.savedSqlChart?.name}
                                vizTableConfig={
                                    isVizTableConfig(chart.currentVizConfig)
                                        ? chart.currentVizConfig
                                        : undefined
                                }
                                totalResults={
                                    results.resultsRunner.getRows().length
                                }
                                columnOrder={
                                    results.resultsRunner.getColumnNames()
                                }
                                getDownloadQueryUuid={
                                    results.getDownloadQueryUuid
                                }
                            />
                        )
                    )}
                </Group>
            </Group>
        </Paper>
    );
};
