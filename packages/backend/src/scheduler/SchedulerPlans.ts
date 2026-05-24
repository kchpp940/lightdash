import {
    applyDimensionOverrides,
    BatchDeliveryResult,
    CreateSchedulerAndTargets,
    DashboardFilters,
    DeliveryResult,
    friendlyName,
    getHumanReadableCronExpression,
    isCreateSchedulerGoogleChatTarget,
    isCreateSchedulerMsTeamsTarget,
    isCreateSchedulerSlackTarget,
    isDashboardScheduler,
    NotificationPayloadBase,
    NotificationFrequency,
    operatorActionValue,
    ParametersValuesMap,
    PartialFailureType,
    SchedulerAndTargets,
    SchedulerFormat,
    setUuidParam,
    ThresholdOptions,
    TimeZone,
} from '@lightdash/common';
import type { KnownBlock } from '@slack/bolt';
import type { AttachmentUrl } from '../clients/EmailClient/EmailClient';
import {
    getChartAndDashboardBlocks,
    getChartCsvResultsBlocks,
    getChartThresholdAlertBlocks,
    getDashboardCsvResultsBlocks,
} from '../clients/Slack/SlackMessageBlocks';
import { getDashboardParametersValuesMap } from '../services/ProjectService/parameters';

export type SchedulerPlanInput = SchedulerAndTargets | CreateSchedulerAndTargets;

export type SchedulerNotificationChannel =
    | 'email'
    | 'slack'
    | 'msteams'
    | 'googlechat';

export const SCHEDULER_NOTIFICATION_CHANNELS: SchedulerNotificationChannel[] = [
    'email',
    'slack',
    'msteams',
    'googlechat',
];

export type DeliveryPlan = {
    schedulerUuid: string | undefined;
    targets: SchedulerPlanInput['targets'];
    includeLinks: boolean;
    message?: string | null;
    notificationFrequency?: NotificationFrequency;
    thresholds?: ThresholdOptions[];
    scheduledTime?: Date;
};

export function buildDeliveryPlan(
    scheduler: SchedulerPlanInput,
): DeliveryPlan {
    const schedulerUuid =
        'schedulerUuid' in scheduler &&
        typeof scheduler.schedulerUuid === 'string'
            ? scheduler.schedulerUuid
            : undefined;

    return {
        schedulerUuid,
        targets: scheduler.targets,
        includeLinks: scheduler.includeLinks,
        message: scheduler.message,
        notificationFrequency: scheduler.notificationFrequency,
        thresholds: scheduler.thresholds,
    };
}

export function hasAnyTarget(
    plan: Pick<DeliveryPlan, 'targets'>,
): boolean {
    return plan.targets.length > 0;
}

export function hasChannelTarget(
    plan: Pick<DeliveryPlan, 'targets'>,
    channel: SchedulerNotificationChannel,
): boolean {
    return plan.targets.some((target) => {
        switch (channel) {
            case 'slack':
                return isCreateSchedulerSlackTarget(target);
            case 'msteams':
                return isCreateSchedulerMsTeamsTarget(target);
            case 'googlechat':
                return isCreateSchedulerGoogleChatTarget(target);
            case 'email':
                return (
                    !isCreateSchedulerSlackTarget(target) &&
                    !isCreateSchedulerMsTeamsTarget(target) &&
                    !isCreateSchedulerGoogleChatTarget(target)
                );
            default:
                return false;
        }
    });
}

export function isThresholdDelivery(
    plan: Pick<DeliveryPlan, 'thresholds'>,
): boolean {
    return plan.thresholds !== undefined && plan.thresholds.length > 0;
}

export function getSchedulerTypeLabel(
    plan: Pick<DeliveryPlan, 'thresholds'>,
): 'data alert' | 'scheduled delivery' {
    return isThresholdDelivery(plan) ? 'data alert' : 'scheduled delivery';
}

export type RenderPlan = {
    schedulerUuid: string | undefined;
    format: SchedulerFormat;
    savedChartUuid: string | null;
    dashboardUuid: string | null;
    savedSqlUuid: string | null;
    appUuid: string | null;
    options: SchedulerPlanInput['options'];
    selectedTabs: string[] | null;
    customViewportWidth: number | null;
    sendNowSchedulerFilters?: DashboardFilters;
    sendNowSchedulerParameters?: ParametersValuesMap;
};

export function buildRenderPlan(
    scheduler: SchedulerPlanInput,
): RenderPlan {
    const schedulerUuid =
        'schedulerUuid' in scheduler &&
        typeof scheduler.schedulerUuid === 'string'
            ? scheduler.schedulerUuid
            : undefined;

    const isSendNow = !schedulerUuid && isDashboardScheduler(scheduler);

    return {
        schedulerUuid,
        format: scheduler.format,
        savedChartUuid: scheduler.savedChartUuid ?? null,
        dashboardUuid: scheduler.dashboardUuid ?? null,
        savedSqlUuid: scheduler.savedSqlUuid ?? null,
        appUuid: scheduler.appUuid ?? null,
        options: scheduler.options,
        selectedTabs: isDashboardScheduler(scheduler)
            ? (scheduler.selectedTabs ?? null)
            : null,
        customViewportWidth:
            isDashboardScheduler(scheduler) && scheduler.customViewportWidth
                ? scheduler.customViewportWidth
                : null,
        sendNowSchedulerFilters: isSendNow
            ? scheduler.filters
            : undefined,
        sendNowSchedulerParameters: isSendNow
            ? scheduler.parameters
            : undefined,
    };
}

export type DashboardRenderContext = {
    filters: DashboardFilters;
    parameters: ParametersValuesMap;
};

export type DashboardLike = {
    filters: DashboardFilters;
    parameters?: Record<string, { value: unknown }> | null;
};

