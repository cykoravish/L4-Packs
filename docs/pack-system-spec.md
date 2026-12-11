# Pack system spec (client, 10 Dec 2026)

The client (Vishesh) sent this on Discord on 10 Dec 2026, right after he approved the redesigned
source page. It describes how scenepacks and clip packs must work. **Implement it in the
functionality phase**, after the remaining page designs are done. Until then, design the pack
page, preview popup, download flow and upload page so they already fit it.

His priority: "you don't need to stop your current work… keep these requirements in mind while
designing the remaining pages, especially the upload page, pack pages and download interface."

## 1. Scenepacks

- Always **raw** footage (movies, series, anime, games): no upscaling, no frame interpolation.
- Type: `normal` | `parallel` | `custom`. With `custom` the uploader types the type
  (e.g. "Action", "Fight scenes").
- One **complete video**. No separately downloadable clips.
- Fields: source, character, scenepack type, resolution, original fps, duration, file size,
  season + episode (if any), uploader credit, download count.
- **No clip count** for scenepacks (the current preview popup shows one: remove it there).
- User flow: preview the video, then download the whole video.

## 2. Clip packs

- Processing: `raw` | `upscaled` | `interpolated` | `upscaled + interpolated`, plus the actual
  resolution and fps.
- Two formats:
  - **Combined video:** one video file with all clips in it. The uploader types the clip count.
    Preview + download the whole video. No clip selection.
  - **Separate clips:** many video files under one pack. The clip count is automatic (number of
    files). Each clip has a number, its own video preview, a checkbox and its own download.

## 3. Clip selection + ZIP (separate-clip packs on R2 only)

- Select clips (e.g. 03, 07, 15, 21, 35) → "Download selected (ZIP)" builds a ZIP of only those.
- Original files as they are: **no re-encode, no merging**.
- Controls: select one, select all, deselect all, download a single clip, download selected
  ZIP, download full ZIP.
- Show the number of selected clips and their total size before downloading.
- The clip library can be its own section or page so the preview popup stays clean.

## 4. Upload methods (both pack kinds)

- **Direct upload → R2:** scenepack = 1 video, combined clip pack = 1 video, separate clip
  pack = many videos.
- **External link (Mega / Google Drive):** the uploader still gives the thumbnail + all info,
  but no files. Download goes through our normal flow (gateway, count) and then redirects to
  the link. No import into R2. No clip selection / ZIP for these.

## 5. Dynamic upload form (admin)

Steps: 1 scenepack or clip pack → 2 scenepack type / processing → 3 (clip pack only) combined
or separate → 4 direct upload or external link → 5 details + submit. Show only the fields that
apply (a scenepack uploader never sees processing, clip count or multi-file upload; an
external-link uploader never has to upload video files).

## 6. Download limit + sponsor gateway

- **One request = one download**, whatever it contains: a scenepack, a combined pack, one clip,
  a 10-clip ZIP, the full ZIP, or opening an external link.
- The gateway runs **once per request** (10 selected clips = 1 gateway).
- Premium skips the gateway and the free limit. The admin can turn the gateway on/off.
- The free limit and subscription details are still to be decided (open question: 5 per
  day / month / total?).

## 7. Pack page + preview popup

Keep the current approved visual style. Only the info and buttons change with the pack:
- Scenepack: scenepack info + "Download video".
- Combined clip pack: clip count + processing + "Download video".
- Separate clip pack: a way into the clip library (preview / select / download).
- External link pack: a normal download button, no clip library.

## 8. Technical notes (ours, to discuss with the client before building the ZIP)

The client asked us to check how to do the ZIP on Cloudflare without memory problems, timeouts,
extra storage or processing cost. Current thinking (verify the limits before building):

- A Worker has ~128 MB of memory, so it must **stream**, never buffer a ZIP in memory.
- ZIP with **STORE** (no compression): video doesn't compress, so this costs no CPU and keeps
  the files byte-identical.
- **Compute CRC32 + size of each clip at upload time** (in the admin's browser while it
  uploads, or once in a background job) and save them in the DB. Then the Worker only writes
  the ZIP headers and pipes the R2 object bodies through. That is almost no CPU. We also know
  the exact ZIP size up front (`Content-Length`, so the browser shows real progress).
- **ZIP64** is needed above 4 GB / 65,535 entries (4K full-pack ZIPs will pass 4 GB).
- Nothing extra is stored: the ZIP is built on the fly, never saved. R2 has no egress fees.
- Still to check: CPU and duration limits for long streamed responses on the Workers Free
  plan vs Paid ($5, **ask the client first**), and the subrequest / R2-operation limit per
  request (full ZIP of 50+ clips = 50+ R2 reads in one request).
- Fallback: the browser fetches the clips (short-lived signed R2 URLs) and builds the ZIP
  itself (`client-zip` + the File System Access API). That uses no Worker at all, but it is
  weaker on mobile / Safari.
- **Per-clip previews:** a Worker can't run ffmpeg. Plan: play the original clip from R2 (range
  requests, `preload="none"`), with a thumbnail frame captured in the admin's browser at upload
  time. Cheaper low-res previews would need transcoding (Cloudflare Stream is paid → ask first).
- **One download = one request:** issue a short-lived download token after the gateway / limit
  check. The token covers that one request (file, clip list or full ZIP, or external link).
- **Gateway can't be skipped:** the countdown in the browser is only UI. The server stamps the
  request when the download page opens and refuses the token until the sponsor time has passed
  (and checks the free limit at the same moment). Premium users get the token at once.

## Design built (11 Dec, demo)

- `/download/[id]` (`?clips=3,7,8` for picked clips; no param = whole pack / full ZIP):
  sponsor stage (`promos` placement `download-gateway`) + countdown ring that pauses while the
  tab is hidden → "Download now" / "Continue to Mega". Card shows what is being downloaded,
  size, "Counts as 1 download", the free downloads meter (logged in) or a Discord login prompt,
  and a Premium "skip the wait" card. Admin settings mock: `src/lib/mock-download.ts`.
- Every Download button (source rows, preview popup, pack page + dock, clip library: single
  clip, selected ZIP, full ZIP) opens this page.
- Open question for the client: must users log in to download at all, or can guests download
  with the gateway (and only accounts get the free-limit counter)?

## Data model impact (draft)

- `packs`: `kind` (scenepack / clippack), `scenepack_type` (normal / parallel / custom) +
  `scenepack_type_custom`, `processing` (raw / upscaled / interpolated / both, clip packs
  only), `format` (combined / separate, clip packs only), `resolution`, `fps`, `clip_count`
  (typed for combined, derived for separate), plus the existing `host` (r2 / mega / drive),
  `file_key` / `external_url`.
- New `pack_clips`: `pack_id`, `number`, `file_key`, `size_bytes`, `crc32`, `duration`,
  `thumb_key`. Only for separate clip packs on R2.
- CHECKs: a scenepack has no processing / format / clips; external-link packs have no
  `pack_clips` rows.
