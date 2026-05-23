import {
    type Dashboard,
    type LightdashProjectParameter,
    type ParameterDefinitions,
    type ParametersValuesMap,
} from '@lightdash/common';
import {
    ActionIcon,
    Center,
    Group,
    Loader,
    Select,
    Stack,
    Text,
    Tooltip,
} from '@mantine-8/core';
import { IconPencil, IconRotate2, IconUsers } from '@tabler/icons-react';
import isEqual from 'lodash/isEqual';
import { useCallback, useMemo, useState, type FC } from 'react';
import MantineIcon from '../../../../components/common/MantineIcon';
import { ParameterInput } from '../../../parameters/components/ParameterInput';
import type { SchedulerFormRecipientGroup } from './schedulerFormContext';

type SchedulerParameterItemProps = {
    paramKey: string;
    parameter: LightdashProjectParameter;
    dashboardValue: string | number | string[] | number[] | null;
    schedulerValue?: string | number | string[] | number[] | null;
    onChange: (
        paramKey: string,
        value: string | number | string[] | number[] | null,
    ) => void;
    onRevert: () => void;
    hasChanged: boolean;
    projectUuid: string;
    parameterValues?: ParametersValuesMap;
};

const ParameterItem: FC<SchedulerParameterItemProps> = ({
    paramKey,
    parameter,
    dashboardValue,
    schedulerValue,
    onChange,
    onRevert,
    hasChanged,
    projectUuid,
    parameterValues,
}) => {
    const [isEditing, setIsEditing] = useState(false);

    const currentValue = useMemo(
        () => schedulerValue ?? dashboardValue,
        [schedulerValue, dashboardValue],
    );

    const displayValue = useMemo(() => {
        if (!currentValue) return 'No value set';
        if (Array.isArray(currentValue)) {
            return currentValue.length > 0
                ? currentValue.join(', ')
                : 'No value set';
        }
        return currentValue;
    }, [currentValue]);

    return (
        <Group gap="xs" wrap="nowrap">
            <Tooltip
                label="Reset parameter back to dashboard default"
                fz="xs"
                disabled={!hasChanged}
            >
                <ActionIcon
                    size="xs"
                    disabled={!hasChanged}
                    onClick={() => {
                        if (isEditing) {
                            setIsEditing(false);
                        }
                        onRevert();
                    }}
                >
                    <MantineIcon icon={IconRotate2} />
                </ActionIcon>
            </Tooltip>

            <Stack key={paramKey} gap="xs" w="100%">
                <Group gap="xs">
                    <Text span fw={500} fz="sm">
                        {parameter.label || paramKey}
                    </Text>

                    {parameter.description && (
                        <Text span size="xs" c="ldGray.6">
                            - {parameter.description}
                        </Text>
                    )}

                    {isEditing || hasChanged ? null : (
                        <Text fw={400} span c="ldGray.7" fz="xs">
                            = {displayValue}
                        </Text>
                    )}

                    <ActionIcon
                        size="xs"
                        variant="light"
                        disabled={isEditing || hasChanged}
                        onClick={() => {
                            setIsEditing(true);
                        }}
                    >
                        <MantineIcon icon={IconPencil} />
                    </ActionIcon>
                </Group>

                {(isEditing || hasChanged) && (
                    <ParameterInput
                        paramKey={paramKey}
                        parameter={parameter}
                        value={currentValue}
                        onParameterChange={(key, value) => {
                            onChange(key, value);
                            if (isEditing) {
                                setIsEditing(false);
                            }
                        }}
                        size="xs"
                        projectUuid={projectUuid}
                        parameterValues={parameterValues}
                    />
                )}
            </Stack>
        </Group>
    );
};

type SchedulerParametersProps = {
    dashboard?: Dashboard;
    currentParameterValues?: ParametersValuesMap;
    onChange: (schedulerParameters: ParametersValuesMap) => void;
    schedulerParameterValues: ParametersValuesMap | undefined;
    availableParameters: ParameterDefinitions | undefined;
    isLoading: boolean;
    useRecipientGroups: boolean;
    recipientGroups: SchedulerFormRecipientGroup[];
    onRecipientGroupChange: (
        index: number,
        updates: Partial<SchedulerFormRecipientGroup>,
    ) => void;
};

