import {
    ApiError,
    CreateSqlRunnerResultTemplate,
    SqlRunnerResultTemplate,
    UpdateSqlRunnerResultTemplate,
} from '@lightdash/common';
import {
    useMutation,
    useQuery,
    useQueryClient,
    type UseQueryOptions,
} from '@tanstack/react-query';
import { lightdashApi } from '../../../api';

export const queryKeys = {
    all: (projectUuid: string) =>
        ['sqlRunnerResultTemplates', projectUuid] as const,
};

export const fetchSqlRunnerResultTemplates = async (
    projectUuid: string,
): Promise<SqlRunnerResultTemplate[]> =>
    lightdashApi<SqlRunnerResultTemplate[]>({
        url: `/projects/${projectUuid}/sqlRunner/resultTemplates`,
        method: 'GET',
        body: undefined,
    });

export const useSqlRunnerResultTemplates = (
    projectUuid: string,
    options?: UseQueryOptions<SqlRunnerResultTemplate[], ApiError>,
) =>
    useQuery<SqlRunnerResultTemplate[], ApiError>({
        queryKey: queryKeys.all(projectUuid),
        queryFn: () => fetchSqlRunnerResultTemplates(projectUuid),
        ...options,
    });

export const createSqlRunnerResultTemplate = async (
    projectUuid: string,
    data: CreateSqlRunnerResultTemplate,
): Promise<SqlRunnerResultTemplate> =>
    lightdashApi<SqlRunnerResultTemplate>({
        url: `/projects/${projectUuid}/sqlRunner/resultTemplates`,
        method: 'POST',
        body: JSON.stringify(data),
    });

export const useCreateSqlRunnerResultTemplateMutation = (
    projectUuid: string,
    options?: {
        onSuccess?: (template: SqlRunnerResultTemplate) => void;
    },
) => {
    const queryClient = useQueryClient();
    return useMutation<
        SqlRunnerResultTemplate,
        ApiError,
        CreateSqlRunnerResultTemplate
    >({
        mutationKey: ['createSqlRunnerResultTemplate', projectUuid],
        mutationFn: (data) =>
            createSqlRunnerResultTemplate(projectUuid, data),
        onSuccess: (template, ...args) => {
            queryClient.invalidateQueries(queryKeys.all(projectUuid));
            options?.onSuccess?.(template);
        },
    });
};

export const updateSqlRunnerResultTemplate = async (
    projectUuid: string,
    uuid: string,
    data: UpdateSqlRunnerResultTemplate,
): Promise<SqlRunnerResultTemplate> =>
    lightdashApi<SqlRunnerResultTemplate>({
        url: `/projects/${projectUuid}/sqlRunner/resultTemplates/${uuid}`,
        method: 'PATCH',
        body: JSON.stringify(data),
    });

export const useUpdateSqlRunnerResultTemplateMutation = (
    projectUuid: string,
) => {
    const queryClient = useQueryClient();
    return useMutation<
        SqlRunnerResultTemplate,
        ApiError,
        { uuid: string; data: UpdateSqlRunnerResultTemplate }
    >({
        mutationKey: ['updateSqlRunnerResultTemplate', projectUuid],
        mutationFn: ({ uuid, data }) =>
            updateSqlRunnerResultTemplate(projectUuid, uuid, data),
        onSuccess: () => {
            queryClient.invalidateQueries(queryKeys.all(projectUuid));
        },
    });
};

export const deleteSqlRunnerResultTemplate = async (
    projectUuid: string,
    uuid: string,
): Promise<void> =>
    lightdashApi<void>({
        url: `/projects/${projectUuid}/sqlRunner/resultTemplates/${uuid}`,
        method: 'DELETE',
        body: undefined,
    });

export const useDeleteSqlRunnerResultTemplateMutation = (
    projectUuid: string,
) => {
    const queryClient = useQueryClient();
    return useMutation<void, ApiError, string>({
        mutationKey: ['deleteSqlRunnerResultTemplate', projectUuid],
        mutationFn: (uuid) =>
            deleteSqlRunnerResultTemplate(projectUuid, uuid),
        onSuccess: () => {
            queryClient.invalidateQueries(queryKeys.all(projectUuid));
        },
    });
};
