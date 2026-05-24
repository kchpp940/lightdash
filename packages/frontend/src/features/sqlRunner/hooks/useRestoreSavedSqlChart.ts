import { useEffect } from 'react';
import { setChartConfig } from '../../../../components/DataViz/store/actions/commonChartActions';
import { useSavedSqlChart } from './useSavedSqlCharts';
import { useAppDispatch } from '../store/hooks';
import { setSavedChartData } from '../store/sqlRunnerSlice';

export const useRestoreSavedSqlChart = ({
    projectUuid,
    slug,
}: {
    projectUuid?: string;
    slug?: string;
}) => {
    const dispatch = useAppDispatch();

    const { data, error } = useSavedSqlChart({
        projectUuid,
        slug,
    });

    useEffect(() => {
        if (data) {
            dispatch(setSavedChartData(data));
            dispatch(setChartConfig(data.config));
        }
    }, [dispatch, data]);

    return {
        data,
        error,
    };
};
