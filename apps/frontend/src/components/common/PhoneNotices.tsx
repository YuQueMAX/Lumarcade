/**
 * Two small honesty notes for the phone (1.6.0.53, offline check fixed in 1.6.0.72).
 *
 * Offline: the app is useless without the server, so say so instead of showing a spinner —
 * but only when the server is really unreachable. `navigator.onLine` alone lies often on a
 * phone (a VPN, a captive portal, or Chrome's own state while the page loads fine), so it is
 * only a hint: the site-settings request that the app already makes is the proof.
 *
 * Not installed: a phone browser hides the way to the home screen.
 */
import { Notification, Stack } from "@mantine/core";
import { useMediaQuery, useNetwork } from "@mantine/hooks";
import { IconCloudOff, IconDeviceMobile } from "@tabler/icons-react";
import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { useGetSettingsQuery } from "../../api_client/settings/hooks";
import { STORAGE_KEYS, useStoredState } from "../../util/storage";

const STORED = z.boolean();

/** Whether the page runs as the installed app rather than in a browser tab. */
function useStandalone(): boolean {
  const [standalone, setStandalone] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(display-mode: standalone)");
    // iOS Safari has no display-mode; it sets navigator.standalone instead.
    const iosStandalone = "standalone" in navigator;
    setStandalone(query.matches || iosStandalone);
    const update = () => setStandalone(query.matches);
    query.addEventListener?.("change", update);
    return () => query.removeEventListener?.("change", update);
  }, []);
  return standalone;
}

export function PhoneNotices({ pathname = window.location.pathname }: Readonly<{ pathname?: string }>) {
  const { t } = useTranslation();
  const isPhone = useMediaQuery("(max-width: 36em)");
  const standalone = useStandalone();
  const { online } = useNetwork();
  const settings = useGetSettingsQuery();
  const [dismissed, setDismissed] = useStoredState(STORAGE_KEYS.installHintDismissed, STORED, false);

  // The browser says offline, and the one request every page makes failed as well: then it is
  // offline. Either half alone is not enough (1.6.0.72).
  const offline = !online && settings.isError;
  const showInstall = isPhone && !standalone && !dismissed && pathname === "/";

  if (!offline && !showInstall) {
    return null;
  }
  return (
    <Stack gap={6} px="xs" pt="xs">
      {offline && (
        <Notification
          icon={<IconCloudOff size={18} />}
          color="orange"
          withCloseButton={false}
          title={t("notices.offline")}
        >
          {t("notices.offlinetext")}
        </Notification>
      )}
      {showInstall && (
        <Notification
          icon={<IconDeviceMobile size={18} />}
          color="brand"
          title={t("notices.install")}
          onClose={() => setDismissed(() => true)}
        >
          {t("notices.installtext")}
        </Notification>
      )}
    </Stack>
  );
}
