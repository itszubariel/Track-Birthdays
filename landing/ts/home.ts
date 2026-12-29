import { burst, finePointer, perFrame, reduced } from "./fx.ts";
import { initPlay } from "./play.ts";

const all = <T extends Element = HTMLElement>(
  selector: string,
  root: ParentNode = document,
) => [...root.querySelectorAll<T>(selector)];
const one = <T extends Element = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!;

function whenVisible(node: Element, run: () => void, threshold = 0.2): void {
  const observer = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      run();
    },
    { threshold },
  );
  observer.observe(node);
}

function splitHeadline(): void {
  const title = one(".hero-title");
  if (title.querySelector(".word")) return;
  let index = 0;
  [...title.childNodes].forEach((node) => {
    if (node.nodeType !== Node.TEXT_NODE) return;
    const parts = node.textContent!.split(/(\s+)/);
    const fragment = document.createDocumentFragment();
    parts.forEach((part) => {
      if (!part) return;
      if (/^\s+$/.test(part)) return fragment.append(" ");
      const word = document.createElement("span");
      word.className = "word";
      word.style.setProperty("--i", String(index++));
      word.textContent = part;
      fragment.append(word);
    });
    node.replaceWith(fragment);
  });
}

function initRibbons(): void {
  const copies = 4;
  const rows = all(".ribbon").map((ribbon) => {
    const track = ribbon.querySelector<HTMLElement>(".ribbon-track")!;
    const originals = [...track.children];
    for (let i = 1; i < copies; i++)
      originals.forEach((child) => track.append(child.cloneNode(true)));
    return {
      track,
      speed: Number(ribbon.dataset.speed),
      offset: 0,
      unit: 0,
    };
  });
  const measure = () =>
    rows.forEach((row) => (row.unit = row.track.scrollWidth / copies));
  measure();
  document.fonts.ready.then(measure);
  window.addEventListener("resize", measure);
  document.addEventListener("langchange", measure);
  if (reduced) return;
  let lastScroll = window.scrollY;
  let boost = 0;
  let previous = performance.now();
  let inView = true;
  let running = false;
  const frame = (now: number) => {
    if (!inView || document.hidden) {
      running = false;
      return;
    }
    const elapsed = Math.min(now - previous, 50) / 1000;
    previous = now;
    boost += (Math.abs(window.scrollY - lastScroll) * 9 - boost) * 0.08;
    lastScroll = window.scrollY;
    rows.forEach((row) => {
      if (!row.unit) return;
      row.offset = (row.offset + (55 + boost) * elapsed) % row.unit;
      const x = row.speed < 0 ? -row.offset : row.offset - row.unit;
      row.track.style.transform = `translate3d(${x}px,0,0)`;
    });
    requestAnimationFrame(frame);
  };
  const start = () => {
    if (running || !inView || document.hidden) return;
    running = true;
    previous = performance.now();
    requestAnimationFrame(frame);
  };
  const watcher = new IntersectionObserver((entries) => {
    inView = entries.some((entry) => entry.isIntersecting);
    start();
  });
  all(".ribbon").forEach((ribbon) => watcher.observe(ribbon));
  document.addEventListener("visibilitychange", start);
  start();
}

function initHero(): void {
  const hero = one(".hero");
  const phone = one(".phone");
  const stickers = all(".sticker");
  const state = stickers.map(() => ({ x: 0, y: 0, px: 0, py: 0 }));
  const paint = (i: number) => {
    const s = state[i];
    stickers[i].style.translate = `${s.x + s.px}px ${s.y + s.py}px`;
  };

  if (finePointer && !reduced) {
    hero.addEventListener("pointermove", (e) => {
      const box = hero.getBoundingClientRect();
      const x = (e.clientX - box.left) / box.width - 0.5;
      const y = (e.clientY - box.top) / box.height - 0.5;
      hero.style.setProperty("--mx", `${e.clientX - box.left}px`);
      hero.style.setProperty("--my", `${e.clientY - box.top}px`);
      phone.style.setProperty("--ry", `${x * 22 - 5}deg`);
      phone.style.setProperty("--rx", `${y * -14}deg`);
      stickers.forEach((sticker, i) => {
        const depth = Number(sticker.dataset.depth);
        state[i].px = x * depth;
        state[i].py = y * depth;
        paint(i);
      });
    });
  }

  stickers.forEach((sticker, i) => {
    sticker.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "touch") return;
      e.preventDefault();
      sticker.setPointerCapture(e.pointerId);
      const start = { x: e.clientX - state[i].x, y: e.clientY - state[i].y };
      const move = (event: PointerEvent) => {
        state[i].x = event.clientX - start.x;
        state[i].y = event.clientY - start.y;
        paint(i);
      };
      sticker.addEventListener("pointermove", move);
      sticker.addEventListener(
        "lostpointercapture",
        () => sticker.removeEventListener("pointermove", move),
        { once: true },
      );
    });
  });

  const cake = one(".app-cake");
  cake.addEventListener("click", () => {
    const box = cake.getBoundingClientRect();
    burst(box.left + box.width / 2, box.top + box.height / 2, 60);
  });
  if (document.visibilityState === "visible")
    setTimeout(
      () => {
        const box = cake.getBoundingClientRect();
        if (box.width && window.scrollY < 200)
          burst(box.left + box.width / 2, box.top + box.height / 2, 44);
      },
      document.documentElement.classList.contains("no-intro") ? 1400 : 2500,
    );
}

