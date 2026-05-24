import { useMemo } from 'react';
import {
    isValidTableReference,
    parseTableReferencesFromSQL,
    type ParsedTableReference,
} from '../utils/tableReferences';
import {
    useMultipleTableFields,
    type TableReference,
} from './useMultipleTableFields';
import { type TablesBySchema } from './useTables';

export const useDetectedTableFields = ({
    sql,
    quoteChar,
    projectUuid,
    transformedData,
}: {
    sql: string;
    quoteChar: string;
    projectUuid: string;
    transformedData?: { database: string; tablesBySchema: TablesBySchema };
}) => {
    const detectedTables = useMemo<ParsedTableReference[]>(() => {
        if (!sql || !quoteChar) return [];
        return parseTableReferencesFromSQL(sql, quoteChar);
    }, [sql, quoteChar]);

    const tableReferences = useMemo((): TableReference[] => {
        if (!transformedData || !projectUuid || detectedTables.length === 0) {
            return [];
        }

        return detectedTables.reduce<TableReference[]>((acc, tableRef) => {
            if (!isValidTableReference(tableRef)) {
                return acc;
            }

            const matchesCurrentDatabase =
                tableRef.database?.toLowerCase() ===
                transformedData.database.toLowerCase();

            const matchingSchema = transformedData.tablesBySchema?.find(
                (s) =>
                    s.schema.toString().toLowerCase() ===
                    tableRef.schema?.toLowerCase(),
            );

            if (!matchingSchema || !matchesCurrentDatabase) {
                return acc;
            }

            const actualTableName = Object.keys(matchingSchema.tables).find(
                (tableName) =>
                    tableName.toLowerCase() === tableRef.table.toLowerCase(),
            );

            if (!actualTableName) {
                return acc;
            }

            acc.push({
                projectUuid,
                tableName: actualTableName,
                schema: matchingSchema.schema.toString(),
            });

            return acc;
        }, []);
    }, [detectedTables, transformedData, projectUuid]);

    const result = useMultipleTableFields(tableReferences);

    return {
        ...result,
        detectedTableCount: detectedTables.length,
        validTableCount: tableReferences.length,
    };
};
