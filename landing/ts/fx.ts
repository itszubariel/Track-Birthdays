import {
  getSeason,
  seasonLabel,
  SEASON_OPTIONS,
  setSeason,
} from "./season.ts";
import "../css/fx.css";

export const reduced = window.matchMedia(
  "(prefers-reduced-motion: reduce)",
).matches;
export const finePointer = window.matchMedia(
  "(hover: hover) and (pointer: fine)",
).matches;

export function perFrame(run: () => void): () => void {
  let queued = false;
  return () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      run();
    });
  };
}

const COLORS = ["--orange", "--pink", "--lime", "--blue", "--ink"];

export function burst(x: number, y: number, count = 36): void {
  if (reduced) return;
  for (let i = 0; i < count; i++) {
    const bit = document.createElement("span");
    bit.className = "fx-confetti";
    bit.style.left = `${x}px`;
    bit.style.top = `${y}px`;
    bit.style.background = `var(${COLORS[i % COLORS.length]})`;
    if (i % 3 === 0) bit.style.borderRadius = "50%";
    document.body.appendChild(bit);
    const angle = Math.random() * Math.PI * 2;
    const power = 70 + Math.random() * 170;
    const dx = Math.cos(angle) * power;
    const dy = Math.sin(angle) * power - 90;
    bit
      .animate(
        [
          { transform: "translate(-50%,-50%) rotate(0deg)", opacity: 1 },
          {
            transform: `translate(${dx}px, ${dy}px) rotate(${
              Math.random() * 540
            }deg)`,
            opacity: 1,
            offset: 0.55,
          },
          {
            transform: `translate(${dx * 1.15}px, ${dy + 220}px) rotate(${
              Math.random() * 900
            }deg)`,
            opacity: 0,
          },
        ],
        {
          duration: 900 + Math.random() * 700,
          easing: "cubic-bezier(0.2, 0.7, 0.4, 1)",
        },
      )
      .finished.then(() => bit.remove());
  }
}

function element(tag: string, className: string): HTMLElement {
  const node = document.createElement(tag);
  node.className = className;
  return node;
}

function onDark(node: Element | null): boolean {
  for (; node; node = node.parentElement) {
    const color = getComputedStyle(node).backgroundColor;
    const parts = color.match(/[\d.]+/g)?.map(Number);
    if (!parts || (parts[3] ?? 1) < 0.5) continue;
    const scale = color.startsWith("color(") ? 255 : 1;
    const [r, g, b] = parts.map((value) => value * scale);
    return 0.299 * r + 0.587 * g + 0.114 * b < 110;
  }
  return false;
}

function initCursor(): void {
  if (!finePointer || reduced) return;
  const ring = element("div", "fx-cursor");
  ring.setAttribute("aria-hidden", "true");
  document.body.appendChild(ring);
  let x = 0;
  let y = 0;
  let toX = 0;
  let toY = 0;
  let running = false;
  const frame = () => {
    x += (toX - x) * 0.22;
    y += (toY - y) * 0.22;
    ring.style.translate = `${x}px ${y}px`;
    running = Math.abs(toX - x) + Math.abs(toY - y) > 0.2;
    if (running) requestAnimationFrame(frame);
  };
  let lastTarget: Element | null = null;
  window.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    toX = e.clientX;
    toY = e.clientY;
    if (!ring.classList.contains("on")) {
      x = toX;
      y = toY;
      ring.classList.add("on");
    }
    const target = e.target as Element;
    if (target !== lastTarget) {
      lastTarget = target;
      ring.classList.toggle("dark", onDark(target));
      ring.classList.toggle("hide", !!target.closest(".btn, .nav-cta, input"));
      ring.classList.toggle(
        "grow",
        !!target.closest("a, button, .toy, .sticker, .stat"),
      );
    }
    if (!running) {
      running = true;
      requestAnimationFrame(frame);
    }
  });
  window.addEventListener(
    "scroll",
    () => {
      if (!ring.classList.contains("on")) return;
      ring.classList.toggle(
        "dark",
        onDark(document.elementFromPoint(toX, toY)),
      );
    },
    { passive: true },
  );
  window.addEventListener("pointerdown", () => ring.classList.add("press"));
  window.addEventListener("pointerup", () => ring.classList.remove("press"));
  document.documentElement.addEventListener("pointerleave", () =>
    ring.classList.remove("on"),
  );
}

function initScrollUi(): void {
  const bar = element("div", "fx-progress");
  const top = element("button", "fx-top") as HTMLButtonElement;
  top.type = "button";
  top.setAttribute("aria-label", "Back to top");
  top.innerHTML = "<span>↑</span>";
  top.addEventListener("click", () =>
    window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" }),
  );
  document.body.append(bar, top);
  const nav = document.querySelector("nav");
  const update = () => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const progress = max > 0 ? window.scrollY / max : 0;
    bar.style.transform = `scaleX(${progress})`;
    top.style.setProperty("--p", `${progress * 360}deg`);
    top.classList.toggle("show", window.scrollY > 500);
    nav?.classList.toggle("fx-scrolled", window.scrollY > 20);
  };
  window.addEventListener("scroll", perFrame(update), { passive: true });
  update();
}

