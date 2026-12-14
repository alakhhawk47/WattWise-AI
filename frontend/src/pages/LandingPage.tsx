import { useEffect, useState, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Moon, Sun } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useTheme } from "@/hooks/useTheme";
import { cn } from "@/lib/utils";
import { WattWiseLogo } from "@/components/ui/WattWiseLogo";
import heroCampusImg from "@/assets/stitch/hero_campus.jpg";
import platformMonitorImg from "@/assets/stitch/platform_monitor.jpg";
import platformAnalyzeImg from "@/assets/stitch/platform_analyze.jpg";
import platformOptimizeImg from "@/assets/stitch/platform_optimize.jpg";
import carouselLectureImg from "@/assets/stitch/carousel_lecture.jpg";
import carouselSeminarImg from "@/assets/stitch/carousel_seminar.jpg";
import sustainabilityLandscapeImg from "@/assets/stitch/sustainability_landscape.jpg";

const HERO_SLIDES = [
  { src: heroCampusImg, alt: "University campus architecture" },
  { src: platformMonitorImg, alt: "Modern academic building" },
  { src: platformOptimizeImg, alt: "Sustainable campus courtyard" },
  { src: carouselLectureImg, alt: "Smart university lecture hall" },
  { src: sustainabilityLandscapeImg, alt: "Misty evergreen valley" },
];

const CAMPUS_SPACES = [
  {
    img: carouselLectureImg,
    alt: "Smart Lecture Halls",
    tag: "High Capacity",
    title: "Smart Lecture Halls",
    description: "Align HVAC and lighting loads with scheduled student attendance.",
  },
  {
    img: platformAnalyzeImg,
    alt: "Modern Laboratories",
    tag: "Equipment Dense",
    title: "Modern Laboratories",
    description: "Spot high standby consumption across specialized workstations.",
  },
  {
    img: platformMonitorImg,
    alt: "Campus Buildings",
    tag: "Multi-Block",
    title: "Campus Buildings",
    description: "Compare energy intensity across academic blocks and floors.",
  },
  {
    img: carouselSeminarImg,
    alt: "Seminar Spaces",
    tag: "Flexible Use",
    title: "Seminar Spaces",
    description: "Eliminate idle cooling when rooms sit vacant between sessions.",
  },
  {
    img: platformOptimizeImg,
    alt: "Learning Environments",
    tag: "Sustainable",
    title: "Learning Environments",
    description: "Build a campus-wide culture of measurable energy stewardship.",
  },
];

