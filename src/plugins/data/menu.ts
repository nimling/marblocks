import type { BlockMenuHook, ChoiceMeta } from "../../interaction/blockOptions";

const TOC_PLACEMENTS = ["inline", "left", "right"];
const TOC_PLACEMENT_META: Record<string, { icon?: string; desc?: string }> = {
  inline: { icon: "list", desc: "In the flow of the page" },
  left: { icon: "sidebar", desc: "Legend on the left side of the page" },
  right: { icon: "sidebar", desc: "Legend on the right side of the page" },
};
const countdownModes = ["stacked", "inline"];
const countdownBackgrounds = [
  "none",
  "surface-50",
  "surface-100",
  "surface-200",
  "surface-900",
  "surface-950",
  "primary-100",
  "primary-500",
  "primary-700",
  "blue-700",
  "green-700",
  "red-700",
  "purple-700",
  "orange-700",
];
const themeColorLabel = (value: string): string => {
  if (value === "none") return "None";
  const [family, step] = value.split("-");
  return `${`${(family ?? "").charAt(0).toUpperCase()}${(family ?? "").slice(1)}`} ${step ?? ""}`.trim();
};
const COUNTDOWN_MODE_META: ChoiceMeta = {
  stacked: { icon: "menu", desc: "Title above the clock" },
  inline: { icon: "arrows-horizontal", desc: "Title beside the clock" },
};
const COUNTDOWN_BG_META: ChoiceMeta = { none: { icon: "minus", desc: "No background" } };
const ARTICLE_META: ChoiceMeta = {
  uniform: { icon: "id-card", desc: "Bordered card" },
  mosaic: { icon: "newspaper", desc: "Newspaper cell" },
  text: { icon: "file-text", desc: "Text only" },
};
const ARTICLE_ARRANGE_META: ChoiceMeta = {
  above: { icon: "image", desc: "Image above the text" },
  left: { icon: "arrow-left", desc: "Image beside the text, on the left" },
  right: { icon: "arrow-right", desc: "Image beside the text, on the right" },
  none: { icon: "file-text", desc: "No image" },
};
const ARTICLE_RADIUS_META: ChoiceMeta = {
  default: { icon: "square", desc: "The card's own corners" },
  none: { icon: "square", desc: "Square corners" },
  block: { icon: "square", desc: "Block radius" },
  field: { icon: "square", desc: "Field radius" },
  content: { icon: "square", desc: "Content radius" },
};
const ARTICLE_TEASER_META: ChoiceMeta = {
  short: { icon: "text-height", desc: "A short teaser" },
  long: { icon: "text-height", desc: "A long teaser" },
  full: { icon: "text-height", desc: "The full description" },
};
const ARTICLE_LINKS_META: ChoiceMeta = {
  all: { icon: "link", desc: "Title and read more link" },
  title: { icon: "link", desc: "Title link only" },
  more: { icon: "link", desc: "Read more link only" },
  none: { icon: "unlink", desc: "No links" },
};