function initThemeWipe(): void {
  const root = document.documentElement;
  document.addEventListener(
    "click",
    (event) => {
      const button = (event.target as HTMLElement).closest(".theme-toggle");
      if (!button) return;
      event.stopPropagation();
      const apply = () => {
        const next =
          root.getAttribute("data-theme") === "dark" ? "light" : "dark";
        root.setAttribute("data-theme", next);
        localStorage.setItem("theme", next);
      };
      const doc = document as Document & {
        startViewTransition?: (cb: () => void) => { finished: Promise<void> };
      };
      if (reduced || !doc.startViewTransition) return apply();
      const box = button.getBoundingClientRect();
      root.style.setProperty("--wipe-x", `${box.left + box.width / 2}px`);
      root.style.setProperty("--wipe-y", `${box.top + box.height / 2}px`);
      root.classList.add("fx-wipe");
      doc
        .startViewTransition(apply)
        .finished.finally(() => root.classList.remove("fx-wipe"));
    },
    true,
  );
}

function addPageLinks(): void {
  if (!document.querySelector(".page-header")) return;
  const inner = document.querySelector("nav .nav-inner");
  const actions = inner?.lastElementChild as HTMLElement | null;
  if (!inner || !actions) return;
  actions.className = "nav-actions";
  actions.removeAttribute("style");
  const list = document.createElement("ul");
  list.className = "nav-links";
  const here = location.pathname.replace(/\/$/, "").replace(".html", "");
  const page = here.slice(here.lastIndexOf("/") + 1);
  list.innerHTML = [
    ["/", "nav_home", "Home", ""],
    ["/help", "footer_help", "Help Center", "help"],
    ["/changelog", "footer_changelog", "Changelog", "changelog"],
    ["/contact", "footer_contact", "Contact Us", "contact"],
    ["/assets", "footer_assets", "Brand Assets", "assets"],
    ["/privacy", "footer_col_legal", "Legal", "privacy policy terms license"],
  ]
    .map(
      ([href, key, text, pages]) =>
        `<li><a href="${href}"${
          pages.split(" ").includes(page)
            ? ' class="fx-active" aria-current="page"'
            : ""
        } data-i18n="${key}">${text}</a></li>`,
    )
    .join("");
  inner.insertBefore(list, actions);
}

function initNavPill(): void {
  const list = document.querySelector<HTMLElement>("nav .nav-links");
  if (!list) return;
  const pill = element("li", "fx-pill");
  pill.setAttribute("aria-hidden", "true");
  list.prepend(pill);
  const links = [...list.querySelectorAll<HTMLAnchorElement>("a")];
  let hovered: HTMLAnchorElement | undefined;
  const move = () => {
    const link =
      hovered ?? links.find((item) => item.classList.contains("fx-active"));
    pill.classList.toggle("on", !!link);
    links.forEach((item) => item.classList.toggle("fx-under", item === link));
    if (!link) return;
    const item = link.parentElement!;
    pill.style.width = `${item.offsetWidth}px`;
    pill.style.translate = `${item.offsetLeft}px 0`;
  };
  links.forEach((link) => {
    link.addEventListener("pointerenter", () => {
      hovered = link;
      move();
    });
  });
  list.addEventListener("pointerleave", () => {
    hovered = undefined;
    move();
  });
  window.addEventListener("scroll", perFrame(move), { passive: true });
  window.addEventListener("resize", move);
  document.addEventListener("langchange", move);
  document.fonts.ready.then(move);
  move();
}

function initMobileMenu(): void {
  const links = document.querySelector("nav .nav-links");
  const actions = document.querySelector("nav .nav-actions");
  if (!links || !actions) return;
  const button = element("button", "fx-burger") as HTMLButtonElement;
  button.type = "button";
  button.setAttribute("aria-label", "Menu");
  button.setAttribute("aria-expanded", "false");
  button.innerHTML = "<i></i><i></i><i></i>";
  const menu = element("div", "fx-menu");
  const list = links.cloneNode(true) as HTMLElement;
  list.className = "fx-menu-list";
  list.querySelectorAll("li").forEach((item, i) => {
    item.style.setProperty("--i", String(i));
  });
  const cta = actions.querySelector(".nav-cta");
  if (cta) {
    const item = document.createElement("li");
    const link = cta.cloneNode(true) as HTMLElement;
    link.className = "fx-menu-cta";
    item.style.setProperty("--i", String(list.children.length));
    item.appendChild(link);
    list.appendChild(item);
  }
  menu.appendChild(list);
  actions.appendChild(button);
  document.body.appendChild(menu);
  const set = (open: boolean) => {
    menu.classList.toggle("open", open);
    button.setAttribute("aria-expanded", String(open));
    document.documentElement.classList.toggle("fx-locked", open);
    if (open) {
      menu.scrollTop = 0;
      window.setTimeout(() => menu.querySelector<HTMLElement>("a")?.focus(), 60);
    }
  };
  button.addEventListener("click", () => set(!menu.classList.contains("open")));
  menu.addEventListener("click", () => set(false));
  window.addEventListener("keydown", (e) => {
    if (!menu.classList.contains("open")) return;
    if (e.key === "Escape") {
      set(false);
      button.focus();
      return;
    }
    if (e.key !== "Tab") return;
    const focusable = [...menu.querySelectorAll<HTMLElement>("a")];
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    } else if (!menu.contains(document.activeElement)) {
      e.preventDefault();
      first.focus();
    }
  });
  window.addEventListener("resize", () => {
    const limit = document.documentElement.lang === "en" ? 1100 : 1280;
    if (window.innerWidth > limit) set(false);
  });
}

