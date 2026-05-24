/**
 * Dev Health Page
 *
 * Aggregates preflight results from:
 *   - backend /api/v1/preflight  (reads .preflight/*.json from disk — includes
 *                                  shell, api, scheduler, worker results, with
 *                                  liveness/staleness checks)
 *   - Vite dev-server      /__health
 *
 * This page is intended for local development only and requires no authentication.
 * It's served at /dev/health (see Routes.tsx).
 */

import {
    Badge,
    Box,
    Button,
    Card,
    Container,
    Divider,
    Group,
    Stack,
    Table,
    Text,
    ThemeIcon,
    Title,
    Tooltip,
} from '@mantine/core';
import {
    PREFLIGHT_CHECK_LABELS,
    PREFLIGHT_TTL_MS,
    PREFLIGHT_STALE_MS,
    type PreflightCheckResult,
    type PreflightSummary,
} from '@lightdash/common';
import { useCallback, useEffect, useMemo, useState } from 'react';

type SourceSummary = PreflightSummary & { source: PreflightSummary['processType'] };

type HealthStatus = 'pass' | 'warn' | 'fail';

const STATUS_COLORS: Record<HealthStatus, string> = {
    pass: 'green',
    warn: 'warn',
    fail: 'red',
};

const STATUS_LABELS: Record<HealthStatus, string> = {
    pass: 'PASS',
    warn: 'WARN',
    fail: 'FAIL',
};

const SOURCE_LABELS: Record<string, string> = {
    shell: 'Shell healthcheck.sh',
    api: 'Backend API',
    scheduler: 'Backend Scheduler',
    worker: 'Backend Worker',
    vite: 'Vite Dev Server',
};

const SOURCE_ICONS: Record<string, string> = {
    shell: '🐚',
    api: '🔌',
    scheduler: '⏰',
    worker: '⚙️',
    vite: '⚡',
};

function formatAge(ms: number): string {
    if (ms < 60000) return '<1 min';
    const minutes = Math.round(ms / 60000);
    if (minutes < 60) return `${minutes} min`;
    const hours = Math.round(minutes / 60);
    return `${hours}h`;
}

function StatusBadge({ status }: { status: HealthStatus }) {
    return (
        <Badge
            color={STATUS_COLORS[status]}
            variant="light"
            radius="sm"
            w={56}
            ta="center"
        >
            {STATUS_LABELS[status]}
        </Badge>
    );
}

function SourceBadge({ source }: { source: string }) {
    return (
        <Tooltip label={SOURCE_LABELS[source] || source}>
            <Badge color="gray" variant="outline" radius="xs" size="sm">
                {source}
            </Badge>
        </Tooltip>
    );
}

function LivenessIndicator({
    liveness,
}: {
    liveness?: PreflightCheckResult;
}) {
    if (!liveness) return null;
    const status: HealthStatus = liveness.status as HealthStatus;
    return (
        <Tooltip
            label={liveness.message}
            position="bottom"
        >
            <Badge
                color={STATUS_COLORS[status]}
                variant="outline"
                radius="xs"
                size="sm"
            >
                {status === 'pass' ? '● fresh' : status === 'warn' ? '◌ stale' : '✗ dead'}
            </Badge>
        </Tooltip>
    );
}

function CheckRow({ result }: { result: PreflightCheckResult }) {
    const label =
        result.label ||
        PREFLIGHT_CHECK_LABELS[
            result.id as keyof typeof PREFLIGHT_CHECK_LABELS
        ] ||
        result.id;

    return (
        <Table.Tr>
            <Table.Td w={80}>
                <StatusBadge status={result.status as HealthStatus} />
            </Table.Td>
            <Table.Td>
                <Group gap="xs">
                    <Text size="sm" fw={500}>
                        {label}
                    </Text>
                    {result.source && <SourceBadge source={result.source} />}
                </Group>
                <Text size="xs" c="dimmed" tt="mono">
                    {result.id}
                </Text>
            </Table.Td>
            <Table.Td>
                <Text size="sm">{result.message}</Text>
                {result.remediation && (
                    <Text size="xs" c="orange" mt={4}>
                        Fix: {result.remediation}
                    </Text>
                )}
            </Table.Td>
        </Table.Tr>
    );
}

