"use client"

import Link from "next/link"
import Image from "next/image"
import { useMemo } from "react"
import { motion } from "framer-motion"

import type { HomepageArticle } from "@/lib/types"
import EmailSignup from "./components/EmailSignup"
import turntableArm from "./assets/69083a19ea0c16a5b974b718a75cd1d08b245ce6.png"

/* ------------------------------------------------------------------ */
/*  Layout knobs — the numbers most likely to need tweaking live here  */
/* ------------------------------------------------------------------ */

// "More From BMR" never shows more than this many cards. A "see all" link
// to /reviews (the full archive) appears when there are more articles.
export const GRID_MAX = 9

// Hero: how many cards ride the auto-scrolling carousel.
const HERO_COUNT = 6

// Dark featured section: one big center article + this many text-only
// articles split across the two side columns.
const FEATURED_SIDE_COUNT = 6

// Hero carousel card geometry. CARD_GAP must match the Tailwind `gap-*`
// class on the carousel track (gap-4 = 16px) so the loop is seamless.
const CARD_WIDTH = 168
const CARD_GAP = 16

const MOCK_TITLES = [
  "The Sound of Silence Revisited",
  "When Jazz Met Hip-Hop",
  "Vinyl Dreams in a Digital Age",
  "The Art of the B-Side",
  "Echoes From the Underground",
  "Rhythm & Rebellion",
  "Notes on a Genre in Flux",
  "Frequency and Feeling",
  "The Lost Tapes",
  "Beyond the Bassline",
  "Melody as Memory",
  "Sonic Landscapes",
  "The Groove Manifesto",
  "Chords of Change",
  "Rewind, Replay, Reimagine",
  "Static and Soul",
  "The Backbeat Diaries",
  "Amplified Emotions",
  "Turntable Philosophy",
  "Waveforms and Wanderlust",
]

const MOCK_BLURBS = [
  "A deep exploration of how silence and space define the most powerful moments in music history.",
  "Tracing the unexpected connections between two genres that changed everything.",
  "Why the warmth of analog still matters in an era of infinite streaming.",
  "The forgotten tracks that shaped careers and redefined artistic direction.",
  "How underground scenes continue to push the boundaries of popular music.",
  "An examination of music as protest, from folk to punk to hip-hop.",
]

const MOCK_AUTHORS = [
  "Bryan Chung",
  "Jennifer Park",
  "Thomas Lu",
  "Sarah Kim",
  "Alex Rivera",
]

function makeMockArticle(index: number): HomepageArticle {
  return {
    id: `mock-${index}`,
    slug: "",
    href: "#",
    title: MOCK_TITLES[index % MOCK_TITLES.length],
    artist: MOCK_AUTHORS[index % MOCK_AUTHORS.length],
    reviewer: MOCK_AUTHORS[index % MOCK_AUTHORS.length],
    year: "2026",
    genre: "",
    summary: MOCK_BLURBS[index % MOCK_BLURBS.length],
    typeLabel: "Article",
    coverImage: null,
    ratingLabel: null,
    accentColor: "var(--accent-reviews)",
    labelColor: "var(--accent-reviews)",
    vinylLabel: "BMR",
  }
}

function fillSlots(
  articles: HomepageArticle[],
  count: number
): HomepageArticle[] {
  const result = articles.slice(0, count)
  for (let i = result.length; i < count; i++) {
    result.push(makeMockArticle(i))
  }
  return result
}

