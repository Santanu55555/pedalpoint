"use client";
import { useRef, useState, useEffect } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  ArrowDown,
  Play,
  Pause,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { money, type Product } from "../lib/types";
const films = [
  {
    id: "road",
    title: "Road",
    copy: "Light and fast on paved roads.",
    href: "/shop?type=Road",
  },
  {
    id: "mountain",
    title: "Mountain",
    copy: "Extra grip for climbs and rocky trails.",
    href: "/shop?type=Mountain",
  },
  {
    id: "explore",
    title: "Hybrid",
    copy: "Upright comfort for daily commutes.",
    href: "/shop?type=Hybrid",
  },
];
const rides = [
  {
    id: "ride",
    title: "Road",
    top: "Ride",
    bottom: "further.",
    text: "Endurance on open roads",
    href: "/shop",
  },
  {
    id: "mountain",
    title: "Mountain",
    top: "Break",
    bottom: "away.",
    text: "Control on steep trails",
    href: "/shop?type=Mountain",
  },
  {
    id: "explore",
    title: "Hybrid",
    top: "Take",
    bottom: "detours.",
    text: "Freedom on mixed terrain",
    href: "/shop?type=Hybrid",
  },
];
export function Hero() {
  const video = useRef<HTMLVideoElement>(null),
    hero = useRef<HTMLElement>(null);
  const [position, set] = useState(0),
    [playing, playingNow] = useState(false);
  const pause = useRef(false);
  const item = rides[position];
  const [unavailable, setUnavailable] = useState(false);
  useEffect(() => {
    const v = video.current!,
      el = hero.current!;
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    let raf = 0,
      visible = false;
    function parallax() {
      raf = 0;
      const { top, height } = el.getBoundingClientRect();
      if (top >= -height)
        el.style.setProperty(
          "--roll",
          String(media.matches ? 0 : Math.max(0, -top / height)),
        );
    }
    function schedule() {
      if (!raf) raf = requestAnimationFrame(parallax);
    }
    function sync() {
      if (document.hidden || !visible || media.matches || pause.current)
        v.pause();
      else v.play().catch(() => {});
      schedule();
    }
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    io.observe(el);
    media.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("scroll", schedule, { passive: true });
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
      media.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("scroll", schedule);
    };
  }, [position]);
  return (
    <section ref={hero} className="hero">
      <video
        key={item.id}
        aria-hidden
        preload="metadata"
        poster={"/media/" + item.id + ".jpg"}
        muted
        loop
        playsInline
        ref={video}
        onError={() => {
          setUnavailable(true);
          playingNow(false);
        }}
        onPause={() => playingNow(false)}
        onPlay={() => playingNow(true)}
        src={"/media/" + item.id + ".mp4"}
      />
      <div className="wrap heroInner">
        <div className="heroCopy" key={item.id}>
          <div className="kicker">
            <i /> {item.text}
          </div>
          <h1>
            {item.top}
            <br />
            <em>{item.bottom}</em>
          </h1>
          <div className="row">
            <Link className="btn lime" href={item.href}>
              {position ? "Shop " + item.title.toLowerCase() : "Shop bikes"}
              <ArrowUpRight />
            </Link>
            <Link className="btn glass" href="/finder">
              <Sparkles /> Bike finder
            </Link>
          </div>
        </div>
        <div className="rideSwitch" role="group" aria-label="Select ride film">
          {rides.map((r, i) => (
            <button
              key={r.id}
              aria-label={r.title + " preview"}
              aria-pressed={position === i}
              onClick={() => {
                if (i !== position) {
                  playingNow(false);
                  setUnavailable(false);
                }
                set(i);
              }}
            >
              <img src={"/media/" + r.id + ".jpg"} alt="" />
              <span>
                0{i + 1} / {r.title}
              </span>
            </button>
          ))}
        </div>
        <div className="between heroBottom">
          <a href="#studio">
            <ArrowDown size={16} /> Explore the bike
          </a>
          <div className="filmProgress">
            <span>0{position + 1}</span>
            <i>
              <b style={{ transform: "translateX(" + position * 100 + "%)" }} />
            </i>
            03
          </div>
          {unavailable ? (
            <span role="status">Video unavailable</span>
          ) : (
            <button
              className="circle"
              aria-label={playing ? "Pause video" : "Play video"}
              onClick={() => {
                pause.current = playing;
                if (playing) video.current?.pause();
                else
                  video.current?.play().catch((err) => {
                    if (err.name !== "AbortError") setUnavailable(true);
                  });
              }}
            >
              {playing ? <Pause size={15} /> : <Play size={15} />}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
export function Gallery({ products }: { products: Product[] }) {
  const [playing, select] = useState<string | null>(null);
  const [error, fail] = useState("");
  const section = useRef<HTMLElement>(null);
  useEffect(() => {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) (entry.target as HTMLVideoElement).pause();
      });
    });
    const videos = section.current!.querySelectorAll("video");
    videos.forEach((v) => observer.observe(v));
    const stop = () => {
      if (document.hidden) videos.forEach((v) => v.pause());
    };
    document.addEventListener("visibilitychange", stop);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", stop);
    };
  }, []);
  return (
    <section
      id="categories"
      className="wrap block terrain"
      ref={section}
      aria-labelledby="terrain-title"
    >
      <div id="films" className="between sectionTitle">
        <h2 id="terrain-title">Shop by terrain</h2>
        <Link className="under" href="/shop">
          All bikes <ArrowRight size={18} />
        </Link>
      </div>
      <div className="terrains">
        {films.map((f) => {
          const prices = products
            .filter(
              (p) =>
                p.category === f.title && p.variants.some((v) => v.stock > 0),
            )
            .map((p) => p.price);
          const active = playing === f.id;
          return (
            <article key={f.id}>
              <div className="terrainVideo">
                <video
                  aria-hidden
                  muted
                  loop
                  playsInline
                  preload="none"
                  poster={"/media/" + f.id + ".jpg"}
                  src={"/media/" + f.id + ".mp4"}
                  onPlaying={() => {
                    fail("");
                    select(f.id);
                  }}
                  onPause={() =>
                    select((prev) => (prev === f.id ? null : prev))
                  }
                  onTimeUpdate={(e) => {
                    const v = e.currentTarget;
                    v.parentElement?.style.setProperty(
                      "--elapsed",
                      String(v.currentTime / v.duration || 0),
                    );
                  }}
                />
                <button
                  aria-label={
                    (active ? "Pause " : "Play ") +
                    f.title.toLowerCase() +
                    " preview"
                  }
                  className="circle"
                  onClick={(e) => {
                    const video = e.currentTarget
                      .previousElementSibling as HTMLVideoElement;
                    if (!video.paused) {
                      video.pause();
                      return;
                    }
                    section.current
                      ?.querySelectorAll("video")
                      .forEach((other) => {
                        if (other !== video) other.pause();
                      });
                    video.play().catch((err) => {
                      if (err.name !== "AbortError") fail(f.id);
                    });
                  }}
                >
                  {active ? (
                    <Pause size={18} fill="currentColor" />
                  ) : (
                    <Play size={17} fill="currentColor" />
                  )}
                </button>
                {error === f.id && (
                  <span role="status">Preview unavailable</span>
                )}
              </div>
              <Link href={f.href} className="terrainCopy">
                <div className="between">
                  <h3>{f.title}</h3>
                  <ArrowUpRight size={26} />
                </div>
                <p>{f.copy}</p>
                <strong>
                  {prices.length
                    ? "From " + money(Math.min(...prices))
                    : "View collection"}
                </strong>
              </Link>
            </article>
          );
        })}
      </div>
      <div className="moreRides">
        <Link href="/shop?type=Kids">
          Kids’ bikes <ArrowUpRight size={17} />
        </Link>
        <Link href="/shop?type=Gear">
          Gear &amp; accessories <ArrowUpRight size={17} />
        </Link>
      </div>
    </section>
  );
}