export function LandingPage() {
  const { user, college, onboardingCompleted, loading } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [heroIndex, setHeroIndex] = useState(0);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [previewTab, setPreviewTab] = useState<"overview" | "classrooms" | "analytics">("overview");
  const [carouselProgress, setCarouselProgress] = useState(35);
  const carouselRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!loading && user) {
      if (college && onboardingCompleted) {
        navigate("/dashboard", { replace: true });
      } else {
        navigate("/onboarding", { replace: true });
      }
    }
  }, [user, college, onboardingCompleted, loading, navigate]);

  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    const id = window.setInterval(() => {
      setHeroIndex((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 3000);
    return () => window.clearInterval(id);
  }, []);

  const scrollCarousel = (dir: number) => {
    const el = carouselRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * 360, behavior: "smooth" });
    const nextLeft = Math.max(0, el.scrollLeft + dir * 360);
    const pct = Math.min(
      100,
      Math.max(25, Math.round(((nextLeft + 360) / Math.max(el.scrollWidth, 1)) * 100))
    );
    setCarouselProgress(pct);
  };

  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface font-body antialiased">
      {/* Floating Pill-Shaped Header */}
      <div className="fixed top-4 inset-x-0 z-40 px-3 sm:px-4 md:px-6 pointer-events-none">
        <header className="max-w-[1160px] mx-auto bg-surface-card/95 backdrop-blur-md border border-border rounded-full px-3 sm:px-4 md:px-5 h-16 flex items-center justify-between gap-2 md:gap-4 shadow-md pointer-events-auto">
          <div className="lg:flex-1 flex items-center justify-start min-w-0">
            <a href="#top" className="shrink-0">
              <WattWiseLogo sizeClass="w-8 h-8 sm:w-9 sm:h-9" textClass="text-[16px] sm:text-[18px]" />
            </a>
          </div>

          <nav className="hidden lg:flex items-center justify-center gap-5 xl:gap-7 shrink-0" aria-label="Primary navigation">
            <a
              href="#top"
              className="font-label text-label-md text-on-surface border-b-2 border-brand-orange pb-0.5 whitespace-nowrap"
            >
              Home
            </a>
            <a
              href="#platform"
              className="font-label text-label-md text-on-surface-muted hover:text-on-surface whitespace-nowrap transition-colors"
            >
              Platform
            </a>
            <a
              href="#how-it-works"
              className="font-label text-label-md text-on-surface-muted hover:text-on-surface whitespace-nowrap transition-colors"
            >
              How It Works
            </a>
            <a
              href="#sustainability"
              className="font-label text-label-md text-on-surface-muted hover:text-on-surface whitespace-nowrap transition-colors"
            >
              Sustainability
            </a>
            <a
              href="#about"
              className="font-label text-label-md text-on-surface-muted hover:text-on-surface whitespace-nowrap transition-colors"
            >
              About
            </a>
          </nav>

          <div className="lg:flex-1 flex items-center justify-end gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              title={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
              aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
              className="inline-flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-full border border-border bg-surface text-on-surface-muted hover:text-on-surface hover:bg-pale-sky transition-colors cursor-pointer shrink-0"
            >
              {theme === "light" ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
            <Link
              to="/login"
              className="hidden sm:inline-flex items-center justify-center px-3.5 py-1.5 min-h-9 rounded-full text-on-surface hover:bg-pale-sky font-label text-label-md whitespace-nowrap transition-colors"
            >
              Sign In
            </Link>
            <Link
              to="/login"
              className="inline-flex items-center justify-center px-3 sm:px-4 py-1.5 sm:py-2 min-h-9 sm:min-h-10 rounded-full bg-primary text-on-primary hover:bg-primary/90 font-label text-[12.5px] sm:text-label-md font-semibold whitespace-nowrap transition-colors"
            >
              Get Started
            </Link>
            <button
              type="button"
              onClick={() => setMobileNavOpen((prev) => !prev)}
              aria-label="Open menu"
              className="lg:hidden inline-flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-full border border-border bg-surface-card text-on-surface shrink-0"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                {mobileNavOpen ? "close" : "menu"}
              </span>
            </button>
          </div>
        </header>

        {mobileNavOpen && (
          <div className="lg:hidden max-w-[1160px] mx-auto mt-sm bg-surface-card border border-border rounded-lg p-md shadow-md pointer-events-auto flex flex-col gap-sm animate-slide-up">
            <a href="#top" onClick={() => setMobileNavOpen(false)} className="py-xs font-label text-label-lg text-on-surface">
              Home
            </a>
            <a href="#platform" onClick={() => setMobileNavOpen(false)} className="py-xs font-label text-label-lg text-on-surface-muted">
              Platform
            </a>
            <a href="#how-it-works" onClick={() => setMobileNavOpen(false)} className="py-xs font-label text-label-lg text-on-surface-muted">
              How It Works
            </a>
            <a href="#sustainability" onClick={() => setMobileNavOpen(false)} className="py-xs font-label text-label-lg text-on-surface-muted">
              Sustainability
            </a>
            <a href="#about" onClick={() => setMobileNavOpen(false)} className="py-xs font-label text-label-lg text-on-surface-muted">
              About
            </a>
            <Link to="/login" onClick={() => setMobileNavOpen(false)} className="py-xs font-label text-label-lg text-primary">
              Sign In →
            </Link>
          </div>
        )}
      </div>

      <main id="top" className="flex-1">
        {/* Hero Section — Edge-to-Edge Fullscreen */}
        <section className="relative w-full min-h-[680px] lg:min-h-screen flex items-end overflow-hidden">
          <div className="absolute inset-0" aria-hidden="true">
            {HERO_SLIDES.map((slide, idx) => (
              <div
                key={slide.alt}
                role="img"
                aria-label={slide.alt}
                style={{
                  backgroundImage: `url(${slide.src})`,
                  backgroundSize: "cover",
                  backgroundPosition: "center center",
                }}
                className={cn(
                  "absolute inset-0 w-full h-full transition-opacity duration-700",
                  idx === heroIndex ? "opacity-100" : "opacity-0"
                )}
              />
            ))}
          </div>

          {/* Theme-aware subtle tint overlay (<= 10% opacity): blue in Light Mode, orange in Dark Mode */}
          <div
            className="absolute inset-0 bg-gradient-to-r from-[#249BE8]/10 via-[#249BE8]/8 to-[#249BE8]/5 dark:from-[#FF791A]/10 dark:via-[#FF791A]/8 dark:to-[#FF791A]/5 pointer-events-none transition-colors duration-300"
            aria-hidden="true"
          />

          <div className="relative z-10 w-full max-w-[1280px] mx-auto px-md md:px-lg pt-28 pb-12 lg:pb-20 grid grid-cols-1 lg:grid-cols-12 gap-xl items-end">
            <div className="lg:col-span-7 flex flex-col gap-lg">
              <span className="font-label text-label-sm font-semibold uppercase tracking-widest text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]">
                Smart Campus Energy Intelligence
              </span>

              <h1 className="font-display text-display-lg-mobile md:text-display-lg text-white text-balance drop-shadow-[0_2px_16px_rgba(0,0,0,0.7)]">
                Powering Smarter Campuses for a More Sustainable Tomorrow.
              </h1>

              <p className="font-body text-body-lg text-white max-w-prose drop-shadow-[0_2px_12px_rgba(0,0,0,0.75)]">
                Understand classroom energy consumption, identify potential electricity wastage, and
                turn campus energy data into actionable sustainability insights with WattWise AI.
              </p>

              <div className="flex flex-wrap items-center gap-md">
                <a
                  href="#preview"
                  className="inline-flex items-center justify-center gap-sm px-lg py-sm min-h-12 rounded-full bg-white text-[#172B4D] hover:bg-sky-50 dark:bg-[#1C1F23] dark:text-[#F5F6F8] dark:hover:bg-[#252930] shadow-md font-label text-label-lg font-semibold transition-colors"
                >
                  Explore WattWise AI
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    arrow_downward
                  </span>
                </a>
                <Link
                  to="/login"
                  className="inline-flex items-center justify-center gap-sm px-lg py-sm min-h-12 rounded-full border border-white/60 bg-black/25 backdrop-blur-sm text-white hover:bg-black/35 dark:border-orange-200/45 dark:bg-[#FF791A]/45 dark:hover:bg-[#FF791A]/65 font-label text-label-lg font-semibold transition-colors"
                >
                  Get Started
                </Link>
              </div>

              <p className="font-body text-body-sm text-white/95 [text-shadow:0_1px_10px_rgba(0,0,0,0.65)]">
                Campus energy insights · Explore sample buildings or track your own meters
              </p>
            </div>

            <div className="lg:col-span-5 flex flex-col items-start lg:items-end justify-end gap-md">
              {/* Illustrative Product Preview Card */}
              <div className="bg-surface-card/95 backdrop-blur-sm border border-border rounded-xl p-lg shadow-xl w-full max-w-[400px] flex flex-col gap-md">
                <div className="flex items-center justify-between border-b border-border pb-sm">
                  <span className="font-label text-label-sm uppercase tracking-wider text-on-surface-muted">
                    Live Preview
                  </span>
                  <span className="px-sm py-xs rounded-full bg-info-container text-on-info-container font-label text-label-sm">
                    Sample Overview
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-md">
                  <div>
                    <p className="font-body text-body-sm text-on-surface-muted">Campus Energy</p>
                    <p className="font-title text-title-lg text-on-surface tabular-nums">1,284 kWh</p>
                  </div>
                  <div>
                    <p className="font-body text-body-sm text-on-surface-muted">Avg Occupancy</p>
                    <p className="font-title text-title-lg text-on-surface tabular-nums">68%</p>
                  </div>
                  <div>
                    <p className="font-body text-body-sm text-on-surface-muted">Saving Opportunity</p>
                    <p className="font-title text-title-lg text-efficient tabular-nums">18% est.</p>
                  </div>
                  <div>
                    <p className="font-body text-body-sm text-on-surface-muted">Classroom Status</p>
                    <p className="font-title text-title-md text-brand-orange">Lab 02 Flagged</p>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-xs" role="group" aria-label="Hero slideshow controls">
                {HERO_SLIDES.map((s, idx) => (
                  <button
                    key={s.alt}
                    type="button"
                    onClick={() => setHeroIndex(idx)}
                    aria-label={`Show slide ${idx + 1}`}
                    className={cn(
                      "h-2 rounded-full transition-all duration-state-change cursor-pointer",
                      idx === heroIndex
                        ? "w-6 bg-white"
                        : "w-2 bg-white/45 hover:bg-white/75"
                    )}
                  />
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Philosophy Statement */}
        <section className="max-w-[960px] mx-auto px-md md:px-lg py-2xl sm:py-3xl text-center flex flex-col items-center gap-md">
          <span className="font-label text-label-sm uppercase tracking-widest text-terracotta-deep">
            Our Philosophy
          </span>
          <h2 className="font-display text-headline-lg-mobile md:text-headline-lg text-on-surface text-balance">
            Every Classroom Has the Potential to Be Smarter.
          </h2>
          <p className="font-body text-body-lg text-on-surface-muted max-w-prose">
            Energy efficiency begins with understanding how spaces are used, when electricity is
            consumed, and where improvements can be made.
          </p>
        </section>

        {/* 3-Column Split Photographic Panel */}
        <section id="platform" className="max-w-[1280px] mx-auto px-md md:px-lg pb-3xl">
          <div className="rounded-xl overflow-hidden border border-border grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-white/25">
            <article className="relative h-[400px] md:h-[500px] group overflow-hidden">
              <img
                src={platformMonitorImg}
                alt="Modern university academic building"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-surface-enter"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0D4378]/74 via-[#1C7ED6]/34 to-[#249BE8]/22 dark:from-[#9E3D00]/76 dark:via-[#E8640C]/36 dark:to-[#FF791A]/22 p-lg flex flex-col justify-end gap-sm transition-colors duration-300">
                <span className="font-label text-label-sm font-semibold uppercase tracking-widest text-sky-200 dark:text-orange-200 [text-shadow:0_1px_6px_rgba(0,0,0,0.35)]">
                  01 · Monitor
                </span>
                <h3 className="font-display text-headline-md text-white [text-shadow:0_2px_10px_rgba(0,0,0,0.35)]">
                  Understand Your Campus.
                </h3>
                <p className="font-body text-body-md text-white/90 [text-shadow:0_1px_8px_rgba(0,0,0,0.3)]">
                  Explore classroom energy consumption and occupancy patterns through a unified
                  monitoring experience.
                </p>
              </div>
            </article>

            <article className="relative h-[400px] md:h-[500px] group overflow-hidden">
              <img
                src={platformAnalyzeImg}
                alt="Contemporary university engineering laboratory"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-surface-enter"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0D4378]/74 via-[#1C7ED6]/34 to-[#249BE8]/22 dark:from-[#9E3D00]/76 dark:via-[#E8640C]/36 dark:to-[#FF791A]/22 p-lg flex flex-col justify-end gap-sm transition-colors duration-300">
                <span className="font-label text-label-sm font-semibold uppercase tracking-widest text-sky-200 dark:text-orange-200 [text-shadow:0_1px_6px_rgba(0,0,0,0.35)]">
                  02 · Analyze
                </span>
                <h3 className="font-display text-headline-md text-white [text-shadow:0_2px_10px_rgba(0,0,0,0.35)]">
                  See What the Numbers Reveal.
                </h3>
                <p className="font-body text-body-md text-white/90 [text-shadow:0_1px_8px_rgba(0,0,0,0.3)]">
                  Identify unusual consumption patterns and discover opportunities to improve
                  operational efficiency.
                </p>
              </div>
            </article>

            <article className="relative h-[400px] md:h-[500px] group overflow-hidden">
              <img
                src={platformOptimizeImg}
                alt="Sustainable solar-integrated campus courtyard"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-surface-enter"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0D4378]/74 via-[#1C7ED6]/34 to-[#249BE8]/22 dark:from-[#9E3D00]/76 dark:via-[#E8640C]/36 dark:to-[#FF791A]/22 p-lg flex flex-col justify-end gap-sm transition-colors duration-300">
                <span className="font-label text-label-sm font-semibold uppercase tracking-widest text-sky-200 dark:text-orange-200 [text-shadow:0_1px_6px_rgba(0,0,0,0.35)]">
                  03 · Optimize
                </span>
                <h3 className="font-display text-headline-md text-white [text-shadow:0_2px_10px_rgba(0,0,0,0.35)]">
                  Turn Insights Into Action.
                </h3>
                <p className="font-body text-body-md text-white/90 [text-shadow:0_1px_8px_rgba(0,0,0,0.3)]">
                  Use intelligent recommendations to make better energy-management decisions across
                  every block.
                </p>
              </div>
            </article>
          </div>
        </section>

        {/* Interactive Platform Preview */}
        <section id="preview" className="bg-pale-sky border-y border-border py-2xl sm:py-3xl">
          <div className="max-w-[1200px] mx-auto px-md md:px-lg flex flex-col gap-xl">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-md">
              <div>
                <span className="font-label text-label-sm uppercase tracking-widest text-terracotta-deep">
                  Interactive Preview
                </span>
                <h2 className="font-display text-headline-lg-mobile md:text-headline-lg text-on-surface mt-xs">
                  Everything Your Campus Needs. In One Clear View.
                </h2>
              </div>
              <div className="inline-flex rounded-full bg-surface-card border border-border p-xs w-fit">
                {(["overview", "classrooms", "analytics"] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setPreviewTab(tab)}
                    className={cn(
                      "px-md py-xs rounded-full font-label text-label-md capitalize transition-colors",
                      previewTab === tab
                        ? "bg-primary text-on-primary"
                        : "text-on-surface-muted hover:text-on-surface"
                    )}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-surface-card border border-border rounded-xl p-lg md:p-xl shadow-sm">
              {previewTab === "overview" && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-lg">
                  <div className="lg:col-span-8 flex flex-col gap-md">
                    <div className="flex items-center justify-between flex-wrap gap-sm">
                      <div>
                        <h3 className="font-title text-title-lg text-on-surface">
                          Campus Energy Overview
                        </h3>
                        <p className="font-body text-body-sm text-on-surface-muted">
                          Example Campus Energy Overview
                        </p>
                      </div>
                      <span className="px-sm py-xs rounded-full bg-efficient-container text-on-efficient-container font-label text-label-sm">
                        18% Est. Opportunity
                      </span>
                    </div>
                    <svg
                      viewBox="0 0 600 180"
                      className="w-full h-44"
                      role="img"
                      aria-label="Interactive campus energy preview chart"
                    >
                      <line x1="20" y1="150" x2="580" y2="150" stroke="var(--chart-grid)" />
                      <path
                        d="M 30 118 L 120 96 L 210 104 L 300 58 L 390 76 L 480 62 L 565 72 L 565 150 L 30 150 Z"
                        fill="var(--chart-stroke)"
                        opacity="0.16"
                      />
                      <path
                        d="M 30 118 L 120 96 L 210 104 L 300 58 L 390 76 L 480 62 L 565 72"
                        fill="none"
                        stroke="var(--chart-stroke)"
                        strokeWidth="3"
                        strokeLinecap="round"
                      />
                      <circle cx="300" cy="58" r="5" fill="var(--chart-accent)" stroke="var(--surface-card)" strokeWidth="2" />
                    </svg>
                  </div>
                  <div className="lg:col-span-4 flex flex-col gap-sm bg-surface rounded-lg p-md border border-border">
                    <p className="font-label text-label-md text-on-surface">Active Alerts & Insights</p>
                    <div className="p-sm rounded bg-surface-card border border-border">
                      <p className="font-title text-title-md text-on-surface">Lab 02 · High Consumption</p>
                      <p className="font-body text-body-sm text-on-surface-muted">20% occupancy · 18.6 kWh</p>
                    </div>
                    <div className="p-sm rounded bg-surface-card border border-border">
                      <p className="font-title text-title-md text-on-surface">Room 204 · Idle Load</p>
                      <p className="font-body text-body-sm text-on-surface-muted">0% occupancy · 6.2 kWh</p>
                    </div>
                    <Link
                      to="/login"
                      className="mt-auto font-label text-label-md text-primary hover:underline"
                    >
                      Sign in for your campus →
                    </Link>
                  </div>
                </div>
              )}

              {previewTab === "classrooms" && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-md">
                  <div className="p-md rounded-lg bg-surface border border-border">
                    <p className="font-title text-title-md text-on-surface">Room 101 · Main Building</p>
                    <p className="font-body text-body-sm text-on-surface-muted mt-xs tabular-nums">
                      75% occupancy · 12.4 kWh
                    </p>
                    <span className="inline-block mt-sm px-sm py-xs rounded-full bg-efficient-container text-on-efficient-container font-label text-label-sm">
                      Efficient
                    </span>
                  </div>
                  <div className="p-md rounded-lg bg-surface border border-border">
                    <p className="font-title text-title-md text-on-surface">Lab 02 · Science Block</p>
                    <p className="font-body text-body-sm text-on-surface-muted mt-xs tabular-nums">
                      20% occupancy · 18.6 kWh
                    </p>
                    <span className="inline-block mt-sm px-sm py-xs rounded-full bg-danger-container text-on-danger-container font-label text-label-sm">
                      High Consumption
                    </span>
                  </div>
                  <div className="p-md rounded-lg bg-surface border border-border">
                    <p className="font-title text-title-md text-on-surface">Room 204 · Main Building</p>
                    <p className="font-body text-body-sm text-on-surface-muted mt-xs tabular-nums">
                      0% occupancy · 6.2 kWh
                    </p>
                    <span className="inline-block mt-sm px-sm py-xs rounded-full bg-warning-container text-on-warning-container font-label text-label-sm">
                      Potential Wastage
                    </span>
                  </div>
                </div>
              )}

              {previewTab === "analytics" && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-md">
                  <div className="p-md rounded-lg bg-surface border border-border">
                    <p className="font-body text-body-sm text-on-surface-muted">HVAC / Cooling Share</p>
                    <p className="font-display text-headline-md text-on-surface tabular-nums mt-xs">54%</p>
                  </div>
                  <div className="p-md rounded-lg bg-surface border border-border">
                    <p className="font-body text-body-sm text-on-surface-muted">Lighting & Fans</p>
                    <p className="font-display text-headline-md text-on-surface tabular-nums mt-xs">27%</p>
                  </div>
                  <div className="p-md rounded-lg bg-surface border border-border">
                    <p className="font-body text-body-sm text-on-surface-muted">Anomaly Detection</p>
                    <p className="font-display text-headline-md text-efficient tabular-nums mt-xs">
                      Explainable
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="max-w-[1280px] mx-auto px-md md:px-lg py-2xl sm:py-3xl">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-xl border-t border-border pt-xl">
            <div className="flex flex-col gap-sm">
              <span className="font-display text-headline-lg text-terracotta-deep tabular-nums">01</span>
              <h3 className="font-title text-title-lg text-on-surface">Configure</h3>
              <p className="font-body text-body-md text-on-surface-muted">
                Add your institution and configure your classrooms, buildings, and electrical
                fixtures in minutes.
              </p>
            </div>
            <div className="flex flex-col gap-sm">
              <span className="font-display text-headline-lg text-terracotta-deep tabular-nums">02</span>
              <h3 className="font-title text-title-lg text-on-surface">Monitor</h3>
              <p className="font-body text-body-md text-on-surface-muted">
                Explore preloaded sample buildings or upload manual and spreadsheet meter readings
                for your own campus.
              </p>
            </div>
            <div className="flex flex-col gap-sm">
              <span className="font-display text-headline-lg text-terracotta-deep tabular-nums">03</span>
              <h3 className="font-title text-title-lg text-on-surface">Improve</h3>
              <p className="font-body text-body-md text-on-surface-muted">
                Use insights, alerts, and PDF sustainability reports to identify energy-saving
                opportunities.
              </p>
            </div>
          </div>
        </section>

        {/* Campus Environments Carousel */}
        <section className="max-w-[1280px] mx-auto px-md md:px-lg pb-3xl flex flex-col gap-lg">
          <div className="flex items-end justify-between gap-md">
            <div>
              <span className="font-label text-label-sm uppercase tracking-widest text-terracotta-deep">
                Campus Environments
              </span>
              <h2 className="font-display text-headline-lg-mobile md:text-headline-lg text-on-surface mt-xs">
                Built for Every Learning Space
              </h2>
            </div>
            <div className="flex items-center gap-sm shrink-0">
              <button
                type="button"
                onClick={() => scrollCarousel(-1)}
                aria-label="Previous space"
                className="w-10 h-10 rounded-full border border-border bg-surface-card text-on-surface hover:bg-pale-sky inline-flex items-center justify-center"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  arrow_back
                </span>
              </button>
              <button
                type="button"
                onClick={() => scrollCarousel(1)}
                aria-label="Next space"
                className="w-10 h-10 rounded-full border border-border bg-surface-card text-on-surface hover:bg-pale-sky inline-flex items-center justify-center"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  arrow_forward
                </span>
              </button>
            </div>
          </div>

          <div
            ref={carouselRef}
            className="flex gap-lg overflow-x-auto scroll-smooth pb-md snap-x snap-mandatory"
          >
            {CAMPUS_SPACES.map((space) => (
              <article
                key={space.title}
                className="min-w-[280px] md:min-w-[350px] snap-start bg-surface-card border border-border rounded-xl overflow-hidden shrink-0"
              >
                <img src={space.img} alt={space.alt} className="w-full h-56 object-cover" />
                <div className="p-lg">
                  <span className="font-label text-label-sm uppercase tracking-wider text-terracotta-deep">
                    {space.tag}
                  </span>
                  <h3 className="font-display text-headline-sm text-on-surface mt-xs">
                    {space.title}
                  </h3>
                  <p className="font-body text-body-sm text-on-surface-muted mt-xs">
                    {space.description}
                  </p>
                </div>
              </article>
            ))}
          </div>

          <div className="w-full h-0.5 bg-border rounded-full overflow-hidden">
            <div
              className="h-full bg-primary transition-all duration-state-change"
              style={{ width: `${carouselProgress}%` }}
            />
          </div>
        </section>

        {/* Sustainability Backdrop Section */}
        <section id="sustainability" className="relative py-3xl overflow-hidden">
          <img
            src={sustainabilityLandscapeImg}
            alt="Misty mountain valley and evergreen forest"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#249BE8]/10 via-[#249BE8]/8 to-[#249BE8]/5 dark:from-[#FF791A]/10 dark:via-[#FF791A]/8 dark:to-[#FF791A]/5 transition-colors duration-300" />
          <div className="relative z-10 max-w-[1200px] mx-auto px-md md:px-lg flex flex-col gap-xl text-white">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-md">
              <div className="max-w-2xl">
                <span className="font-label text-label-sm font-semibold uppercase tracking-widest text-sky-100 dark:text-orange-200 [text-shadow:0_2px_10px_rgba(0,0,0,0.65)]">
                  Sustainability Impact
                </span>
                <h2 className="font-display text-headline-lg-mobile md:text-headline-lg text-white mt-xs [text-shadow:0_2px_18px_rgba(0,0,0,0.65)]">
                  Better Energy Decisions. A More Sustainable Future.
                </h2>
              </div>
              <span className="px-md py-xs rounded-full bg-surface-card text-on-surface font-label text-label-md w-fit">
                Illustrative demo metrics
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-lg">
              <div className="bg-surface-card/95 text-on-surface rounded-xl p-lg border border-border">
                <p className="font-label text-label-md text-on-surface-muted">Sample Buildings</p>
                <p className="font-display text-headline-lg text-on-surface tabular-nums mt-xs">
                  6 Campuses
                </p>
                <p className="font-body text-body-sm text-on-surface-muted mt-xs">
                  Full-year hourly demo dataset
                </p>
              </div>
              <div className="bg-surface-card/95 text-on-surface rounded-xl p-lg border border-border">
                <p className="font-body text-body-sm text-on-surface-muted">Spike Detection</p>
                <p className="font-display text-headline-lg text-efficient tabular-nums mt-xs">Clear</p>
                <p className="font-body text-body-sm text-on-surface-muted mt-xs">
                  Transparent hourly baselines
                </p>
              </div>
              <div className="bg-surface-card/95 text-on-surface rounded-xl p-lg border border-border">
                <p className="font-body text-body-sm text-on-surface-muted">Campus Metering</p>
                <p className="font-display text-headline-lg text-efficient tabular-nums mt-xs">CSV &amp; Log</p>
                <p className="font-body text-body-sm text-on-surface-muted mt-xs">
                  Add real institutional readings
                </p>
              </div>
              <div className="bg-surface-card/95 text-on-surface rounded-xl p-lg border border-border">
                <p className="font-body text-body-sm text-on-surface-muted">Workspace Privacy</p>
                <p className="font-display text-headline-lg text-on-surface tabular-nums mt-xs">Isolated</p>
                <p className="font-body text-body-sm text-on-surface-muted mt-xs">
                  Dedicated space per institution
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Mission Statement */}
        <section
          id="about"
          className="max-w-[960px] mx-auto px-md md:px-lg py-2xl sm:py-3xl text-center flex flex-col items-center gap-md"
        >
          <span className="font-label text-label-sm uppercase tracking-widest text-terracotta-deep">
            Our Approach
          </span>
          <h2 className="font-display text-headline-lg-mobile md:text-headline-lg text-on-surface text-balance">
            Designed to Make Energy Intelligence More Accessible.
          </h2>
          <p className="font-body text-body-lg text-on-surface-muted max-w-prose">
            WattWise AI brings your buildings, classrooms, electricity meters, and consumption
            insights together in one intuitive campus workspace.
          </p>
        </section>

        {/* Final Cinematic CTA */}
        <section className="max-w-[1280px] mx-auto px-md md:px-lg pb-2xl">
          <div className="relative rounded-xl overflow-hidden border border-border h-[340px] md:h-[400px] flex items-center justify-center text-center p-xl">
            <img
              src={heroCampusImg}
              alt="Sustainable campus architecture"
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#0F4C8A]/46 via-[#1C7ED6]/38 to-[#249BE8]/30 dark:from-[#B34700]/48 dark:via-[#E8640C]/40 dark:to-[#FF791A]/30 transition-colors duration-300" />
            <div className="relative z-10 flex flex-col items-center gap-lg max-w-2xl">
              <h2 className="font-display text-headline-lg-mobile md:text-headline-lg text-white text-balance [text-shadow:0_2px_16px_rgba(0,0,0,0.35)]">
                Let&apos;s Build Smarter, More Sustainable Campuses.
              </h2>
              <Link
                to="/login"
                className="px-xl py-md min-h-12 rounded-full bg-surface-card text-on-surface hover:bg-pale-sky shadow-lg font-label text-label-lg inline-flex items-center gap-sm transition-colors"
              >
                Get Started with WattWise AI
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  arrow_forward
                </span>
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Theme-Aware Brand Footer (Blue in Light Mode, Existing Orange in Dark Mode) */}
      <footer className="bg-[#249BE8] dark:bg-[#FF791A] text-white pt-2xl pb-xl overflow-hidden relative transition-colors duration-300">
        <div className="max-w-[1280px] mx-auto px-md md:px-lg flex flex-col gap-xl relative z-10">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-xl border-b border-white/20 dark:border-[#1C1F23]/15 pb-xl">
            <div className="md:col-span-5 flex flex-col gap-sm">
              <WattWiseLogo inverted />
              <p className="font-body text-body-md text-[#E8F1FC] dark:text-[#252930] max-w-sm mt-xs">
                Smarter Campuses. Lower Energy Waste. Intelligent energy monitoring and
                sustainability analytics for educational institutions.
              </p>
            </div>
            <div className="md:col-span-2 flex flex-col gap-xs font-body text-body-sm text-[#E8F1FC] dark:text-[#252930]">
              <p className="font-label text-label-sm uppercase tracking-wider text-white dark:text-[#252930] mb-xs">
                Navigation
              </p>
              <a href="#top" className="hover:text-white">Home</a>
              <a href="#platform" className="hover:text-white">Platform</a>
              <a href="#how-it-works" className="hover:text-white">How It Works</a>
              <a href="#sustainability" className="hover:text-white">Sustainability</a>
            </div>
            <div className="md:col-span-2 flex flex-col gap-xs font-body text-body-sm text-[#E8F1FC] dark:text-[#252930]">
              <p className="font-label text-label-sm uppercase tracking-wider text-white dark:text-[#252930] mb-xs">
                Platform
              </p>
              <Link to="/login" className="hover:text-white">Dashboard</Link>
              <Link to="/login" className="hover:text-white">Classrooms</Link>
              <Link to="/login" className="hover:text-white">Analytics</Link>
              <Link to="/login" className="hover:text-white">Reports</Link>
            </div>
            <div className="md:col-span-3 flex flex-col gap-xs font-body text-body-sm text-[#E8F1FC] dark:text-[#252930]">
              <p className="font-label text-label-sm uppercase tracking-wider text-white dark:text-[#252930] mb-xs">
                Platform Status
              </p>
              <span>Explore Demo Included</span>
              <span>Private Campus Workspaces</span>
              <span>CSV &amp; Manual Metering</span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-sm font-body text-body-sm text-[#E8F1FC] dark:text-[#252930]">
            <span>© {new Date().getFullYear()} WattWise AI. All rights reserved.</span>
            <span>Campus Energy Management Platform</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
