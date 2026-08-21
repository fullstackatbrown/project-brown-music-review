// @vitest-environment node
/**
 * Route handler tests: the Cosmic revalidation webhook and the JSON
 * article endpoints the search overlay uses.
 */
import { describe, it, expect, vi, beforeEach } from "vitest"
import { NextRequest } from "next/server"

const revalidateTag = vi.fn()
vi.mock("next/cache", () => ({
  revalidateTag: (...args: unknown[]) => revalidateTag(...args),
  unstable_cache: (fn: (...args: unknown[]) => unknown) => fn,
}))

const getAllArticles = vi.fn()
const getArticlesByCategory = vi.fn()
const getHomepageArticles = vi.fn()
vi.mock("@/lib/cosmic", () => ({
  COSMIC_TAG: "cosmic-content",
  getAllArticles: (...a: unknown[]) => getAllArticles(...a),
  getArticlesByCategory: (...a: unknown[]) => getArticlesByCategory(...a),
  getHomepageArticles: (...a: unknown[]) => getHomepageArticles(...a),
}))

beforeEach(() => {
  vi.clearAllMocks()
  delete process.env.COSMIC_WEBHOOK_SECRET
})

describe("POST/GET /api/revalidate", () => {
  async function route() {
    return await import("@/app/api/revalidate/route")
  }

  it("fails closed with 401 when no secret is configured, even if one is supplied", async () => {
    const { POST } = await route()
    const res = await POST(new NextRequest("http://localhost/api/revalidate?secret=anything", { method: "POST" }))
    expect(res.status).toBe(401)
    expect(await res.json()).toEqual({ revalidated: false, error: "unauthorized" })
    expect(revalidateTag).not.toHaveBeenCalled()
  })

  it("rejects a wrong secret", async () => {
    process.env.COSMIC_WEBHOOK_SECRET = "s3cret"
    const { POST } = await route()
    const res = await POST(new NextRequest("http://localhost/api/revalidate?secret=wrong", { method: "POST" }))
    expect(res.status).toBe(401)
    expect(revalidateTag).not.toHaveBeenCalled()
  })

  it("rejects a request with no secret at all", async () => {
    process.env.COSMIC_WEBHOOK_SECRET = "s3cret"
    const { POST } = await route()
    const res = await POST(new NextRequest("http://localhost/api/revalidate", { method: "POST" }))
    expect(res.status).toBe(401)
  })

  it("accepts the secret via query string and busts the shared cosmic tag", async () => {
    process.env.COSMIC_WEBHOOK_SECRET = "s3cret"
    const { POST } = await route()
    const res = await POST(new NextRequest("http://localhost/api/revalidate?secret=s3cret", { method: "POST" }))
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.revalidated).toBe(true)
    expect(body.tag).toBe("cosmic-content")
    expect(revalidateTag).toHaveBeenCalledTimes(1)
    expect(revalidateTag).toHaveBeenCalledWith("cosmic-content", "default")
  })

  it("accepts the secret via the x-webhook-secret header", async () => {
    process.env.COSMIC_WEBHOOK_SECRET = "s3cret"
    const { POST } = await route()
    const res = await POST(
      new NextRequest("http://localhost/api/revalidate", { method: "POST", headers: { "x-webhook-secret": "s3cret" } }),
    )
    expect(res.status).toBe(200)
    expect(revalidateTag).toHaveBeenCalledWith("cosmic-content", "default")
  })

  it("the header wins over the query string when both are present", async () => {
    process.env.COSMIC_WEBHOOK_SECRET = "s3cret"
    const { POST } = await route()
    const res = await POST(
      new NextRequest("http://localhost/api/revalidate?secret=s3cret", { method: "POST", headers: { "x-webhook-secret": "wrong" } }),
    )
    expect(res.status).toBe(401)
  })

  it("supports GET for manual testing", async () => {
    process.env.COSMIC_WEBHOOK_SECRET = "s3cret"
    const { GET } = await route()
    const res = await GET(new NextRequest("http://localhost/api/revalidate?secret=s3cret"))
    expect(res.status).toBe(200)
    expect(revalidateTag).toHaveBeenCalledTimes(1)
  })
})

describe("GET /api/articles", () => {
  async function route() {
    return await import("@/app/api/articles/route")
  }

  it("returns every article when no category is given", async () => {
    getAllArticles.mockResolvedValue([{ slug: "a" }])
    const { GET } = await route()
    const res = await GET(new NextRequest("http://localhost/api/articles"))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ articles: [{ slug: "a" }] })
    expect(getAllArticles).toHaveBeenCalledWith(50)
    expect(getArticlesByCategory).not.toHaveBeenCalled()
    expect(res.headers.get("cache-control")).toContain("s-maxage=300")
  })

  it("filters by a valid category", async () => {
    getArticlesByCategory.mockResolvedValue([{ slug: "d" }])
    const { GET } = await route()
    const res = await GET(new NextRequest("http://localhost/api/articles?category=deepdive"))
    expect(await res.json()).toEqual({ articles: [{ slug: "d" }] })
    expect(getArticlesByCategory).toHaveBeenCalledWith("deepdive", 50)
  })

  it("ignores an unknown category instead of erroring", async () => {
    getAllArticles.mockResolvedValue([])
    const { GET } = await route()
    const res = await GET(new NextRequest("http://localhost/api/articles?category=%3Cscript%3E"))
    expect(res.status).toBe(200)
    expect(getAllArticles).toHaveBeenCalled()
    expect(getArticlesByCategory).not.toHaveBeenCalled()
  })

  it("returns a 500 with the error message when the data layer throws", async () => {
    getAllArticles.mockRejectedValue(new Error("Missing COSMIC_BUCKET_SLUG or COSMIC_READ_KEY"))
    const { GET } = await route()
    const res = await GET(new NextRequest("http://localhost/api/articles"))
    expect(res.status).toBe(500)
    expect(await res.json()).toEqual({ message: "Missing COSMIC_BUCKET_SLUG or COSMIC_READ_KEY" })
  })
})

describe("GET /api/homepage-articles", () => {
  it("returns the homepage feed (20) with a CDN cache header", async () => {
    getHomepageArticles.mockResolvedValue([{ slug: "h" }])
    const { GET } = await import("@/app/api/homepage-articles/route")
    const res = await GET()
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ articles: [{ slug: "h" }] })
    expect(getHomepageArticles).toHaveBeenCalledWith(20)
    expect(res.headers.get("cache-control")).toContain("s-maxage=300")
  })

  it("returns 500 on failure", async () => {
    getHomepageArticles.mockRejectedValue(new Error("boom"))
    const { GET } = await import("@/app/api/homepage-articles/route")
    const res = await GET()
    expect(res.status).toBe(500)
    expect(await res.json()).toEqual({ message: "boom" })
  })
})
