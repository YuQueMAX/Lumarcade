import { Button, Flex, Group, Modal, Stack, Tabs, Text, Title } from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { IconLock as Lock, IconTrash as Trash } from "@tabler/icons-react";
import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { useDeleteAllAutoAlbumsMutation } from "../../api_client/albums/hooks";
import { useUpgradeTasksQuery } from "../../api_client/jobs/hooks/useUpgradeTasks";
import { useFetchServerStatsQuery, useMoveNotice, useUpdateNotice } from "../../api_client/server/hooks";
import { useCurrentUserSelfDetailsQuery } from "../../api_client/user/hooks/useCurrentUserSelfDetailsQuery";
import { EmptyState } from "../common/EmptyState";
import { PageLoader } from "../common/PageLoader";
import { ErrorReportingCard } from "../errorReports/ErrorReportingCard";
import { JobList } from "../job/JobList";
import { PageHeader } from "../PageHeader";
import { SettingsPageFrame } from "../SettingsPageFrame";
import { AdminUserTable } from "./AdminUserTable";
import { AIRestoreCard } from "./AIRestoreCard";
import { CheckFileContentsTool } from "./CheckFileContentsTool";
import { DeduplicateFacesTool } from "./DeduplicateFacesTool";
import { EmailSettings } from "./EmailSettings";
import { FeaturesCard } from "./FeaturesCard";
import { FinishUpgradeCard } from "./FinishUpgradeCard";
import { IdleScheduleCard } from "./IdleScheduleCard";
import { LookUpPlacesTool } from "./LookUpPlacesTool";
import { MoveToInstalledCard } from "./MoveToInstalledCard";
import { PublicGallerySetting } from "./PublicGallerySetting";
import { ADMIN_SECTIONS } from "./sectionIds";
import { ServerLogsCard } from "./ServerLogsCard";
import { ServiceList } from "./ServiceList";
import { SettingsCard } from "./SettingsCard";
import { SectionLink, SettingsSection } from "./SettingsSection";
import { SiteSettings } from "./SiteSettings";
import { StripThumbnailMetadataTool } from "./StripThumbnailMetadataTool";
import { UpdateAvailableCard } from "./UpdateAvailableCard";

const ADMIN_TOOL_MIN_WIDTH = 120;

function AdminTools() {
  const { t } = useTranslation();
  const { data: serverStats, isLoading } = useFetchServerStatsQuery();
  const { mutate: deleteAllAutoAlbums, isPending } = useDeleteAllAutoAlbumsMutation();
  // Deleting drops every event album of this admin together with its favourite and sharing
  // state, which regenerating cannot bring back, so ask first.
  const [confirmOpen, { open: openConfirm, close: closeConfirm }] = useDisclosure(false);

  const downloadFile = () => {
    // create file in browser
    const fileName = "serverstats";
    const json = JSON.stringify(serverStats, null, 2);
    const blob = new Blob([json], { type: "application/json" });
    const href = URL.createObjectURL(blob);

    // create "a" HTLM element with href to file
    const link = document.createElement("a");
    link.href = href;
    link.download = `${fileName}.json`;
    document.body.appendChild(link);
    link.click();

    // clean up "a" element & remove ObjectURL
    document.body.removeChild(link);
    URL.revokeObjectURL(href);
  };

  return (
    <SettingsCard>
      <Stack>
        <Title order={4}>
          {t("adminarea.admintools")}
          <SectionLink />
        </Title>
        <Flex justify="space-between" align="center" gap="md">
          <Text>{t("adminarea.deleteallautoalbums")}</Text>
          <Button
            color="red"
            variant="outline"
            leftSection={<Trash size={16} />}
            miw={ADMIN_TOOL_MIN_WIDTH}
            loading={isPending}
            onClick={openConfirm}
          >
            {t("adminarea.delete")}
          </Button>
        </Flex>
        <Flex justify="space-between" align="center" gap="md">
          <Text>{t("adminarea.downloadserverstats")}</Text>
          <Button miw={ADMIN_TOOL_MIN_WIDTH} loading={isLoading} onClick={() => downloadFile()}>
            {t("adminarea.download")}
          </Button>
        </Flex>
        <StripThumbnailMetadataTool buttonWidth={ADMIN_TOOL_MIN_WIDTH} />
        <LookUpPlacesTool buttonWidth={ADMIN_TOOL_MIN_WIDTH} />
        <DeduplicateFacesTool buttonWidth={ADMIN_TOOL_MIN_WIDTH} />
        <CheckFileContentsTool buttonWidth={ADMIN_TOOL_MIN_WIDTH} />
      </Stack>
      <Modal
        opened={confirmOpen}
        onClose={closeConfirm}
        centered
        // The modal title is already an h2; a span keeps the heading look without nesting headings.
        title={
          <Text component="span" fw={700} size="lg">
            {t("adminarea.deleteallautoalbums")}
          </Text>
        }
      >
        <Stack>
          <Text size="sm">{t("adminarea.deleteallautoalbumsexplanation")}</Text>
          <Text size="sm" c="red">
            {t("adminarea.cannotbeundone")}
          </Text>
          <Group justify="flex-end">
            <Button variant="default" onClick={closeConfirm}>
              {t("cancel")}
            </Button>
            <Button
              color="red"
              loading={isPending}
              onClick={() => deleteAllAutoAlbums(undefined, { onSettled: closeConfirm })}
            >
              {t("adminarea.delete")}
            </Button>
          </Group>
        </Stack>
      </Modal>
    </SettingsCard>
  );
}

