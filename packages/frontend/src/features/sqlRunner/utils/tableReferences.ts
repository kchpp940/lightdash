export type ParsedTableReference = {
    database?: string;
    schema?: string;
    table: string;
    fullReference: string;
};

export type ResolvedTableReference = Required<
    Pick<ParsedTableReference, 'database' | 'schema' | 'table'>
> & { fullReference: string };

export const isValidTableReference = (
    tableRef: ParsedTableReference,
): tableRef is ResolvedTableReference => {
    return !!(tableRef.database && tableRef.schema);
};

export const parseTableReferencesFromSQL = (
    sql: string,
    quoteChar: string,
): Array<ParsedTableReference> => {
    if (!sql) return [];

    const tableReferences: Array<ParsedTableReference> = [];

    const quotedIdentifierRegex = new RegExp(
        `\\${quoteChar}([^${quoteChar}]+)\\${quoteChar}(?:\\.\\${quoteChar}([^${quoteChar}]+)\\${quoteChar})?(?:\\.\\${quoteChar}([^${quoteChar}]+)\\${quoteChar})?`,
        'gi',
    );

    const unquotedIdentifierRegex =
        /\b([a-zA-Z_][a-zA-Z0-9_]*(?:\.[a-zA-Z_][a-zA-Z0-9_]*){1,2})\b/g;

    let match: RegExpExecArray | null;

    while ((match = quotedIdentifierRegex.exec(sql)) !== null) {
        const parts = [match[1], match[2], match[3]].filter(Boolean);
        const fullReference = match[0];

        if (parts.length === 3) {
            tableReferences.push({
                database: parts[0],
                schema: parts[1],
                table: parts[2],
                fullReference,
            });
        } else if (parts.length === 2) {
            tableReferences.push({
                schema: parts[0],
                table: parts[1],
                fullReference,
            });
        } else if (parts.length === 1) {
            tableReferences.push({
                table: parts[0],
                fullReference,
            });
        }
    }

    while ((match = unquotedIdentifierRegex.exec(sql)) !== null) {
        const parts = match[1].split('.');
        const fullReference = match[0];

        if (parts.length === 3) {
            tableReferences.push({
                database: parts[0],
                schema: parts[1],
                table: parts[2],
                fullReference,
            });
        } else if (parts.length === 2) {
            tableReferences.push({
                schema: parts[0],
                table: parts[1],
                fullReference,
            });
        }
    }

    const uniqueReferences = tableReferences.filter(
        (ref, index, self) =>
            index ===
            self.findIndex((r) => r.fullReference === ref.fullReference),
    );

    return uniqueReferences;
};