export const SchedulerFormParametersTab: FC<SchedulerParametersProps> = ({
    dashboard,
    currentParameterValues = {},
    schedulerParameterValues,
    availableParameters,
    onChange,
    isLoading,
    useRecipientGroups,
    recipientGroups,
    onRecipientGroupChange,
}) => {
    const [activeGroupIndex, setActiveGroupIndex] = useState<number>(0);

    const effectiveParameterValues = useMemo(() => {
        if (useRecipientGroups && recipientGroups[activeGroupIndex]) {
            return recipientGroups[activeGroupIndex].parameters;
        }
        return schedulerParameterValues;
    }, [
        useRecipientGroups,
        recipientGroups,
        activeGroupIndex,
        schedulerParameterValues,
    ]);

    const effectiveOnChange = useCallback(
        (params: ParametersValuesMap) => {
            if (useRecipientGroups) {
                onRecipientGroupChange(activeGroupIndex, { parameters: params });
            } else {
                onChange(params);
            }
        },
        [
            useRecipientGroups,
            activeGroupIndex,
            onRecipientGroupChange,
            onChange,
        ],
    );

    const handleParameterChange = useCallback(
        (
            paramKey: string,
            value: string | number | string[] | number[] | null,
        ) => {
            const updated = { ...effectiveParameterValues };

            if (
                value === null ||
                value === '' ||
                (Array.isArray(value) && value.length === 0)
            ) {
                delete updated[paramKey];
            } else {
                updated[paramKey] = value;
            }

            effectiveOnChange(updated);
        },
        [effectiveParameterValues, effectiveOnChange],
    );

    const handleRevertParameter = useCallback(
        (paramKey: string) => {
            const updated = { ...effectiveParameterValues };
            delete updated[paramKey];
            effectiveOnChange(updated);
        },
        [effectiveParameterValues, effectiveOnChange],
    );

    const hasParameterChanged = useCallback(
        (paramKey: string) => {
            const schedulerValue = effectiveParameterValues?.[paramKey];
            if (!schedulerValue) return false;

            const parameterValue = currentParameterValues?.[paramKey];
            return !isEqual(schedulerValue, parameterValue);
        },
        [effectiveParameterValues, currentParameterValues],
    );

    if (isLoading) {
        return (
            <Center component={Stack} h={100}>
                <Loader color="gray" />
                <Text c="dimmed">Loading parameters...</Text>
            </Center>
        );
    }

    if (!availableParameters || Object.keys(availableParameters).length === 0) {
        return (
            <Center component={Stack} h={100}>
                <Text c="dimmed">No parameters defined for this project.</Text>
            </Center>
        );
    }

    return (
        <Stack>
            {useRecipientGroups && recipientGroups.length > 0 && (
                <Group mb="md">
                    <MantineIcon icon={IconUsers} size="sm" color="blue.5" />
                    <Text size="xs" fw={500} c="ldGray.7">
                        Edit parameters for recipient group:
                    </Text>
                    <Select
                        size="xs"
                        style={{ minWidth: 200 }}
                        data={recipientGroups.map((g, i) => ({
                            value: String(i),
                            label: g.name || `Group ${i + 1}`,
                        }))}
                        value={String(activeGroupIndex)}
                        onChange={(val) => {
                            if (val !== null) {
                                setActiveGroupIndex(Number(val));
                            }
                        }}
                    />
                </Group>
            )}
            {Object.entries(availableParameters).map(
                ([paramKey, parameter]) => {
                    const schedulerValue =
                        effectiveParameterValues?.[paramKey];
                    // Use actual dashboard parameter value, fallback to default if not set
                    const dashboardValue =
                        currentParameterValues?.[paramKey] ??
                        parameter.default ??
                        null;

                    return (
                        <ParameterItem
                            key={paramKey}
                            paramKey={paramKey}
                            parameter={parameter}
                            dashboardValue={dashboardValue}
                            schedulerValue={schedulerValue}
                            onChange={handleParameterChange}
                            onRevert={() => handleRevertParameter(paramKey)}
                            hasChanged={hasParameterChanged(paramKey)}
                            projectUuid={dashboard?.projectUuid || ''}
                            parameterValues={{
                                ...currentParameterValues,
                                ...effectiveParameterValues,
                            }}
                        />
                    );
                },
            )}
        </Stack>
    );
};