type AdminTab = "general" | "users" | "jobs" | "tools";

const ADMIN_TABS: readonly AdminTab[] = ["general", "users", "jobs", "tools"];
const isAdminTab = (val: string | null): val is AdminTab => val !== null && ADMIN_TABS.some(tab => tab === val);

const ADMIN_SECTION_TO_TAB: Record<string, AdminTab> = {
  [ADMIN_SECTIONS.update]: "general",
  [ADMIN_SECTIONS.move]: "general",
  [ADMIN_SECTIONS.upgrade]: "general",
  [ADMIN_SECTIONS.site]: "general",
  [ADMIN_SECTIONS.features]: "general",
  [ADMIN_SECTIONS.users]: "users",
  [ADMIN_SECTIONS.gallery]: "users",
  [ADMIN_SECTIONS.email]: "users",
  [ADMIN_SECTIONS.jobs]: "jobs",
  [ADMIN_SECTIONS.services]: "jobs",
  [ADMIN_SECTIONS.tools]: "tools",
  [ADMIN_SECTIONS.logs]: "tools",
  [ADMIN_SECTIONS.errors]: "tools",
};

function initialAdminTabFromHash(): AdminTab {
  if (typeof window === "undefined") return "general";
  const id = window.location.hash.replace(/^#/, "");
  return ADMIN_SECTION_TO_TAB[id] ?? "general";
}

export function AdminPage() {
  // isPending, not isLoading: the query stays disabled until the access token resolves, and a
  // disabled query is not "loading", which used to flash the unauthorized state for admins.
  const { data: currentUser, isPending } = useCurrentUserSelfDetailsQuery();
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<AdminTab>(initialAdminTabFromHash);
  // The card heads the page while an update left something to do (#2322).
  const upgradeTasks = useUpgradeTasksQuery({ enabled: currentUser?.is_superuser === true }).data?.tasks ?? [];
  // A newer release is out (#2311), unless skipped or closed this week.
  const update = useUpdateNotice(currentUser?.is_superuser === true);
  const move = useMoveNotice(currentUser?.is_superuser === true);

  if (isPending) {
    return <PageLoader />;
  }

  if (!currentUser?.is_superuser) {
    return (
      <EmptyState
        icon={<Lock size={40} />}
        title={t("adminarea.unauthorized")}
        description={t("adminarea.unauthorizeddescription")}
        actionLabel={t("publicalbum.goHome")}
        actionLink="/"
      />
    );
  }

  return (
    <SettingsPageFrame header={<PageHeader title={t("adminarea.header")} />}>
      <Tabs
        value={activeTab}
        onChange={val => {
          if (isAdminTab(val)) setActiveTab(val);
        }}
        variant="pills"
        keepMounted
      >
        <Tabs.List mb="md">
          <Tabs.Tab value="general">{t("adminarea.tabGeneral")}</Tabs.Tab>
          <Tabs.Tab value="users">{t("adminarea.tabUsers")}</Tabs.Tab>
          <Tabs.Tab value="jobs">{t("adminarea.tabJobs")}</Tabs.Tab>
          <Tabs.Tab value="tools">{t("adminarea.tabTools")}</Tabs.Tab>
        </Tabs.List>

        <Tabs.Panel value="general">
          <Stack>
            {update ? (
              <SettingsSection id={ADMIN_SECTIONS.update}>
                <UpdateAvailableCard status={update} />
              </SettingsSection>
            ) : null}
            {move ? (
              <SettingsSection id={ADMIN_SECTIONS.move}>
                <MoveToInstalledCard status={move} />
              </SettingsSection>
            ) : null}
            {upgradeTasks.length ? (
              <SettingsSection id={ADMIN_SECTIONS.upgrade}>
                <FinishUpgradeCard tasks={upgradeTasks} />
              </SettingsSection>
            ) : null}
            <SettingsSection id={ADMIN_SECTIONS.site}>
              <SiteSettings />
            </SettingsSection>
            <IdleScheduleCard />
            <AIRestoreCard />
            <SettingsSection id={ADMIN_SECTIONS.features}>
              <FeaturesCard />
            </SettingsSection>
          </Stack>
        </Tabs.Panel>

        <Tabs.Panel value="users">
          <Stack>
            <SettingsSection id={ADMIN_SECTIONS.users}>
              <AdminUserTable />
            </SettingsSection>
            <SettingsSection id={ADMIN_SECTIONS.gallery}>
              <PublicGallerySetting />
            </SettingsSection>
            {/* Anchors itself (admin-email). */}
            <EmailSettings />
          </Stack>
        </Tabs.Panel>

        <Tabs.Panel value="jobs">
          <Stack>
            <SettingsSection id={ADMIN_SECTIONS.jobs}>
              <JobList />
            </SettingsSection>
            <SettingsSection id={ADMIN_SECTIONS.services}>
              <ServiceList />
            </SettingsSection>
          </Stack>
        </Tabs.Panel>

        <Tabs.Panel value="tools">
          <Stack>
            <SettingsSection id={ADMIN_SECTIONS.tools}>
              <AdminTools />
            </SettingsSection>
            <SettingsSection id={ADMIN_SECTIONS.logs}>
              <ServerLogsCard />
            </SettingsSection>
            <SettingsSection id={ADMIN_SECTIONS.errors}>
              <ErrorReportingCard />
            </SettingsSection>
          </Stack>
        </Tabs.Panel>
      </Tabs>
    </SettingsPageFrame>
  );
}
