import { useEffect } from 'react';
import { useUnmount } from 'react-use';
import {
    resetChartState,
    setChartConfig,
} from '../../../components/DataViz/store/actions/commonChartActions';
import { useAppDispatch } from '../store/hooks';
import { resetState, setSavedChartData } from '../store/sqlRunnerSlice';
import { sqlRunnerChartState } from '../utils/sqlRunnerChartUtils';
import type { SqlChart } from '@lightdash/common';

type UseRestoreSqlChartArgs = {
    data?: SqlChart;
};

/**
 * Encapsulates the "load a saved SQL chart into the editor" lifecycle:
 *  - Dispatching {@link setSavedChartData} when the chart data arrives.
 *  - Dispatching {@link setChartConfig} so the visualization tree is
 *    in sync with the saved payload.
 *  - Resetting both the SQL-runner slice and the chart slice on
 *    unmount so subsequent navigations start from a blank slate.
 *
 * Uses {@link sqlRunnerChartState} as the single entry point for all
 * chart-state concerns so the restore path, save path and results
 * table path all reach the same helpers.
 */
export const useRestoreSqlChart = ({ data }: UseRestoreSqlChartArgs) => {
    const dispatch = useAppDispatch();

    useEffect(() => {
        if (data) {
            dispatch(setSavedChartData(data));
            // Reach the shared entry point for config initialization so the
            // visualization tree starts with the same chart kind / defaults
            // as a freshly-run query.
            dispatch(setChartConfig(data.config));
        }
    }, [dispatch, data]);

    useUnmount(() => {
        dispatch(resetState());
        dispatch(resetChartState());
    });
};

// Keep the shared entry point exported alongside the hook so callers that
// only need the pure helpers can reach them without importing the utils
// module directly.
export { sqlRunnerChartState };
