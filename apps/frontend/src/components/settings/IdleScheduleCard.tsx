import { Badge, Button, Checkbox, Group, SegmentedControl, Stack, Switch, Text, Title, Tooltip } from "@mantine/core";
import { IconMoonStars as Moon, IconRefresh as Reset } from "@tabler/icons-react";
import React from "react";
import { useTranslation } from "react-i18next";
import { useIdleScheduleQuery, useUpdateIdleScheduleMutation } from "../../api_client/server/useIdleSchedule";
import classes from "./IdleScheduleCard.module.css";
import { SettingsCard } from "./SettingsCard";

export function IdleScheduleCard() {
  const { t } = useTranslation();
  const { data } = useIdleScheduleQuery();
  const update = useUpdateIdleScheduleMutation();

  if (!data) return null;

  const peak = Math.max(1, ...data.hourly_hits);
  const quietSet = new Set(data.learned_quiet_hours);
  const slots = Array.from({ length: 24 }, (_, hour) => ({ hour, hits: data.hourly_hits[hour] ?? 0 }));
  const statusBadge = !data.enabled
    ? { color: "gray", label: t("idleschedule.statusOff") }
    : data.currently_yielding
      ? { color: undefined, label: t("idleschedule.statusYielding") }
      : data.currently_idle
        ? { color: "green", label: t("idleschedule.statusIdle") }
        : { color: "green", label: t("idleschedule.statusLearning") };

  return (
    <SettingsCard>
      <Stack gap="sm">
        <Group justify="space-between" wrap="wrap" gap="xs">
          <Group gap="xs">
            <Moon size={18} />
            <Title order={4}>{t("idleschedule.title")}</Title>
          </Group>
          <Badge color={statusBadge.color} variant="light">
            {statusBadge.label}
          </Badge>
        </Group>

        <Text size="sm" c="dimmed">
          {t("idleschedule.description")}
        </Text>

        <Switch
          label={t("idleschedule.enable")}
          checked={data.enabled}
          disabled={update.isPending}
          onChange={event => update.mutate({ enabled: event.currentTarget.checked })}
        />

        {data.enabled ? (
          <>
            <Switch
              label={t("idleschedule.yieldOnActive")}
              description={t("idleschedule.yieldOnActiveDesc")}
              checked={data.yield_on_active}
              disabled={update.isPending}
              onChange={event => update.mutate({ yield_on_active: event.currentTarget.checked })}
            />

            <Group gap="sm" align="center" wrap="wrap">
              <Text size="sm" fw={500}>
                {t("idleschedule.idleMinutes")}
              </Text>
              <SegmentedControl
                size="xs"
                value={String(data.idle_minutes)}
                disabled={update.isPending}
                onChange={val => update.mutate({ idle_minutes: Number(val) })}
                data={[
                  { value: "15", label: t("idleschedule.minutes", { count: 15 }) },
                  { value: "30", label: t("idleschedule.minutes", { count: 30 }) },
                  { value: "60", label: t("idleschedule.minutes", { count: 60 }) },
                ]}
              />
            </Group>

            <Stack gap={6}>
              <Text size="sm" fw={500}>
                {t("idleschedule.tasksTitle")}
              </Text>
              <Group gap="md" wrap="wrap">
                <Checkbox
                  label={t("idleschedule.taskScanPhotos")}
                  checked={data.tasks.scan_photos}
                  disabled={update.isPending}
                  onChange={event => update.mutate({ tasks: { scan_photos: event.currentTarget.checked } })}
                />
                <Checkbox
                  label={t("idleschedule.taskScanFaces")}
                  checked={data.tasks.scan_faces}
                  disabled={update.isPending}
                  onChange={event => update.mutate({ tasks: { scan_faces: event.currentTarget.checked } })}
                />
                <Checkbox
                  label={t("idleschedule.taskClusterFaces")}
                  checked={data.tasks.cluster_faces}
                  disabled={update.isPending}
                  onChange={event => update.mutate({ tasks: { cluster_faces: event.currentTarget.checked } })}
                />
              </Group>
            </Stack>

            <Stack gap={4}>
              <Group justify="space-between" wrap="wrap" gap="xs">
                <Text size="xs" c="dimmed">
                  {t("idleschedule.heatmapHint")}
                </Text>
                <Button
                  variant="subtle"
                  size="compact-xs"
                  leftSection={<Reset size={13} />}
                  loading={update.isPending}
                  onClick={() => update.mutate({ reset_learning: true })}
                >
                  {t("idleschedule.resetLearning")}
                </Button>
              </Group>
              <div className={classes.heatmap} aria-label={t("idleschedule.heatmapHint")}>
                {slots.map(slot => {
                  const isQuiet = quietSet.has(slot.hour);
                  const heightPct = isQuiet ? 22 : Math.max(18, Math.round((slot.hits / peak) * 100));
                  return (
                    <Tooltip
                      key={`hour-${slot.hour}`}
                      label={`${String(slot.hour).padStart(2, "0")}:00 · ${isQuiet ? t("idleschedule.quietSlot") : t("idleschedule.activeSlot")}`}
                    >
                      <div className={classes.hourCol}>
                        <div
                          className={`${classes.bar} ${isQuiet ? classes.barQuiet : classes.barActive}`}
                          style={{ height: `${heightPct}%` }}
                        />
                        <span className={classes.hourLabel}>
                          {slot.hour % 3 === 0 ? String(slot.hour).padStart(2, "0") : ""}
                        </span>
                      </div>
                    </Tooltip>
                  );
                })}
              </div>
            </Stack>
          </>
        ) : null}
      </Stack>
    </SettingsCard>
  );
}
