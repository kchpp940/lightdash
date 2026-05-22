import {
    ChartKind,
    isVizTableConfig,
    type SqlRunnerResultTemplateColumnConfig,
    type VizTableConfig,
    type VizTableDisplay,
    type VizTableOptions,
} from '@lightdash/common';
import type { PayloadAction } from '@reduxjs/toolkit';
import { createSlice } from '@reduxjs/toolkit';
import isEqual from 'lodash/isEqual';
import {
    resetChartState,
    setChartConfig,
    setChartOptionsAndConfig,
} from './actions/commonChartActions';

export type TableVizState = {
    metadata: {
        version: number;
    };
    columns: VizTableConfig['columns'] | undefined;
    display: VizTableDisplay;
    options: VizTableOptions;
};

const initialState: TableVizState = {
    metadata: {
        version: 1,
    },
    columns: undefined,
    display: {},
    options: { defaultColumnConfig: undefined },
};

export const tableVisSlice = createSlice({
    name: 'tableVisConfig',
    initialState,
    reducers: {
        updateFieldLabel: (
            { columns },
            action: PayloadAction<Record<'reference' | 'label', string>>,
        ) => {
            const { reference, label } = action.payload;
            if (columns && columns[reference]) {
                columns[reference].label = label;
            }
        },
        updateColumnVisibility: (
            { columns },
            action: PayloadAction<{
                reference: string;
                visible: boolean;
            }>,
        ) => {
            const { reference, visible } = action.payload;
            if (columns && columns[reference]) {
                columns[reference].visible = visible;
            }
        },
        applyResultTemplateColumns: (
            state,
            action: PayloadAction<{
                columns: SqlRunnerResultTemplateColumnConfig[];
            }>,
        ) => {
            if (!state.columns) return;
            const { columns } = action.payload;

            const nextColumns: VizTableConfig['columns'] = {};
            const sortedColumns = [...columns].sort((a, b) => {
                const orderA = a.order ?? Number.MAX_SAFE_INTEGER;
                const orderB = b.order ?? Number.MAX_SAFE_INTEGER;
                return orderA - orderB;
            });

            let nextOrder = 0;
            sortedColumns.forEach((templateCol) => {
                const existing = state.columns?.[templateCol.reference];
                if (!existing) return;
                nextColumns[templateCol.reference] = {
                    ...existing,
                    reference: templateCol.reference,
                    label: templateCol.label,
                    visible: templateCol.visible,
                    ...(templateCol.frozen !== undefined
                        ? { frozen: templateCol.frozen }
                        : {}),
                    ...(templateCol.aggregation !== undefined
                        ? { aggregation: templateCol.aggregation }
                        : {}),
                    ...(templateCol.displayStyle !== undefined
                        ? { displayStyle: templateCol.displayStyle }
                        : {}),
                    ...(templateCol.barConfig !== undefined
                        ? { barConfig: templateCol.barConfig }
                        : {}),
                    ...(templateCol.formatOptions !== undefined
                        ? { formatOptions: templateCol.formatOptions }
                        : {}),
                    order: nextOrder++,
                };
            });

            Object.entries(state.columns).forEach(([ref, col]) => {
                if (!nextColumns[ref]) {
                    nextColumns[ref] = {
                        ...col,
                        order: nextOrder++,
                    };
                }
            });

            state.columns = nextColumns;
        },
    },
    extraReducers: (builder) => {
        builder.addCase(setChartOptionsAndConfig, (state, action) => {
            if (action.payload.type !== ChartKind.TABLE) {
                return;
            }

            state.options = action.payload.options;

            const newConfigHasColumns =
                Object.entries(action.payload.config.columns).length > 0;

            if (
                (!state.columns ||
                    !isEqual(state.columns, action.payload.config.columns)) &&
                newConfigHasColumns
            ) {
                state.columns = action.payload.config.columns;
            }
        });
        builder.addCase(setChartConfig, (state, action) => {
            if (isVizTableConfig(action.payload)) {
                state.columns = action.payload.columns;
            }
        });
        builder.addCase(resetChartState, () => initialState);
    },
});

export const {
    updateFieldLabel,
    updateColumnVisibility,
    applyResultTemplateColumns,
} = tableVisSlice.actions;
