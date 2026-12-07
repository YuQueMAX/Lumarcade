import { Alert, Button, Stack, Text, TextInput } from "@mantine/core";
import { IconKey as Key, IconLockOpen as Unlock } from "@tabler/icons-react";
import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { useSetVaultPassphraseMutation, useUnlockVaultMutation } from "../../api_client/vault/hooks";
import { PasswordInput } from "../form/PasswordInput";
import classes from "./VaultEntryPanel.module.css";

/** Setting the space's passphrase for the first time, or unlocking it. */
export function VaultUnlockPanel({
  hasPassphrase,
  onUnlocked,
}: Readonly<{ hasPassphrase: boolean; onUnlocked: (grant: string) => void }>) {
  const { t } = useTranslation();
  const [passphrase, setPassphrase] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [problem, setProblem] = useState<string | null>(null);

  const unlock = useUnlockVaultMutation();
  const savePassphrase = useSetVaultPassphraseMutation({ reportsErrors: true });

  const submit = () => {
    setProblem(null);
    if (!hasPassphrase) {
      if (passphrase.length < 8) {
        setProblem(t("vault.passphraseTooShort"));
        return;
      }
      if (passphrase !== confirmation) {
        setProblem(t("vault.passphraseMismatch"));
        return;
      }
      savePassphrase.mutate(
        { passphrase },
        {
          onSuccess: () => onUnlocked(""),
          onError: () => setProblem(t("vault.setupFailed")),
        }
      );
      return;
    }
    unlock.mutate(passphrase, {
      onSuccess: data => {
        setPassphrase("");
        onUnlocked(data.token);
      },
      onError: () => setProblem(t("vault.wrongPassphrase")),
    });
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "Enter") submit();
  };

  return (
    <Stack gap="sm">
      {!hasPassphrase ? (
        <Text size="sm" c="dimmed" ta="center">
          {t("vault.setupExplanation")}
        </Text>
      ) : null}
      <PasswordInput
        size="md"
        radius="md"
        label={hasPassphrase ? t("vault.passphrase") : t("vault.newPassphrase")}
        value={passphrase}
        onChange={event => setPassphrase(event.currentTarget.value)}
        onKeyDown={handleKeyDown}
        autoComplete={hasPassphrase ? "current-password" : "new-password"}
      />
      {!hasPassphrase && (
        <PasswordInput
          size="md"
          radius="md"
          label={t("vault.repeatPassphrase")}
          value={confirmation}
          onChange={event => setConfirmation(event.currentTarget.value)}
          onKeyDown={handleKeyDown}
          autoComplete="new-password"
        />
      )}
      {problem && (
        <Alert color="red" variant="light" radius="md" title={t("vault.problem")}>
          {problem}
        </Alert>
      )}
      <Button
        size="md"
        radius="xl"
        fullWidth
        leftSection={hasPassphrase ? <Unlock size={18} /> : <Key size={18} />}
        onClick={submit}
        loading={unlock.isPending || savePassphrase.isPending}
      >
        {hasPassphrase ? t("vault.unlock") : t("vault.savePassphrase")}
      </Button>
      <Text size="xs" c="dimmed" className={classes.footerNote}>
        {t("vault.notEncryption")}
      </Text>
    </Stack>
  );
}

/** The current passphrase, changed from inside an unlocked space. */
export function VaultChangePassphrase({ onChanged }: Readonly<{ onChanged: () => void }>) {
  const { t } = useTranslation();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const savePassphrase = useSetVaultPassphraseMutation({ reportsErrors: true });

  return (
    <Stack gap="xs">
      <TextInput
        label={t("vault.currentPassphrase")}
        value={current}
        onChange={event => setCurrent(event.currentTarget.value)}
        type="password"
      />
      <PasswordInput
        label={t("vault.newPassphrase")}
        value={next}
        onChange={event => setNext(event.currentTarget.value)}
        autoComplete="new-password"
      />
      <Button
        variant="light"
        loading={savePassphrase.isPending}
        onClick={() =>
          savePassphrase.mutate(
            { passphrase: next, current_passphrase: current },
            {
              onSuccess: () => {
                setCurrent("");
                setNext("");
                onChanged();
              },
            }
          )
        }
      >
        {t("vault.changePassphrase")}
      </Button>
    </Stack>
  );
}
