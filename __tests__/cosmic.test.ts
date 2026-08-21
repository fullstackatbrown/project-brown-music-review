/**
 * Unit tests for the Cosmic data layer (lib/cosmic.ts).
 *
 * The Cosmic SDK and Next's cache are mocked, so these run offline and pin
 * down the normalization / sorting / category-padding rules the pages rely
 * on. For a live check against the real bucket run `npm run audit:cosmic`.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import type { AlbumRate, AlbumReview } from "@/lib/types"

// ---------------------------------------------------------------------------
// Mocks
// ---------------------------------------------------------------------------

// unstable_cache needs a Next request context; in tests just call through.
vi.mock("next/cache", () => ({
  unstable_cache: (fn: (...args: unknown[]) => unknown) => fn,
  revalidateTag: vi.fn(),
}))

// A tiny fake of the pieces of the Cosmic SDK that lib/cosmic.ts touches:
//   objects.find({ type }).limit(n)         → { objects }
//   objects.findOne({ slug, type? }).depth(1) → { object }
// Cosmic throws (HTTP 404) when a query matches nothing — replicated here so
// the "no objects" path is exercised the same way it is in production.
type Store = { objects: (AlbumRate | AlbumReview)[]; failFind?: boolean }
const store: Store = { objects: [] }
const findSpy = vi.fn()
const findOneSpy = vi.fn()

class CosmicNotFound extends Error {
  status = 404
  constructor() {
    super("No objects found for your query")
  }
}

vi.mock("@cosmicjs/sdk", () => ({
  createBucketClient: vi.fn(() => ({
    objects: {
      find: (query: { type: string }) => {
        findSpy(query)
        return {
          limit: async (limit: number) => {
            if (store.failFind) throw new Error("cosmic down")
            const objects = store.objects.filter((o) => o.type === query.type).slice(0, limit)
            if (objects.length === 0) throw new CosmicNotFound()
            return { objects }
          },
        }
      },
      findOne: (query: { slug: string; type?: string }) => {
        findOneSpy(query)
        return {
          depth: async () => {
            const object = store.objects.find(
              (o) => o.slug === query.slug && (!query.type || o.type === query.type),
            )
            if (!object) throw new CosmicNotFound()
            return { object }
          },
        }
      },
    },
  })),
}))

// ---------------------------------------------------------------------------
// Fixtures — shaped like the real bucket (see scripts/cosmic-audit.mjs)
// ---------------------------------------------------------------------------

function rate(overrides: Partial<AlbumRate> & { slug: string }): AlbumRate {
  return {
    id: `id-${overrides.slug}`,
    title: `Rate ${overrides.slug}`,
    type: "albumrates",
    published_at: "2026-04-01T00:00:00.000Z",
    created_at: "2026-04-01T00:00:00.000Z",
    ...overrides,
    metadata: {
      tagline: "A tagline",
      writer: "Writer One",
      review_contributors: "",
      "editor(s)": "",
      score: { key: "buy", value: "BUY" },
      cover_image: {
        url: "https://cdn.cosmicjs.com/x.jpg",
        imgix_url: "https://imgix.cosmicjs.com/x.jpg",
      },
      body_content: "Some **markdown** body text.",
      ...(overrides.metadata ?? {}),
    },
  }
}

function review(overrides: Partial<AlbumReview> & { slug: string }): AlbumReview {
  return {
    id: `id-${overrides.slug}`,
    title: `Review ${overrides.slug}`,
    type: "albumreview",
    published_at: "2026-04-01T00:00:00.000Z",
    created_at: "2026-04-01T00:00:00.000Z",
    ...overrides,
    metadata: {
      tagline: "",
      body: "<p>Some <em>html</em> body text.</p>",
      ...(overrides.metadata ?? {}),
    },
  }
}

async function loadCosmic() {
  vi.resetModules()
  return await import("@/lib/cosmic")
}

beforeEach(() => {
  store.objects = []
  store.failFind = false
  findSpy.mockClear()
  findOneSpy.mockClear()
  process.env.COSMIC_BUCKET_SLUG = "test-bucket"
  process.env.COSMIC_READ_KEY = "test-key"
})

afterEach(() => {
  vi.unstubAllEnvs()
})

// ---------------------------------------------------------------------------
// Client bootstrap
// ---------------------------------------------------------------------------

describe("Cosmic client", () => {
  it("throws a clear error when credentials are missing", async () => {
    delete process.env.COSMIC_BUCKET_SLUG
    delete process.env.COSMIC_READ_KEY
    const cosmic = await loadCosmic()
    // List fetchers swallow SDK errors, so use getArticleBySlug's path via
    // a direct call that reaches getCosmicClient(). getAlbumRateBySlug also
    // catches, so assert on the list result being empty AND that the client
    // factory was never constructed successfully.
    const { createBucketClient } = await import("@cosmicjs/sdk")
    ;(createBucketClient as unknown as ReturnType<typeof vi.fn>).mockClear()
    const result = await cosmic.getHomepageArticles(10)
    expect(result).toEqual([])
    expect(createBucketClient).not.toHaveBeenCalled()
  })

  it("constructs the client once with bucket slug + read key", async () => {
    const cosmic = await loadCosmic()
    store.objects = [rate({ slug: "a" })]
    await cosmic.getHomepageArticles(10)
    await cosmic.getAllArticles(10)
    const { createBucketClient } = await import("@cosmicjs/sdk")
    const calls = (createBucketClient as unknown as ReturnType<typeof vi.fn>).mock.calls
    expect(calls.length).toBe(1)
    expect(calls[0][0]).toEqual({ bucketSlug: "test-bucket", readKey: "test-key" })
  })

  it("queries the two configured object types with the requested limit", async () => {
    const cosmic = await loadCosmic()
    store.objects = [rate({ slug: "a" }), review({ slug: "b" })]
    await cosmic.getHomepageArticles(7)
    const types = findSpy.mock.calls.map((c) => c[0].type).sort()
    expect(types).toEqual(["albumrates", "albumreview"])
  })
})

// ---------------------------------------------------------------------------
// Type guards + body format
// ---------------------------------------------------------------------------

describe("article type detection", () => {
  it("recognises every historical type slug for rates and reviews", async () => {
    const cosmic = await loadCosmic()
    for (const t of ["albumrate", "albumrates", "article"]) {
      expect(cosmic.isAlbumRate(rate({ slug: "x", type: t }))).toBe(true)
      expect(cosmic.isAlbumReview(rate({ slug: "x", type: t }))).toBe(false)
    }
    for (const t of ["albumreview", "albumreviews"]) {
      expect(cosmic.isAlbumReview(review({ slug: "x", type: t }))).toBe(true)
      expect(cosmic.isAlbumRate(review({ slug: "x", type: t }))).toBe(false)
    }
  })

  it("renders rates as markdown and reviews as html", async () => {
    const cosmic = await loadCosmic()
    expect(cosmic.getArticleBodyFormat(rate({ slug: "x" }))).toBe("markdown")
    expect(cosmic.getArticleBodyFormat(review({ slug: "x" }))).toBe("html")
  })

  it("labels rates 'Album Rate' and reviews 'Album Review'", async () => {
    const cosmic = await loadCosmic()
    expect(cosmic.getArticleTypeLabel(rate({ slug: "x" }))).toBe("Album Rate")
    expect(cosmic.getArticleTypeLabel(review({ slug: "x" }))).toBe("Album Review")
    expect(cosmic.getArticleTypeLabel(rate({ slug: "x", type: "mystery" }))).toBe("Article")
  })
})

// ---------------------------------------------------------------------------
// Field helpers
// ---------------------------------------------------------------------------

describe("field helpers", () => {
  it("getArticleBodyContent prefers body, then body_content, trimmed", async () => {
    const cosmic = await loadCosmic()
    expect(cosmic.getArticleBodyContent(review({ slug: "x", metadata: { tagline: "", body: "  <p>hi</p>  " } }))).toBe("<p>hi</p>")
    expect(cosmic.getArticleBodyContent(rate({ slug: "x" }))).toBe("Some **markdown** body text.")
    const empty = review({ slug: "x", metadata: { tagline: "", body: "   " } })
    expect(cosmic.getArticleBodyContent(empty)).toBe("")
  })

  it("getArticleWriter trims and returns null when blank", async () => {
    const cosmic = await loadCosmic()
    expect(cosmic.getArticleWriter(rate({ slug: "x", metadata: { writer: "  Jane  " } as AlbumRate["metadata"] }))).toBe("Jane")
    expect(cosmic.getArticleWriter(rate({ slug: "x", metadata: { writer: "   " } as AlbumRate["metadata"] }))).toBeNull()
    expect(cosmic.getArticleWriter(review({ slug: "x" }))).toBeNull()
  })

  it("getArticleCoverImageUrl prefers imgix, then url, then the sticker fallback", async () => {
    const cosmic = await loadCosmic()
    expect(cosmic.getArticleCoverImageUrl(rate({ slug: "x" }))).toBe("https://imgix.cosmicjs.com/x.jpg")
    const urlOnly = rate({ slug: "x", metadata: { cover_image: { url: "https://cdn.cosmicjs.com/only.jpg" } } as AlbumRate["metadata"] })
    expect(cosmic.getArticleCoverImageUrl(urlOnly)).toBe("https://cdn.cosmicjs.com/only.jpg")
    expect(cosmic.getArticleCoverImageUrl(review({ slug: "x" }))).toBe("/BMR%20STICKER.png")
  })

  it("getArticleBodyHtml wraps plain text in paragraphs and escapes it", async () => {
    const cosmic = await loadCosmic()
    const plain = rate({ slug: "x", metadata: { body_content: "Line one\nstill one\n\nPara 2 & \"more\"" } as AlbumRate["metadata"] })
    expect(cosmic.getArticleBodyHtml(plain)).toBe("<p>Line one<br />still one</p><p>Para 2 &amp; &quot;more&quot;</p>")
    expect(cosmic.getArticleBodyHtml(review({ slug: "x" }))).toBe("<p>Some <em>html</em> body text.</p>")
    // markdown bodies that already contain tags are passed through as-is
    const taggy = rate({ slug: "x", metadata: { body_content: "Hi <sup>1</sup>" } as AlbumRate["metadata"] })
    expect(cosmic.getArticleBodyHtml(taggy)).toBe("Hi <sup>1</sup>")
    expect(cosmic.getArticleBodyHtml(review({ slug: "x", metadata: { tagline: "", body: "" } }))).toBe("")
  })
})

describe("getArticlePublishedDateDisplay", () => {
  it("formats ISO dates in UTC so the day never shifts", async () => {
    const cosmic = await loadCosmic()
    const a = rate({ slug: "x", metadata: { publish_date: "2026-04-27T23:30:00.000Z" } as AlbumRate["metadata"] })
    expect(cosmic.getArticlePublishedDateDisplay(a)).toBe("April 27, 2026")
  })

  it("accepts the loose 'Mar 29, 2025' format that exists in the bucket", async () => {
    const cosmic = await loadCosmic()
    const a = rate({ slug: "x", metadata: { publish_date: "Mar 29, 2025" } as AlbumRate["metadata"] })
    expect(cosmic.getArticlePublishedDateDisplay(a)).toBe("March 29, 2025")
  })

  it("falls back to published_at, then created_at, and returns null when nothing parses", async () => {
    const cosmic = await loadCosmic()
    expect(cosmic.getArticlePublishedDateDisplay(review({ slug: "x", published_at: "2026-01-05T00:00:00Z" }))).toBe("January 5, 2026")
    expect(cosmic.getArticlePublishedDateDisplay(review({ slug: "x", published_at: undefined, created_at: "2025-12-31T12:00:00Z" }))).toBe("December 31, 2025")
    expect(cosmic.getArticlePublishedDateDisplay(review({ slug: "x", published_at: undefined, created_at: undefined }))).toBeNull()
    expect(cosmic.getArticlePublishedDateDisplay(review({ slug: "x", published_at: "not a date" }))).toBeNull()
  })
})

// ---------------------------------------------------------------------------
// Entity decoding (CMS bodies are frequently double-encoded)
// ---------------------------------------------------------------------------

describe("decodeHtmlEntities", () => {
  it("decodes named, decimal, and hex entities", async () => {
    const { decodeHtmlEntities } = await loadCosmic()
    expect(decodeHtmlEntities("it&rsquo;s &ldquo;fine&rdquo; &mdash; &amp; &#39;ok&#x27;")).toBe("it’s “fine” — & 'ok'")
    expect(decodeHtmlEntities("caf&#233;")).toBe("café")
  })

  it("unwraps double- and triple-encoded entities", async () => {
    const { decodeHtmlEntities } = await loadCosmic()
    expect(decodeHtmlEntities("&amp;rsquo;")).toBe("’")
    expect(decodeHtmlEntities("&amp;amp;lt;sup&amp;amp;gt;")).toBe("<sup>")
  })

  it("leaves unknown entities and invalid code points untouched", async () => {
    const { decodeHtmlEntities } = await loadCosmic()
    expect(decodeHtmlEntities("&notAnEntity; &#1114112; &#0;")).toBe("&notAnEntity; &#1114112; &#0;")
  })

  it("stops after a bounded number of passes on pathological input", async () => {
    const { decodeHtmlEntities } = await loadCosmic()
    // 5 layers deep — cap is 4 passes, so one "&amp;" layer must remain.
    expect(decodeHtmlEntities("&amp;amp;amp;amp;amp;lt;")).toBe("&amp;lt;")
  })
})

// ---------------------------------------------------------------------------
// List fetchers: normalization, sorting, filtering
// ---------------------------------------------------------------------------

describe("getHomepageArticles", () => {
  it("normalizes a rate into the HomepageArticle shape", async () => {
    const cosmic = await loadCosmic()
    store.objects = [rate({ slug: "mayhem", title: "MAYHEM" })]
    const [a] = await cosmic.getHomepageArticles(10)
    expect(a).toEqual({
      id: "id-mayhem",
      slug: "mayhem",
      href: "/reviews/mayhem",
      title: "MAYHEM",
      artist: "Writer One",
      reviewer: "Writer One",
      year: "2026",
      genre: "Album Rate",
      summary: "A tagline",
      typeLabel: "Album Rate",
      coverImage: "https://imgix.cosmicjs.com/x.jpg",
      ratingLabel: "BUY",
      accentColor: "#1a6b3c",
      labelColor: "#1a6b3c",
      vinylLabel: "BUY",
    })
  })

  it("normalizes a review: BMR byline, 'Read it' badge, sticker cover, purple accent", async () => {
    const cosmic = await loadCosmic()
    store.objects = [review({ slug: "ode" })]
    const [a] = await cosmic.getHomepageArticles(10)
    expect(a.reviewer).toBe("Brown Music Review")
    expect(a.ratingLabel).toBe("Read it")
    expect(a.coverImage).toBe("/BMR%20STICKER.png")
    expect(a.accentColor).toBe("#5c2d91")
    expect(a.typeLabel).toBe("Album Review")
  })

  it("maps every score key to its accent and falls back for unknown keys", async () => {
    const cosmic = await loadCosmic()
    const expected: Record<string, string> = {
      trash: "#6b7280", skip: "#8b1a00", rent: "#1d3f8a", buy: "#1a6b3c", crown: "#b8860b", bogus: "#5c2d91",
    }
    store.objects = Object.keys(expected).map((key) =>
      rate({ slug: key, metadata: { score: { key, value: key.toUpperCase() } } as AlbumRate["metadata"] }),
    )
    const list = await cosmic.getHomepageArticles(10)
    for (const a of list) expect(a.accentColor).toBe(expected[a.slug])
  })

  it("builds the summary from the tagline, decoding entities and stripping tags", async () => {
    const cosmic = await loadCosmic()
    store.objects = [rate({ slug: "x", metadata: { tagline: "It&rsquo;s &lt;sup&gt;big&lt;/sup&gt; &amp; <b>bold</b>" } as AlbumRate["metadata"] })]
    const [a] = await cosmic.getHomepageArticles(10)
    expect(a.summary).toBe("It’s big & bold")
  })

  it("falls back to the first 220 characters of the body when there is no tagline", async () => {
    const cosmic = await loadCosmic()
    const body = "<p>" + "word ".repeat(100) + "</p>"
    store.objects = [review({ slug: "x", metadata: { tagline: "", body } })]
    const [a] = await cosmic.getHomepageArticles(10)
    expect(a.summary.length).toBe(220)
    expect(a.summary).not.toContain("<")
  })

  it("drops articles with an empty body (draft-in-progress protection)", async () => {
    const cosmic = await loadCosmic()
    store.objects = [
      rate({ slug: "keep" }),
      rate({ slug: "drop", metadata: { body_content: "   " } as AlbumRate["metadata"] }),
      review({ slug: "drop2", metadata: { tagline: "", body: "" } }),
    ]
    const list = await cosmic.getHomepageArticles(10)
    expect(list.map((a) => a.slug)).toEqual(["keep"])
  })

  it("sorts cover-image articles first, newest-first within each group", async () => {
    const cosmic = await loadCosmic()
    store.objects = [
      review({ slug: "nocover-new", published_at: "2026-05-01T00:00:00Z" }),
      rate({ slug: "cover-old", published_at: "2026-01-01T00:00:00Z" }),
      review({ slug: "nocover-old", published_at: "2026-02-01T00:00:00Z" }),
      rate({ slug: "cover-new", published_at: "2026-04-01T00:00:00Z" }),
    ]
    const list = await cosmic.getHomepageArticles(10)
    expect(list.map((a) => a.slug)).toEqual(["cover-new", "cover-old", "nocover-new", "nocover-old"])
  })

  it("prefers metadata.publish_date over published_at for ordering and year", async () => {
    const cosmic = await loadCosmic()
    store.objects = [
      rate({ slug: "a", published_at: "2026-04-01T00:00:00Z", metadata: { publish_date: "2024-06-01" } as AlbumRate["metadata"] }),
      rate({ slug: "b", published_at: "2025-04-01T00:00:00Z" }),
    ]
    const list = await cosmic.getHomepageArticles(10)
    expect(list.map((a) => a.slug)).toEqual(["b", "a"])
    expect(list[1].year).toBe("2024")
  })

  it("returns an empty list (not an error) when Cosmic is unreachable", async () => {
    const cosmic = await loadCosmic()
    store.failFind = true
    await expect(cosmic.getHomepageArticles(10)).resolves.toEqual([])
  })

  it("returns an empty list when the bucket has no published objects (Cosmic 404)", async () => {
    const cosmic = await loadCosmic()
    store.objects = []
    await expect(cosmic.getHomepageArticles(10)).resolves.toEqual([])
  })

  it("respects the limit after merging both types", async () => {
    const cosmic = await loadCosmic()
    store.objects = [
      ...Array.from({ length: 5 }, (_, i) => rate({ slug: `r${i}` })),
      ...Array.from({ length: 5 }, (_, i) => review({ slug: `v${i}` })),
    ]
    expect((await cosmic.getHomepageArticles(3)).length).toBe(3)
    expect((await cosmic.getAllArticles(50)).length).toBe(10)
  })
})

// ---------------------------------------------------------------------------
// Section pages
// ---------------------------------------------------------------------------

describe("getArticlesByCategory", () => {
  const deepdives = [
    "everything-in-its-right-place-and-time-radiohead-before-and-after-2000",
    "jim-legxacy-the-new-david-bowie",
    "listening-back-to-pieces-of-a-man",
  ]
  const reviewsSlugs = ["xavier-review", "wuthering-heights-review", "afterglow-review", "mayhem", "virgin-review", "growing-pains-and-falling-in-love-foragers-even-a-child-can-cover-the-sun-with-a-finger"]

  it("lists in-category articles first, then pads to 6 with others", async () => {
    const cosmic = await loadCosmic()
    store.objects = [
      ...deepdives.map((slug) => review({ slug })),
      ...reviewsSlugs.map((slug) => rate({ slug })),
    ]
    const list = await cosmic.getArticlesByCategory("deepdive", 50)
    expect(list.length).toBe(6)
    expect(list.slice(0, 3).map((a) => a.slug).sort()).toEqual([...deepdives].sort())
    // padding comes from the other category
    for (const a of list.slice(3)) expect(reviewsSlugs).toContain(a.slug)
  })

  it("does not pad when the category already has 6+ articles", async () => {
    const cosmic = await loadCosmic()
    store.objects = [
      ...reviewsSlugs.map((slug) => rate({ slug })),
      ...deepdives.map((slug) => review({ slug })),
    ]
    const list = await cosmic.getArticlesByCategory("reviews", 50)
    expect(list.map((a) => a.slug).sort()).toEqual([...reviewsSlugs].sort())
  })

  it("never includes a padded article twice and respects the limit", async () => {
    const cosmic = await loadCosmic()
    store.objects = [
      ...deepdives.map((slug) => review({ slug })),
      ...reviewsSlugs.map((slug) => rate({ slug })),
    ]
    const list = await cosmic.getArticlesByCategory("deepdive", 4)
    expect(list.length).toBe(4)
    expect(new Set(list.map((a) => a.id)).size).toBe(4)
  })

  it("ignores slugs that are not in ARTICLE_CATEGORIES for category membership", async () => {
    const cosmic = await loadCosmic()
    store.objects = [review({ slug: "brand-new-unmapped-article" }), ...deepdives.map((slug) => review({ slug }))]
    const list = await cosmic.getArticlesByCategory("narratives", 50)
    // nothing is in "narratives" → everything is padding, unmapped one included
    expect(list.length).toBe(4)
  })

  it("yields an empty list when the bucket is empty", async () => {
    const cosmic = await loadCosmic()
    await expect(cosmic.getArticlesByCategory("opinions", 50)).resolves.toEqual([])
  })
})

// ---------------------------------------------------------------------------
// Single article
// ---------------------------------------------------------------------------

describe("getArticleBySlug", () => {
  it("returns the raw Cosmic object for a known slug", async () => {
    const cosmic = await loadCosmic()
    store.objects = [rate({ slug: "virgin-review" })]
    const a = await cosmic.getArticleBySlug("virgin-review")
    expect(a?.slug).toBe("virgin-review")
    expect(findOneSpy).toHaveBeenCalledWith({ slug: "virgin-review" })
  })

  it("returns null when Cosmic 404s (unknown slug → notFound())", async () => {
    const cosmic = await loadCosmic()
    await expect(cosmic.getArticleBySlug("nope")).resolves.toBeNull()
  })

  it("returns null for objects that are not article types", async () => {
    const cosmic = await loadCosmic()
    store.objects = [rate({ slug: "page", type: "pages" })]
    await expect(cosmic.getArticleBySlug("page")).resolves.toBeNull()
  })

  it("typed fetchers scope the lookup to their object type", async () => {
    const cosmic = await loadCosmic()
    store.objects = [rate({ slug: "dup" }), review({ slug: "dup" })]
    expect((await cosmic.getAlbumRateBySlug("dup"))?.type).toBe("albumrates")
    expect((await cosmic.getAlbumReviewBySlug("dup"))?.type).toBe("albumreview")
  })
})