function initReveal(): void {
  const observer = new IntersectionObserver(
    (entries) =>
      entries
        .filter((entry) => entry.isIntersecting)
        .forEach((entry, i) => {
          const node = entry.target as HTMLElement;
          node.style.transitionDelay = `${i * 70}ms`;
          node.classList.add("visible");
          observer.unobserve(node);
          setTimeout(() => (node.style.transitionDelay = ""), i * 70 + 700);
        }),
    { threshold: 0.1 },
  );
  all(".reveal").forEach((node) => observer.observe(node));
}

function initBento(): void {
  if (finePointer && !reduced) {
    all(".bento-card").forEach((card) => {
      card.addEventListener("pointermove", (e) => {
        const box = card.getBoundingClientRect();
        const x = e.clientX - box.left;
        const y = e.clientY - box.top;
        card.style.setProperty("--mx", `${x}px`);
        card.style.setProperty("--my", `${y}px`);
        card.style.setProperty("--rx", `${(y / box.height - 0.5) * -5}deg`);
        card.style.setProperty("--ry", `${(x / box.width - 0.5) * 5}deg`);
      });
      card.addEventListener("pointerleave", () => {
        card.style.setProperty("--rx", "0deg");
        card.style.setProperty("--ry", "0deg");
      });
    });
  }

  const filters = all<HTMLButtonElement>(".demo-filter button");
  const people = all(".demo-dots span");
  let active = 0;
  const select = (index: number) => {
    active = index;
    const group = filters[index].dataset.group!;
    filters.forEach((button, i) => button.classList.toggle("on", i === index));
    people.forEach((person) =>
      person.classList.toggle(
        "off",
        group !== "all" && person.dataset.in !== group,
      ),
    );
  };
  let timer = 0;
  const cycle = () => {
    window.clearInterval(timer);
    if (!reduced)
      timer = window.setInterval(() => {
        if (document.hidden || filters[0].closest(".off-screen")) return;
        select((active + 1) % filters.length);
      }, 1800);
  };
  filters.forEach((button, i) =>
    button.addEventListener("click", () => {
      select(i);
      cycle();
    }),
  );
  cycle();

  const output = one("#wish-type");
  const sample = one("#wish-sample");
  const send = one(".demo-send");
  if (reduced) {
    output.textContent = sample.textContent!.trim();
    document.addEventListener(
      "langchange",
      () => (output.textContent = sample.textContent!.trim()),
    );
    return;
  }
  let length = 0;
  const type = () => {
    if (document.hidden || output.closest(".off-screen")) {
      window.setTimeout(type, 400);
      return;
    }
    const letters = Array.from(sample.textContent!.trim());
    length++;
    output.textContent = letters.slice(0, length).join("");
    send.classList.toggle("sent", length > letters.length + 6);
    if (length > letters.length + 40) length = 0;
    window.setTimeout(type, 55);
  };
  type();
}

function initCountdown(): void {
  const input = one<HTMLInputElement>("#count-date");
  const message = one("#count-message");
  const units = all(".flip-num");
  let timer = 0;
  let target: Date | null = null;
  let birthYear = 0;
  let celebrated = false;

  const show = (values: number[]) =>
    units.forEach((unit, i) => {
      const text = String(values[i]).padStart(2, "0");
      if (unit.textContent === text) return;
      unit.textContent = text;
      unit.classList.remove("tick");
      void unit.offsetWidth;
      unit.classList.add("tick");
    });

  const update = () => {
    if (!target) {
      message.textContent = one("#count-empty").textContent;
      return;
    }
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (target < today) pick();
    if (target.getTime() === today.getTime()) {
      show([0, 0, 0, 0]);
      message.textContent = one("#count-today").textContent;
      if (!celebrated) {
        celebrated = true;
        const box = message.getBoundingClientRect();
        burst(box.left + box.width / 2, box.top, 90);
      }
      return;
    }
    const left = Math.max(
      0,
      Math.floor((target.getTime() - now.getTime()) / 1000),
    );
    show([
      Math.floor(left / 86400),
      Math.floor(left / 3600) % 24,
      Math.floor(left / 60) % 60,
      left % 60,
    ]);
    const age = target.getFullYear() - birthYear;
    message.textContent =
      age > 0 && age < 130
        ? one("#count-turn").textContent!.replace("{n}", String(age))
        : "";
  };

  const pick = () => {
    const [year, month, day] = input.value.split("-").map(Number);
    if (!year || !month || !day) {
      target = null;
      return;
    }
    birthYear = year;
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    target = new Date(now.getFullYear(), month - 1, day);
    if (target < today)
      target = new Date(now.getFullYear() + 1, month - 1, day);
  };

  input.addEventListener("change", () => {
    celebrated = false;
    pick();
    window.clearInterval(timer);
    update();
    if (target) timer = window.setInterval(update, 1000);
  });
  document.addEventListener("langchange", update);
  update();
}

