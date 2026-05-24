import { isVizTableConfig } from '@lightdash/common';
import {
    Box,
    Paper,
    Transition,
} from '@mantine/core';
import { useElementSize } from '@mantine/hooks';
import { type FC } from 'react';
import { ConditionalVisibility } from '../../../components/common/ConditionalVisibility';
import { ChartView } from '../../../components/DataViz/visualizations/ChartView';
import { Table } from '../../../components/DataViz/visualizations/Table';
import { EditorTabs } from '../../store/sqlRunnerSlice';
import type { UseSqlRunnerContentResult } from '../../hooks/useSqlRunnerContent';
import { SqlEditor } from '../SqlEditor';

type Props = {
    content: UseSqlRunnerContentResult;
};

export const ContentInputSection: FC<Props> = ({ content }) => {
    const {
        ref: inputSectionRef,
        width: inputSectionWidth,
        height: inputSectionHeight,
    } = useElementSize();

    const { editor, chart, results } = content;

    return (
        <Paper
            ref={inputSectionRef}
            shadow="none"
            radius={0}
            style={{ flex: 1 }}
            sx={(theme) => ({
                borderWidth: '0 0 0 1px',
                borderStyle: 'solid',
                borderColor: theme.colors.ldGray[3],
                overflow: 'auto',
                backgroundColor:
                    theme.colorScheme === 'dark' ? theme.colors.dark[6] : 'white',
            })}
        >
            <Box
                style={{ flex: 1 }}
                pt={editor.activeEditorTab === EditorTabs.SQL ? 'md' : 0}
                sx={{
                    position: 'absolute',
                    overflowY: isVizTableConfig(chart.currentVizConfig)
                        ? 'auto'
                        : 'hidden',
                    height: inputSectionHeight,
                    width: inputSectionWidth,
                }}
            >
                <ConditionalVisibility
                    isVisible={editor.activeEditorTab === EditorTabs.SQL}
                >
                    <SqlEditor
                        resetHighlightError={editor.handleResetHighlightError}
                        onSubmit={(submittedSQL) =>
                            editor.handleRunQuery(submittedSQL ?? '')
                        }
                        highlightText={
                            editor.editorHighlightError
                                ? {
                                      start: editor.editorHighlightError,
                                      end: undefined,
                                  }
                                : undefined
                        }
                    />
                </ConditionalVisibility>

                <ConditionalVisibility
                    isVisible={editor.activeEditorTab === EditorTabs.VISUALIZATION}
                >
                    {results.queryResults?.results && chart.currentVizConfig && (
                        <>
                            <Transition
                                keepMounted
                                mounted={!chart.showTable}
                                transition="fade"
                                duration={400}
                                timingFunction="ease"
                            >
                                {(styles) => (
                                    <Box px="sm" pb="sm" style={styles}>
                                        {chart.activeConfigs.chartConfigs.map(
                                            (c) => (
                                                <ConditionalVisibility
                                                    key={c.type}
                                                    isVisible={
                                                        chart.selectedChartType ===
                                                        c.type
                                                    }
                                                >
                                                    <ChartView
                                                        config={c}
                                                        spec={chart.pivotedChartInfo?.data?.getChartSpec(
                                                            chart.chartColors,
                                                        )}
                                                        isLoading={
                                                            !!chart.pivotedChartInfo
                                                                ?.loading
                                                        }
                                                        error={
                                                            chart.pivotedChartInfo
                                                                ?.error
                                                        }
                                                        style={{
                                                            height: inputSectionHeight,
                                                            flex: inputSectionWidth,
                                                        }}
                                                        onChartReady={(
                                                            instance,
                                                        ) => {
                                                            if (
                                                                c.type ===
                                                                chart.selectedChartType
                                                            ) {
                                                                chart.setActiveEchartsInstance(
                                                                    instance,
                                                                );
                                                            }
                                                        }}
                                                    />
                                                </ConditionalVisibility>
                                            ),
                                        )}
                                    </Box>
                                )}
                            </Transition>

                            <Transition
                                keepMounted
                                mounted={chart.showTable}
                                transition="fade"
                                duration={300}
                                timingFunction="ease"
                            >
                                {(styles) => (
                                    <Box
                                        style={{
                                            flex: 1,
                                            height: inputSectionHeight,
                                            ...styles,
                                        }}
                                    >
                                        <ConditionalVisibility
                                            isVisible={chart.showTable}
                                        >
                                            <Table
                                                resultsRunner={
                                                    results.resultsRunner
                                                }
                                                columnsConfig={
                                                    chart.activeConfigs
                                                        .tableConfig
                                                        ?.columns ?? {}
                                                }
                                                flexProps={{
                                                    mah: '100%',
                                                }}
                                            />
                                        </ConditionalVisibility>
                                    </Box>
                                )}
                            </Transition>
                        </>
                    )}
                </ConditionalVisibility>
            </Box>
        </Paper>
    );
};