export function mergeDashboardAndSchedulerFilters(
    renderPlan: Pick<RenderPlan, 'sendNowSchedulerFilters' | 'schedulerUuid'>,
    dashboardFilters: DashboardFilters,
    schedulerFilters?: DashboardFilters,
): DashboardFilters {
    const effectiveFilters = schedulerFilters ?? renderPlan.sendNowSchedulerFilters;
    if (!effectiveFilters) {
        return dashboardFilters;
    }

    return {
        ...dashboardFilters,
        dimensions: applyDimensionOverrides(dashboardFilters, effectiveFilters),
    };
}

export function mergeDashboardAndSchedulerParameters(
    renderPlan: Pick<
        RenderPlan,
        'sendNowSchedulerParameters' | 'schedulerUuid'
    >,
    dashboard: DashboardLike,
    schedulerParameters?: ParametersValuesMap,
): ParametersValuesMap {
    const dashboardParameters =
        getDashboardParametersValuesMap(dashboard);
    return {
        ...dashboardParameters,
        ...(schedulerParameters ??
            renderPlan.sendNowSchedulerParameters ??
            {}),
    };
}

export function buildSchedulerUuidParam(
    deliveryPlan: Pick<DeliveryPlan, 'schedulerUuid'>,
    key: 'scheduler_uuid' | 'threshold_uuid' = 'scheduler_uuid',
): string {
    return setUuidParam(key, deliveryPlan.schedulerUuid);
}

export type DeliveryUrlParts = {
    siteUrl: string;
    projectUuid: string;
    savedChartUuid?: string | null;
    dashboardUuid?: string | null;
    appUuid?: string | null;
};

export function buildDeliveryUrl(
    deliveryPlan: Pick<DeliveryPlan, 'schedulerUuid'>,
    {
        siteUrl,
        projectUuid,
        savedChartUuid,
        dashboardUuid,
        appUuid,
    }: DeliveryUrlParts,
    paramKey: 'scheduler_uuid' | 'threshold_uuid' = 'scheduler_uuid',
): string {
    const uuidParam = buildSchedulerUuidParam(deliveryPlan, paramKey);
    if (appUuid) {
        return `${siteUrl}/projects/${projectUuid}/apps/${appUuid}/preview?${uuidParam}`;
    }
    if (savedChartUuid) {
        return `${siteUrl}/projects/${projectUuid}/saved/${savedChartUuid}/view?${uuidParam}`;
    }
    if (dashboardUuid) {
        return `${siteUrl}/projects/${projectUuid}/dashboards/${dashboardUuid}/view?${uuidParam}`;
    }
    return `${siteUrl}?${uuidParam}`;
}

export type NotificationFooterPlan = {
    channelLabel: 'scheduled delivery' | 'data alert';
    footerMarkdown: string;
    footerPlain: string;
    cronLabel: string;
};

export function buildNotificationFooterPlan(params: {
    channel: SchedulerNotificationChannel;
    includeLinks: boolean;
    cron: string;
    timezone?: TimeZone | null;
    defaultTimezone: TimeZone;
    url: string;
    schedulerUuid?: string;
    isThreshold?: boolean;
    expirationDays?: number;
    includeExpirationWarning?: boolean;
}): NotificationFooterPlan {
    const {
        channel,
        includeLinks,
        cron,
        timezone,
        defaultTimezone,
        url,
        schedulerUuid,
        isThreshold = false,
        expirationDays,
        includeExpirationWarning = false,
    } = params;

    const channelLabel: 'scheduled delivery' | 'data alert' = isThreshold
        ? 'data alert'
        : 'scheduled delivery';
    const cronLabel = getHumanReadableCronExpression(
        cron,
        timezone || defaultTimezone,
    );
    const plainLabel = `This is a ${channelLabel} ${cronLabel} from Lightdash.`;

    const labeledLink = (text: string): string => {
        if (!includeLinks) return text;
        const param = setUuidParam(
            isThreshold ? 'threshold_uuid' : 'scheduler_uuid',
            schedulerUuid,
        );
        const link = `${url}?${param}`;
        switch (channel) {
            case 'slack':
                return `<${link}|${text}>`;
            case 'msteams':
            case 'googlechat':
                return `<a href="${link}">${text}</a>`;
            case 'email':
                return `<a href="${link}">${text}</a>`;
            default:
                return text;
        }
    };

    const footerBody = `This is a ${labeledLink(
        channelLabel,
    )} ${cronLabel} from Lightdash.`;

    const expiration =
        includeExpirationWarning && expirationDays
            ? ` For security reasons, delivered files expire after *${expirationDays}* days.`
            : '';

    return {
        channelLabel,
        cronLabel,
        footerMarkdown: `${footerBody}${expiration}`,
        footerPlain: plainLabel,
    };
}

export type NotificationCommonBlocks = {
    title: string;
    name: string;
    description: string;
    message?: string;
    ctaUrl: string;
    footerMarkdown: string;
    includeLinks: boolean;
};

export function buildNotificationCommonBlocks(params: {
    schedulerName: string;
    details: { name: string; description?: string | null };
    message: string | null | undefined;
    ctaUrl: string;
    footerMarkdown: string;
    includeLinks: boolean;
}): NotificationCommonBlocks {
    const { schedulerName, details, message, ctaUrl, footerMarkdown, includeLinks } =
        params;
    return {
        title: schedulerName,
        name: details.name,
        description: details.description ?? '',
        message: message ?? undefined,
        ctaUrl,
        footerMarkdown,
        includeLinks,
    };
}

export function shouldIncludeExpirationWarning(
    format: SchedulerFormat,
): boolean {
    return format !== SchedulerFormat.IMAGE;
}

export type NotificationPlan = {
    page: NotificationPayloadBase['page'];
    commonBlocks: NotificationCommonBlocks;
    footer: NotificationFooterPlan;
};

