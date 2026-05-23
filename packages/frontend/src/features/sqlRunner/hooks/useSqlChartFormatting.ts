import { useCallback, useEffect } from 'react';
import { formatSql, type WarehouseTypes } from '@lightdash/common';
import { DEFAULT_SQL_LIMIT } from '../constants';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { selectLimit, selectSql, setSql, setSqlLimit } from '../store/sqlRunnerSlice';

type UseSqlChartFormattingArgs = {
    warehouseConnectionType?: WarehouseTypes;
    /** Fallback limit when none is configured (e.g. from org settings). */
    defaultQueryLimit?: number;
};

/**
 * Encapsulates the "format SQL" and "default limit" concerns currently
 * inlined into {@link ContentPanel}. Keeping these here means the view
 * layer doesn't need to know how formatting or limit defaults are
 * resolved, and tests can exercise the logic without rendering a
 * component.
 */
export const useSqlChartFormatting = ({
    warehouseConnectionType,
    defaultQueryLimit,
}: UseSqlChartFormattingArgs = {}) => {
    const dispatch = useAppDispatch();
    const sql = useAppSelector(selectSql);
    const limit = useAppSelector(selectLimit);

    const handleFormatSql = useCallback(() => {
        if (!sql) return;
        dispatch(setSql(formatSql(sql, warehouseConnectionType)));
    }, [sql, warehouseConnectionType, dispatch]);

    useEffect(() => {
        if (!limit) {
            dispatch(setSqlLimit(defaultQueryLimit ?? DEFAULT_SQL_LIMIT));
        }
    }, [defaultQueryLimit, dispatch, limit]);

    return {
        handleFormatSql,
    };
};
