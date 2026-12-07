/**
 * 漫游页（1.6.0.77）：每次随机给 5 个（可切仅视频），看完退出仍锁定当前这 5 个，
 * 只有主动点「再来一批」或切换「仅视频」才换新一批。
 */
import type { PigPhoto } from "@librephotos/api-client";
import { Button, Group, Stack, Switch, Text } from "@mantine/core";
import { IconArrowsShuffle } from "@tabler/icons-react";
import { createFileRoute } from "@tanstack/react-router";
import React, { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useRoamPhotosQuery } from "../../api_client/photos/hooks/useRoamPhotosQuery";
import { ErrorState } from "../../components/common/ErrorState";
import { PageLoader } from "../../components/common/PageLoader";
import { SpotLightbox } from "../../components/map/SpotLightbox";
import { PageHeader } from "../../components/PageHeader";
import { RoamFilmstrip } from "../../components/roam/RoamFilmstrip";
import { clearRoamState, loadRoamState, saveRoamState } from "../../components/roam/roamStorage";
import { SettingsPageFrame } from "../../components/SettingsPageFrame";

const REMEMBER = 50;

export const Route = createFileRoute("/_protected/roam")({
  component: RoamPage,
});

function RoamPage() {
  const { t } = useTranslation();
  const [restored] = useState(() => loadRoamState());
  const [lockedBatch, setLockedBatch] = useState<PigPhoto[] | null>(() => restored?.batch ?? null);
  const [shown, setShown] = useState<string[]>(() => restored?.shown ?? []);
  const [videosOnly, setVideosOnly] = useState(() => restored?.videosOnly ?? false);
  const [activeId, setActiveId] = useState<string | null>(() => restored?.activeId ?? null);
  const [openId, setOpenId] = useState<string | null>(null);

  const photos = useRoamPhotosQuery(shown, videosOnly, lockedBatch === null);
  const batch = useMemo(() => lockedBatch ?? photos.data ?? [], [lockedBatch, photos.data]);

  // Persist the active 5-item batch so returning from lightbox or another route keeps the exact same 5 items.
  useEffect(() => {
    if (batch.length === 0) return;
    const validActive = batch.some(photo => photo.id === activeId) ? activeId : (batch[0]?.id ?? null);
    saveRoamState({ batch, activeId: validActive, videosOnly, shown });
  }, [batch, activeId, videosOnly, shown]);

  const header = <PageHeader title={t("roam.title")} />;

  if (lockedBatch === null && photos.isLoading) {
    return (
      <SettingsPageFrame header={header}>
        <PageLoader />
      </SettingsPageFrame>
    );
  }
  if (lockedBatch === null && photos.isError) {
    return (
      <SettingsPageFrame header={header}>
        <ErrorState failure={{ onRetry: () => void photos.refetch(), retrying: photos.isFetching }} />
      </SettingsPageFrame>
    );
  }

  return (
    <SettingsPageFrame header={header}>
      <Stack gap="md">
        <Group justify="space-between" align="center">
          <Switch
            label={t("roam.videosonly")}
            checked={videosOnly}
            onChange={event => {
              clearRoamState();
              setLockedBatch(null);
              setActiveId(null);
              setVideosOnly(event.currentTarget.checked);
              setShown([]);
            }}
          />
          <Button
            leftSection={<IconArrowsShuffle size={16} />}
            loading={lockedBatch === null && photos.isFetching}
            onClick={() => {
              clearRoamState();
              setLockedBatch(null);
              setActiveId(null);
              setShown(previous => [...batch.map(photo => photo.id), ...previous].slice(0, REMEMBER));
            }}
          >
            {t("roam.next")}
          </Button>
        </Group>
        {batch.length === 0 ? (
          <Text size="sm" c="dimmed">
            {t("roam.empty")}
          </Text>
        ) : (
          <RoamFilmstrip
            photos={batch}
            activeId={activeId}
            onActiveChange={setActiveId}
            keyboardEnabled={openId === null}
            onOpen={photo => {
              setActiveId(photo.id);
              setOpenId(photo.id);
            }}
          />
        )}
      </Stack>

      {openId !== null && (
        <SpotLightbox photos={batch} startId={openId} onActiveChange={setActiveId} onClose={() => setOpenId(null)} />
      )}
    </SettingsPageFrame>
  );
}
