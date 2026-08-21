// @vitest-environment node
/**
 * Typography guard. The site uses exactly two typefaces:
 *   - Helvetica Neue  (`font-sans`, declared in app/globals.css)
 *   - Playfair Display (`font-display`, loaded in app/layout.tsx)
 * This scans the source so a stray `font-mono` / `font-serif` / Google-font
 * import can't sneak a third face back in.
 */
import { describe, it, expect } from "vitest"
import { readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) walk(full, out)
    else if (/\.(tsx?|jsx?|css)$/.test(entry)) out.push(full)
  }
  return out
}

const ROOT = join(__dirname, "..")
const SOURCE = [...walk(join(ROOT, "app")), ...walk(join(ROOT, "components")), ...walk(join(ROOT, "lib"))]

describe("two-font system", () => {
  it("never uses font-mono or font-serif utility classes", () => {
    const offenders: string[] = []
    for (const file of SOURCE) {
      const src = readFileSync(file, "utf8")
      // ignore the explanatory comment in globals.css
      const code = file.endsWith(".css") ? src.replace(/\/\*[\s\S]*?\*\//g, "") : src
      if (/\bfont-(mono|serif)\b/.test(code)) offenders.push(file.replace(ROOT, ""))
    }
    expect(offenders).toEqual([])
  })

  it("only loads Playfair Display from Google Fonts", () => {
    const layout = readFileSync(join(ROOT, "app/layout.tsx"), "utf8")
    const imported = layout.match(/import \{([^}]+)\} from "next\/font\/google"/)?.[1] ?? ""
    expect(imported.split(",").map((s) => s.trim()).filter(Boolean)).toEqual(["Playfair_Display"])
    for (const file of SOURCE) {
      if (file.endsWith("layout.tsx")) continue
      expect(readFileSync(file, "utf8")).not.toMatch(/next\/font|fonts\.googleapis/)
    }
  })

  it("attaches the font CSS variable to <html> so :root can resolve it", () => {
    const layout = readFileSync(join(ROOT, "app/layout.tsx"), "utf8")
    expect(layout).toMatch(/<html[^>]*className=\{playfair\.variable\}/)
    expect(layout).not.toMatch(/<body[^>]*playfair/)
  })

  it("declares Helvetica Neue as the sans face with a real fallback stack", () => {
    const css = readFileSync(join(ROOT, "app/globals.css"), "utf8")
    expect(css).toMatch(/--font-sans:\s*"Helvetica Neue",\s*Helvetica,\s*Arial,\s*sans-serif;/)
    expect(css).toMatch(/--font-display:\s*var\(--font-playfair\)/)
    expect(css).not.toMatch(/--font-inter/)
  })

  it("inline fontFamily styles only reference the two CSS font variables", () => {
    for (const file of SOURCE) {
      const src = readFileSync(file, "utf8")
      for (const m of src.matchAll(/fontFamily:\s*["'`]([^"'`]+)["'`]/g)) {
        expect(m[1], `${file}: ${m[1]}`).toMatch(/^var\(--font-(sans|display)\)/)
      }
    }
  })
})
