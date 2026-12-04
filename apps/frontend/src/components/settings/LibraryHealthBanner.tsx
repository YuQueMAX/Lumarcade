/**
 * 库体检横幅（1.6.0.64）。
 *
 * 库里 2910 个文件没有拍摄时间时，时间线上它们全落在「无日期」组里，而人不会主动想起来
 * 去「设置 → 库」点「重新读取」。这条横幅把缺口和它的按钮放在库首页，点一次就开始读。
 */
import { Alert, Button, Group, Stack, Text } from "@mantine/core";
import { IconInfoCircle } from "@tabler/icons-react";
import React from "react";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { useLibraryHealthQuery, useRecheckMetadataMutation } from "../../api_client/admin/hooks";
import { STORAGE_KEYS, useStoredState } from "../../util/storage";

const STORED = z.boolean();

export function LibraryHealthBanner() {
  const { t } = useTranslation();
  const { data } = useLibraryHealthQuery();
  const [dismissed, setDismissed] = useStoredState(STORAGE_KEYS.libraryHealthDismissed, STORED, false);
  const recheck = useRecheckMetadataMutation();
  if (!data || dismissed || data.undated === 0) return null;

  return (
    <Alert
      icon={<IconInfoCircle size={18} />}
      color="brand"
      variant="light"
      title={t("libraryhealth.undatedtitle", { count: data.undated })}
      withCloseButton
      onClose={() => setDismissed(() => true)}
    >
      <Stack gap="xs">
        <Text size="sm" visibleFrom="sm">
          {t("libraryhealth.undatedtext")}
        </Text>
        <Group>
          <Button
            size="xs"
            loading={recheck.isPending}
            onClick={() => recheck.mutate(undefined, { onSuccess: () => setDismissed(() => true) })}
          >
            {t("libraryhealth.readmetadata")}
          </Button>
        </Group>
      </Stack>
    </Alert>
  );
}