export function buildPerChannelExpirationGroups(params: {
    hasEmail: boolean;
    hasSlack: boolean;
    hasMsTeams: boolean;
    hasGoogleChat: boolean;
    expirationSeconds: number;
    expirationSecondsEmail?: number;
    expirationSecondsSlack?: number;
    expirationSecondsMsTeams?: number;
}): Array<{
    expiration: number;
    channels: SchedulerNotificationChannel[];
}> {
    const {
        hasEmail,
        hasSlack,
        hasMsTeams,
        hasGoogleChat,
        expirationSeconds,
        expirationSecondsEmail,
        expirationSecondsSlack,
        expirationSecondsMsTeams,
    } = params;

    const channelExpirations: Array<{
        channel: SchedulerNotificationChannel;
        expiration: number;
    }> = [];
    if (hasEmail) {
        channelExpirations.push({
            channel: 'email',
            expiration: expirationSecondsEmail ?? expirationSeconds,
        });
    }
    if (hasSlack) {
        channelExpirations.push({
            channel: 'slack',
            expiration: expirationSecondsSlack ?? expirationSeconds,
        });
    }
    if (hasMsTeams) {
        channelExpirations.push({
            channel: 'msteams',
            expiration: expirationSecondsMsTeams ?? expirationSeconds,
        });
    }
    if (hasGoogleChat) {
        channelExpirations.push({
            channel: 'googlechat',
            expiration: expirationSeconds,
        });
    }

    const grouped = new Map<
        number,
        SchedulerNotificationChannel[]
    >();
    for (const { channel, expiration } of channelExpirations) {
        const existing = grouped.get(expiration);
        if (existing) {
            existing.push(channel);
        } else {
            grouped.set(expiration, [channel]);
        }
    }

    return Array.from(grouped.entries()).map(([expiration, channels]) => ({
        expiration,
        channels,
    }));
}

// ---------------------------------------------------------------------------
// Unified scheduled-delivery render plan
//
// handleScheduledDelivery previously interleaved group-building, page-selection
// and target scheduling decisions. This builder consolidates all of that into a
// single plan so SchedulerTask only has to:
//   1. call buildScheduledDeliveryRenderPlan
//   2. if needsRender, invoke getNotificationPageData for each group
//   3. call pickScheduledDeliveryPage to derive the shared page
//   4. pass page + perChannelPages to generateJobsForSchedulerTargets
// ---------------------------------------------------------------------------

export type ScheduledDeliveryExpirationConfig = {
    expirationSeconds: number;
    expirationSecondsEmail?: number;
    expirationSecondsSlack?: number;
    expirationSecondsMsTeams?: number;
};

export type ScheduledDeliveryRenderGroup = {
    expiration: number;
    channels: SchedulerNotificationChannel[];
};

export type ScheduledDeliveryRenderPlan =
    | {
          kind: 'skip';
      }
    | {
          kind: 'render';
          groups: ScheduledDeliveryRenderGroup[];
      };

export function buildScheduledDeliveryRenderPlan(params: {
    format: SchedulerFormat;
    deliveryPlan: DeliveryPlan;
    expiration: ScheduledDeliveryExpirationConfig;
}): ScheduledDeliveryRenderPlan {
    if (params.format === SchedulerFormat.GSHEETS) {
        return { kind: 'skip' };
    }
    const groups = buildPerChannelExpirationGroups({
        hasEmail: hasChannelTarget(params.deliveryPlan, 'email'),
        hasSlack: hasChannelTarget(params.deliveryPlan, 'slack'),
        hasMsTeams: hasChannelTarget(params.deliveryPlan, 'msteams'),
        hasGoogleChat: hasChannelTarget(params.deliveryPlan, 'googlechat'),
        expirationSeconds: params.expiration.expirationSeconds,
        expirationSecondsEmail: params.expiration.expirationSecondsEmail,
        expirationSecondsSlack: params.expiration.expirationSecondsSlack,
        expirationSecondsMsTeams: params.expiration.expirationSecondsMsTeams,
    });
    return { kind: 'render', groups };
}

export type PerChannelPages = Partial<
    Record<
        SchedulerNotificationChannel,
        NotificationPayloadBase['page']
    >
>;

export function pickScheduledDeliveryPage(
    perChannelPages: PerChannelPages,
): NotificationPayloadBase['page'] | undefined {
    return (
        perChannelPages.email ??
        perChannelPages.slack ??
        perChannelPages.msteams ??
        perChannelPages.googlechat
    );
}

export function buildScheduledTargetLogDetails(params: {
    projectUuid: string;
    organizationUuid: string;
    userUuid: string;
}): SchedulerLogDetails {
    return buildSchedulerLogDetails(params);
}

// ---------------------------------------------------------------------------
// Notification payload builders
//
// These functions take the raw render/delivery context and produce the exact
// arguments expected by each channel's client. SchedulerTask should only be
// responsible for:
//   1. calling getNotificationPageData / other async IO (file streams, uploads)
//   2. invoking the builder for the selected channel+format
//   3. passing the result to the corresponding client method
// ---------------------------------------------------------------------------

export type NotificationPageData = NonNullable<
    NotificationPayloadBase['page']
>;

export type NotificationDetails = { name: string; description?: string | null };

export function computeExpirationDays(expirationSeconds: number): number {
    return Math.ceil(expirationSeconds / 86400);
}

export function buildSchedulerUrl(
    url: string,
    deliveryPlan: Pick<DeliveryPlan, 'schedulerUuid'>,
): string {
    return `${url}?${buildSchedulerUuidParam(deliveryPlan, 'scheduler_uuid')}`;
}

export function buildThresholdMessage(
    thresholds: ThresholdOptions[],
    details: NotificationDetails,
): string {
    const thresholdMessageList = thresholds.map(
        (threshold) =>
            `- **${friendlyName(threshold.fieldId)}** ${operatorActionValue(
                threshold.operator,
                threshold.value,
                '**',
            )}`,
    );
    return `Your results for the chart **${
        details.name
    }** triggered the following alerts:\n${thresholdMessageList.join('\n')}`;
}

