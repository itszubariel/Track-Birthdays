import "../css/play.css";
import { burst, finePointer, reduced } from "./fx.ts";

type Body = {
  node: HTMLElement;
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  tilt: number;
  held: boolean;
};

function initToybox(): void {
  const box = document.querySelector<HTMLElement>(".toybox")!;
  const nodes = [...box.querySelectorAll<HTMLElement>(".toy")];
  const shake = box.querySelector<HTMLButtonElement>(".toy-shake")!;
  if (reduced) {
    shake.remove();
    return;
  }
  box.classList.add("live");
  const bodies: Body[] = nodes.map((node) => ({
    node,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    w: 0,
    h: 0,
    tilt: 0,
    held: false,
  }));
  const measure = () =>
    bodies.forEach((body) => {
      body.w = body.node.offsetWidth;
      body.h = body.node.offsetHeight;
    });
  const paint = (body: Body) => {
    body.node.style.transform = `translate3d(${body.x}px,${body.y}px,0) rotate(${body.tilt}deg)`;
  };
  const drop = () => {
    measure();
    const width = box.clientWidth;
    bodies.forEach((body, i) => {
      body.x = Math.random() * Math.max(0, width - body.w);
      body.y = -80 - i * 75;
      body.vx = (Math.random() - 0.5) * 200;
      body.vy = 0;
      paint(body);
    });
  };

  const collide = (a: Body, b: Body) => {
    const dx = b.x + b.w / 2 - (a.x + a.w / 2);
    const dy = b.y + b.h / 2 - (a.y + a.h / 2);
    const ox = (a.w + b.w) / 2 - Math.abs(dx);
    const oy = (a.h + b.h) / 2 - Math.abs(dy);
    if (ox <= 0 || oy <= 0) return;
    const shareA = a.held ? 0 : b.held ? 1 : 0.5;
    const axis = oy < ox ? "y" : "x";
    const speed = oy < ox ? "vy" : "vx";
    const push = (oy < ox ? oy : ox) * ((oy < ox ? dy : dx) < 0 ? -1 : 1);
    a[axis] -= push * shareA;
    b[axis] += push * (1 - shareA);
    const closing = (b[speed] - a[speed]) * Math.sign(push);
    if (closing >= 0) return;
    const impulse = (b[speed] - a[speed]) * 0.65;
    if (!a.held) a[speed] += impulse;
    if (!b.held) b[speed] -= impulse;
  };

  let running = false;
  let previous = 0;
  let visible = false;
  const step = (dt: number) => {
    const width = box.clientWidth;
    const height = box.clientHeight;
    bodies.forEach((body) => {
      if (body.held) return;
      body.vy += 1900 * dt;
      body.x += body.vx * dt;
      body.y += body.vy * dt;
      body.vx *= 0.995;
    });
    for (let pass = 0; pass < 6; pass++) {
      for (let i = 0; i < bodies.length; i++)
        for (let j = i + 1; j < bodies.length; j++)
          collide(bodies[i], bodies[j]);
      bodies.forEach((body) => {
        if (body.x < 0) {
          body.x = 0;
          body.vx = Math.abs(body.vx) * 0.55;
        }
        if (body.x + body.w > width) {
          body.x = width - body.w;
          body.vx = -Math.abs(body.vx) * 0.55;
        }
        if (body.y + body.h > height) {
          body.y = height - body.h;
          body.vy = body.vy > 90 ? -body.vy * 0.4 : 0;
          body.vx *= 0.93;
        }
      });
    }
    bodies.forEach((body) => {
      const lean = Math.max(-9, Math.min(9, body.vx * 0.018));
      body.tilt += (lean - body.tilt) * 0.15;
      paint(body);
    });
  };
  const frame = (now: number) => {
    const dt = Math.min(now - previous, 34) / 1000;
    previous = now;
    step(dt / 2);
    step(dt / 2);
    if (visible) requestAnimationFrame(frame);
    else running = false;
  };
  const start = () => {
    if (running) return;
    running = true;
    previous = performance.now();
    requestAnimationFrame(frame);
  };

  let dropped = false;
  new IntersectionObserver(
    ([entry]) => {
      visible = entry.isIntersecting;
      if (!visible) return;
      if (!dropped) {
        dropped = true;
        drop();
      }
      start();
    },
    { threshold: 0.15 },
  ).observe(box);

  bodies.forEach((body) => {
    body.node.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      body.node.setPointerCapture(e.pointerId);
      body.held = true;
      const rect = box.getBoundingClientRect();
      const grab = { x: e.clientX - body.x, y: e.clientY - body.y };
      let last = { x: e.clientX, y: e.clientY, at: e.timeStamp };
      body.vx = body.vy = 0;
      const move = (event: PointerEvent) => {
        body.x = Math.max(
          0,
          Math.min(rect.width - body.w, event.clientX - grab.x),
        );
        body.y = Math.min(rect.height - body.h, event.clientY - grab.y);
        const dt = Math.max(8, event.timeStamp - last.at) / 1000;
        const limit = (v: number) => Math.max(-2200, Math.min(2200, v));
        body.vx = limit((event.clientX - last.x) / dt);
        body.vy = limit((event.clientY - last.y) / dt);
        last = { x: event.clientX, y: event.clientY, at: event.timeStamp };
      };
      body.node.addEventListener("pointermove", move);
      body.node.addEventListener(
        "lostpointercapture",
        () => {
          body.held = false;
          body.node.removeEventListener("pointermove", move);
        },
        { once: true },
      );
    });
  });

  shake.addEventListener("click", () => {
    bodies.forEach((body) => {
      body.vx = (Math.random() - 0.5) * 1600;
      body.vy = -350 - Math.random() * 550;
    });
    const rect = shake.getBoundingClientRect();
    burst(rect.left + rect.width / 2, rect.top);
  });
  window.addEventListener("resize", measure);
  document.addEventListener("langchange", measure);
  document.fonts.ready.then(measure);
}

