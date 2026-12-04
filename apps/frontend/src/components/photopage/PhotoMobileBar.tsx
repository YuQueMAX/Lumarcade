import type { Photo } from "@librephotos/api-client";
import { Flex, UnstyledButton } from "@mantine/core";
import { IconDownload, IconInfoCircle, IconShare, IconStar, IconStarFilled } from "@tabler/icons-react";
import React from "react";
import { useTranslation } from "react-i18next";
import { mediaUrl } from "../../api_client/media/mediaUrl";
import { FAVORITE_COLOR } from "../../uiConstants";
import type { PhotoActions } from "../lightbox/usePhotoActions";
import classes from "./PhotoMobileBar.module.css";

type Props = Readonly<{ photo: Photo; actions: PhotoActions }>;

function BarItem({
  icon,
  label,
  active,
  onClick,
}: Readonly<{ icon: React.ReactNode; label: string; active?: boolean; onClick?: () => void }>) {
  return (
    <UnstyledButton className={classes.item} data-active={active || undefined} onClick={onClick}>
      <span className={classes.icon} aria-hidden>
        {icon}
      </span>
      <span className={classes.label}>{label}</span>
    </UnstyledButton>
  );
}

export function PhotoMobileBar({ photo, actions }: Props) {
  const { t } = useTranslation();
  const details = () =>
    document.getElementById("photo-details")?.scrollIntoView({ behavior: "smooth", block: "start" });
  const fileName = photo.image_path[0]?.split("/").pop();

  return (
    <Flex className={classes.bar} justify="space-around" align="center" hiddenFrom="sm">
      <BarItem
        icon={actions.isFavorite ? <IconStarFilled size={22} color={FAVORITE_COLOR} /> : <IconStar size={22} />}
        label={t("photopage.tiles.favorite")}
        active={actions.isFavorite}
        onClick={actions.toggleFavorite}
      />
      <BarItem icon={<IconShare size={22} />} label={t("photopage.tiles.share")} onClick={actions.openShareLink} />
      <UnstyledButton
        component="a"
        href={mediaUrl.photo(photo.image_hash)}
        download={fileName}
        className={classes.item}
      >
        <span className={classes.icon} aria-hidden>
          <IconDownload size={22} />
        </span>
        <span className={classes.label}>{t("photopage.tiles.download")}</span>
      </UnstyledButton>
      <BarItem icon={<IconInfoCircle size={22} />} label={t("photopage.tiles.details")} onClick={details} />
    </Flex>
  );
}
