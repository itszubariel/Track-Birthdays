import "../css/pages.css";
import { burst, perFrame, reduced } from "./fx.ts";

const ICONS: Record<string, string> = {
  help: '<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
  changelog:
    '<path d="M4 3v18"/><circle cx="4" cy="8" r="2"/><circle cx="4" cy="16" r="2"/><path d="M10 8h10M10 16h7"/>',
  contact: '<path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4z"/>',
  policy:
    '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
  terms:
    '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h6"/>',
  license:
    '<circle cx="12" cy="8" r="6"/><path d="M8.2 13 7 22l5-3 5 3-1.2-9"/>',
  assets:
    '<circle cx="12" cy="12" r="10"/><circle cx="8" cy="10" r="1.5"/><circle cx="12" cy="7" r="1.5"/><circle cx="16" cy="10" r="1.5"/><path d="M12 22c-2 0-2-5 1-5h3"/>',
};

const all = <T extends Element = HTMLElement>(
  selector: string,
  root: ParentNode = document,
) => [...root.querySelectorAll<T>(selector)];

function make<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = "",
  html = "",
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  node.innerHTML = html;
  return node;
}

const phrase = (key: string, text: string) =>
  `<span data-i18n="${key}">${text}</span>`;

function pageName(): string {
  const path = location.pathname.replace(/\/$/, "");
  const last = path.slice(path.lastIndexOf("/") + 1).replace(".html", "");
  return last === "privacy" ? "policy" : last;
}

function splitTitle(title: HTMLElement): void {
  if (title.querySelector(".word")) return;
  const words = title.textContent!.trim().split(/\s+/);
  title.textContent = "";
  words.forEach((word, i) => {
    const node = make("span", "word");
    node.style.setProperty("--i", String(i));
    node.textContent = word;
    title.append(node, i < words.length - 1 ? " " : "");
  });
}

function fitTitle(title: HTMLElement): void {
  title.style.fontSize = "";
  let size = parseFloat(getComputedStyle(title).fontSize);
  const words = all(".word", title);
  while (
    size > 16 &&
    words.some((word) => word.offsetWidth > title.clientWidth - 6)
  )
    title.style.fontSize = `${--size}px`;
}

function initHeader(header: HTMLElement, page: string): void {
  const badge = make(
    "span",
    "pg-badge",
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${
      ICONS[page] ?? ICONS.help
    }</svg>`,
  );
  badge.setAttribute("aria-hidden", "true");
  badge.addEventListener("click", (e) => burst(e.clientX, e.clientY, 44));
  header.prepend(badge);
  ["★", "●", "✦", "▲", "★", "✦"].forEach((shape, i) => {
    const node = make("span", "pg-shape");
    node.textContent = shape;
    node.setAttribute("aria-hidden", "true");
    node.style.setProperty("--i", String(i));
    header.append(node);
  });
  const title = header.querySelector("h1")!;
  const refit = () => {
    splitTitle(title);
    fitTitle(title);
  };
  refit();
  document.addEventListener("langchange", refit);
  document.fonts.ready.then(refit);
  window.addEventListener("resize", refit);
}

function initReveal(): void {
  if (reduced) return;
  const observer = new IntersectionObserver(
    (entries) =>
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("pg-in");
        observer.unobserve(entry.target);
      }),
    { threshold: 0.02 },
  );
  all(".toc, .section-card, .help-topic, .version-card").forEach((node) => {
    node.classList.add("pg-reveal");
    observer.observe(node);
  });
}

function initLegal(main: HTMLElement): void {
  const sections = all(".section-card", main);
  let toc = main.querySelector<HTMLElement>(".toc");
  if (!toc) {
    const items = sections.map((section, i) => {
      const heading = section.querySelector("h2 span[data-i18n]")!;
      section.id ||= `s${i + 1}`;
      return `<li><a href="#${section.id}">${
        i + 1
      }. <span data-i18n="${heading.getAttribute("data-i18n")}">${
        heading.innerHTML
      }</span></a></li>`;
    });
    toc = make(
      "div",
      "toc",
      `<p class="toc-heading" data-i18n="pages_contents">Contents</p><ol>${items.join(
        "",
      )}</ol>`,
    );
    sections[0].before(toc);
  }
  main.classList.add("pg-legal");
  const links = all<HTMLAnchorElement>('a[href^="#"]', toc);
  const update = () => {
    let current = 0;
    sections.forEach((section, i) => {
      if (section.getBoundingClientRect().top < 180) current = i;
    });
    if (
      window.innerHeight + window.scrollY >=
      document.documentElement.scrollHeight - 4
    )
      current = sections.length - 1;
    sections.forEach((section, i) =>
      section.classList.toggle("pg-current", i === current),
    );
    links.forEach((link) =>
      link.classList.toggle(
        "pg-active",
        link.getAttribute("href") === `#${sections[current].id}`,
      ),
    );
  };
  window.addEventListener("scroll", perFrame(update), { passive: true });
  update();
}

