import { useMemo } from 'react';
import type { RawResultRow, VizTableColumnsConfig } from '@lightdash/common';
import { buildDefaultResultsTableConfig } from '../utils/sqlRunnerChartUtils';

type UseResultsTableConfigArgs = {
    rows?: RawResultRow[];
    columns?: { reference: string }[];
};

/**
 * Derives the {@link VizTableColumnsConfig} used to render the raw
 * results table from the current query results. When a config already
 * exists in Redux it is preserved; otherwise a sensible default is
 * produced via {@link buildDefaultResultsTableConfig}.
 *
 * The hook intentionally only derives state — it never mutates the
 * store — so callers can use it in selectors or to prime a one-shot
 * initialization in a thunk/reducer.
 */
export const useResultsTableConfig = ({
    rows,
    columns,
}: UseResultsTableConfigArgs): VizTableColumnsConfig | undefined => {
    return useMemo(() => {
        if (!rows || rows.length === 0) return undefined;
        // Prefer the column order reported by the warehouse when
        // available; fall back to the order of keys in the first row.
        if (columns && columns.length > 0) {
            return {
                columns: columns.reduce<VizTableColumnsConfig['columns']>(
                    (acc, col) => ({
                        ...acc,
                        [col.reference]: {
                            visible: true,
                            reference: col.reference,
                            label: col.reference,
                            frozen: true,
                            order: undefined,
                        },
                    }),
                    {},
                ),
            };
        }
        return buildDefaultResultsTableConfig(rows);
    }, [rows, columns]);
};
