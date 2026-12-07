import { userKeys, type User } from "@librephotos/api-client";
import { Stack, Tabs, Title } from "@mantine/core";
import { useQueryClient } from "@tanstack/react-query";
import React, { useEffect, useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { useAccessToken } from "../../api_client/auth";
import { useApplyDateRules } from "../../api_client/jobs/hooks";
import { useFetchUserSelfDetailsQuery } from "../../api_client/user/hooks";
import { PageHeader } from "../PageHeader";
import { SettingsPageFrame } from "../SettingsPageFrame";
import { ApplyDateRulesOffer } from "./ApplyDateRulesOffer";
import { CaptionContextCard } from "./CaptionContextCard";
import { ConfigBurstDetection } from "./ConfigBurstDetection";
import { ConfigDateTime } from "./ConfigDateTime";
import { DatabaseMaintenanceCard } from "./DatabaseMaintenanceCard";
import { DuplicateDetectionCard } from "./DuplicateDetectionCard";
import { ExperimentalOptionsCard } from "./ExperimentalOptionsCard";
import { FaceOptionsCard } from "./FaceOptionsCard";
import { InterfaceCard } from "./InterfaceCard";
import { MetadataOptionsCard } from "./MetadataOptionsCard";
import { OutOfLibraryCard } from "./OutOfLibraryCard";
import { PublicGalleryCard } from "./PublicGalleryCard";
import { PublicSharingDefaultsCard } from "./PublicSharingDefaultsCard";
import { RightsDefaultCard } from "./RightsDefaultCard";
import { SaveChangesDialog } from "./SaveChangesDialog";
import { ScanOptionsCard } from "./ScanOptionsCard";
import { SETTINGS_SECTIONS } from "./sectionIds";
import { SettingsCard } from "./SettingsCard";
import { SectionLink, SettingsSection } from "./SettingsSection";
import { UserSharingCard } from "./UserSharingCard";
import { useUserSettingsDraft } from "./useUserSettingsDraft";
import { VideoPlaybackCard } from "./VideoPlaybackCard";

type SettingsTab = "general" | "scan" | "faces" | "advanced";

const SETTINGS_TABS: readonly SettingsTab[] = ["general", "scan", "faces", "advanced"];
const isSettingsTab = (val: string | null): val is SettingsTab =>
  val !== null && SETTINGS_TABS.some(tab => tab === val);

const SECTION_TO_TAB: Record<string, SettingsTab> = {
  [SETTINGS_SECTIONS.interface]: "general",
  [SETTINGS_SECTIONS.video]: "general",
  [SETTINGS_SECTIONS.sharing]: "general",
  [SETTINGS_SECTIONS.scan]: "scan",
  [SETTINGS_SECTIONS.duplicates]: "scan",
  [SETTINGS_SECTIONS.burst]: "scan",
  [SETTINGS_SECTIONS.faces]: "faces",
  [SETTINGS_SECTIONS.captions]: "faces",
  [SETTINGS_SECTIONS.metadata]: "advanced",
  [SETTINGS_SECTIONS.datetime]: "advanced",
};

function initialTabFromHash(): SettingsTab {
  if (typeof window === "undefined") return "general";
  const id = window.location.hash.replace(/^#/, "");
  return SECTION_TO_TAB[id] ?? "general";
}

export function Settings() {
  const { data: auth } = useAccessToken();
  const { data: userSelfDetails } = useFetchUserSelfDetailsQuery(auth?.access?.user_id.toString() ?? "");
  const draft = useUserSettingsDraft(userSelfDetails);
  const editedUserDetails = draft.user;
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<SettingsTab>(initialTabFromHash);
  // Saved date rules only apply to new scans: offer to apply them to the library too (#437).
  const [dateRulesSaved, setDateRulesSaved] = useState(false);
  const applyDateRules = useApplyDateRules();

  useEffect(() => {
    if (auth?.access?.user_id) {
      void queryClient.invalidateQueries({ queryKey: userKeys.selfDetails() });
    }
  }, [auth?.access?.user_id, queryClient]);

  if (!userSelfDetails || !editedUserDetails) {
    return null;
  }

  const edit = (patch: Partial<User>) => draft.edit(user => ({ ...user, ...patch }));
  const cardProps = { user: editedUserDetails, onChange: edit };

  return (
    <SettingsPageFrame header={<PageHeader title={t("settings.header")} />}>
      <Tabs
        value={activeTab}
        onChange={val => {
          if (isSettingsTab(val)) setActiveTab(val);
        }}
        variant="pills"
        keepMounted
      >
        <Tabs.List mb="md">
          <Tabs.Tab value="general">{t("settings.tabGeneral")}</Tabs.Tab>
          <Tabs.Tab value="scan">{t("settings.tabScan")}</Tabs.Tab>
          <Tabs.Tab value="faces">{t("settings.tabFaces")}</Tabs.Tab>
          <Tabs.Tab value="advanced">{t("settings.tabAdvanced")}</Tabs.Tab>
        </Tabs.List>

        <Tabs.Panel value="general">
          <Stack>
            <SettingsSection id={SETTINGS_SECTIONS.interface}>
              <InterfaceCard {...cardProps} />
            </SettingsSection>
            <SettingsSection id={SETTINGS_SECTIONS.video}>
              <SettingsCard>
                <Title order={4} mb={16}>
                  <Trans i18nKey="settings.videoplayback" />
                  <SectionLink />
                </Title>
                <VideoPlaybackCard {...cardProps} />
              </SettingsCard>
            </SettingsSection>
            <SettingsSection id={SETTINGS_SECTIONS.sharing}>
              <UserSharingCard {...cardProps} />
              <PublicSharingDefaultsCard {...cardProps} />
              <PublicGalleryCard {...cardProps} />
            </SettingsSection>
          </Stack>
        </Tabs.Panel>

        <Tabs.Panel value="scan">
          <Stack>
            <SettingsSection id={SETTINGS_SECTIONS.scan}>
              <ScanOptionsCard {...cardProps} />
            </SettingsSection>
            <SettingsSection id={SETTINGS_SECTIONS.duplicates}>
              <DuplicateDetectionCard {...cardProps} />
            </SettingsSection>
            <SettingsSection id={SETTINGS_SECTIONS.burst}>
              <SettingsCard>
                <ConfigBurstDetection
                  value={editedUserDetails.burst_detection_rules}
                  onChange={value => edit({ burst_detection_rules: value })}
                />
              </SettingsCard>
            </SettingsSection>
          </Stack>
        </Tabs.Panel>

        <Tabs.Panel value="faces">
          <Stack>
            <SettingsSection id={SETTINGS_SECTIONS.faces}>
              <FaceOptionsCard {...cardProps} />
            </SettingsSection>
            <SettingsSection id={SETTINGS_SECTIONS.captions}>
              <CaptionContextCard {...cardProps} />
            </SettingsSection>
          </Stack>
        </Tabs.Panel>

        <Tabs.Panel value="advanced">
          <Stack>
            <SettingsSection id={SETTINGS_SECTIONS.metadata}>
              <MetadataOptionsCard {...cardProps} saved={userSelfDetails} />
              <RightsDefaultCard {...cardProps} saved={userSelfDetails} />
            </SettingsSection>
            <SettingsSection id={SETTINGS_SECTIONS.datetime}>
              <SettingsCard>
                <ConfigDateTime
                  value={editedUserDetails.datetime_rules}
                  onChange={value => edit({ datetime_rules: value || "[]" })}
                  notice={
                    dateRulesSaved && (
                      <ApplyDateRulesOffer onApply={applyDateRules.start} onClose={() => setDateRulesSaved(false)} />
                    )
                  }
                />
              </SettingsCard>
            </SettingsSection>
            <OutOfLibraryCard />
            <DatabaseMaintenanceCard />
            <ExperimentalOptionsCard {...cardProps} />
          </Stack>
        </Tabs.Panel>
      </Tabs>

      {/* A refused save keeps the edits and the prompt, so the edits can be fixed. */}
      <SaveChangesDialog
        opened={draft.pending}
        saving={draft.saving}
        onSave={() => {
          const rulesChanged = editedUserDetails.datetime_rules !== userSelfDetails.datetime_rules;
          void draft.save().then(saved => {
            if (saved && rulesChanged) setDateRulesSaved(true);
          });
        }}
        onCancel={draft.discard}
      />
    </SettingsPageFrame>
  );
}
