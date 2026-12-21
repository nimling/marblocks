import type { MarBlock } from "../../model/types";
import type { DrawEnv, DrawKit } from "../../render/blocks";
import type { RenderChild, RenderElement } from "../../render/renderTypes";
import type { BlockDraw } from "../types";
import { gridImage } from "./images";

/** The drawing of the media kinds: video, audio, pdf, file, embed, bookmark, link preview, map, image grid and meeting notes. */
export const drawMedia = (kit: DrawKit): Record<string, BlockDraw> => {
  const { el, icon, option, rem, leafAttrs, renderEmpty, renderCard, renderCaption, hostData, mediaFraming } = kit;

  const EMPTY_HINT = "Set the source from the block menu";

  const renderEmptyMedia = (kind: string): RenderElement => {
    switch (kind) {
      case "video":
        return renderEmpty(
          "video",
          [
            el("span", { class: "mar-be-empty-art" }, [
              el("span", { class: "mar-be-empty-play" }, [icon("play")]),
              el("span", { class: "mar-be-empty-scrub" }),
            ]),
          ],
          "No video yet",
          EMPTY_HINT,
        );
      case "pdf":
        return renderEmpty(
          "page",
          [
            el("span", { class: "mar-be-empty-art" }, [
              el(
                "span",
                { class: "mar-be-empty-sheet" },
                [0, 1, 2, 3, 4].map((i) => el("span", { class: "mar-be-empty-line" }, [], undefined, i)),
              ),
            ]),
          ],
          "No PDF yet",
          EMPTY_HINT,
        );
      case "audio":
        return renderEmpty(
          "row",
          [el("span", { class: "mar-be-empty-thumb" }, [icon("music")])],
          "No audio yet",
          EMPTY_HINT,
        );
      case "file":
        return renderEmpty(
          "row",
          [el("span", { class: "mar-be-empty-thumb" }, [icon("file")])],
          "No file yet",
          EMPTY_HINT,
        );
      default:
        return renderEmpty(
          "browser",
          [
            el("span", { class: "mar-be-empty-art" }, [
              el("span", { class: "mar-be-empty-chrome" }, [
                el("span", { class: "mar-be-empty-dot" }),
                el("span", { class: "mar-be-empty-dot" }),
                el("span", { class: "mar-be-empty-dot" }),
                el("span", { class: "mar-be-empty-url" }),
              ]),
              el("span", { class: "mar-be-empty-viewport" }, [icon(kind === "embed" ? "code" : "globe")]),
            ]),
          ],
          kind === "embed" ? "No embed yet" : "No link yet",
          EMPTY_HINT,
        );
    }
  };

  const renderImageGrid = (env: DrawEnv, block: MarBlock): RenderElement => {
    const o = block.options;
    const columns = Math.min(6, Math.max(1, Number(o.columns) || 3));
    const rows = Math.min(6, Math.max(1, Number(o.rows) || 2));
    const gap = Math.max(0, Number(o.gap) || 0);
    const radius = Math.max(0, Number(o.radius) || 0);
    const showTitle = o.showTitle !== false;
    const images = Array.isArray(o.images) ? o.images.map(gridImage) : [];
    const framing = mediaFraming(o, o.frame, true);
    const className = ["mar-be-image-grid", framing.sizeClass].filter(Boolean).join(" ");
    return el(
      "div",
      showTitle ? { class: className } : leafAttrs(env, block, className),
      [
        showTitle
          ? el(
              "div",
              { class: `mar-be-image-grid-title mar-be-image-grid-title-${String(o.titleSize ?? "md")}` },
              [{ type: "text", key: block.id, block }],
              undefined,
              "title",
            )
          : null,
        el(
          "div",
          {
            class: "mar-be-image-grid-grid",
            contenteditable: "false",
            style: `grid-template-columns:repeat(${columns}, 1fr);gap:${rem(gap)}`,
          },
          Array.from({ length: columns * rows }, (_, i) => {
            const image = images[i] ?? { src: "" };
            const media = mediaFraming(o, image.frame ?? o.frame, true).media;
            return el(
              "div",
              {
                class: image.src ? "mar-be-image-grid-cell" : "mar-be-image-grid-cell mar-be-image-grid-cell-empty",
                style: [`border-radius:${rem(radius)}`, framing.box].filter(Boolean).join(";"),
              },
              image.src ? [el("img", { src: image.src, alt: "", style: media || undefined })] : [],
              undefined,
              i,
            );
          }),
          undefined,
          "grid",
        ),
        renderCaption(block),
      ],
    );
  };

  const renderMeetingNotes = (env: DrawEnv, block: MarBlock): RenderElement => {
    const transcript = option(block, "transcript");
    const recId = option(block, "recId");
    const recording = recId ? env.engine.config.resolveRecordingUrl?.(recId) ?? "" : "";
    return el("div", leafAttrs(env, block, "mar-be-rec-readonly"), [
      el("div", { class: "mar-be-rec-readonly-title" }, ["Transcript"]),
      recording ? el("audio", { src: recording, controls: true, preload: "none" }) : null,
      transcript ? el("div", { class: "mar-be-rec-readonly-text" }, [transcript]) : null,
    ]);
  };

  const renderVideo = (env: DrawEnv, block: MarBlock): RenderElement => {
    const src = option(block, "src");
    const height = Number(block.options.height) || 0;
    const framing = mediaFraming(block.options);
    const framed = !!(framing.box || framing.region);
    const video = (style: string): RenderElement =>
      el("video", {
        src,
        poster: option(block, "poster") || undefined,
        controls: true,
        preload: "metadata",
        class: block.options.fit === false && !framed ? "mar-be-video-auto" : undefined,
        style: style || undefined,
      });
    const sized = height ? `height:${rem(height)}` : "";
    const seconds = Math.max(0, Math.round(Number(block.options.duration) || 0));
    const duration = seconds ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}` : "";
    return el("div", leafAttrs(env, block, ["mar-be-video", framing.sizeClass].filter(Boolean).join(" ")), [
      !src
        ? renderEmptyMedia("video")
        : framed
          ? el("div", { class: "mar-be-video-frame", style: [sized, framing.box].filter(Boolean).join(";") || undefined }, [video(framing.media)])
          : video([sized, framing.media].filter(Boolean).join(";")),
      renderCaption(block, duration),
    ]);
  };

  const renderAudio = (env: DrawEnv, block: MarBlock): RenderElement => {
    const src = option(block, "src");
    const title = option(block, "title") || option(block, "name");
    const description = option(block, "description");
    const cover = option(block, "cover");
    if (!src) return el("div", leafAttrs(env, block, "mar-be-audio"), [renderEmptyMedia("audio")]);
    return el("div", leafAttrs(env, block, "mar-be-audio"), [
      cover ? el("img", { class: "mar-be-audio-cover", src: cover, alt: "" }) : null,
      el("div", { class: "mar-be-audio-body" }, [
        title ? el("div", { class: "mar-be-audio-title" }, [title]) : null,
        description ? el("div", { class: "mar-be-audio-description" }, [description]) : null,
        el("audio", { src, controls: true, preload: "metadata" }),
      ]),
    ]);
  };

  const renderFrame = (
    env: DrawEnv,
    block: MarBlock,
    src: string,
    title: string,
    caption: RenderChild = null,
    fixed = false,
  ): RenderElement => {
    const height = Number(block.options.height) || 384;
    return el("div", leafAttrs(env, block, "mar-be-frame"), [
      src
        ? el("iframe", {
            src,
            title,
            loading: "lazy",
            class: fixed ? "mar-be-frame-static" : undefined,
            style: `height:${rem(height)}`,
          })
        : renderEmptyMedia(block.kind),
      caption,
    ]);
  };

  const renderMap = (env: DrawEnv, block: MarBlock): RenderElement => {
    const lat = Number(block.options.lat ?? 0);
    const lng = Number(block.options.lng ?? 0);
    const zoom = Math.min(19, Math.max(1, Number(block.options.zoom) || 13));
    const label = option(block, "label");
    const address = option(block, "address");
    const span = 360 / 2 ** zoom;
    const dLng = span * 1.5;
    const dLat = span * 0.75 * Math.cos((lat * Math.PI) / 180);
    const bbox = [lng - dLng, lat - dLat, lng + dLng, lat + dLat].join("%2C");
    const caption =
      block.options.variant === "card"
        ? el("div", { class: "mar-be-frame-caption" }, [
            el("div", { class: "mar-be-card-body" }, [
              label ? el("div", { class: "mar-be-card-title" }, [label]) : null,
              address ? el("div", { class: "mar-be-card-description" }, [address]) : null,
            ]),
            el(
              "a",
              {
                class: "mar-be-readonly-link",
                href: `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=${zoom}/${lat}/${lng}`,
                target: "_blank",
                rel: "noopener",
              },
              [icon("open-in-new"), el("span", {}, ["Open in maps"])],
            ),
          ])
        : null;
    return renderFrame(
      env,
      block,
      `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat}%2C${lng}`,
      label || address || "Map",
      caption,
      block.options.interactive !== true,
    );
  };

  const renderLink = (env: DrawEnv, block: MarBlock): RenderElement => {
    const url = option(block, "url");
    if (!url) return el("div", leafAttrs(env, block, "mar-be-card"), [renderEmptyMedia(block.kind)]);
    const host = /^[a-z][a-z0-9+.-]*:\/\/([^/?#]+)/i.exec(url)?.[1] ?? url;
    const resolve = env.engine.config.resolveLinkPreview;
    const preview = hostData<Record<string, unknown>>(env.engine, block.id, `link:${url}`, resolve && (() => resolve(url)));
    const text = (name: string): string => (typeof preview?.[name] === "string" ? (preview[name] as string) : "");
    const label = option(block, "label");
    return renderCard(env, block, {
      thumb: "globe",
      image: text("imageUrl") || undefined,
      title: option(block, "title") || text("title") || host,
      description: option(block, "description") || text("description") || url,
      meta: preview ? host : undefined,
      inline: block.options.display !== "card" && !label,
      label: label || undefined,
    });
  };

  const renderFile = (env: DrawEnv, block: MarBlock): RenderElement => {
    const assetId = option(block, "assetId");
    if (!assetId && !option(block, "url")) {
      return el("div", leafAttrs(env, block, "mar-be-card"), [renderEmptyMedia("file")]);
    }
    const open = env.engine.config.openAsset;
    return renderCard(
      env,
      block,
      { thumb: "file", title: option(block, "name") || "File", meta: option(block, "mimeType"), inline: true },
      assetId && open ? { click: () => open(assetId) } : undefined,
    );
  };

  return {
    video: ({ env, block }) => renderVideo(env, block),
    audio: ({ env, block }) => renderAudio(env, block),
    pdf: ({ env, block }) => renderFrame(env, block, option(block, "src"), option(block, "name") || "PDF"),
    embed: ({ env, block }) => renderFrame(env, block, option(block, "url"), "Embed"),
    map: ({ env, block }) => renderMap(env, block),
    file: ({ env, block }) => renderFile(env, block),
    bookmark: ({ env, block }) => renderLink(env, block),
    linkPreview: ({ env, block }) => renderLink(env, block),
    meetingNotes: ({ env, block }) => renderMeetingNotes(env, block),
    imageGrid: ({ env, block }) => renderImageGrid(env, block),
  };
};
