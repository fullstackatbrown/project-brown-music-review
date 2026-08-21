import { describe, it, expect } from "vitest"
import { render, screen } from "@testing-library/react"
import About from "@/app/about/page"

describe("About Page", () => {
  it("renders the About Us heading", () => {
    render(<About />)
    expect(screen.getByText("About Us")).toBeInTheDocument()
  })

  it("renders the main title in the display font", () => {
    render(<About />)
    const title = screen.getByText("We are Brown Music Review.")
    expect(title).toBeInTheDocument()
    expect(title.className).toContain("font-display")
  })

  it("renders the BMR description paragraph", () => {
    render(<About />)
    expect(screen.getByText(/premier music publication/i)).toBeInTheDocument()
  })

  it("renders the Brown University disclaimer", () => {
    render(<About />)
    expect(screen.getByText(/independently from Brown University/i)).toBeInTheDocument()
  })

  it("renders the Meet our staff section", () => {
    render(<About />)
    expect(screen.getByText("Meet our staff")).toBeInTheDocument()
    expect(screen.getByText("The Team")).toBeInTheDocument()
  })

  it("renders the three staff bios verbatim", () => {
    render(<About />)
    expect(screen.getByText("Thomas Lu")).toBeInTheDocument()
    expect(
      screen.getByText("Thomas Lu is a rising senior from Illinois studying Applied Math-Economics.")
    ).toBeInTheDocument()
    expect(screen.getByText("Johan Beltre")).toBeInTheDocument()
    expect(
      screen.getByText("Johan Beltre is a rising senior from New Jersey studying Music and Economics.")
    ).toBeInTheDocument()
    expect(screen.getByText("Eliot Geer")).toBeInTheDocument()
    expect(
      screen.getByText(
        "Eliot Geer is a rising senior from Washington studying Computer Science and Modern Culture & Media."
      )
    ).toBeInTheDocument()
  })

  it("shows initials until headshots are supplied", () => {
    render(<About />)
    expect(screen.getByText("TL")).toBeInTheDocument()
    expect(screen.getByText("JB")).toBeInTheDocument()
    expect(screen.getByText("EG")).toBeInTheDocument()
    expect(screen.queryByRole("img")).not.toBeInTheDocument()
  })

  it("has no leftover placeholder staff slots", () => {
    render(<About />)
    expect(screen.queryByText("Name")).not.toBeInTheDocument()
    expect(screen.queryByText("Role")).not.toBeInTheDocument()
    expect(screen.queryByText("Eboard? Writers?")).not.toBeInTheDocument()
    expect(screen.getAllByRole("listitem")).toHaveLength(3)
  })
})