function initHelp(): void {
  const topics = all(".help-topic");
  const bar = make(
    "div",
    "pg-tools",
    `<label class="pg-search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg><input type="search" autocomplete="off" /><span hidden data-i18n="pages_search">Search help…</span></label><div class="pg-chips"></div>`,
  );
  const empty = make(
    "p",
    "pg-empty",
    phrase("pages_no_results", "Nothing matches that. Try another word."),
  );
  empty.hidden = true;
  topics[0].before(bar, empty);
  const input = bar.querySelector("input")!;
  const hint = bar.querySelector("[data-i18n]")!;
  const chips = bar.querySelector<HTMLElement>(".pg-chips")!;
  const label = () => {
    input.placeholder = input.ariaLabel = hint.textContent!.trim();
    chips.innerHTML = "";
    topics.forEach((topic) => {
      const chip = make("button", "pg-chip");
      chip.type = "button";
      chip.textContent = topic.querySelector("h2")!.textContent!.trim();
      chip.addEventListener("click", () => {
        input.value = "";
        input.dispatchEvent(new Event("input"));
        topic.classList.add("pg-in");
        topic.scrollIntoView({
          behavior: reduced ? "auto" : "smooth",
          block: "start",
        });
      });
      chips.append(chip);
    });
  };
  input.addEventListener("input", () => {
    const query = input.value.trim().toLocaleLowerCase();
    let found = 0;
    topics.forEach((topic) => {
      let visible = 0;
      all(".faq-item", topic).forEach((item) => {
        const match = item.textContent!.toLocaleLowerCase().includes(query);
        item.hidden = !match;
        if (match) visible++;
      });
      topic.hidden = !visible;
      if (visible) topic.classList.add("pg-in");
      found += visible;
    });
    empty.hidden = found > 0;
  });
  label();
  document.addEventListener("langchange", label);
}

const KINDS = ["feature", "perf", "fix", "landing"];
const GENERIC: Record<string, string> = {
  feature: "changelog_v1_10_0_badge_1",
  perf: "changelog_v1_10_0_badge_2",
  fix: "changelog_v1_10_0_badge_3",
};

function initChangelog(): void {
  const list = document.querySelector<HTMLElement>(".version-list")!;
  const cards = all(".version-card", list);
  const tools = make("div", "pg-tools", '<div class="pg-chips"></div>');
  const chips = tools.querySelector<HTMLElement>(".pg-chips")!;
  const expand = make("button", "pg-chip pg-expand");
  expand.type = "button";
  tools.append(expand);
  list.before(tools);
  const words = make(
    "div",
    "",
    phrase("pages_all", "All") +
      phrase("pages_expand", "Expand all") +
      phrase("pages_collapse", "Collapse all"),
  );
  words.hidden = true;
  tools.append(words);
  const [allWord, expandWord, collapseWord] = all("span", words);
  let filter = "";

  const setOpen = (card: HTMLElement, open: boolean) => {
    card.classList.toggle("pg-closed", !open);
    card
      .querySelector(".pg-toggle")!
      .setAttribute("aria-expanded", String(open));
  };
  const syncExpand = () => {
    const closed = cards.some((card) => card.classList.contains("pg-closed"));
    expand.textContent = (closed ? expandWord : collapseWord).textContent;
  };

  cards.forEach((card, i) => {
    const header = card.querySelector<HTMLElement>(".version-header")!;
    const toggle = make("button", "pg-toggle", "<span>▾</span>");
    toggle.type = "button";
    toggle.setAttribute(
      "aria-label",
      card.querySelector(".version-number")!.textContent!,
    );
    header.append(toggle);
    if (i === 0)
      header.firstElementChild!.prepend(
        make("span", "pg-latest", phrase("pages_latest", "Latest")),
      );
    header.addEventListener("click", (e) => {
      if ((e.target as HTMLElement).closest("a")) return;
      setOpen(card, card.classList.contains("pg-closed"));
      syncExpand();
    });
    setOpen(card, i < 2);
  });

  const apply = () => {
    cards.forEach((card) => {
      let shown = 0;
      all(".badge-group", card).forEach((group) => {
        const match = !filter || !!group.querySelector(`.badge-${filter}`);
        group.hidden = !match;
        if (match) shown++;
      });
      card.hidden = !shown;
      if (shown) card.classList.add("pg-in");
    });
    all(".pg-chip", chips).forEach((chip) =>
      chip.classList.toggle("on", chip.dataset.kind === filter),
    );
  };

  const label = () => {
    chips.innerHTML = "";
    ["", ...KINDS].forEach((kind) => {
      const chip = make("button", "pg-chip");
      chip.type = "button";
      chip.dataset.kind = kind;
      if (kind) {
        const badge = list.querySelector(`.badge-${kind}`);
        if (!badge) return;
        chip.classList.add(`kind-${kind}`);
        const generic = list.querySelector(`[data-i18n="${GENERIC[kind]}"]`);
        chip.textContent = (generic ?? badge).textContent!.trim();
      } else chip.textContent = allWord.textContent!.trim();
      chip.addEventListener("click", () => {
        filter = kind;
        if (kind) cards.forEach((card) => setOpen(card, true));
        apply();
        syncExpand();
      });
      chips.append(chip);
    });
    apply();
    syncExpand();
  };
  expand.addEventListener("click", () => {
    const open = cards.some((card) => card.classList.contains("pg-closed"));
    cards.forEach((card) => setOpen(card, open));
    syncExpand();
  });
  label();
  document.addEventListener("langchange", label);
}

