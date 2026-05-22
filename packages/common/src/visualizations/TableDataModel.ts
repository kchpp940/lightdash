import { type AnyType } from '../types/any';
import { type RawResultRow } from '../types/results';
import { type ChartKind } from '../types/savedCharts';
import { type SqlRunnerQuery, type SqlRunnerSortBy } from '../types/sqlRunner';
import {
    type PivotChartData,
    type VizTableConfig,
    type VizTableDisplay,
    type VizTableHeaderSortConfig,
} from './types';
import type { IResultsRunner } from './types/IResultsRunner';

export class TableDataModel {
    private readonly resultsRunner: IResultsRunner;

    private readonly columnsConfig: VizTableConfig['columns'];

    constructor(args: {
        resultsRunner: IResultsRunner;
        columnsConfig?: VizTableConfig['columns'] | undefined;
    }) {
        this.resultsRunner = args.resultsRunner;
        this.columnsConfig =
            args.columnsConfig ?? this.getResultOptions().defaultColumnConfig;
    }

    private getColumns() {
        return this.resultsRunner.getColumnNames();
    }

    public getVisibleColumns() {
        const columns = this.getColumns().filter((column) =>
            this.columnsConfig ? this.columnsConfig[column]?.visible : true,
        );

        if (
            this.columnsConfig &&
            columns.some(
                (col) => this.columnsConfig[col]?.order !== undefined,
            )
        ) {
            return [...columns].sort((a, b) => {
                const orderA = this.columnsConfig[a]?.order ?? Number.MAX_SAFE_INTEGER;
                const orderB = this.columnsConfig[b]?.order ?? Number.MAX_SAFE_INTEGER;
                return orderA - orderB;
            });
        }

        return columns;
    }

    public getRows() {
        return this.resultsRunner.getRows();
    }

    public getRowsCount(): number {
        return this.getRows().length;
    }

    public getColumnsCount(): number {
        return this.getColumns().length;
    }

    static getTableHeaderSortConfig(
        columnNames: string[],
        query: SqlRunnerQuery,
    ): VizTableHeaderSortConfig {
        return columnNames.reduce<VizTableHeaderSortConfig>((acc, col) => {
            const sortBy = query.sortBy.find(
                (sort: SqlRunnerSortBy) => sort.name === col,
            );

            return {
                ...acc,
                [col]: {
                    direction: sortBy?.direction,
                },
            };
        }, {});
    }

    public getResultOptions() {
        const columns = this.getColumns().reduce<VizTableConfig['columns']>(
            (acc, key) => {
                const existingConfig = this.columnsConfig?.[key];
                return {
                    ...acc,
                    [key]: {
                        visible: existingConfig?.visible ?? true,
                        reference: key,
                        label: existingConfig?.label ?? key,
                        frozen: existingConfig?.frozen ?? false,
                        order: existingConfig?.order,
                        aggregation: existingConfig?.aggregation,
                        displayStyle: existingConfig?.displayStyle,
                        format: existingConfig?.format,
                        dateFormat: existingConfig?.dateFormat,
                        barConfig: existingConfig?.barConfig,
                    },
                };
            },
            {},
        );

        return { defaultColumnConfig: columns };
    }

    public getConfig() {
        return this.columnsConfig;
    }

    static getColumnsAccessorFn(column: string) {
        return (row: RawResultRow) => row[column];
    }

    mergeConfig(chartKind: ChartKind.TABLE): VizTableConfig {
        const resultColumns = this.getResultOptions().defaultColumnConfig;
        const existingColumns = this.columnsConfig;

        const mergedColumns = Object.keys(resultColumns).reduce<
            VizTableConfig['columns']
        >((acc, key) => {
            const existing = existingColumns?.[key];
            if (existing) {
                acc[key] = {
                    ...resultColumns[key],
                    ...existing,
                    visible: existing.visible,
                    label: existing.label,
                    frozen: existing.frozen,
                    order: existing.order,
                    aggregation: existing.aggregation,
                    displayStyle: existing.displayStyle,
                    format: existing.format,
                    dateFormat: existing.dateFormat,
                    barConfig: existing.barConfig,
                };
            } else {
                acc[key] = resultColumns[key];
            }
            return acc;
        }, {});

        if (existingColumns) {
            Object.keys(existingColumns).forEach((key) => {
                if (!(key in mergedColumns)) {
                    mergedColumns[key] = existingColumns[key];
                }
            });
        }

        return {
            type: chartKind,
            display: {},
            metadata: {
                version: 1,
            },
            columns: mergedColumns,
        };
    }

    // eslint-disable-next-line class-methods-use-this
    async getPivotedChartData(): Promise<PivotChartData> {
        // Not implemented in table yet
        return {
            queryUuid: undefined,
            columns: [],
            fileUrl: '',
            indexColumn: undefined,
            results: [],
            valuesColumns: [],
            columnCount: undefined,
        };
    }

    // eslint-disable-next-line class-methods-use-this
    getDataDownloadUrl(): string | undefined {
        // Not implemented in table yet
        return '';
    }

    getPivotedTableData():
        | {
              columns: string[];
              rows: RawResultRow[];
          }
        | undefined {
        return {
            columns: this.getColumns(),
            rows: this.getRows(),
        };
    }

    // eslint-disable-next-line class-methods-use-this
    getSpec(_display?: VizTableDisplay): {
        spec: Record<string, AnyType>;
        tableData: { columns: string[]; rows: RawResultRow[] } | undefined;
    } {
        return {
            spec: {
                columns: this.columnsConfig,
                visibleColumns: this.getVisibleColumns(),
            },
            tableData: undefined,
        };
    }
}
