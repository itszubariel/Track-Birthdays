import { Capacitor } from "@capacitor/core";
import Lenis from "lenis";

export function initSmoothScroll(): void {
  if (Capacitor.isNativePlatform()) return;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const lenis = new Lenis({
    lerp: 0.09,
    wheelMultiplier: 0.9,
    naiveDimensions: true,
    allowNestedScroll: "smooth",
  });
  const tick = (time: number) => {
    lenis.raf(time);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  document.addEventListener(
    "click",
    (event) => {
      for (const node of event.composedPath()) {
        if (node instanceof HTMLElement)
          Lenis.get(node)?.scrollTo(node.scrollTop, {
            immediate: true,
            force: true,
          });
      }
    },
    true,
  );
}
