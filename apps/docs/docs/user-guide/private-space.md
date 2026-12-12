---
title: "Private album"
description: "A separate address of the same app, for the photos you moved out of the library"
sidebar_position: 12
---

<Since version="1.7.0.79" />

The private album is the same app opened on a second address: one program, one database, but its own port (8001 by default) and its own passphrase. It shows everything you moved out of the library, and none of it appears in the normal library.

:::caution
A private album keeps things out of the library and the app's lists, not off the disk. It is not encryption. Anyone who can read the LibrePhotos data folder, or who administers this computer, can read the files.
:::

## Opening it

- In the library, open **Private space** from the sidebar, from the account menu (desktop) or from the account sheet (phone). It opens a new tab at the private address.
- **Back to the library** is in the private album's top bar, its account menu and its account sheet; it returns to the library's address.
- Enter the private passphrase. Unlocking lasts three minutes without activity and is renewed while you use it; the page then returns to its lock screen. Five wrong attempts pause unlocking for five minutes.
- The address works on a phone or another computer on the same network: same host as the library, port 8001.

## What is in it

- The photos and videos you moved out of the library, plus any photo already marked out of the library.
- Uploads made from the private album: they join the private set, and the library never lists them.
- The whole app: the timeline by day, videos, albums (events, things, places, people, folders), roam, search, favourites, archive, trash, large files and statistics.
- The private album has its own trash page; the library's trash never lists private items. **Empty trash** stays in the library, because it empties the whole trash.
- Selection actions that would take content out of the private album are not offered there: share, make public, and move to the private space. Album sharing is not offered either.

## What it does not do

- It does not encrypt files, and it does not protect them from someone with access to this computer or its backups.
- It does not show pages that would change the installation itself: settings, admin, jobs, backup and sharing.

## Moving photos in and out

- **In:** select photos or videos in the library, open **More**, and choose **Move to the private space**. They leave the timeline, albums, search and sharing, and appear in the private album.
- **Out:** open **Settings** in the library, find the out-of-library list, and put the items back; they return to the timeline and albums.

## If you forget the passphrase

An administrator cannot recover it. You can replace it from the private album by confirming the old one; without the old passphrase, the items stay locked and unreachable. Keep a backup of the data folder if the contents matter.
