import { getParameterReferences } from '@lightdash/common';
import { useCallback, useMemo } from 'react';
import { useParameters } from '../../parameters';
import {
    clearParameterValues,
    selectParameterValues,
    selectProjectUuid,
    selectSql,
    updateParameterValue,
} from '../store/sqlRunnerSlice';
import { useAppDispatch, useAppSelector } from '../store/hooks';

export const useSqlRunnerParameters = () => {
    const dispatch = useAppDispatch();
    const sql = useAppSelector(selectSql);
    const projectUuid = useAppSelector(selectProjectUuid);
    const parameterValues = useAppSelector(selectParameterValues);

    const parameterReferences = useMemo(() => {
        return new Set(getParameterReferences(sql));
    }, [sql]);

    const handleParameterChange = useCallback(
        (key: string, value: string | number | string[] | number[] | null) => {
            dispatch(updateParameterValue({ key, value }));
        },
        [dispatch],
    );

    const clearAllParameters = useCallback(() => {
        dispatch(clearParameterValues());
    }, [dispatch]);

    const {
        data: projectParameters,
        isLoading: isProjectParametersLoading,
        isError: isProjectParametersError,
    } = useParameters(projectUuid, Array.from(parameterReferences ?? []));

    return {
        parameterReferences,
        parameterValues,
        projectParameters,
        isProjectParametersLoading,
        isProjectParametersError,
        handleParameterChange,
        clearAllParameters,
    };
};
