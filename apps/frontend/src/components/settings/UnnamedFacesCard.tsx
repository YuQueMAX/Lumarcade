import { Alert, Anchor, Button, Group, Text } from "@mantine/core";
import { IconUsers } from "@tabler/icons-react";
import { Link } from "@tanstack/react-router";
import React from "react";
import { useTranslation } from "react-i18next";

type Props = Readonly<{ faces: number; people: number }>;

export function UnnamedFacesCard({ faces, people }: Props) {
  const { t } = useTranslation();
  if (faces <= 0 || people > 0) return null;

  return (
    <Alert icon={<IconUsers size={18} />} color="brand" variant="light" title={t("libraryhealth.unnamedfaces.title")}>
      <Group justify="space-between" align="center" gap="sm" wrap="wrap">
        <Text size="sm">{t("libraryhealth.unnamedfaces.text", { count: faces })}</Text>
        <Anchor component={Link} to="/faces">
          <Button size="xs">{t("libraryhealth.unnamedfaces.action")}</Button>
        </Anchor>
      </Group>
    </Alert>
  );
}