async function copy(text: string, x: number, y: number, label: string) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    return;
  }
  burst(x, y, 30);
  const toast = make("div", "pg-toast");
  toast.setAttribute("role", "status");
  toast.textContent = label;
  document.body.append(toast);
  window.setTimeout(() => toast.remove(), 1600);
}

function hiddenPhrase(main: HTMLElement, key: string, text: string) {
  const node = make("span", "", text);
  node.dataset.i18n = key;
  node.hidden = true;
  main.append(node);
  return () => node.textContent!.trim();
}

function initContact(main: HTMLElement): void {
  main.classList.add("pg-contact");
  const copied = hiddenPhrase(main, "pages_copied", "Copied!");
  const mail = main.querySelector<HTMLAnchorElement>('a[href^="mailto:"]')!;
  const address = mail.href.replace("mailto:", "");
  const button = make(
    "button",
    "btn btn-paper pg-copy",
    phrase("pages_copy", "Copy email"),
  );
  button.type = "button";
  button.addEventListener("click", (e) =>
    copy(address, e.clientX, e.clientY, copied()),
  );
  const shown = make("p", "pg-address");
  shown.textContent = address;
  mail.after(button);
  mail.before(shown);
}

function initAssets(main: HTMLElement): void {
  main.classList.add("pg-assets");
  const copied = hiddenPhrase(main, "pages_copied", "Copied!");
  main
    .querySelector(".swatches")!
    .before(
      make(
        "p",
        "pg-hint",
        phrase("pages_copy_hint", "Click a colour to copy it"),
      ),
    );
  all(".swatches .swatch", main).forEach((swatch) => {
    const name = swatch.querySelector("strong")!.textContent!;
    const hex = name.match(/#[0-9a-f]{6}/i)?.[0];
    if (!hex) return;
    swatch.style.setProperty("--swatch", hex);
    swatch.tabIndex = 0;
    swatch.setAttribute("role", "button");
    const run = () => {
      const box = swatch.getBoundingClientRect();
      copy(hex, box.left + box.width / 2, box.top + 30, `${copied()} ${hex}`);
    };
    swatch.addEventListener("click", run);
    swatch.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      e.preventDefault();
      run();
    });
  });
  all(".type-sample", main).forEach((sample) => {
    sample.contentEditable = "true";
    sample.spellcheck = false;
  });
}

function box(title: string, body = ""): HTMLElement {
  return make("div", "pg-box", `<h3>${title}</h3>${body}`);
}

