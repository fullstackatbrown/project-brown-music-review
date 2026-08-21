// Live audit of the BMR Cosmic bucket, run from the project dir so it uses the
// project's @cosmicjs/sdk and .env.local (read key only — never the write key).
//
//   npm run audit:cosmic        (or: node scripts/cosmic-audit.mjs)
//
// Checks, in order:
//   1. Connectivity + which object types actually exist in the bucket
//   2. Every published object of both article types, with field completeness
//   3. Drift between Cosmic slugs and lib/cosmic.ts ARTICLE_CATEGORIES
//   4. Cover image URLs actually resolve (HEAD request)
//   5. Encoding / content smells in bodies & taglines
//   6. Draft-vs-published discrepancies (status "any")
//   7. findOne behaviour for a non-existent slug (what the app relies on for 404)
//   8. Pagination: is anything hidden behind the limit the app uses?
import { createBucketClient } from "@cosmicjs/sdk"
import fs from "node:fs"
import path from "node:path"

const root = process.cwd()
const env = Object.fromEntries(
  fs
    .readFileSync(path.join(root, ".env.local"), "utf8")
    .split("\n")
    .filter((l) => l.includes("=") && !l.trim().startsWith("#"))
    .map((l) => {
      const i = l.indexOf("=")
      return [l.slice(0, i).trim(), l.slice(i + 1).trim()]
    }),
)
const bucketSlug = env.COSMIC_BUCKET_SLUG
const readKey = env.COSMIC_READ_KEY
if (!bucketSlug || !readKey) throw new Error("missing COSMIC_BUCKET_SLUG / COSMIC_READ_KEY in .env.local")

const cosmic = createBucketClient({ bucketSlug, readKey })

// Pull the slug → category map straight out of lib/cosmic.ts so the audit
// can't drift from the app.
const cosmicTs = fs.readFileSync(path.join(root, "lib/cosmic.ts"), "utf8")
const mapBlock = cosmicTs.slice(cosmicTs.indexOf("const ARTICLE_CATEGORIES"), cosmicTs.indexOf("let cosmicClient"))
const categoryMap = {}
for (const m of mapBlock.matchAll(/"([^"]+)":\s*"(reviews|deepdive|narratives|hottopics|opinions)"/g)) {
  categoryMap[m[1]] = m[2]
}
const envType = (k, d) => env[k] ?? d
const RATE_TYPE = envType("COSMIC_TYPE_ALBUM_RATE", "albumrates")
const REVIEW_TYPE = envType("COSMIC_TYPE_ALBUM_REVIEW", "albumreview")

const problems = []
const warnings = []
const info = []
const section = (t) => console.log(`\n=== ${t} ===`)

// ---------- 1. object types ----------
section("1. Object types in bucket")
let typeSlugs = []
try {
  const res = await cosmic.objectTypes.find()
  typeSlugs = (res.object_types ?? []).map((t) => t.slug)
  for (const t of res.object_types ?? []) {
    console.log(`  ${t.slug.padEnd(16)} title="${t.title}" singular="${t.singular ?? ""}" emoji=${t.emoji ?? ""}`)
  }
} catch (e) {
  console.log("  objectTypes.find() failed:", e?.message ?? e)
  warnings.push("objectTypes.find() failed — read key may lack object-type listing permission; continuing")
}
for (const t of [RATE_TYPE, REVIEW_TYPE]) {
  if (typeSlugs.length && !typeSlugs.includes(t)) problems.push(`App queries type "${t}" but bucket has no such object type (has: ${typeSlugs.join(", ")})`)
}
const extraTypes = typeSlugs.filter((t) => ![RATE_TYPE, REVIEW_TYPE].includes(t))
if (extraTypes.length) info.push(`Bucket has object types the app never reads: ${extraTypes.join(", ")}`)

// ---------- 2. published objects ----------
section("2. Published objects per type")
async function fetchAll(type, status) {
  const out = []
  let skip = 0
  const limit = 100
  for (;;) {
    let q = cosmic.objects.find({ type }).limit(limit).skip(skip)
    if (status) q = q.status(status)
    let res
    try {
      res = await q
    } catch (e) {
      // Cosmic throws a 404 when a query matches zero objects.
      if (e?.status === 404 || /not found/i.test(String(e?.message))) return out
      throw e
    }
    out.push(...(res.objects ?? []))
    if (!res.objects || res.objects.length < limit) return out
    skip += limit
  }
}
const published = {}
for (const type of [RATE_TYPE, REVIEW_TYPE]) {
  published[type] = await fetchAll(type)
  console.log(`  ${type}: ${published[type].length} published`)
}
const all = [...published[RATE_TYPE], ...published[REVIEW_TYPE]]
const seenTypeValues = new Set(all.map((o) => o.type))
console.log(`  distinct "type" values on objects: ${[...seenTypeValues].join(", ")}`)
const KNOWN_TYPE_VALUES = new Set(["albumrate", "albumrates", "article", "albumreview", "albumreviews"])
for (const t of seenTypeValues) if (!KNOWN_TYPE_VALUES.has(t)) problems.push(`Object type value "${t}" is not in lib/cosmic.ts ALBUM_RATE_TYPES/ALBUM_REVIEW_TYPES — those articles would be filtered out of every list and 404 on their page`)

