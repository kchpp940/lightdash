import { ChartKind } from '@lightdash/common';
import { createSlice } from '@reduxjs/toolkit';
import {
    createCartesianChartExtraReducers,
    createCartesianChartInitialState,
    cartesianChartConfigSlice,
} from './cartesianChartBaseSlice';

export const barChartConfigSlice = createSlice({
    name: 'barChartConfig',
    initialState: createCartesianChartInitialState(ChartKind.VERTICAL_BAR),
    reducers: {
        ...cartesianChartConfigSlice.caseReducers,
    },
    extraReducers: createCartesianChartExtraReducers(ChartKind.VERTICAL_BAR),
});
