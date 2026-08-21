import { describe, it, expect } from "vitest"
import { render, screen, within } from "@testing-library/react"
import type { HomepageArticle } from "@/lib/types"
import HomeClient, { GRID_MAX } from "@/app/HomeClient"

function makeArticle(overrides: Partial<HomepageArticle> = {}): HomepageArticle {
  return {
    id: "1",
    slug: "test-article",
    href: "/reviews/test-article",
    title: "Test Album Title",
    artist: "Test Writer",
    reviewer: "Test Writer",
    year: "2026",
    genre: "Album Rate",
    summary: "A short summary of the article.",
    typeLabel: "Album Rate",
    coverImage: "https://imgix.cosmicjs.com/test.jpg",
    ratingLabel: "BUY",
    accentColor: "#1a6b3c",
    labelColor: "#1a6b3c",
    vinylLabel: "BUY",
    ...overrides,
  }
}

function makeArticles(count: number): HomepageArticle[] {
  return Array.from({ length: count }, (_, i) =>
    makeArticle({
      id: String(i + 1),
      slug: `article-${i + 1}`,
      href: `/reviews/article-${i + 1}`,
      title: `Article Title ${i + 1}`,
      artist: `Writer ${i + 1}`,
      reviewer: `Writer ${i + 1}`,
    })
  )
}

// The "More From BMR" grid is the only place on the page that renders the
// `by <reviewer>` byline, so counting those gives the grid size.
function gridCards() {
  return screen.getAllByText(/^by Writer/)
}

describe("Homepage (HomeClient)", () => {
  it("renders the Latest From hero heading", () => {
    render(<HomeClient articles={makeArticles(15)} />)
    expect(screen.getByText("Latest From")).toBeInTheDocument()
  })

  it("renders category pills on the hero carousel", () => {
    render(<HomeClient articles={makeArticles(15)} />)
    expect(screen.getAllByText("Deep Dive").length).toBeGreaterThan(0)
    expect(screen.getAllByText("Narratives").length).toBeGreaterThan(0)
    expect(screen.getAllByText("Hot Topics").length).toBeGreaterThan(0)
    expect(screen.getAllByText("Opinions").length).toBeGreaterThan(0)
  })

  it("shows the first six articles in the hero carousel (duplicated for the loop)", () => {
    render(<HomeClient articles={makeArticles(15)} />)
    // Each hero card is rendered twice (seamless loop) — and may also appear in the grid
    expect(screen.getAllByText("Article Title 1").length).toBeGreaterThanOrEqual(2)
    expect(screen.getAllByText("Article Title 6").length).toBeGreaterThanOrEqual(2)
  })

  it("uses the 7th article as the featured center article with a single 'Featured' pill", () => {
    render(<HomeClient articles={makeArticles(15)} />)
    expect(screen.getAllByText("Article Title 7").length).toBeGreaterThan(0)
    // Exactly one "Featured" label on the page: the old wide "Featured" cards are gone.
    expect(screen.getAllByText("Featured")).toHaveLength(1)
  })

  it("no longer renders the removed wide feature-card section", () => {
    const { container } = render(<HomeClient articles={makeArticles(15)} />)
    // The wide cards were the only md:grid-cols-2 elements on the homepage.
    expect(container.querySelector(".md\\:grid-cols-2")).toBeNull()
  })

  it("caps More From BMR at GRID_MAX cards", () => {
    render(<HomeClient articles={makeArticles(20)} />)
    expect(GRID_MAX).toBe(9)
    expect(gridCards()).toHaveLength(GRID_MAX)
  })

  it("fills the grid with articles the hero hasn't already shown", () => {
    render(<HomeClient articles={makeArticles(15)} />)
    const titles = gridCards().map((el) => el.parentElement?.querySelector("h3")?.textContent)
    // Hero shows 1–6, so the grid starts at 7 and runs through 15
    expect(titles).toEqual(Array.from({ length: 9 }, (_, i) => `Article Title ${i + 7}`))
  })

  it("tops the grid up from the start of the list when few articles remain", () => {
    render(<HomeClient articles={makeArticles(8)} />)
    const titles = gridCards().map((el) => el.parentElement?.querySelector("h3")?.textContent)
    expect(titles).toEqual([
      "Article Title 7",
      "Article Title 8",
      "Article Title 1",
      "Article Title 2",
      "Article Title 3",
      "Article Title 4",
      "Article Title 5",
      "Article Title 6",
    ])
  })

  it("links 'see all' to the full archive when there are more than GRID_MAX articles", () => {
    render(<HomeClient articles={makeArticles(15)} />)
    const seeAll = screen.getByRole("link", { name: /see all/i })
    expect(seeAll).toHaveAttribute("href", "/reviews")
  })

  it("hides 'see all' when everything already fits in the grid", () => {
    render(<HomeClient articles={makeArticles(9)} />)
    expect(screen.queryByText(/see all/i)).not.toBeInTheDocument()
  })

  it("renders article links pointing to /reviews/[slug]", () => {
    render(<HomeClient articles={makeArticles(15)} />)
    const reviewLinks = screen
      .getAllByRole("link")
      .filter((l) => l.getAttribute("href")?.startsWith("/reviews/"))
    expect(reviewLinks.length).toBeGreaterThan(0)
  })

  it("fills empty slots with mock data when Cosmic returns only a couple of articles", () => {
    render(<HomeClient articles={makeArticles(2)} />)
    expect(screen.getAllByText("Article Title 1").length).toBeGreaterThan(0)
    expect(screen.getAllByText("Article Title 2").length).toBeGreaterThan(0)
    expect(screen.getAllByText("The Sound of Silence Revisited").length).toBeGreaterThan(0)
    // Mock cards are not clickable
    const mockLinks = screen.getAllByRole("link").filter((l) => l.getAttribute("href") === "#")
    expect(mockLinks).toHaveLength(0)
  })

  it("handles an empty article list by rendering all sections with mock data", () => {
    render(<HomeClient articles={[]} />)
    expect(screen.getByText("Latest From")).toBeInTheDocument()
    expect(screen.getAllByText("Deep Dive").length).toBeGreaterThan(0)
    expect(screen.getByText("More From BMR")).toBeInTheDocument()
    expect(screen.queryByText(/see all/i)).not.toBeInTheDocument()
  })

  it("renders the email signup section", () => {
    render(<HomeClient articles={[]} />)
    expect(screen.getByPlaceholderText(/email/i)).toBeInTheDocument()
  })

  it("uses the display font only for the Latest From header", () => {
    render(<HomeClient articles={makeArticles(15)} />)
    const heading = screen.getByText("Latest From")
    expect(heading.className).toContain("font-display")
    const { container } = render(<HomeClient articles={makeArticles(15)} />)
    expect(within(container).queryAllByText(/./).some((el) => el.className.includes("font-mono"))).toBe(false)
  })
})