// field completeness
section("2b. Field completeness (published)")
const bodyOf = (o) => (o.metadata?.body ?? "").trim() || (o.metadata?.body_content ?? "").trim()
const rows = []
for (const o of all) {
  const m = o.metadata ?? {}
  const body = bodyOf(o)
  const cover = m.cover_image
  const row = {
    slug: o.slug,
    type: o.type,
    title: o.title,
    body: body.length,
    writer: !!(m.writer ?? "").trim(),
    tagline: !!(m.tagline ?? "").trim(),
    cover: cover ? (cover.imgix_url ? "imgix" : cover.url ? "url" : "obj?") : "-",
    date: m.publish_date || o.published_at || o.created_at || "-",
    score: m.score?.key ?? "-",
    category: categoryMap[o.slug] ?? "UNMAPPED",
  }
  rows.push(row)
  if (!body) problems.push(`"${o.slug}" has an empty body — it is silently dropped by hasBodyContent() and appears nowhere on the site`)
  if (!row.writer) warnings.push(`"${o.slug}" has no writer — cards will show "Brown Music Review" as the byline`)
  if (!row.tagline) warnings.push(`"${o.slug}" has no tagline — preview text falls back to the first 220 chars of the body`)
  if (row.cover === "-") warnings.push(`"${o.slug}" has no cover image — falls back to /BMR STICKER.png and is sorted after articles with covers`)
  if (!m.publish_date) info.push(`"${o.slug}" has no metadata.publish_date — sort/display uses published_at=${o.published_at ?? "?"}`)
  if (o.type !== "albumreview" && !m.score?.key) warnings.push(`"${o.slug}" (${o.type}) has no score — rating badge will be missing`)
}
console.table(rows)

// ---------- 3. category drift ----------
section("3. ARTICLE_CATEGORIES drift")
const cosmicSlugs = new Set(all.map((o) => o.slug))
const unmapped = [...cosmicSlugs].filter((s) => !categoryMap[s])
const stale = Object.keys(categoryMap).filter((s) => !cosmicSlugs.has(s))
console.log(`  mapped in lib/cosmic.ts: ${Object.keys(categoryMap).length}; published in Cosmic: ${cosmicSlugs.size}`)
console.log(`  unmapped (in Cosmic, not in map): ${unmapped.length ? unmapped.join(", ") : "none"}`)
console.log(`  stale (in map, not in Cosmic):    ${stale.length ? stale.join(", ") : "none"}`)
for (const s of unmapped) problems.push(`Slug "${s}" is published in Cosmic but missing from ARTICLE_CATEGORIES — it only appears on the homepage, never on a section page`)
for (const s of stale) warnings.push(`ARTICLE_CATEGORIES has "${s}" but no published object has that slug (renamed, unpublished, or deleted?)`)
const byCat = {}
for (const s of cosmicSlugs) (byCat[categoryMap[s] ?? "UNMAPPED"] ??= []).push(s)
for (const [c, slugs] of Object.entries(byCat)) console.log(`  ${c.padEnd(10)} ${slugs.length}  ${slugs.join(", ")}`)
for (const c of ["reviews", "deepdive", "narratives", "hottopics", "opinions"]) {
  const n = byCat[c]?.length ?? 0
  if (n < 6) info.push(`Section "${c}" has only ${n} in-category article(s); loadArticlesByCategory pads it to 6 with other sections' articles`)
}