/* ------------------------------------------------------------------ */
/*  Spinning Vinyl Record                                              */
/* ------------------------------------------------------------------ */
function SpinningVinyl({ size = 280 }: { size?: number }) {
  return (
    <div className="relative" style={{ width: size, height: size }}>
      {/* Everything spins together as one unit */}
      <motion.div
        animate={{ rotate: 360 }}
        transition={{ repeat: Infinity, duration: 8, ease: "linear" }}
        className="absolute inset-0 rounded-full"
        style={{
          background:
            "radial-gradient(circle at 50%, #1a1a1a 0%, #0a0a0a 30%, #111 50%, #0a0a0a 70%, #050505 100%)",
        }}
      >
        {/* Groove rings */}
        {[0.92, 0.84, 0.76, 0.68, 0.6, 0.52].map((r) => (
          <div
            key={r}
            className="absolute rounded-full border border-white/[0.03]"
            style={{
              top: `${(1 - r) * 50}%`,
              left: `${(1 - r) * 50}%`,
              width: `${r * 100}%`,
              height: `${r * 100}%`,
            }}
          />
        ))}
        {/* Sheen highlight */}
        <div
          className="absolute inset-0 rounded-full"
          style={{
            background:
              "conic-gradient(from 0deg, transparent 0deg, rgba(255,255,255,0.04) 60deg, transparent 120deg, rgba(255,255,255,0.02) 240deg, transparent 360deg)",
          }}
        />
        {/* Brand-red label - 29% of disc */}
        <div
          className="absolute bg-[var(--accent-reviews)] rounded-full"
          style={{
            width: "29%",
            height: "29%",
            top: "35.5%",
            left: "35.5%",
          }}
        />
        {/* Center hole - 13% of disc */}
        <div
          className="absolute bg-[#0a0a0a] rounded-full"
          style={{
            width: "13%",
            height: "13%",
            top: "43.5%",
            left: "43.5%",
          }}
        />
      </motion.div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/*  Article Card (grid)                                                */
/* ------------------------------------------------------------------ */
function ArticleCard({ article }: { article: HomepageArticle }) {
  const inner = (
    <motion.div
      whileHover={{ y: -5 }}
      className="flex flex-col group bg-white cursor-pointer border border-neutral-100 rounded-[14px] overflow-hidden shadow-sm hover:shadow-lg transition-shadow h-full"
    >
      <div className="relative w-full aspect-[4/3] overflow-hidden bg-neutral-200">
        {article.coverImage ? (
          <Image
            src={article.coverImage}
            alt={article.title}
            fill
            sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
            className="object-cover group-hover:scale-105 transition-transform duration-500"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-neutral-200 to-neutral-300" />
        )}
      </div>
      <div className="p-5">
        <h3 className="text-base font-bold leading-snug mb-2 group-hover:text-[var(--accent-reviews)] transition-colors line-clamp-2">
          {article.title}
        </h3>
        <p className="text-[13px] text-neutral-500 mb-3 line-clamp-3 leading-relaxed">
          {article.summary}
        </p>
        <p className="text-xs italic text-neutral-400">
          by {article.reviewer}
        </p>
      </div>
    </motion.div>
  )

  if (article.slug) {
    return <Link href={article.href}>{inner}</Link>
  }
  return inner
}

/* ------------------------------------------------------------------ */
/*  Auto-scrolling carousel for hero section                           */
/* ------------------------------------------------------------------ */
function AutoScrollCarousel({ articles }: { articles: HomepageArticle[] }) {
  const labels = ["Deep Dive", "Narratives", "Hot Topics", "Opinions", "Deep Dive", "Narratives"]
  // Each label gets its section's accent color so the carousel reads as a
  // visual map of the magazine, not a wall of one color.
  const labelAccents: Record<string, string> = {
    "Deep Dive": "var(--accent-deepdive)",
    "Narratives": "var(--accent-narratives)",
    "Hot Topics": "var(--accent-hottopics)",
    "Opinions": "var(--accent-opinions)",
  }

  // Duplicate the items so the scroll can loop seamlessly. Because the two
  // copies are identical, when the animation wraps back to its start position
  // the visible layout is pixel-identical — the viewer sees a continuous reel.
  const items = [...articles, ...articles]

  // One "stride" is the distance from the start of one card to the start of
  // the next. Animating by `articles.length * STRIDE` lands the second copy
  // of the list precisely where the first copy started.
  const STRIDE = CARD_WIDTH + CARD_GAP
  const loopDistance = articles.length * STRIDE

  return (
    <div
      className="relative w-full overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_6%,black_94%,transparent)] [-webkit-mask-image:linear-gradient(to_right,transparent,black_6%,black_94%,transparent)]"
    >
      <motion.div
        className="flex gap-4"
        // Scroll left-to-right: start with the list shifted one full copy to
        // the left, then ease back to 0. Items visually enter from the left
        // edge and exit on the right.
        animate={{ x: [-loopDistance, 0] }}
        transition={{
          x: {
            repeat: Infinity,
            repeatType: "loop",
            duration: articles.length * 6,
            ease: "linear",
          },
        }}
      >
        {items.map((article, i) => {
          const card = (
            <div className={`flex-shrink-0 ${article.slug ? "cursor-pointer" : ""}`} style={{ width: CARD_WIDTH }}>
              {/* Category pill */}
              <div className="flex justify-center mb-3">
                <div
                  className="h-7 px-4 rounded-full flex items-center justify-center"
                  style={{ backgroundColor: labelAccents[labels[i % labels.length]] }}
                >
                  <span className="text-white text-xs font-semibold tracking-wide">
                    {labels[i % labels.length]}
                  </span>
                </div>
              </div>
              {/* Cover image */}
              <div
                className="rounded-[14px] overflow-hidden bg-neutral-200 relative mb-3"
                style={{ width: CARD_WIDTH, height: CARD_WIDTH }}
              >
                {article.coverImage ? (
                  <Image
                    src={article.coverImage}
                    alt={article.title}
                    fill
                    sizes={`${CARD_WIDTH}px`}
                    // The carousel moves via CSS transform, which defeats the
                    // browser's lazy-load heuristics; these are above the fold
                    // anyway, so load them eagerly.
                    loading="eager"
                    className="object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-neutral-200 to-neutral-300" />
                )}
              </div>
              {/* Title + author */}
              <div className="text-center">
                <p className="text-sm font-bold leading-tight mb-1 line-clamp-2">{article.title}</p>
                <p className="text-xs italic text-neutral-500">{article.reviewer}</p>
              </div>
            </div>
          )

          return article.slug ? (
            <Link key={`${article.id}-${i}`} href={article.href}>
              {card}
            </Link>
          ) : (
            <div key={`${article.id}-${i}`}>{card}</div>
          )
        })}
      </motion.div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/*  Dark Section Text Block                                            */
/* ------------------------------------------------------------------ */
function DarkSectionArticle({ article }: { article: HomepageArticle }) {
  const inner = (
    <div className="text-center max-w-[300px]">
      <h4 className="text-white text-lg md:text-xl font-bold mb-2 uppercase leading-snug">
        {article.title}
      </h4>
      <p className="text-white/70 text-sm leading-relaxed line-clamp-4">
        {article.summary}
      </p>
    </div>
  )

  if (article.slug) {
    return (
      <Link href={article.href} className="hover:opacity-80 transition-opacity">
        {inner}
      </Link>
    )
  }
  return inner
}

/* ------------------------------------------------------------------ */
/*  Featured Center Article (dark section)                             */
/* ------------------------------------------------------------------ */
function FeaturedCenterArticle({ article }: { article: HomepageArticle }) {
  const inner = (
    <div className="flex flex-col items-center">
      <div className="w-full max-w-[260px] aspect-square rounded-[20px] overflow-hidden mb-6 bg-neutral-700 shadow-xl relative">
        {article.coverImage ? (
          <Image
            src={article.coverImage}
            alt={article.title}
            fill
            sizes="260px"
            className="object-cover"
            priority
          />
        ) : (
          <div className="w-full h-full bg-neutral-700" />
        )}
      </div>
      <div className="h-8 px-5 bg-[var(--accent-reviews)] rounded-full flex items-center justify-center mb-4">
        <span className="text-white text-xs font-semibold uppercase tracking-widest">Featured</span>
      </div>
      <h2 className="text-white text-xl md:text-2xl font-bold mb-2 text-center leading-snug">
        {article.title}
      </h2>
      <p className="text-white/70 text-sm text-center leading-relaxed max-w-sm">
        {article.summary}
      </p>
    </div>
  )

  if (article.slug) {
    return (
      <Link href={article.href} className="hover:opacity-90 transition-opacity">
        {inner}
      </Link>
    )
  }
  return inner
}

/* ------------------------------------------------------------------ */
/*  Main Homepage                                                      */
/* ------------------------------------------------------------------ */
export default function HomeClient({ articles }: { articles: HomepageArticle[] }) {
  const {
    heroArticles,
    featuredCenter,
    featuredSides,
    gridArticles,
    hasMore,
  } = useMemo(() => {
    const total = articles.length

    if (total === 0) {
      // No articles at all — fill everything with mocks
      return {
        heroArticles: fillSlots([], HERO_COUNT),
        featuredCenter: makeMockArticle(HERO_COUNT),
        featuredSides: fillSlots([], FEATURED_SIDE_COUNT),
        gridArticles: fillSlots([], 6),
        hasMore: false,
      }
    }

    // Hero carousel: first batch of articles
    const hero = fillSlots(articles.slice(0, HERO_COUNT), HERO_COUNT)

    // Dark featured section: the next batch after the hero
    const center = fillSlots(articles.slice(HERO_COUNT, HERO_COUNT + 1), 1)
    const sides = fillSlots(
      articles.slice(HERO_COUNT + 1, HERO_COUNT + 1 + FEATURED_SIDE_COUNT),
      FEATURED_SIDE_COUNT
    )

    // Grid ("More From BMR"): capped at GRID_MAX. Prefer articles that the
    // hero carousel hasn't already shown; if that leaves fewer than GRID_MAX,
    // top up from the start of the list so the grid never looks sparse.
    const heroIds = new Set(hero.map((a) => a.id))
    const notInHero = articles.filter((a) => !heroIds.has(a.id))
    const inHero = articles.filter((a) => heroIds.has(a.id))
    const grid = [...notInHero, ...inHero].slice(0, GRID_MAX)

    return {
      heroArticles: hero,
      featuredCenter: center[0],
      featuredSides: sides,
      gridArticles: grid,
      hasMore: total > GRID_MAX,
    }
  }, [articles])

  return (
    <div className="w-full bg-white relative overflow-x-hidden min-h-screen">
      {/* ============================================================ */}
      {/* HERO: Record player left, Latest From + scrolling cards right  */}
      {/* ============================================================ */}
      <section className="relative w-full flex" style={{ minHeight: 380 }}>
        {/* Left: Record player. Fixed pixel width that just contains the
            vinyl so the right column can grow on wide viewports. */}
        <div className="relative flex-shrink-0 hidden sm:block" style={{ width: 320 }}>
          <div className="absolute" style={{ left: 16, top: 24 }}>
            <SpinningVinyl size={280} />
          </div>
          <div
            className="absolute z-10"
            style={{
              left: 226,
              top: 0,
              width: 70,
              height: 196,
              transform: "rotate(30deg)",
              transformOrigin: "50% 5%",
            }}
          >
            <Image
              src={turntableArm}
              alt=""
              width={70}
              height={196}
              className="object-contain"
              priority
            />
          </div>
        </div>

        {/* Right: Latest From + auto-scrolling article carousel. */}
        <div className="flex-1 flex flex-col pt-5 pr-0 overflow-hidden">
          {/* Latest From heading */}
          <div className="pr-10 mb-6">
            <h2 className="text-[clamp(34px,4.2vw,62px)] font-display font-bold italic text-[var(--accent-reviews)] leading-none mb-2 text-right">
              Latest From
            </h2>
            <div className="border-t-[3px] border-black w-full" />
          </div>

          {/* Auto-scrolling carousel */}
          <div className="relative flex-1 overflow-hidden">
            <AutoScrollCarousel articles={heroArticles} />
          </div>
        </div>
      </section>

      {/* ============================================================ */}
      {/* FEATURED: Dark section — one big article, six text teasers     */}
      {/* ============================================================ */}
      <section className="w-full bg-black py-12 px-6 md:px-12">
        <div className="max-w-[1200px] mx-auto grid grid-cols-1 md:grid-cols-3 gap-8 items-start">
          <div className="flex flex-col gap-8 items-center order-2 md:order-1">
            {featuredSides.slice(0, 3).map((a) => (
              <DarkSectionArticle key={a.id} article={a} />
            ))}
          </div>
          <div className="order-1 md:order-2">
            <FeaturedCenterArticle article={featuredCenter} />
          </div>
          <div className="flex flex-col gap-8 items-center order-3">
            {featuredSides.slice(3, 6).map((a) => (
              <DarkSectionArticle key={a.id} article={a} />
            ))}
          </div>
        </div>
      </section>

      {/* ============================================================ */}
      {/* MORE FROM BMR: Article card grid (max GRID_MAX cards)          */}
      {/* ============================================================ */}
      <section className="w-full px-6 md:px-12 py-12">
        <div className="max-w-[1200px] mx-auto">
          <h2 className="text-2xl font-bold mb-6">More From BMR</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {gridArticles.map((article) => (
              <ArticleCard key={article.id} article={article} />
            ))}
          </div>
        </div>
      </section>

      {/* ============================================================ */}
      {/* SEE ALL → full archive                                         */}
      {/* ============================================================ */}
      {hasMore && (
        <section className="w-full text-center pb-12">
          <Link
            href="/reviews"
            className="text-xl font-bold hover:text-[var(--accent-reviews)] transition-colors"
          >
            see all
          </Link>
        </section>
      )}

      {/* ============================================================ */}
      {/* Email Signup                                                   */}
      {/* ============================================================ */}
      <EmailSignup />
    </div>
  )
}
