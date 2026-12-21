import type { BlockMenuHook, ChoiceMeta } from "../../interaction/blockOptions";

const audioLayouts = ["large", "full", "card", "slim", "compact", "meta", "mini"];
const AUDIO_META: ChoiceMeta = {
  large: { icon: "music", desc: "Large player" },
  full: { icon: "music", desc: "Full width" },
  card: { icon: "id-card", desc: "Compact card" },
  slim: { icon: "menu", desc: "Single row" },
  compact: { icon: "menu", desc: "Minimal controls" },
  meta: { icon: "info", desc: "Title and time" },
  mini: { icon: "music", desc: "Tiny inline" },
};
const DISPLAY_META: ChoiceMeta = {
  card: { icon: "id-card", desc: "Large preview card" },
  inline: { icon: "menu", desc: "Small inline row" },
};

export const mediaMenu: BlockMenuHook[] = [
  {
    kinds: ["video"],
    build: ({ options, a, toggle, flag, pick, setOption, sized, framing, mediaField }) => {
      options.push(
        ...sized("video", [
          toggle("Autoplay", "refresh", flag("autoplay", !!a.autoplay), "On", "Off", (next) => setOption({ autoplay: next })),
          mediaField("image", "Poster", String(a.poster ?? ""), "poster"),
          pick("Content fit", "expand", ["cover", "contain"], String(a.objectFit ?? "cover"), (v) => setOption({ objectFit: v })),
          ...framing(),
        ]),
      );
    },
  },
  {
    kinds: ["audio"],
    build: (ctx) => {
      const { options, a, flag, pick, toggle, mediaField, setOption } = ctx;
      options.push(
        pick("Layout", "menu", audioLayouts, String(a.layout ?? "large"), (v) => setOption({ layout: v }), undefined, AUDIO_META),
        toggle("Autoplay", "refresh", flag("autoplay", !!a.autoplay), "On", "Off", (next) => setOption({ autoplay: next })),
        mediaField("audio", "Replace audio", String(a.src ?? ""), "src"),
      );
    },
  },
  {
    kinds: ["bookmark", "linkPreview"],
    build: (ctx) => {
      const { options, a, pick, field, setOption } = ctx;
      const display = a.display === "card" ? "card" : "inline";
      const url = String(a.url ?? "");
      options.push(
        pick("Display", "id-card", ["card", "inline"], display, (v) => setOption({ display: v }), undefined, DISPLAY_META),
        {
          title: "Open link",
          icon: "open-in-new",
          description: url || "No link set",
          run: () => {
            if (url && typeof window !== "undefined") window.open(url, "_blank", "noopener");
          },
        },
        {
          title: "Copy link",
          icon: "copy",
          description: "Copy the URL",
          run: () => {
            if (url && typeof navigator !== "undefined") void navigator.clipboard?.writeText(url);
          },
        },
        field("Replace link", "link", url || "No link set", url, "https://", (next) => {
          if (next) setOption({ url: next });
        }),
      );
    },
  },
  {
    kinds: ["meetingNotes"],
    build: (ctx) => {
      const { options, a, engine } = ctx;
      const transcript = String(a.transcript ?? "");
      const recId = String(a.recId ?? "");
      const audioUrl = recId ? engine.config.resolveRecordingUrl?.(recId) ?? "" : "";
      options.push({
        title: "Copy transcript",
        icon: "copy",
        description: transcript ? "Copy transcript text" : "No transcript yet",
        run: () => {
          if (transcript && typeof navigator !== "undefined") void navigator.clipboard?.writeText(transcript);
        },
      });
      options.push({
        title: "Download audio",
        icon: "download",
        description: audioUrl ? "Save the recording" : "No recording yet",
        run: () => {
          if (!audioUrl || typeof document === "undefined") return;
          const link = document.createElement("a");
          link.href = audioUrl;
          link.download = `${transcript ? "recording" : recId || "recording"}.webm`;
          document.body.appendChild(link);
          link.click();
          link.remove();
        },
      });
    },
  },
  {
    kinds: ["embed", "pdf"],
    build: (ctx) => {
      const { options, a, block, flag, toggle, field, mediaField, setOption } = ctx;
      const fullWidth = a.fullWidth !== false;
      const height = (a.height as number | null) ?? null;
      const srcUrl = String((block.kind === "embed" ? a.url : a.src) ?? "");
      const srcKey = block.kind === "embed" ? "url" : "src";
      options.push(
        toggle("Width", "arrows-horizontal", flag("fullWidth", fullWidth), "Full", "Auto", (next) => setOption({ fullWidth: next })),
        { title: "Taller", icon: "arrow-up", description: "Increase height", run: () => setOption({ height: (height ?? 384) + 40 }) },
        { title: "Shorter", icon: "arrow-down", description: "Decrease height", run: () => setOption({ height: Math.max(120, (height ?? 384) - 40) }) },
        { title: "Reset size", icon: "refresh", description: "Default height and width", run: () => setOption({ height: null, fullWidth: true }) },
        {
          title: "Open in new tab",
          icon: "open-in-new",
          description: srcUrl || "No source set",
          run: () => {
            if (srcUrl && typeof window !== "undefined") window.open(srcUrl, "_blank", "noopener");
          },
        },
        block.kind === "pdf"
          ? mediaField("pdf", "Replace PDF", srcUrl, srcKey)
          : field("Replace embed", "link", srcUrl || "No embed set", srcUrl, "https://", (next) => {
              if (next) setOption({ [srcKey]: next });
            }),
      );
    },
  },
  {
    kinds: ["map"],
    build: (ctx) => {
      const { options, a, flag, pick, toggle, field, coordinatesField, addressField, setOption } = ctx;
      const zoom = Number(a.zoom ?? 13);
      const label = String(a.label ?? "");
      const lat = Number(a.lat ?? 0);
      const lng = Number(a.lng ?? 0);
      const mapAddress = String(a.address ?? "");
      const mapInteractive = a.interactive === true;
      const mapVariant = String(a.variant ?? "inline");
      options.push(
        pick(
          "View",
          "map-pin",
          ["inline", "card"],
          mapVariant,
          (next) => setOption({ variant: next }),
          undefined,
          {
            inline: { icon: "map-pin", desc: "Bare map in the flow" },
            card: { icon: "open-in-new", desc: "Label, address, and a link out" },
          },
        ),
        { title: "Zoom in", icon: "plus", description: "Closer view", run: () => setOption({ zoom: Math.min(19, zoom + 1) }) },
        { title: "Zoom out", icon: "minus", description: "Wider view", run: () => setOption({ zoom: Math.max(1, zoom - 1) }) },
        addressField(mapAddress, "Center on a resolved address"),
        coordinatesField(lat, lng),
        toggle(
          "Interactive",
          "arrows-alt",
          flag("interactive", mapInteractive),
          "Pan and zoom live",
          "Static view",
          (next) => setOption({ interactive: next }),
        ),
        field("Rename label", "menu", label || "Caption on the marker", label, "Office", (next) => setOption({ label: next })),
        {
          title: "Open in maps",
          icon: "open-in-new",
          description: "Open on OpenStreetMap",
          run: () => {
            if (typeof window !== "undefined") {
              window.open(`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=${zoom}/${lat}/${lng}`, "_blank", "noopener");
            }
          },
        },
      );
    },
  },
  {
    kinds: ["file"],
    build: (ctx) => {
      const { options, a, mediaField } = ctx;
      const url = String(a.url ?? "");
      const name = String(a.name ?? "file");
      options.push(
        {
          title: "Open",
          icon: "open-in-new",
          description: url || "No file set",
          run: () => {
            if (url && typeof window !== "undefined") window.open(url, "_blank", "noopener");
          },
        },
        {
          title: "Download",
          icon: "download",
          description: "Save the file",
          run: () => {
            if (!url || typeof document === "undefined") return;
            const link = document.createElement("a");
            link.href = url;
            link.download = name;
            document.body.appendChild(link);
            link.click();
            link.remove();
          },
        },
        mediaField("file", "Replace file", url, "url"),
      );
    },
  },
  {
    kinds: ["imageGrid"],
    build: (ctx) => {
      const { options, a, flag, pick, toggle, setOption, framing } = ctx;
      const { capitalize, fontSizes, fontSizeLabel, FONT_SIZE_META } = ctx.kit;
      const gridColumns = Math.min(6, Math.max(1, Number(a.columns) || 3));
      const gridRows = Math.min(6, Math.max(1, Number(a.rows) || 2));
      const gridGap = Math.max(0, Number(a.gap) || 0);
      const gridRadius = Math.max(0, Number(a.radius) || 0);
      options.push(
        pick(
          "Cells per row",
          "table",
          ["1", "2", "3", "4", "5", "6"],
          String(gridColumns),
          (v) => setOption({ columns: Number(v) }),
          (v) => `${v} across`,
        ),
        pick(
          "Rows",
          "sort",
          ["1", "2", "3", "4", "5", "6"],
          String(gridRows),
          (v) => setOption({ rows: Number(v) }),
          (v) => `${v} down`,
        ),
        pick(
          "Gutter",
          "arrows-horizontal",
          ["0", "2", "4", "8", "16", "24"],
          String(gridGap),
          (v) => setOption({ gap: Number(v) }),
          (v) => (v === "0" ? "No gap" : `${v} px`),
        ),
        pick(
          "Corners",
          "square-dashed",
          ["0", "4", "8", "16", "24"],
          String(gridRadius),
          (v) => setOption({ radius: Number(v) }),
          (v) => (v === "0" ? "Square" : `${v} px`),
        ),
        toggle(
          "Title",
          "text-height",
          flag("showTitle", a.showTitle !== false),
          "Shown",
          "Hidden",
          (next) => setOption({ showTitle: next }),
        ),
        pick(
          "Title size",
          "text-height",
          fontSizes,
          String(a.titleSize ?? "md"),
          (v) => setOption({ titleSize: v }),
          (v) => fontSizeLabel[v] ?? capitalize(v),
          FONT_SIZE_META,
        ),
        pick("Content fit", "expand", ["cover", "contain"], String(a.objectFit ?? "cover"), (v) => setOption({ objectFit: v })),
        ...framing(),
      );
    },
  },
  {
    kinds: ["video", "imageGrid"],
    build: ({ options, a, field, setOption }) => {
      const caption = String(a.caption ?? "");
      options.push(field("Caption", "menu", caption || "Text under the block", caption, "What this shows", (next) => setOption({ caption: next })));
    },
  },
  {
    kinds: ["bookmark"],
    build: ({ options, a, field, setOption }) => {
      const title = String(a.title ?? "");
      const description = String(a.description ?? "");
      const label = String(a.label ?? "");
      options.push(
        field("Title", "menu", title || "The title of the linked page", title, "Join us", (next) => setOption({ title: next })),
        field("Description", "menu", description || "The description of the linked page", description, "Open roles", (next) => setOption({ description: next })),
        field("Button", "link", label || "No button on the card", label, "Apply", (next) => setOption({ label: next })),
      );
    },
  },
];
