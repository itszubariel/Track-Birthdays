import Lenis from "lenis";

const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
let lenis: Lenis | undefined;

if (!reduced) {
  lenis = new Lenis({
    lerp: 0.09,
    wheelMultiplier: 0.9,
    naiveDimensions: true,
    allowNestedScroll: "smooth",
    virtualScroll: () =>
      !document.documentElement.classList.contains("fx-locked"),
  });
  const tick = (time: number) => {
    lenis!.raf(time);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

export function scrollToTarget(target: Element | 0, smooth = true): void {
  if (lenis) {
    lenis.scrollTo(
      target as HTMLElement | 0,
      smooth ? { duration: 1.4 } : { immediate: true, force: true },
    );
    return;
  }
  if (target) target.scrollIntoView({ behavior: "instant", block: "start" });
  else window.scrollTo({ top: 0, behavior: "instant" });
}
