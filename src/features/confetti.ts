const COLORS = ["#ff7a1a", "#c6ff4d", "#ff4fa3", "#3ec4ff", "#ffc300"];
const celebrated = new Set<string>();

export function celebrate(key: string): void {
  if (celebrated.has(key)) return;
  celebrated.add(key);
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const host = document.querySelector<HTMLElement>(".app-shell");
  if (!host) return;

  const layer = document.createElement("div");
  layer.id = "confetti";
  layer.setAttribute("aria-hidden", "true");
  layer.style.cssText =
    "position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:80;";
  host.appendChild(layer);
  const { width, height } = layer.getBoundingClientRect();

  for (let i = 0; i < 70; i++) {
    const piece = document.createElement("span");
    const size = 6 + Math.random() * 6;
    piece.style.cssText = `position:absolute;top:-16px;left:${Math.random() * width}px;width:${size}px;height:${size * 0.6}px;background:${COLORS[i % COLORS.length]};border-radius:2px;`;
    layer.appendChild(piece);
    piece.animate(
      [
        { transform: "translate(0, 0) rotate(0deg)", opacity: 1 },
        {
          transform: `translate(${(Math.random() - 0.5) * 120}px, ${height * (0.6 + Math.random() * 0.4)}px) rotate(${Math.random() * 720 - 360}deg)`,
          opacity: 0,
        },
      ],
      {
        duration: 1600 + Math.random() * 1200,
        delay: Math.random() * 400,
        easing: "cubic-bezier(0.3, 0.4, 0.7, 1)",
        fill: "both",
      },
    );
  }
  setTimeout(() => layer.remove(), 3400);
}