export const dataMenu: BlockMenuHook[] = [
  {
    kinds: ["countdown"], shared: true,
    build: (ctx) => {
      const { options, a, pick, setOption } = ctx;
    if (typeof a.background === "boolean" || !("background" in a)) return;
    options.push(pick("Background", "palette", countdownBackgrounds, String(a.background ?? "none"), (v) => setOption({ background: v }), themeColorLabel, COUNTDOWN_BG_META));
    },
  },
  {
    kinds: ["article"],
    build: (ctx) => {
      const { options, a, pick, setOption } = ctx;
      const design = String(a.design ?? "uniform");
      options.push(
        pick("Design", "newspaper", ["uniform", "mosaic", "text"], design, (v) => setOption({ design: v }), undefined, ARTICLE_META),
        pick("Arrange", "image", ["above", "left", "right", "none"], String(a.arrange ?? "above"), (v) => setOption({ arrange: v }), undefined, ARTICLE_ARRANGE_META),
        pick("Corners", "square", ["default", "none", "block", "field", "content"], String(a.radius ?? "default"), (v) => setOption({ radius: v }), undefined, ARTICLE_RADIUS_META),
        pick("Teaser", "text-height", ["short", "long", "full"], String(a.teaser ?? "long"), (v) => setOption({ teaser: v }), undefined, ARTICLE_TEASER_META),
        pick("Links", "link", ["all", "title", "more", "none"], String(a.links ?? "all"), (v) => setOption({ links: v }), undefined, ARTICLE_LINKS_META),
      );
    },
  },
  {
    kinds: ["tableOfContents"],
    build: (ctx) => {
      const { options, a, flag, pick, toggle, setOption } = ctx;
      const showTitle = a.showTitle !== false;
      const bare = !!a.bare;
      const autoWidth = !!a.autoWidth;
      const fontScale = (a.fontScale as number | undefined) ?? 1;
      const placement = String(a.placement ?? "inline");
      options.push(
        pick("Placement", placement === "inline" ? "list" : "sidebar", TOC_PLACEMENTS, placement, (v) => setOption({ placement: v }), undefined, TOC_PLACEMENT_META),
        toggle("Title", "list", flag("showTitle", showTitle), "Shown", "Hidden", (next) => setOption({ showTitle: next })),
        toggle("Box", "square-dashed", flag("bare", !bare), "Shown", "Hidden", (next) => setOption({ bare: !next })),
        toggle("Width", "arrows-horizontal", flag("autoWidth", autoWidth), "Auto", "Full", (next) => setOption({ autoWidth: next })),
        { title: "Larger text", icon: "arrow-up", description: "Increase font size", run: () => setOption({ fontScale: Math.min(2, Math.round((fontScale + 0.1) * 10) / 10) }) },
        { title: "Smaller text", icon: "arrow-down", description: "Decrease font size", run: () => setOption({ fontScale: Math.max(0.6, Math.round((fontScale - 0.1) * 10) / 10) }) },
      );
    },
  },
  {
    kinds: ["weather"],
    build: (ctx) => {
      const { options, a, pick, field, coordinatesField, addressField, setOption } = ctx;
      const weatherLabel = String(a.label ?? "");
      const weatherAddress = String(a.address ?? "");
      const weatherLat = Number(a.lat ?? 0);
      const weatherLng = Number(a.lng ?? 0);
      const weatherCount = Math.min(12, Math.max(1, Number(a.count) || 6));
      options.push(
        pick(
          "View",
          "cloud-sun",
          ["card", "inline"],
          String(a.variant ?? "card"),
          (next) => setOption({ variant: next }),
          undefined,
          {
            card: { icon: "id-card", desc: "Reading, details, and strip" },
            inline: { icon: "menu", desc: "Single row in the flow" },
          },
        ),
        pick(
          "Forecast",
          "clock",
          ["hours", "days", "none"],
          String(a.forecast ?? "hours"),
          (next) => setOption({ forecast: next }),
          undefined,
          {
            hours: { icon: "clock", desc: "Next hours" },
            days: { icon: "calendar", desc: "Coming days" },
            none: { icon: "minus", desc: "Reading only" },
          },
        ),
        pick(
          "Cells",
          "sort",
          ["3", "4", "5", "6", "8", "10", "12"],
          String(weatherCount),
          (next) => setOption({ count: Number(next) }),
          (value) => `${value} cells`,
        ),
        addressField(weatherAddress, "Forecast a resolved address"),
        coordinatesField(weatherLat, weatherLng),
        field("Rename label", "menu", weatherLabel || "Place name beside the reading", weatherLabel, "Oslo", (next) => setOption({ label: next })),
      );
    },
  },
  {
    kinds: ["countdown"],
    build: (ctx) => {
      const { options, a, engine, pick, field, setOption } = ctx;
      const raw = String(a.target ?? "");
      const parsed = raw ? new Date(raw) : null;
      const targetDate = parsed && !Number.isNaN(parsed.getTime()) ? parsed : null;
      options.push({
        title: "Target",
        icon: "clock",
        description: targetDate
          ? targetDate.toLocaleString(undefined, {
              dateStyle: "medium",
              timeStyle: "short",
            })
          : "No target set",
        run: async (anchor) => {
          const picked = await engine.config.requestDate?.(targetDate, anchor);
          if (picked === undefined) return;
          setOption({ target: picked instanceof Date ? picked.toISOString() : "" });
        },
      });
      const bgImage = String(a.backgroundImage ?? "");
      options.push(
        pick(
          "Mode",
          a.mode === "inline" ? "arrows-horizontal" : "menu",
          countdownModes,
          String(a.mode ?? "stacked"),
          (v) => setOption({ mode: v }),
          undefined,
          COUNTDOWN_MODE_META,
        ),
        engine.config.requestMedia
          ? {
              title: "Background image",
              icon: "image",
              description: bgImage || "None",
              run: async () => {
                const next = await engine.config.requestMedia?.("image", bgImage);
                if (!next) return;
                setOption({ backgroundImage: next.url });
              },
            }
          : field("Background image", "image", bgImage || "None", bgImage, "https://", (next) => setOption({ backgroundImage: next })),
      );
    },
  },
  {
    kinds: ["pageBlock"],
    build: (ctx) => {
      const { options, a, engine, setOption } = ctx;
      const pageId = String(a.assetId ?? "");
      const pageLabel = String(a.label ?? "");
      if (pageId) {
        options.push({
          title: "Open page",
          icon: "open-in-new",
          description: pageLabel || "Go to linked page",
          run: () => engine.config.onOpenPageBlock?.(pageId),
        });
      }
      options.push({
        title: "Change page",
        icon: "refresh",
        description: pageId ? "Link a different page" : "Search or create a page",
        run: () => setOption({ assetId: "" }),
      });
    },
  },
];