export function buildEmailSubject(
    format: SchedulerFormat,
    schedulerName: string,
    isThreshold: boolean,
): string {
    if (isThreshold) return 'Lightdash Data Alert';
    return schedulerName;
}

// ---------------------------------------------------------------------------
// Email payload builders
// ---------------------------------------------------------------------------

export type EmailImageNotificationPayload = {
    recipient: string;
    subject: string;
    title: string;
    description: string;
    message: string | undefined;
    date: string;
    frequency: string;
    imageUrl: string | undefined;
    url: string;
    schedulerUrl: string;
    includeLinks: boolean;
    pdfFile?: string;
    expirationDays?: number;
    deliveryType?: string;
    imageBuffer?: Buffer;
};

export function buildEmailThresholdImagePayload(params: {
    recipient: string;
    schedulerName: string;
    details: NotificationDetails;
    thresholds: ThresholdOptions[];
    url: string;
    imageUrl: string | undefined;
    includeLinks: boolean;
    deliveryPlan: Pick<DeliveryPlan, 'schedulerUuid'>;
    expirationSeconds: number;
    pdfFile?: { source: string };
    imageBuffer?: Buffer;
}): EmailImageNotificationPayload {
    const {
        recipient,
        schedulerName,
        details,
        thresholds,
        url,
        imageUrl,
        includeLinks,
        deliveryPlan,
        expirationSeconds,
        pdfFile,
        imageBuffer,
    } = params;

    return {
        recipient,
        subject: 'Lightdash Data Alert',
        title: schedulerName,
        description: details.description || '',
        message: buildThresholdMessage(thresholds, details),
        date: new Date().toLocaleDateString('en-GB'),
        frequency: `For security reasons, delivered files expire after ${computeExpirationDays(
            expirationSeconds,
        )} days`,
        imageUrl,
        url,
        schedulerUrl: buildSchedulerUrl(url, deliveryPlan),
        includeLinks,
        pdfFile: pdfFile?.source,
        deliveryType: 'This is a data alert sent by Lightdash',
        imageBuffer,
    };
}

export function buildEmailImageNotificationPayload(params: {
    recipient: string;
    schedulerName: string;
    details: NotificationDetails;
    message: string | null | undefined;
    format: SchedulerFormat;
    url: string;
    imageUrl: string | undefined;
    pdfFile?: { source: string };
    includeLinks: boolean;
    deliveryPlan: Pick<DeliveryPlan, 'schedulerUuid'>;
    cron: string;
    timezone?: TimeZone | null;
    defaultTimezone: TimeZone;
    expirationSeconds: number;
    imageBuffer?: Buffer;
}): EmailImageNotificationPayload {
    const {
        recipient,
        schedulerName,
        details,
        message,
        url,
        imageUrl,
        pdfFile,
        includeLinks,
        deliveryPlan,
        cron,
        timezone,
        defaultTimezone,
        expirationSeconds,
        imageBuffer,
    } = params;

    return {
        recipient,
        subject: schedulerName,
        title: schedulerName,
        description: details.description || '',
        message: message ?? undefined,
        date: new Date().toLocaleDateString('en-GB'),
        frequency: getHumanReadableCronExpression(
            cron,
            timezone || defaultTimezone,
        ),
        imageUrl,
        url,
        schedulerUrl: buildSchedulerUrl(url, deliveryPlan),
        includeLinks,
        pdfFile: pdfFile?.source,
        expirationDays: computeExpirationDays(expirationSeconds),
        imageBuffer,
    };
}

export type EmailCsvNotificationPayload = {
    recipient: string;
    subject: string;
    title: string;
    description: string;
    message: string | undefined;
    date: string;
    frequency: string;
    attachment: AttachmentUrl;
    url: string;
    schedulerUrl: string;
    includeLinks: boolean;
    expirationDays: number;
    asAttachment?: boolean;
    format?: SchedulerFormat;
};

export function buildEmailCsvPayload(params: {
    recipient: string;
    schedulerName: string;
    details: NotificationDetails;
    message: string | null | undefined;
    url: string;
    csvUrl: AttachmentUrl;
    includeLinks: boolean;
    deliveryPlan: Pick<DeliveryPlan, 'schedulerUuid'>;
    cron: string;
    timezone?: TimeZone | null;
    defaultTimezone: TimeZone;
    expirationSeconds: number;
    asAttachment?: boolean;
    format: SchedulerFormat;
}): EmailCsvNotificationPayload {
    const {
        recipient,
        schedulerName,
        details,
        message,
        url,
        csvUrl,
        includeLinks,
        deliveryPlan,
        cron,
        timezone,
        defaultTimezone,
        expirationSeconds,
        asAttachment,
        format,
    } = params;

    return {
        recipient,
        subject: schedulerName,
        title: schedulerName,
        description: details.description || '',
        message: message ?? undefined,
        date: new Date().toLocaleDateString('en-GB'),
        frequency: getHumanReadableCronExpression(
            cron,
            timezone || defaultTimezone,
        ),
        attachment: csvUrl,
        url,
        schedulerUrl: buildSchedulerUrl(url, deliveryPlan),
        includeLinks,
        expirationDays: computeExpirationDays(expirationSeconds),
        asAttachment,
        format,
    };
}

export type EmailDashboardCsvPayload = {
    recipient: string;
    subject: string;
    title: string;
    description: string;
    message: string | undefined;
    date: string;
    frequency: string;
    attachments: AttachmentUrl[];
    url: string;
    schedulerUrl: string;
    includeLinks: boolean;
    expirationDays: number;
    asAttachment?: boolean;
    format?: SchedulerFormat;
    failures?: NotificationPayloadBase['page'] extends infer _
        ? NotificationPayloadBase['page'] extends { failures?: infer F }
            ? F
            : never
        : never;
};