function SourceCard({ summary }: { summary: SourceSummary }) {
    const ageMs = Date.now() - new Date(summary.generatedAt).getTime();
    const isFresh = ageMs < PREFLIGHT_TTL_MS;
    const isStale = ageMs > PREFLIGHT_STALE_MS;

    return (
        <Card
            shadow="sm"
            p="md"
            radius="md"
            withBorder
            style={{
                opacity: isStale ? 0.55 : 1,
            }}
        >
            <Group justify="space-between">
                <Group>
                    <ThemeIcon color="blue" radius="md">
                        {SOURCE_ICONS[summary.source] || '📋'}
                    </ThemeIcon>
                    <Stack gap={0}>
                        <Group gap="xs">
                            <Text fw={600}>
                                {SOURCE_LABELS[summary.source] || summary.source}
                            </Text>
                            <LivenessIndicator liveness={summary.liveness} />
                        </Group>
                        <Text size="xs" c="dimmed">
                            {summary.port ? `Port ${summary.port} · ` : ''}
                            {formatAge(ageMs)} old
                            {!isFresh && (
                                <span style={{ color: isStale ? '#e74c3c' : '#f39c12' }}>
                                    {' '}· {isStale ? 'stale' : 'aging'}
                                </span>
                            )}
                        </Text>
                    </Stack>
                </Group>
                <Group>
                    <Badge color="green" variant="light">
                        {summary.passCount}
                    </Badge>
                    {summary.warnCount > 0 && (
                        <Badge color="warn" variant="light">
                            {summary.warnCount}
                        </Badge>
                    )}
                    {summary.failCount > 0 && (
                        <Badge color="red" variant="light">
                            {summary.failCount}
                        </Badge>
                    )}
                </Group>
            </Group>
        </Card>
    );
}