function initStats(): void {
  fetch("https://api.trackbirthdays.com/api/stats", { cache: "no-cache" })
    .then((response) => {
      if (!response.ok) throw new Error(String(response.status));
      return response.json();
    })
    .then((data) => {
      const values: Record<string, [number, string]> = {
        "apk-downloads": [data.apkDownloads, ""],
        "web-users": [data.webUsers, ""],
        "birthdays-tracked": [data.birthdaysTracked, ""],
        "active-month": [data.activeThisMonth, ""],
        "user-rating": [data.userRating, "★"],
        uptime: [data.uptime, "%"],
        "notifications-sent": [data.notificationsSent, ""],
        "groups-created": [data.groupsCreated, ""],
        countries: [data.countries, ""],
      };
      all("[data-stat]").forEach((node) => {
        const [raw, suffix] = values[node.dataset.stat!] ?? [];
        const value = Number(raw);
        if (raw === undefined || raw === null || !Number.isFinite(value)) {
          if (node.parentElement) node.parentElement.style.display = "none";
          return;
        }
        const digits = (String(raw).split(".")[1] ?? "").length;
        const write = (n: number) =>
          (node.textContent =
            n.toLocaleString("en-US", {
              minimumFractionDigits: digits,
              maximumFractionDigits: digits,
            }) + suffix);
        if (reduced) return write(value);
        write(0);
        whenVisible(node, () => {
          const start = performance.now();
          const step = (now: number) => {
            const t = Math.min((now - start) / 1600, 1);
            write(value * (1 - Math.pow(1 - t, 4)));
            if (t < 1) requestAnimationFrame(step);
          };
          requestAnimationFrame(step);
        });
      });
    })
    .catch(() => {});
}

function initStack(): void {
  if (reduced) return;
  const cards = all(".stack-card");
  const update = () => {
    const tops = cards.map((card) => card.getBoundingClientRect().top);
    const heights = cards.map((card) => card.offsetHeight);
    const shrink = cards.map((_, i) => {
      let covered = 0;
      for (let j = i + 1; j < cards.length; j++)
        covered += Math.min(
          1,
          Math.max(0, 1 - (tops[j] - tops[i]) / heights[i]),
        );
      return String(1 - covered * 0.045);
    });
    cards.forEach((card, i) => card.style.setProperty("--shrink", shrink[i]));
  };
  window.addEventListener("scroll", perFrame(update), { passive: true });
  update();
}

function pauseOffscreen(): void {
  const watcher = new IntersectionObserver(
    (entries) =>
      entries.forEach((entry) =>
        entry.target.classList.toggle("off-screen", !entry.isIntersecting),
      ),
    { rootMargin: "120px 0px" },
  );
  all("main > section, section, footer").forEach((node) =>
    watcher.observe(node),
  );
}

function initFaq(): void {
  const items = all(".faq-item");
  items.forEach((item) => {
    const question = item.querySelector(".faq-question")!;
    question.addEventListener("click", () => {
      const open = !item.classList.contains("active");
      items.forEach((other) => {
        const active = other === item && open;
        other.classList.toggle("active", active);
        other
          .querySelector(".faq-question")!
          .setAttribute("aria-expanded", String(active));
      });
    });
  });
}

function initLanguagePicker(): void {
  const toggle = one("#lang-toggle");
  const dropdown = one("#lang-dropdown");
  toggle.setAttribute("aria-haspopup", "true");
  toggle.setAttribute("aria-expanded", "false");
  const setOpen = (open: boolean) => {
    dropdown.style.display = open ? "block" : "none";
    toggle.setAttribute("aria-expanded", String(open));
  };
  toggle.addEventListener("click", (e) => {
    e.stopPropagation();
    setOpen(dropdown.style.display !== "block");
  });
  dropdown.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      setOpen(false);
      toggle.focus();
    }
  });
  dropdown.addEventListener("focusout", (e) => {
    const next = e.relatedTarget as Node | null;
    if (next && !dropdown.contains(next) && next !== toggle) setOpen(false);
  });
  all("[data-lang]", dropdown).forEach((button) =>
    button.addEventListener("click", async () => {
      const { setLanguage } = await import("./shared.ts");
      setLanguage(button.dataset.lang!);
      one("#lang-label").textContent = button.dataset.label!;
    }),
  );
  document.addEventListener("click", () => setOpen(false));
}

splitHeadline();
document.addEventListener("langchange", splitHeadline);
initRibbons();
initHero();
initReveal();
initBento();
initCountdown();
initStats();
initStack();
pauseOffscreen();
initFaq();
initLanguagePicker();
initPlay();