export function buildEmailDashboardCsvPayload(params: {
    recipient: string;
    schedulerName: string;
    details: NotificationDetails;
    message: string | null | undefined;
    url: string;
    csvUrls: AttachmentUrl[];
    includeLinks: boolean;
    deliveryPlan: Pick<DeliveryPlan, 'schedulerUuid'>;
    cron: string;
    timezone?: TimeZone | null;
    defaultTimezone: TimeZone;
    expirationSeconds: number;
    asAttachment?: boolean;
    format: SchedulerFormat;
    failures?: NotificationPayloadBase['page'] extends infer _
        ? NotificationPayloadBase['page'] extends { failures?: infer F }
            ? F
            : never
        : never;
}): EmailDashboardCsvPayload {
    const {
        recipient,
        schedulerName,
        details,
        message,
        url,
        csvUrls,
        includeLinks,
        deliveryPlan,
        cron,
        timezone,
        defaultTimezone,
        expirationSeconds,
        asAttachment,
        format,
        failures,
    } = params;

    return {
        recipient,
        subject: schedulerName,
        title: schedulerName,
        description: details.description || '',
        message: message ?? undefined,
        date: new Date().toLocaleDateString('en-GB'),
        frequency: getHumanReadableCronExpression(
            cron,
            timezone || defaultTimezone,
        ),
        attachments: csvUrls,
        url,
        schedulerUrl: buildSchedulerUrl(url, deliveryPlan),
        includeLinks,
        expirationDays: computeExpirationDays(expirationSeconds),
        asAttachment,
        format,
        failures,
    };
}

// ---------------------------------------------------------------------------
// Slack payload builders
// ---------------------------------------------------------------------------

export type SlackPostMessagePayload = {
    organizationUuid: string;
    text: string;
    channel: string;
    blocks: KnownBlock[];
};

export type SlackPostFilePayload = {
    organizationUuid: string;
    file: Buffer;
    title: string;
    channelId: string;
    threadTs?: string;
    filename: string;
    fileType: string;
};

export function buildSlackThresholdAlertPayload(params: {
    organizationUuid: string;
    channel: string;
    schedulerName: string;
    commonBlocks: NotificationCommonBlocks;
    deliveryPlan: Pick<DeliveryPlan, 'schedulerUuid'>;
    url: string;
    thresholds: ThresholdOptions[];
    slackImageUrl: { url: string; expiring: boolean };
    expirationSeconds: number;
}): SlackPostMessagePayload {
    const {
        organizationUuid,
        channel,
        schedulerName,
        commonBlocks,
        deliveryPlan,
        url,
        thresholds,
        slackImageUrl,
        expirationSeconds,
    } = params;

    const thresholdLink = commonBlocks.includeLinks
        ? `<${url}?${buildSchedulerUuidParam(deliveryPlan, 'threshold_uuid')}|data alert>`
        : 'data alert';
    const expiration = slackImageUrl.expiring
        ? `For security reasons, delivered files expire after ${computeExpirationDays(
              expirationSeconds,
          )} days.`
        : '';

    const blocks = getChartThresholdAlertBlocks({
        ...commonBlocks,
        footerMarkdown: `This is a ${thresholdLink} sent by Lightdash. ${expiration}`,
        imageUrl: slackImageUrl.url,
        thresholds,
        includeLinks: commonBlocks.includeLinks,
    });

    return {
        organizationUuid,
        text: schedulerName,
        channel,
        blocks,
    };
}

export function buildSlackImageNotificationPayload(params: {
    organizationUuid: string;
    channel: string;
    schedulerName: string;
    commonBlocks: NotificationCommonBlocks;
    slackImageUrl: { url: string; expiring: boolean };
    expirationSeconds: number;
}): SlackPostMessagePayload {
    const {
        organizationUuid,
        channel,
        schedulerName,
        commonBlocks,
        slackImageUrl,
        expirationSeconds,
    } = params;

    const expiration = slackImageUrl.expiring
        ? `For security reasons, delivered files expire after ${computeExpirationDays(
              expirationSeconds,
          )} days.`
        : '';

    const blocks = getChartAndDashboardBlocks({
        ...commonBlocks,
        footerMarkdown: `${commonBlocks.footerMarkdown} ${expiration}`,
        imageUrl: slackImageUrl.url,
    });

    return {
        organizationUuid,
        text: schedulerName,
        channel,
        blocks,
    };
}

export function buildSlackPdfTextPayload(params: {
    organizationUuid: string;
    channel: string;
    schedulerName: string;
    commonBlocks: NotificationCommonBlocks;
}): SlackPostMessagePayload {
    const { organizationUuid, channel, schedulerName, commonBlocks } =
        params;

    return {
        organizationUuid,
        text: schedulerName,
        channel,
        blocks: getChartAndDashboardBlocks({ ...commonBlocks }),
    };
}

export function buildSlackChartCsvPayload(params: {
    organizationUuid: string;
    channel: string;
    schedulerName: string;
    commonBlocks: NotificationCommonBlocks;
    csvUrl: AttachmentUrl;
}): SlackPostMessagePayload {
    const {
        organizationUuid,
        channel,
        schedulerName,
        commonBlocks,
        csvUrl,
    } = params;

    const blocks = getChartCsvResultsBlocks({
        ...commonBlocks,
        csvUrl: csvUrl.path !== '#no-results' ? csvUrl.path : undefined,
    });

    return {
        organizationUuid,
        text: schedulerName,
        channel,
        blocks,
    };
}