export default function DevHealthPage() {
    const [summaries, setSummaries] = useState<SourceSummary[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [autoRefresh, setAutoRefresh] = useState(false);

    const fetchHealth = useCallback(async () => {
        setLoading(true);
        setError(null);

        const results: SourceSummary[] = [];

        // Fetch from backend /api/v1/preflight — reads .preflight/*.json from disk
        try {
            const preflightRes = await fetch('/api/v1/preflight', {
                cache: 'no-cache',
            });
            if (preflightRes.ok) {
                const data = await preflightRes.json();
                if (data?.results && Array.isArray(data.results)) {
                    for (const s of data.results) {
                        if (s?.processType) {
                            results.push({ ...s, source: s.processType });
                        }
                    }
                }
            }
        } catch {
            // Backend may not be running yet
        }

        // Fetch from Vite /__health
        try {
            const viteRes = await fetch('/__health', {
                cache: 'no-cache',
            });
            if (viteRes.ok) {
                const data = await viteRes.json();
                if (data?.processType) {
                    results.push({ ...data, source: data.processType });
                }
            }
        } catch {
            // Vite health plugin not available
        }

        setSummaries(results);
        setLoading(false);
    }, []);

    useEffect(() => {
        fetchHealth();
    }, [fetchHealth]);

    useEffect(() => {
        if (!autoRefresh) return;
        const interval = setInterval(fetchHealth, 5000);
        return () => clearInterval(interval);
    }, [autoRefresh, fetchHealth]);

    const allResults = useMemo(() => {
        const flat: PreflightCheckResult[] = [];
        for (const s of summaries) {
            flat.push(...s.results);
            // Include liveness check result if present
            if (s.liveness) flat.push(s.liveness);
        }
        return flat;
    }, [summaries]);

    const groupedResults = useMemo(() => {
        const groups = new Map<string, PreflightCheckResult[]>();
        for (const r of allResults) {
            if (!groups.has(r.id)) groups.set(r.id, []);
            groups.get(r.id)!.push(r);
        }
        return Array.from(groups.entries()).sort(([a], [b]) =>
            a.localeCompare(b),
        );
    }, [allResults]);

    const overallStatus: HealthStatus = useMemo(() => {
        if (allResults.some((r) => r.status === 'fail')) return 'fail';
        if (allResults.some((r) => r.status === 'warn')) return 'warn';
        return 'pass';
    }, [allResults]);

    const totalPass = summaries.reduce((acc, s) => acc + s.passCount, 0);
    const totalWarn = summaries.reduce((acc, s) => acc + s.warnCount, 0);
    const totalFail = summaries.reduce((acc, s) => acc + s.failCount, 0);

    if (loading && summaries.length === 0) {
        return (
            <Container size="lg" py="xl">
                <Stack align="center" py="xl">
                    <Text>Loading health data…</Text>
                </Stack>
            </Container>
        );
    }

    return (
        <Container size="lg" py="xl">
            <Stack>
                <Group justify="space-between">
                    <Group>
                        <ThemeIcon
                            color={STATUS_COLORS[overallStatus]}
                            size="xl"
                            radius="md"
                        >
                            {overallStatus === 'pass'
                                ? '✓'
                                : overallStatus === 'warn'
                                  ? '!'
                                  : '✗'}
                        </ThemeIcon>
                        <Stack gap={0}>
                            <Title order={2}>Dev Environment Health</Title>
                            <Text size="sm" c="dimmed">
                                Preflight checks aggregated from all running
                                processes
                            </Text>
                        </Stack>
                    </Group>
                    <Group>
                        <Button
                            variant="light"
                            onClick={fetchHealth}
                            loading={loading}
                        >
                            Refresh
                        </Button>
                        <Button
                            variant={autoRefresh ? 'filled' : 'light'}
                            onClick={() => setAutoRefresh(!autoRefresh)}
                        >
                            {autoRefresh
                                ? 'Auto-refresh: ON'
                                : 'Auto-refresh: OFF'}
                        </Button>
                    </Group>
                </Group>

                {error && (
                    <Text c="red" size="sm">
                        {error}
                    </Text>
                )}

                {summaries.length > 0 && (
                    <Card shadow="sm" p="lg" radius="md" withBorder>
                        <Group justify="space-between">
                            <Group>
                                <ThemeIcon color="blue" radius="md">
                                    📊
                                </ThemeIcon>
                                <Stack gap={0}>
                                    <Text fw={600}>Overall</Text>
                                    <Text size="xs" c="dimmed">
                                        Aggregated from{' '}
                                        {summaries.length} source
                                        {summaries.length === 1 ? '' : 's'}
                                    </Text>
                                </Stack>
                            </Group>
                            <Group>
                                <Badge color="green" variant="light">
                                    {totalPass} passed
                                </Badge>
                                {totalWarn > 0 && (
                                    <Badge color="warn" variant="light">
                                        {totalWarn} warnings
                                    </Badge>
                                )}
                                {totalFail > 0 && (
                                    <Badge color="red" variant="light">
                                        {totalFail} failures
                                    </Badge>
                                )}
                            </Group>
                        </Group>
                    </Card>
                )}

                <Group grow>
                    {summaries.map((s) => (
                        <SourceCard key={`${s.source}-${s.generatedAt}`} summary={s} />
                    ))}
                </Group>

                <Divider />

                {summaries.length === 0 ? (
                    <Card shadow="sm" p="xl" ta="center" withBorder>
                        <Stack align="center">
                            <ThemeIcon color="gray" size="lg" radius="md">
                                ℹ️
                            </ThemeIcon>
                            <Text fw={500}>No preflight data available</Text>
                            <Text size="sm" c="dimmed">
                                Run{' '}
                                <Text component="span" variant="link">
                                    pnpm healthcheck
                                </Text>{' '}
                                to generate shell checks, then start the
                                backend API and Vite dev server.
                            </Text>
                        </Stack>
                    </Card>
                ) : (
                    <Card shadow="sm" p="md" radius="md" withBorder>
                        <Group mb="md" justify="space-between">
                            <Text fw={600}>All Checks</Text>
                            <Text size="xs" c="dimmed">
                                Deduplicated by check ID
                            </Text>
                        </Group>
                        <Table striped highlightOnHover>
                            <Table.Thead>
                                <Table.Tr>
                                    <Table.Th w={80}>Status</Table.Th>
                                    <Table.Th>Check</Table.Th>
                                    <Table.Th>Details</Table.Th>
                                </Table.Tr>
                            </Table.Thead>
                            <Table.Tbody>
                                {groupedResults.map(([id, results]) => {
                                    const worst = results.reduce(
                                        (prev, curr) => {
                                            if (curr.status === 'fail')
                                                return curr;
                                            if (
                                                prev.status !== 'fail' &&
                                                curr.status === 'warn'
                                            )
                                                return curr;
                                            return prev;
                                        },
                                        results[0],
                                    );
                                    return (
                                        <CheckRow key={id} result={worst} />
                                    );
                                })}
                            </Table.Tbody>
                        </Table>
                    </Card>
                )}

                <Divider />

                <Box>
                    <Text size="xs" c="dimmed">
                        {summaries.length > 0
                            ? `Generated at: ${new Date(summaries[0].generatedAt).toLocaleString()}`
                            : 'No data'}
                    </Text>
                    <Text size="xs" c="dimmed">
                        TTL: {formatAge(PREFLIGHT_TTL_MS)} · Stale after: {formatAge(PREFLIGHT_STALE_MS)}
                    </Text>
                </Box>
            </Stack>
        </Container>
    );
}
