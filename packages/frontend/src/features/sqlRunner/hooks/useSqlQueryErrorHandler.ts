import { useEffect } from 'react';
import { notifications } from '@mantine/notifications';
import useToaster from '../../../../hooks/toaster/useToaster';
import { useAppSelector } from '../store/hooks';

export const useSqlQueryErrorHandler = () => {
    const queryError = useAppSelector((state) => state.sqlRunner.queryError);
    const { showToastError } = useToaster();

    useEffect(() => {
        if (queryError) {
            showToastError({
                title: 'Could not fetch SQL query results',
                subtitle: queryError.message,
            });
        } else {
            notifications.clean();
        }
    }, [queryError, showToastError]);
};