export function buildSlackDashboardCsvPayload(params: {
    organizationUuid: string;
    channel: string;
    schedulerName: string;
    commonBlocks: NotificationCommonBlocks;
    csvUrls: AttachmentUrl[];
    failures?: NotificationPayloadBase['page'] extends infer _
        ? NotificationPayloadBase['page'] extends { failures?: infer F }
            ? F
            : never
        : never;
}): SlackPostMessagePayload {
    const {
        organizationUuid,
        channel,
        schedulerName,
        commonBlocks,
        csvUrls,
        failures,
    } = params;

    const blocks = getDashboardCsvResultsBlocks({
        ...commonBlocks,
        csvUrls,
        failures,
    });

    return {
        organizationUuid,
        text: schedulerName,
        channel,
        blocks,
    };
}

export function buildSlackPdfFilePayload(params: {
    organizationUuid: string;
    file: Buffer;
    schedulerName: string;
    channelId: string;
    threadTs?: string;
}): SlackPostFilePayload {
    const {
        organizationUuid,
        file,
        schedulerName,
        channelId,
        threadTs,
    } = params;

    return {
        organizationUuid,
        file,
        title: schedulerName,
        channelId,
        threadTs,
        filename: `${schedulerName}.pdf`,
        fileType: 'pdf',
    };
}

// ---------------------------------------------------------------------------
// Webhook payload builders (MS Teams / Google Chat share the same shape)
// ---------------------------------------------------------------------------

export type WebhookImagePayload = {
    webhookUrl: string;
    title: string;
    name: string;
    description: string | undefined;
    ctaUrl: string;
    image: string;
    footer: string;
    pdfUrl?: string;
    thresholds?: ThresholdOptions[];
};

export function buildWebhookImagePayload(params: {
    webhookUrl: string;
    commonBlocks: NotificationCommonBlocks;
    imageUrl: string;
    pdfUrl?: string;
    thresholds?: ThresholdOptions[];
}): WebhookImagePayload {
    const { webhookUrl, commonBlocks, imageUrl, pdfUrl, thresholds } = params;

    return {
        webhookUrl,
        title: commonBlocks.title,
        name: commonBlocks.name,
        description: commonBlocks.description || undefined,
        ctaUrl: commonBlocks.ctaUrl,
        image: imageUrl,
        footer: commonBlocks.footerMarkdown,
        pdfUrl,
        thresholds,
    };
}

export type WebhookCsvPayload = {
    webhookUrl: string;
    title: string;
    name: string;
    description: string | undefined;
    ctaUrl: string;
    csvUrl: AttachmentUrl;
    footer: string;
};

export function buildWebhookCsvPayload(params: {
    webhookUrl: string;
    commonBlocks: NotificationCommonBlocks;
    csvUrl: AttachmentUrl;
}): WebhookCsvPayload {
    const { webhookUrl, commonBlocks, csvUrl } = params;

    return {
        webhookUrl,
        title: commonBlocks.title,
        name: commonBlocks.name,
        description: commonBlocks.description || undefined,
        ctaUrl: commonBlocks.ctaUrl,
        csvUrl,
        footer: commonBlocks.footerMarkdown,
    };
}

export type WebhookCsvsPayload = {
    webhookUrl: string;
    title: string;
    name: string;
    description: string | undefined;
    ctaUrl: string;
    csvUrls: AttachmentUrl[];
    footer: string;
    failures?: NotificationPayloadBase['page'] extends infer _
        ? NotificationPayloadBase['page'] extends { failures?: infer F }
            ? F
            : never
        : never;
};

export function buildWebhookCsvsPayload(params: {
    webhookUrl: string;
    commonBlocks: NotificationCommonBlocks;
    csvUrls: AttachmentUrl[];
    failures?: NotificationPayloadBase['page'] extends infer _
        ? NotificationPayloadBase['page'] extends { failures?: infer F }
            ? F
            : never
        : never;
}): WebhookCsvsPayload {
    const { webhookUrl, commonBlocks, csvUrls, failures } = params;

    return {
        webhookUrl,
        title: commonBlocks.title,
        name: commonBlocks.name,
        description: commonBlocks.description || undefined,
        ctaUrl: commonBlocks.ctaUrl,
        csvUrls,
        footer: commonBlocks.footerMarkdown,
        failures,
    };
}

// ---------------------------------------------------------------------------
// Failure & logging details
// ---------------------------------------------------------------------------

export type SchedulerLogDetails = {
    projectUuid: string;
    organizationUuid: string;
    createdByUserUuid: string;
};

export function buildSchedulerLogDetails(params: {
    projectUuid: string;
    organizationUuid: string;
    userUuid: string;
}): SchedulerLogDetails {
    return {
        projectUuid: params.projectUuid,
        organizationUuid: params.organizationUuid,
        createdByUserUuid: params.userUuid,
    };
}

export type SchedulerErrorLogDetails = SchedulerLogDetails & {
    error: string;
};

export function buildSchedulerErrorLogDetails<T extends Record<string, unknown> = Record<string, unknown>>(params: {
    error: unknown;
    projectUuid: string;
    organizationUuid: string;
    userUuid: string;
    formatError?: (e: unknown) => string;
    extras?: T;
}): SchedulerErrorLogDetails & T {
    const errorMessage = params.formatError
        ? params.formatError(params.error)
        : params.error instanceof Error
          ? params.error.message
          : String(params.error);

    return {
        error: errorMessage,
        projectUuid: params.projectUuid,
        organizationUuid: params.organizationUuid,
        createdByUserUuid: params.userUuid,
        ...(params.extras ?? ({} as T)),
    };
}

// ---------------------------------------------------------------------------
// Batch delivery plan
//
// These helpers encapsulate the per-channel logic for building single-target
// payloads from a batch, aggregating DeliveryResult[] and deciding whether
// to raise a total failure / partial failure / success event. The actual
// I/O (calling the client, sending failure notifications) still happens in
// SchedulerTask.
// ---------------------------------------------------------------------------

