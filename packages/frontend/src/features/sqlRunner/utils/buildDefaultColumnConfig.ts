import { type RawResultRow, type VizTableConfig } from '@lightdash/common';

export const buildDefaultColumnConfig = (
    results: RawResultRow[],
): VizTableConfig['columns'] => {
    if (results.length === 0) return {};

    return Object.keys(results[0]).reduce<VizTableConfig['columns']>(
        (acc, key) => ({
            ...acc,
            [key]: {
                visible: true,
                reference: key,
                label: key,
                frozen: true,
                order: undefined,
            },
        }),
        {},
    );
};
