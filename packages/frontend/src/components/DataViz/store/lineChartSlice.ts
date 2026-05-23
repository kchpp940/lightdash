import { ChartKind } from '@lightdash/common';
import { createSlice } from '@reduxjs/toolkit';
import {
    createCartesianChartExtraReducers,
    createCartesianChartInitialState,
    cartesianChartConfigSlice,
} from './cartesianChartBaseSlice';

export const lineChartConfigSlice = createSlice({
    name: 'lineChartConfig',
    initialState: createCartesianChartInitialState(ChartKind.LINE),
    reducers: {
        ...cartesianChartConfigSlice.caseReducers,
    },
    extraReducers: createCartesianChartExtraReducers(ChartKind.LINE),
});