export type BatchTarget<T extends { targetUuid?: string; target: string }> =
    T;

export function buildSingleSlackTargetPayload<
    T extends { schedulerSlackTargetUuid: string; channel: string },
>(
    base: Omit<T, 'schedulerSlackTargetUuid' | 'channel'>,
    target: Pick<T, 'schedulerSlackTargetUuid' | 'channel'>,
): T {
    return {
        ...(base as object),
        schedulerSlackTargetUuid: target.schedulerSlackTargetUuid,
        channel: target.channel,
    } as T;
}

export function buildSingleEmailTargetPayload<
    T extends { schedulerEmailTargetUuid: string; recipient: string },
>(
    base: Omit<T, 'schedulerEmailTargetUuid' | 'recipient'>,
    target: Pick<T, 'schedulerEmailTargetUuid' | 'recipient'>,
): T {
    return {
        ...(base as object),
        schedulerEmailTargetUuid: target.schedulerEmailTargetUuid,
        recipient: target.recipient,
    } as T;
}

export function buildSingleMsTeamsTargetPayload<
    T extends { schedulerMsTeamsTargetUuid: string; webhook: string },
>(
    base: Omit<T, 'schedulerMsTeamsTargetUuid' | 'webhook'>,
    target: Pick<T, 'schedulerMsTeamsTargetUuid' | 'webhook'>,
): T {
    return {
        ...(base as object),
        schedulerMsTeamsTargetUuid: target.schedulerMsTeamsTargetUuid,
        webhook: target.webhook,
    } as T;
}

export function buildSingleGoogleChatTargetPayload<
    T extends {
        schedulerGoogleChatTargetUuid: string;
        googleChatWebhook: string;
    },
>(
    base: Omit<T, 'schedulerGoogleChatTargetUuid' | 'googleChatWebhook'>,
    target: Pick<
        T,
        'schedulerGoogleChatTargetUuid' | 'googleChatWebhook'
    >,
): T {
    return {
        ...(base as object),
        schedulerGoogleChatTargetUuid: target.schedulerGoogleChatTargetUuid,
        googleChatWebhook: target.googleChatWebhook,
    } as T;
}

export type ChannelTargetKey =
    | 'channel'
    | 'recipient'
    | 'webhook'
    | 'googleChatWebhook';

export function collectDeliveryResults<TTarget>(params: {
    targets: TTarget[];
    settledResults: PromiseSettledResult<TTarget>[];
    getTarget: (target: TTarget) => {
        targetValue: string;
        targetUuid: string | undefined;
    };
    getErrorMessage: (reason: unknown) => string;
}): DeliveryResult[] {
    return params.settledResults.map((result, index) => {
        const target = params.targets[index];
        const { targetValue, targetUuid } = params.getTarget(target);
        if (result.status === 'fulfilled') {
            return {
                target: targetValue,
                targetUuid,
                success: true,
            };
        }
        return {
            target: targetValue,
            targetUuid,
            success: false,
            error: params.getErrorMessage(result.reason),
        };
    });
}

export function buildBatchDeliveryResult<TType extends BatchDeliveryResult['type']>(
    type: TType,
    results: DeliveryResult[],
): BatchDeliveryResult & { type: TType } {
    const succeeded = results.filter((r) => r.success).length;
    const failed = results.length - succeeded;
    return {
        type,
        total: results.length,
        succeeded,
        failed,
        results,
    };
}

export type BatchStartedLogDetails = SchedulerLogDetails & {
    targetCount: number;
};

export function buildBatchStartedLogDetails(params: {
    projectUuid: string;
    organizationUuid: string;
    userUuid: string;
    targetCount: number;
}): BatchStartedLogDetails {
    return {
        projectUuid: params.projectUuid,
        organizationUuid: params.organizationUuid,
        createdByUserUuid: params.userUuid,
        targetCount: params.targetCount,
    };
}

export type BatchCompletedLogDetails = SchedulerLogDetails & {
    batchResult: BatchDeliveryResult;
};

export function buildBatchCompletedLogDetails(params: {
    projectUuid: string;
    organizationUuid: string;
    userUuid: string;
    batchResult: BatchDeliveryResult;
}): BatchCompletedLogDetails {
    return {
        projectUuid: params.projectUuid,
        organizationUuid: params.organizationUuid,
        createdByUserUuid: params.userUuid,
        batchResult: params.batchResult,
    };
}

export type BatchTotalFailureLogDetails = SchedulerErrorLogDetails & {
    batchResult: BatchDeliveryResult;
    slackErrorCodes?: string[];
};

export function buildBatchTotalFailureLogDetails(params: {
    projectUuid: string;
    organizationUuid: string;
    userUuid: string;
    errorMessage: string;
    batchResult: BatchDeliveryResult;
    slackErrorCodes?: string[];
}): BatchTotalFailureLogDetails {
    return {
        projectUuid: params.projectUuid,
        organizationUuid: params.organizationUuid,
        createdByUserUuid: params.userUuid,
        error: params.errorMessage,
        batchResult: params.batchResult,
        ...(params.slackErrorCodes && params.slackErrorCodes.length > 0
            ? { slackErrorCodes: params.slackErrorCodes }
            : {}),
    };
}

export type BatchPartialFailureLogDetails = SchedulerLogDetails & {
    partialFailure: true;
    batchResult: BatchDeliveryResult;
};

export function buildBatchPartialFailureLogDetails(params: {
    projectUuid: string;
    organizationUuid: string;
    userUuid: string;
    batchResult: BatchDeliveryResult;
}): BatchPartialFailureLogDetails {
    return {
        projectUuid: params.projectUuid,
        organizationUuid: params.organizationUuid,
        createdByUserUuid: params.userUuid,
        partialFailure: true,
        batchResult: params.batchResult,
    };
}

