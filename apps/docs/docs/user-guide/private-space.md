---
title: "Private space"
description: "Passphrase-protected albums that stay out of the library, search and sharing"
sidebar_position: 12
---

<Since version="1.7.0" />

A private space is a second, separate collection of albums that only opens after you enter its own passphrase. Its items are not in your timeline, albums, search, people or places, and they are not shared with anyone.

:::caution
A private space keeps things out of the app, not off the disk. It is not encryption. Anyone who can read the LibrePhotos data folder, or who administers this computer, can read the files there.
:::

## Setting it up

1. Open **Private space** in the sidebar.
2. Choose a passphrase of at least 8 characters and save it.
3. Unlock with it, then create an album and upload photos or videos.

The passphrase is stored hashed, and it is separate from your account password. Unlocking lasts three minutes without activity; **Lock** ends it immediately, and so does closing the browser session. Five wrong attempts pause unlocking for five minutes.

## What it does

- **Albums and items** are kept in their own storage area, outside your scan folders, so a library scan never picks them up.
- **Nothing leaks**: no vault item appears in the timeline, albums, favourites, search, faces, places, trash or a public link.
- **Uploads** are copied into the private space; the original you uploaded from your computer is untouched.
- **Video** plays with seeking, because the same byte-range support serves it.
- **Deleting** an item or album deletes its copy in the private space. Deleting your account deletes the whole space.

## Moving library photos in

<Since version="1.7.0.37" /> Select photos or videos anywhere in the library, open **More**, and choose **Move to the private space**. They leave the timeline, albums, search and sharing, and appear in the private space without being copied.

The album is optional: the dialog starts on your first private album, and if the space has no album yet it creates one named **Private space**. You can clear the picker to use that default.

## What it does not do

- It does not encrypt files, and it does not protect them from someone with access to this computer or its backups.
- It has no sharing, public links, search or mobile sync.

## If you forget the passphrase

An administrator cannot recover it. You can replace it from **Private space** by confirming the old one; without the old passphrase, the items stay locked and unreachable. Keep a backup of the data folder if the contents matter.
