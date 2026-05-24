import {
    Box,
    Group,
    LoadingOverlay,
    Text,
} from '@mantine/core';
import { IconAlertCircle } from '@tabler/icons-react';
import { type FC } from 'react';
import { ConditionalVisibility } from '../../../components/common/ConditionalVisibility';
import MantineIcon from '../../../components/common/MantineIcon';
import { ChartDataTable } from '../../../components/DataViz/visualizations/ChartDataTable';
import { Table } from '../../../components/DataViz/visualizations/Table';
import type { UseSqlRunnerContentResult } from '../../hooks/useSqlRunnerContent';

type Props = {
    content: UseSqlRunnerContentResult;
};

export const ContentResultsSection: FC<Props> = ({ content }) => {
    const { chart, editor, results } = content;

    return (
        <Box h="100%" pos="relative" sx={{ overflow: 'auto' }}>
            <LoadingOverlay
                pos="absolute"
                loaderProps={{ size: 'xs' }}
                visible={editor.isLoadingSqlQuery}
            />
            {results.queryResults?.results && results.resultsRunner && (
                <>
                    <ConditionalVisibility isVisible={results.showSqlResultsTable}>
                        <Table
                            resultsRunner={results.resultsRunner}
                            columnsConfig={results.resultsTableConfig?.columns ?? {}}
                            flexProps={{ mah: '100%' }}
                        />
                    </ConditionalVisibility>

                    <ConditionalVisibility isVisible={results.showChartResultsTable}>
                        {chart.selectedChartType &&
                            chart.pivotedChartInfo?.data?.tableData && (
                                <>
                                    {results.hasReachedPivotColumnLimit &&
                                        results.maxColumnLimit && (
                                            <Group position="center" spacing="xs">
                                                <MantineIcon color="gray" icon={IconAlertCircle} />
                                                <Text fz="xs" fw={400} c="ldGray.7" ta="center">
                                                    This query exceeds the maximum number of columns (
                                                    {results.maxColumnLimit}). Showing the first{' '}
                                                    {results.maxColumnLimit} columns.
                                                </Text>
                                            </Group>
                                        )}
                                    <ChartDataTable
                                        columnNames={
                                            chart.pivotedChartInfo?.data.tableData?.columns
                                        }
                                        rows={
                                            chart.pivotedChartInfo?.data.tableData?.rows ??
                                            []
                                        }
                                        flexProps={{ mah: '100%' }}
                                        onTHClick={results.handleTableHeaderClick}
                                        thSortConfig={results.sortConfig}
                                    />
                                </>
                            )}
                    </ConditionalVisibility>
                </>
            )}
        </Box>
    );
};
