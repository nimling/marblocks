export function portal(node: HTMLElement, target: HTMLElement | string = "body") {
  let host: HTMLElement | null = null;

  const mount = (to: HTMLElement | string) => {
    host =
      typeof to === "string"
        ? (document.querySelector(to) as HTMLElement | null)
        : to;
    host?.appendChild(node);
  };

  mount(target);

  return {
    update(to: HTMLElement | string) {
      mount(to);
    },
    destroy() {
      node.remove();
    },
  };
}