// Translate aggregated slack failures into a single error message + codes
export function aggregateSlackBatchFailure(params: {
    settledResults: PromiseSettledResult<unknown>[];
    translate: (e: unknown) =>
        | { slackErrorCode: string; error: string }
        | null
        | undefined;
}): { batchErrorMessage: string; slackErrorCodes: string[] } {
    const translatedByCode = new Map<string, string>();
    for (const r of params.settledResults) {
        if (r.status === 'rejected') {
            const t = params.translate(r.reason);
            if (t) translatedByCode.set(t.slackErrorCode, t.error);
        }
    }
    const batchErrorMessage =
        translatedByCode.size > 0
            ? `All Slack deliveries failed: ${[
                  ...translatedByCode.values(),
              ].join(' ')}`
            : 'All Slack deliveries failed';
    return {
        batchErrorMessage,
        slackErrorCodes: [...translatedByCode.keys()],
    };
}

export function buildGenericBatchFailureMessage(
    label: string,
    results: DeliveryResult[],
): string {
    return `All ${label} deliveries failed: ${results
        .map((r) => r.error)
        .filter(Boolean)
        .join(', ')}`;
}

// handleScheduledDelivery-level log details, not strictly batch but lives here
// because it's still an aggregation concern.
export function buildNoTargetsLogDetails(params: {
    projectUuid: string;
    organizationUuid: string;
    userUuid: string;
}): SchedulerLogDetails & {
    partialFailures: [{ type: PartialFailureType.MISSING_TARGETS }];
} {
    return {
        projectUuid: params.projectUuid,
        organizationUuid: params.organizationUuid,
        createdByUserUuid: params.userUuid,
        partialFailures: [{ type: PartialFailureType.MISSING_TARGETS }],
    };
}

export function buildScheduledDeliveryCompletedLogDetails(params: {
    projectUuid: string;
    organizationUuid: string;
    userUuid: string;
    partialFailures?: NotificationPayloadBase['page'] extends infer _
        ? NotificationPayloadBase['page'] extends { failures?: infer F }
            ? F
            : never
        : never;
}): SchedulerLogDetails & { partialFailures?: unknown } {
    const { partialFailures, projectUuid, organizationUuid, userUuid } =
        params;
    return {
        projectUuid,
        organizationUuid,
        createdByUserUuid: userUuid,
        ...(partialFailures && partialFailures.length > 0
            ? { partialFailures }
            : {}),
    };
}

export type SchedulerThresholdLogDetails = SchedulerLogDetails & {
    thresholdStatus: 'NOT_MET';
    thresholdFieldId: string;
    thresholdOperator: string;
    thresholdValue: number;
    evaluatedParsedValue: number | null;
    rowCount: number;
};

export function buildScheduledDeliveryThresholdNotMetLogDetails(params: {
    projectUuid: string;
    organizationUuid: string;
    userUuid: string;
    thresholdFieldId: string;
    thresholdOperator: string;
    thresholdValue: number;
    evaluatedParsedValue: number | null;
    rowCount: number;
}): SchedulerThresholdLogDetails {
    return {
        projectUuid: params.projectUuid,
        organizationUuid: params.organizationUuid,
        createdByUserUuid: params.userUuid,
        thresholdStatus: 'NOT_MET',
        thresholdFieldId: params.thresholdFieldId,
        thresholdOperator: params.thresholdOperator,
        thresholdValue: params.thresholdValue,
        evaluatedParsedValue: params.evaluatedParsedValue,
        rowCount: params.rowCount,
    };
}

// ---------------------------------------------------------------------------
// handleScheduledDelivery top-level log details
// ---------------------------------------------------------------------------

export type SchedulerDisabledLogDetails = SchedulerErrorLogDetails;

export function buildSchedulerDisabledLogDetails(params: {
    projectUuid: string;
    organizationUuid: string;
    userUuid: string;
}): SchedulerDisabledLogDetails {
    return {
        projectUuid: params.projectUuid,
        organizationUuid: params.organizationUuid,
        createdByUserUuid: params.userUuid,
        error: `Scheduler is disabled, skipping scheduled delivery.`,
    };
}

export type ScheduledDeliveryErrorLogDetails = SchedulerErrorLogDetails & {
    slackErrorCode?: string;
};

export function buildScheduledDeliveryErrorLogDetails(params: {
    projectUuid: string;
    organizationUuid: string;
    userUuid: string;
    error: unknown;
    formatError: (e: unknown) => string;
    slackErrorCode?: string;
}): ScheduledDeliveryErrorLogDetails {
    const base = {
        projectUuid: params.projectUuid,
        organizationUuid: params.organizationUuid,
        createdByUserUuid: params.userUuid,
    };
    return {
        ...base,
        error: params.formatError(params.error),
        ...(params.slackErrorCode ? { slackErrorCode: params.slackErrorCode } : {}),
    };
}

// ---------------------------------------------------------------------------
// Scheduled-delivery failure notification helpers
// ---------------------------------------------------------------------------

export type SchedulerFailureUrlParts = {
    siteUrl: string;
    projectUuid: string;
    savedChartUuid?: string | null;
    dashboardUuid?: string | null;
};

export function buildSchedulerDeliveryFailureUrl(
    deliveryPlan: Pick<DeliveryPlan, 'schedulerUuid'>,
    {
        siteUrl,
        projectUuid,
        savedChartUuid,
        dashboardUuid,
    }: SchedulerFailureUrlParts,
): string {
    const schedulerUrlParam = buildSchedulerUuidParam(
        deliveryPlan,
        'scheduler_uuid',
    );
    if (savedChartUuid || dashboardUuid) {
        return `${siteUrl}/projects/${projectUuid}/${
            savedChartUuid ? 'saved' : 'dashboards'
        }/${savedChartUuid || dashboardUuid}/view?${schedulerUrlParam}`;
    }
    return siteUrl;
}
