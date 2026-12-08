import { Button, Group, SimpleGrid, Stack, Text } from "@mantine/core";
import { IconPlayerPlayFilled as Play, IconArrowsShuffle as Shuffle } from "@tabler/icons-react";
import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { useVaultRoamQuery } from "../../api_client/vault/hooks";
import { ErrorState } from "../common/ErrorState";
import { PageLoader } from "../common/PageLoader";
import classes from "./VaultBrowser.module.css";
import { VaultItemTile } from "./VaultItemTile";
import { VaultViewer } from "./VaultViewer";

/** How many ids a draw remembers, so the next batch keeps moving. */
const REMEMBER = 50;

type Props = Readonly<{
  grant: string;
  albumId: number | null;
  albumLabel: string;
  secondsPerItem: number;
  onExit: () => void;
}>;

/**
 * The private space's roam: a random batch of the whole space or of one album, drawn again on
 * demand, opened one by one or played through without leaving the page.
 */
export function VaultRoamPanel({ grant, albumId, albumLabel, secondsPerItem, onExit }: Props) {
  const { t } = useTranslation();
  const [exclude, setExclude] = useState<number[]>([]);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const roam = useVaultRoamQuery(albumId, exclude, grant);
  const items = roam.data ?? [];

  const drawNext = () => {
    setViewerIndex(null);
    setPlaying(false);
    // An exhausted draw starts the roam over rather than leaving the panel empty.
    setExclude(previous => (items.length === 0 ? [] : [...items.map(item => item.id), ...previous].slice(0, REMEMBER)));
  };

  return (
    <Stack gap="sm">
      <div className={classes.roamBar}>
        <Stack gap={2}>
          <Text fw={600}>{t("vault.roam")}</Text>
          <Text size="xs" c="dimmed">
            {t("vault.roamExplanation", { album: albumLabel })}
          </Text>
        </Stack>
        <Group gap="xs" wrap="wrap">
          <Button
            variant="default"
            size="compact-md"
            leftSection={<Shuffle size={16} />}
            loading={roam.isFetching}
            onClick={drawNext}
          >
            {t("vault.roamNext")}
          </Button>
          {items.length > 1 ? (
            <Button
              size="compact-md"
              leftSection={<Play size={16} />}
              onClick={() => {
                setPlaying(true);
                setViewerIndex(0);
              }}
            >
              {t("vault.playAll")}
            </Button>
          ) : null}
          <Button variant="subtle" size="compact-md" onClick={onExit}>
            {t("vault.roamExit")}
          </Button>
        </Group>
      </div>

      {roam.isPending ? (
        <PageLoader />
      ) : roam.isError ? (
        <ErrorState compact failure={{ onRetry: () => void roam.refetch(), retrying: roam.isFetching }} />
      ) : items.length === 0 ? (
        <Text size="sm" c="dimmed" className={classes.empty}>
          {t("vault.roamEmpty")}
        </Text>
      ) : (
        <SimpleGrid cols={{ base: 3, sm: 4, md: 5 }} spacing={3}>
          {items.map((item, index) => (
            <VaultItemTile
              key={item.id}
              item={item}
              selected={false}
              selectionMode={false}
              previewing={false}
              onOpen={() => {
                setPlaying(false);
                setViewerIndex(index);
              }}
            />
          ))}
        </SimpleGrid>
      )}

      {viewerIndex !== null && items[viewerIndex] ? (
        <VaultViewer
          items={items}
          index={viewerIndex}
          onClose={() => {
            setViewerIndex(null);
            setPlaying(false);
          }}
          onIndex={setViewerIndex}
          deleting={false}
          playing={playing}
          onPlayingChange={setPlaying}
          secondsPerItem={secondsPerItem}
        />
      ) : null}
    </Stack>
  );
}