// ---------- 4. cover image URLs ----------
section("4. Cover image URLs resolve")
for (const o of all) {
  const c = o.metadata?.cover_image
  if (!c) continue
  const url = c.imgix_url ?? c.url
  try {
    const r = await fetch(url, { method: "HEAD" })
    const ct = r.headers.get("content-type")
    console.log(`  ${r.status} ${ct ?? ""}  ${o.slug}`)
    if (!r.ok) problems.push(`Cover image for "${o.slug}" returns HTTP ${r.status}: ${url}`)
    else if (!/^image\//.test(ct ?? "")) warnings.push(`Cover image for "${o.slug}" is not an image content-type (${ct}): ${url}`)
    if (!/^https:\/\/imgix\.cosmicjs\.com\//.test(url)) problems.push(`Cover image host for "${o.slug}" is not imgix.cosmicjs.com — next.config.ts remotePatterns would reject it: ${url}`)
  } catch (e) {
    problems.push(`Cover image HEAD failed for "${o.slug}": ${e?.message ?? e}`)
  }
}

// ---------- 5. content smells ----------
section("5. Content smells")
const smell = (label, text, re) => {
  const m = text.match(re)
  return m ? `${label}: ${m.length}× e.g. ${JSON.stringify(m[0]).slice(0, 40)}` : null
}
for (const o of all) {
  const m = o.metadata ?? {}
  const body = bodyOf(o)
  const notes = [
    smell("double-encoded entity", body, /&amp;[a-z]+;/g),
    smell("encoded tag", body, /&lt;\/?[a-z]+&gt;/g),
    smell("named entity", body, /&(rsquo|lsquo|rdquo|ldquo|mdash|ndash|hellip|nbsp);/g),
    smell("entity in tagline", m.tagline ?? "", /&[a-z#0-9]+;/g),
    smell("raw <script>", body, /<script/gi),
    smell("inline style", body, /style="/g),
    smell("http:// (mixed content)", body, /http:\/\//g),
  ].filter(Boolean)
  const isHtml = /<\/?[a-z][\s\S]*>/i.test(body)
  const fmtExpected = o.type === "albumreview" ? "html" : "markdown"
  if (fmtExpected === "markdown" && isHtml) notes.push("markdown body contains HTML tags (rendered via rehype-raw, OK)")
  if (fmtExpected === "html" && !isHtml) notes.push("html-type body has NO tags → renders as one unformatted blob")
  if (body.length < 300) notes.push(`very short body (${body.length} chars)`)
  console.log(`  ${o.slug}${notes.length ? "\n      - " + notes.join("\n      - ") : "  ✓"}`)
  if (notes.some((n) => n.startsWith("raw <script>"))) problems.push(`"${o.slug}" body contains <script> — it would be injected via dangerouslySetInnerHTML`)
  if (notes.some((n) => n.includes("NO tags"))) warnings.push(`"${o.slug}" is html-type but has no HTML — paragraphs won't be separated`)
  if (notes.some((n) => n.includes("mixed content"))) warnings.push(`"${o.slug}" body references http:// resources (mixed content on https)`)
}

// ---------- 6. drafts ----------
section("6. Drafts / unpublished (status: any)")
for (const type of [RATE_TYPE, REVIEW_TYPE]) {
  const any = await fetchAll(type, "any")
  const pubIds = new Set(published[type].map((o) => o.id))
  const drafts = any.filter((o) => !pubIds.has(o.id))
  console.log(`  ${type}: ${any.length} total, ${drafts.length} not published`)
  for (const d of drafts) {
    console.log(`    draft: ${d.slug} status=${d.status} body=${bodyOf(d).length} chars`)
    if (categoryMap[d.slug]) warnings.push(`"${d.slug}" is in ARTICLE_CATEGORIES but is NOT published (status=${d.status}) — it will not appear anywhere`)
  }
}

// ---------- 7. findOne behaviour ----------
section("7. Single-object fetch behaviour")
try {
  const r = await cosmic.objects.findOne({ slug: "this-slug-does-not-exist-bmr-audit" }).depth(1)
  console.log("  nonexistent slug resolved (no throw):", JSON.stringify(r).slice(0, 120))
  info.push("findOne on a missing slug resolves instead of throwing — app treats null object as 404, fine either way")
} catch (e) {
  console.log(`  nonexistent slug throws: status=${e?.status} message=${String(e?.message).slice(0, 80)}`)
  info.push("findOne on a missing slug throws — lib/cosmic.ts catches and returns null → 404 (correct)")
}
if (all[0]) {
  const s = all[0].slug
  const r = await cosmic.objects.findOne({ slug: s }).depth(1)
  const ok = r?.object?.slug === s
  console.log(`  findOne({slug}) without type for "${s}": ${ok ? "✓ object returned" : "✗ wrong/no object"}`)
  if (!ok) problems.push(`findOne({ slug }) without a type did not return "${s}" — article pages would 404`)
  // Also: is a draft reachable by slug without status? (should not be)
}

// ---------- 8. limits ----------
section("8. Limits the app uses")
for (const [label, limit] of [["homepage", 20], ["sections/all", 50]]) {
  if (all.length > limit) problems.push(`${all.length} published articles exceed the ${label} fetch limit of ${limit} per type — some would never be shown`)
}
console.log(`  ${all.length} published total; per-type limits in app: homepage=20, sections=50 (applied per type, then merged)`)

// ---------- summary ----------
section("SUMMARY")
const p = (arr, tag) => arr.forEach((x) => console.log(`  [${tag}] ${x}`))
p(problems, "PROBLEM"); p(warnings, "WARN"); p(info, "INFO")
console.log(`\n${problems.length} problem(s), ${warnings.length} warning(s), ${info.length} note(s)`)
fs.writeFileSync(
  path.join(process.env.AUDIT_OUT_DIR ?? ".", "cosmic-audit.json"),
  JSON.stringify({ problems, warnings, info, rows, categoryMap }, null, 2),
)
process.exitCode = problems.length ? 1 : 0
