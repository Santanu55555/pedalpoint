"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, MoveHorizontal } from "lucide-react";
import Link from "next/link";
const colors = [
  ["Volt", "#bcfa2d"],
  ["Ember", "#ff562c"],
  ["Cobalt", "#4464ff"],
  ["Graphite", "#414247"],
];
export default function BikeStudio() {
  const section = useRef<HTMLElement>(null),
    canvas = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "fallback">(
    "loading",
  );
  const [finish, change] = useState(0);
  const control = useRef({ angle: 0, color: colors[0][1], update: () => {} });
  useEffect(() => {
    const root = section.current!,
      target = canvas.current!,
      model = control.current;
    const pref = matchMedia("(prefers-reduced-motion: reduce)");
    let active = true,
      raf = 0,
      drag: number | undefined,
      rotation = 0;
    let bike: ReturnType<typeof import("./bicycle").studio> | undefined;
    function draw() {
      raf = 0;
      const rect = root.getBoundingClientRect();
      if (!bike || rect.top > innerHeight || rect.bottom < 0) return;
      const t = Math.min(
        1,
        Math.max(0, -rect.top / Math.max(1, rect.height - innerHeight)),
      );
      const yaw = pref.matches ? -0.25 : (t - 0.5) * 2.15;
      bike.paint(yaw + model.angle, model.color);
    }
    function schedule() {
      if (!raf) raf = requestAnimationFrame(draw);
    }
    model.update = schedule;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        obs.disconnect();
        import("./bicycle")
          .then(({ studio }) => {
            if (!active) return;
            bike = studio(target);
            setStatus("ready");
            schedule();
          })
          .catch(() => {
            if (active) setStatus("fallback");
          });
      },
      { rootMargin: "600px" },
    );
    obs.observe(root);
    function start(e: PointerEvent) {
      drag = e.clientX;
      rotation = model.angle;
      target.setPointerCapture(e.pointerId);
    }
    function move(e: PointerEvent) {
      if (drag === undefined) return;
      model.angle = rotation + (e.clientX - drag) * 0.012;
      schedule();
    }
    function end() {
      drag = undefined;
    }
    target.addEventListener("pointerdown", start);
    target.addEventListener("pointermove", move);
    target.addEventListener("lostpointercapture", end);
    pref.addEventListener("change", schedule);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      active = false;
      obs.disconnect();
      bike?.dispose();
      cancelAnimationFrame(raf);
      target.removeEventListener("pointerdown", start);
      target.removeEventListener("pointermove", move);
      target.removeEventListener("lostpointercapture", end);
      pref.removeEventListener("change", schedule);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);
  return (
    <section className={"bikeStudio " + status} id="studio" ref={section}>
      <div className="studioStage wrap">
        <div className="studioCopy">
          <div className="kicker">
            <i /> Road collection
          </div>
          <h2>
            Built for
            <br /> speed.
          </h2>
          <p>
            Drop bars, narrow tyres and a lower riding position for long days on
            the road.
          </p>
          <Link className="btn" href="/shop?type=Road">
            Shop road bikes <ArrowUpRight />
          </Link>
        </div>
        <div className="bikeView">
          <div className="wheelShade" />
          {status !== "ready" && (
            <img src="/media/1210632.jpg" loading="lazy" alt="Road bike" />
          )}
          <canvas ref={canvas} aria-label="Interactive 3D road bike concept" />
          {status === "ready" && (
            <div className="studioControls">
              <div
                className="finishes"
                role="group"
                aria-label="Concept frame finish"
              >
                {colors.map(([name, color], i) => (
                  <button
                    key={name}
                    onClick={() => {
                      change(i);
                      control.current.color = color;
                      control.current.update();
                    }}
                    title={name}
                    aria-label={name}
                    aria-pressed={i === finish}
                  >
                    <span style={{ background: color }} />
                  </button>
                ))}
              </div>
              <small>Concept / {colors[finish][0]}</small>
              <button
                className="turn"
                onClick={() => {
                  control.current.angle += Math.PI / 4;
                  control.current.update();
                }}
              >
                <MoveHorizontal size={19} /> Drag or rotate
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