function initActiveLinks(): void {
  const links = [
    ...document.querySelectorAll<HTMLAnchorElement>(
      'nav .nav-links a[href^="#"]',
    ),
  ];
  const targets = links
    .map((link) => document.querySelector(link.getAttribute("href")!))
    .filter((node): node is Element => !!node);
  if (!targets.length) return;
  const update = () => {
    let current: Element | undefined;
    targets.forEach((target) => {
      if (target.getBoundingClientRect().top < window.innerHeight * 0.4)
        current = target;
    });
    links.forEach((link) =>
      link.classList.toggle(
        "fx-active",
        !!current && link.getAttribute("href") === `#${current.id}`,
      ),
    );
  };
  window.addEventListener("scroll", perFrame(update), { passive: true });
  update();
}

function initFooterWord(): void {
  const bottom = document.querySelector("footer .footer-bottom");
  if (!bottom) return;
  document.querySelector(".footer-giant")?.remove();
  const word = element("div", "footer-giant");
  word.setAttribute("aria-hidden", "true");
  word.innerHTML =
    '<p class="footer-giant-top" data-i18n="footer_word_top">TRACK</p><p class="footer-giant-big" data-i18n="footer_word_big">BIRTHDAYS</p>';
  bottom.before(word);
  const paint = () => {
    word.querySelectorAll<HTMLElement>("p").forEach((line) => {
      line.innerHTML = Array.from(line.textContent!.trim())
        .map((letter) => `<span>${letter === " " ? "&nbsp;" : letter}</span>`)
        .join("");
      line.style.fontSize = "";
      let size = parseFloat(getComputedStyle(line).fontSize);
      while (size > 14 && line.scrollWidth > line.clientWidth)
        line.style.fontSize = `${--size}px`;
    });
  };
  paint();
  document.addEventListener("langchange", paint);
  document.fonts.ready.then(paint);
  window.addEventListener("resize", paint);
}

function initSeasonPicker(): void {
  const card = document.querySelector("footer .footer-grid > div");
  if (!card) return;
  const picker = element("div", "fx-season");
  card.appendChild(picker);
  const paint = () => {
    const language = document.documentElement.lang || "en";
    picker.replaceChildren(
      ...SEASON_OPTIONS.map((season) => {
        const button = element("button", "") as HTMLButtonElement;
        button.type = "button";
        button.textContent = seasonLabel(season, language);
        button.setAttribute("aria-pressed", String(season === getSeason()));
        button.addEventListener("click", () => {
          setSeason(season);
          paint();
        });
        return button;
      }),
    );
  };
  paint();
  document.addEventListener("langchange", paint);
}

function scrollToHash(hash: string, smooth: boolean): void {
  const target = document.getElementById(hash.slice(1));
  target?.scrollIntoView({
    behavior: smooth && !reduced ? "smooth" : "instant",
    block: "start",
  });
}

function initCleanLinks(): void {
  const home = (path: string) => path.replace(/index\.html$/, "");
  document.addEventListener("click", (event) => {
    const link = (event.target as Element).closest<HTMLAnchorElement>(
      "a[href]",
    );
    if (!link || event.button || event.metaKey || event.ctrlKey) return;
    if (event.shiftKey || link.target === "_blank") return;
    const url = new URL(link.href, location.href);
    if (url.origin !== location.origin || !url.hash) return;
    event.preventDefault();
    if (home(url.pathname) === home(location.pathname))
      return scrollToHash(url.hash, true);
    sessionStorage.setItem("goto", url.hash);
    location.assign(url.pathname);
  });
  window.addEventListener("load", () => {
    const hash = location.hash || sessionStorage.getItem("goto");
    sessionStorage.removeItem("goto");
    if (!hash) return;
    history.replaceState(null, "", location.pathname + location.search);
    requestAnimationFrame(() => scrollToHash(hash, false));
  });
}

function initButtons(): void {
  document.addEventListener("click", (event) => {
    const button = (event.target as HTMLElement).closest(".btn-lime, .nav-cta");
    if (button) burst(event.clientX, event.clientY);
  });
}

initCursor();
initScrollUi();
initThemeWipe();
addPageLinks();
initMobileMenu();
initActiveLinks();
initNavPill();
initButtons();
initFooterWord();
initSeasonPicker();
initCleanLinks();
