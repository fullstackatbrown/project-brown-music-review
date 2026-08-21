/**
 * The four section pages must share one layout template:
 *   "Brown Music Review" eyebrow → display-font title → blurb
 *   → black Featured banner (first article)
 *   → "All <Section>" / "Trending Now" grid of the rest → Load More
 *   → email signup
 * Narratives used to have its own bespoke layout; this locks in parity.
 */
import { describe, it, expect } from "vitest"
import { render, screen, fireEvent } from "@testing-library/react"
import type { HomepageArticle } from "@/lib/types"
import NarrativesClient from "@/app/narratives/NarrativesClient"
import DeepDiveClient from "@/app/deepdive/DeepDiveClient"
import HotTopicsClient from "@/app/hottopics/HotTopicsClient"
import OpinionsClient from "@/app/opinions/OpinionsClient"
import ReviewsClient from "@/app/reviews/ReviewsClient"

function makeArticles(count: number, prefix = "Story"): HomepageArticle[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `${prefix}-${i + 1}`,
    slug: `${prefix.toLowerCase()}-${i + 1}`,
    href: `/reviews/${prefix.toLowerCase()}-${i + 1}`,
    title: `${prefix} ${i + 1}`,
    artist: `Author ${i + 1}`,
    reviewer: `Author ${i + 1}`,
    year: "2026",
    genre: "Album Review",
    summary: `Summary for ${prefix} ${i + 1}.`,
    typeLabel: "Album Review",
    coverImage: i % 2 === 0 ? "https://imgix.cosmicjs.com/cover.jpg" : null,
    ratingLabel: "Read it",
    accentColor: "#5c2d91",
    labelColor: "#5c2d91",
    vinylLabel: "BMR",
  }))
}

const SECTIONS = [
  { name: "Narratives", Component: NarrativesClient, heading: "All Narratives", accent: "narratives" },
  { name: "Deep Dive", Component: DeepDiveClient, heading: "All Deep Dives", accent: "deepdive" },
  { name: "Hot Topics", Component: HotTopicsClient, heading: "Trending Now", accent: "hottopics" },
  { name: "Opinions", Component: OpinionsClient, heading: "All Opinions", accent: "opinions" },
] as const

describe.each(SECTIONS)("$name page", ({ name, Component, heading, accent }) => {
  it("renders the shared header template", () => {
    render(<Component articles={makeArticles(10)} />)
    expect(screen.getByText("Brown Music Review")).toBeInTheDocument()
    const h1 = screen.getByRole("heading", { level: 1, name })
    expect(h1.className).toContain("font-display")
    expect(h1.className).toContain(`--accent-${accent}`)
  })

  it("features the first article in the banner and lists the rest in the grid", () => {
    render(<Component articles={makeArticles(10)} />)
    // Opinions wraps its featured title in quotes, so match loosely
    expect(screen.getAllByText(/Story 1\b/).length).toBeGreaterThan(0)
    expect(screen.getByText(heading)).toBeInTheDocument()
    // every article is reachable by its slug link
    const links = screen.getAllByRole("link").map((l) => l.getAttribute("href"))
    expect(links).toContain("/reviews/story-1")
    expect(links).toContain("/reviews/story-2")
  })

  it("offers Load More when there are more articles than the initial grid, then reveals them", () => {
    render(<Component articles={makeArticles(12)} />)
    const button = screen.getByRole("button", { name: /load more/i })
    expect(screen.queryByText("Story 12")).not.toBeInTheDocument()
    fireEvent.click(button)
    fireEvent.click(button)
    expect(screen.getByText("Story 12")).toBeInTheDocument()
  })

  it("hides Load More when everything already fits", () => {
    render(<Component articles={makeArticles(3)} />)
    expect(screen.queryByRole("button", { name: /load more/i })).not.toBeInTheDocument()
  })

  it("renders nothing broken for an empty list", () => {
    render(<Component articles={[]} />)
    expect(screen.getByRole("heading", { level: 1, name })).toBeInTheDocument()
    expect(screen.queryByText("Featured")).not.toBeInTheDocument()
    expect(screen.getByPlaceholderText(/email/i)).toBeInTheDocument()
  })

  it("does not use the mono font anywhere", () => {
    const { container } = render(<Component articles={makeArticles(10)} />)
    expect(container.querySelectorAll('[class*="font-mono"]')).toHaveLength(0)
    expect(container.querySelectorAll('[class*="font-serif"]')).toHaveLength(0)
  })
})

describe("Narratives matches the Deep Dive template", () => {
  it("renders the same structural sections in the same order", () => {
    const structure = (Component: (typeof SECTIONS)[number]["Component"]) => {
      const { container } = render(<Component articles={makeArticles(8)} />)
      const h1 = container.querySelector("h1")!
      const header = h1.parentElement!
      const featured = header.nextElementSibling!
      const gridSection = featured.nextElementSibling!
      const signup = gridSection.nextElementSibling!
      return {
        headerClasses: header.className,
        featuredIsLinkToFirst: featured.tagName === "A" && featured.getAttribute("href") === "/reviews/story-1",
        featuredBlack: !!featured.querySelector(".bg-black"),
        gridClasses: gridSection.className,
        gridCols: gridSection.querySelector('[class*="grid-cols"]')?.className,
        hasLoadMore: !!gridSection.querySelector("button"),
        signupIsSection: signup.tagName === "SECTION",
      }
    }
    const narratives = structure(NarrativesClient)
    const deepdive = structure(DeepDiveClient)
    expect(narratives).toEqual(deepdive)
  })
})

describe("All Articles (reviews) page", () => {
  it("lists articles with a Load More and an end-of-list note", () => {
    render(<ReviewsClient articles={makeArticles(12)} />)
    expect(screen.getByRole("heading", { level: 1, name: "All Articles" })).toBeInTheDocument()
    expect(screen.getByText("Story 1")).toBeInTheDocument()
    expect(screen.queryByText("Story 12")).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: /load more/i }))
    expect(screen.getByText("Story 12")).toBeInTheDocument()
    expect(screen.getByText(/reached the end/i)).toBeInTheDocument()
  })
})