function versionsBox(content: HTMLElement): HTMLElement[] {
  const cards = all(".version-card", content);
  const count = (kind: string) =>
    all(`.badge-${kind} ~ .change-list li`, content).length;
  const stats = make(
    "div",
    "pg-box pg-stats",
    [
      [cards.length, "side_releases", "Releases"],
      [count("feature"), "side_new", "New things"],
      [count("fix"), "side_fixed", "Fixes"],
    ]
      .map(
        ([value, key, text]) =>
          `<p><b>${value}</b>${phrase(String(key), String(text))}</p>`,
      )
      .join(""),
  );
  const latest = content.querySelector<HTMLAnchorElement>(".btn-download")!;
  const get = make(
    "a",
    "btn btn-lime",
    phrase("side_get_latest", "Get the latest"),
  );
  get.href = latest.href;
  stats.append(get);
  const jump = box(phrase("side_versions", "Jump to a version"));
  const list = make("div", "pg-versions");
  cards.forEach((card) => {
    const button = make("button");
    button.type = "button";
    button.textContent = card.querySelector(".version-number")!.textContent;
    button.addEventListener("click", () => {
      if (card.hidden)
        content.querySelector<HTMLButtonElement>(".pg-chip")!.click();
      if (card.classList.contains("pg-closed"))
        card.querySelector<HTMLElement>(".version-header")!.click();
      card.classList.add("pg-in");
      card.scrollIntoView({
        behavior: reduced ? "auto" : "smooth",
        block: "start",
      });
    });
    list.append(button);
  });
  jump.append(list);
  return [stats, jump];
}

function contactBox(): HTMLElement {
  const node = box(
    phrase("side_stuck", "Still stuck?"),
    `<p data-i18n="side_stuck_desc">Send us a message and we'll take a look.</p>`,
  );
  const link = make(
    "a",
    "btn btn-orange",
    phrase("footer_contact", "Contact Us"),
  );
  link.href = "/contact";
  node.append(link);
  return node;
}

function legalBox(page: string): HTMLElement {
  return box(
    phrase("footer_col_legal", "Legal"),
    [
      ["policy", "/privacy", "footer_policy", "Privacy Policy"],
      ["terms", "/terms", "footer_terms", "Terms of Service"],
      ["license", "/license", "footer_license", "License"],
    ]
      .map(
        ([name, href, key, text]) =>
          `<a href="${href}"${
            name === page ? ' aria-current="page"' : ""
          } data-i18n="${key}">${text}</a>`,
      )
      .join(""),
  );
}

function initLayout(header: HTMLElement, page: string): void {
  const main = header.parentElement!;
  const layout = make("div", "pg-layout");
  const aside = make("aside", "pg-aside");
  const content = make("div", "pg-content");
  while (header.nextSibling) content.append(header.nextSibling);
  layout.append(aside, content);
  main.append(layout);
  main.classList.add("pg-side");

  if (["policy", "terms", "license"].includes(page))
    aside.append(content.querySelector(".toc")!, legalBox(page), contactBox());

  if (page === "help") {
    const topics = box(phrase("side_topics", "Topics"));
    topics.append(content.querySelector(".pg-tools .pg-chips")!);
    aside.append(topics, contactBox());
  }

  if (page === "changelog") aside.append(...versionsBox(content));

  if (page === "contact") {
    const tips = box(
      phrase("side_bug_title", "What to include"),
      `<ul>${[
        "What you were doing",
        "What happened instead",
        "Android or web, and the app version",
        "A screenshot, if you can",
      ]
        .map((text, i) => `<li data-i18n="side_bug_${i + 1}">${text}</li>`)
        .join(
          "",
        )}</ul><p class="pg-warn" data-i18n="side_bug_warn">Never send your password.</p>`,
    );
    const quick = box(
      phrase("side_quick", "Quick links"),
      `<a href="/help" data-i18n="footer_help">Help Center</a><a href="/changelog" data-i18n="footer_changelog">Changelog</a><a href="/privacy" data-i18n="footer_policy">Privacy Policy</a>`,
    );
    aside.append(tips, quick);
  }

  if (page === "assets") {
    const sections = all(".section-card", content);
    const jump = box(
      phrase("side_on_page", "On this page"),
      sections
        .map((section, i) => {
          const heading = section.querySelector("h2")!;
          section.id ||= `brand-${i + 1}`;
          return `<a href="#${section.id}" data-i18n="${heading.getAttribute(
            "data-i18n",
          )}">${heading.innerHTML}</a>`;
        })
        .join(""),
    );
    const files = box(phrase("side_all_downloads", "All downloads"));
    all<HTMLAnchorElement>("a[download]", content).forEach((link) =>
      files.append(link.cloneNode(true)),
    );
    aside.append(jump, files);
  }
}

function initPages(): void {
  const header = document.querySelector<HTMLElement>(".page-header");
  if (!header) return;
  const main = header.parentElement!;
  const page = pageName();
  document.body.classList.add("pg", `pg-${page}`);
  initHeader(header, page);
  if (["policy", "terms", "license"].includes(page)) initLegal(main);
  if (page === "help") initHelp();
  if (page === "changelog") initChangelog();
  if (page === "contact") initContact(main);
  if (page === "assets") initAssets(main);
  initLayout(header, page);
  initReveal();
}

initPages();