function initBalloons(): void {
  document.querySelectorAll<HTMLElement>(".balloon").forEach((balloon) => {
    balloon.addEventListener("pointerdown", (e) => {
      burst(e.clientX, e.clientY, 44);
      balloon.classList.add("popped");
      window.setTimeout(() => balloon.classList.remove("popped"), 6000);
    });
  });
}

function initSparkles(): void {
  if (reduced || !finePointer) return;
  const hero = document.querySelector<HTMLElement>(".hero")!;
  const shapes = ["✦", "★", "●"];
  const colors = ["--orange", "--pink", "--blue", "--lime"];
  let lastAt = 0;
  let count = 0;
  hero.addEventListener("pointermove", (e) => {
    if (e.timeStamp - lastAt < 55) return;
    lastAt = e.timeStamp;
    count++;
    const spark = document.createElement("span");
    spark.className = "spark";
    spark.textContent = shapes[count % shapes.length];
    spark.style.left = `${e.clientX}px`;
    spark.style.top = `${e.clientY}px`;
    spark.style.color = `var(${colors[count % colors.length]})`;
    document.body.appendChild(spark);
    spark
      .animate(
        [
          { transform: "translate(-50%,-50%) scale(1.2)", opacity: 1 },
          {
            transform: `translate(${Math.random() * 40 - 20}px, ${
              30 + Math.random() * 30
            }px) scale(0) rotate(160deg)`,
            opacity: 0,
          },
        ],
        { duration: 700, easing: "ease-out" },
      )
      .finished.then(() => spark.remove());
  });
}

function initRain(): void {
  const panel = document.querySelector<HTMLElement>(".download-panel")!;
  const observer = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      [0.15, 0.5, 0.85].forEach((at, i) =>
        window.setTimeout(() => {
          const rect = panel.getBoundingClientRect();
          burst(rect.left + rect.width * at, rect.top + 40, 40);
        }, i * 220),
      );
    },
    { threshold: 0.6 },
  );
  observer.observe(panel);
}

function initStatPops(): void {
  document.querySelectorAll<HTMLElement>(".stat").forEach((stat) => {
    stat.addEventListener("click", (e) => burst(e.clientX, e.clientY, 24));
  });
}

export function initPlay(): void {
  initToybox();
  initBalloons();
  initSparkles();
  initRain();
  initStatPops();
}
