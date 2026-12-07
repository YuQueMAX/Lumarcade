import { ActionIcon, Tooltip } from "@mantine/core";
import { IconArrowUp } from "@tabler/icons-react";
import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import classes from "./BackToTopButton.module.css";

const SHOW_AFTER_PX = 900;

type BackToTopButtonProps = Readonly<{
  /** Lifts the button when the floating selection bar is visible. */
  lifted?: boolean;
}>;

export function BackToTopButton({ lifted = false }: BackToTopButtonProps) {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(() =>
    typeof window !== "undefined" ? window.scrollY > SHOW_AFTER_PX : false
  );

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > SHOW_AFTER_PX);
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  if (!visible) return null;

  return (
    <Tooltip label={t("photolist.backtotop")} position="left">
      <ActionIcon
        data-testid="back-to-top"
        variant="default"
        size={44}
        radius="xl"
        aria-label={t("photolist.backtotop")}
        className={lifted ? `${classes.button} ${classes.lifted}` : classes.button}
        onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      >
        <IconArrowUp size={20} />
      </ActionIcon>
    </Tooltip>
  );
}
