"use client";
import Image from "next/image";
import Link from "next/link";
import EmailSignup from "../components/EmailSignup";
import { useState, useRef } from "react";
import { motion, useInView } from "framer-motion";
import type { HomepageArticle } from "@/lib/types";

// Narratives follows the same template as Deep Dive / Hot Topics / Opinions:
//   header (label → title → divider → blurb)
//   → black featured banner for the top article
//   → "All Narratives" card grid with Load More
//   → email signup
// Only the accent color, copy, and section name differ.

function ArticleCard({
  article,
  index,
}: {
  article: HomepageArticle;
  index: number;
}) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: "-60px" });
  const [hovered, setHovered] = useState(false);

  const card = (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 32 }}
      animate={inView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.5, delay: index * 0.08 }}
      onHoverStart={() => setHovered(true)}
      onHoverEnd={() => setHovered(false)}
      className="flex flex-col rounded-[14px] border border-neutral-100 overflow-hidden bg-white cursor-pointer shadow-sm hover:shadow-lg transition-shadow h-full"
    >
      <div className="relative w-full aspect-[4/3] overflow-hidden bg-neutral-200">
        <motion.div
          animate={{ scale: hovered ? 1.06 : 1 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="absolute inset-0"
        >
          {article.coverImage ? (
            <Image
              src={article.coverImage}
              alt={article.title}
              fill
              sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
              className="object-cover"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-neutral-200 to-neutral-300" />
          )}
        </motion.div>
      </div>
      <div className="p-5 flex flex-col gap-3 flex-1">
        <span
          className="text-[11px] tracking-widest uppercase self-start px-3 py-1 rounded-full text-white"
          style={{ backgroundColor: article.accentColor }}
        >
          {article.typeLabel}
        </span>
        <h3
          className="text-base font-bold leading-snug transition-colors line-clamp-2"
          style={{ color: hovered ? article.accentColor : "#0a0a0a" }}
        >
          {article.title}
        </h3>
        <p className="text-[13px] text-neutral-500 line-clamp-3 leading-relaxed flex-1">
          {article.summary}
        </p>
        <div className="flex items-center justify-between pt-3 border-t border-neutral-100">
          <span className="text-xs text-neutral-400">{article.reviewer}</span>
          <span className="text-xs text-neutral-300">{article.year}</span>
        </div>
      </div>
    </motion.div>
  );

  if (article.slug) {
    return <Link href={article.href}>{card}</Link>;
  }
  return card;
}

function FeaturedArticle({ article }: { article: HomepageArticle }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: "-100px" });

  const inner = (
    <motion.div
      ref={ref}
      initial={{ opacity: 0 }}
      animate={inView ? { opacity: 1 } : {}}
      transition={{ duration: 0.6 }}
      className="w-full bg-black text-white overflow-hidden"
      style={{ padding: "56px 40px" }}
    >
      <div className="max-w-[1100px] mx-auto grid grid-cols-1 md:grid-cols-2 gap-10 items-center">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={inView ? { opacity: 1, scale: 1 } : {}}
          transition={{ duration: 0.6, delay: 0.1 }}
          className="relative aspect-square max-w-[420px] w-full mx-auto rounded-[14px] overflow-hidden shadow-2xl"
          style={{ border: `2px solid ${article.accentColor}` }}
        >
          {article.coverImage ? (
            <Image
              src={article.coverImage}
              alt={article.title}
              fill
              sizes="(min-width: 768px) 420px, 100vw"
              className="object-cover"
              priority
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-neutral-700 to-neutral-900" />
          )}
        </motion.div>

        <motion.div
          initial={{ opacity: 0, x: 48 }}
          animate={inView ? { opacity: 1, x: 0 } : {}}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="flex flex-col gap-5"
        >
          <span className="text-[11px] tracking-widest uppercase text-[var(--accent-narratives)]">
            Featured
          </span>
          <h2
            className="text-3xl leading-tight font-display font-bold italic"
            style={{ color: article.accentColor }}
          >
            {article.title}
          </h2>
          <p className="text-xs tracking-wide uppercase text-neutral-400">
            By {article.reviewer} &middot; {article.year}
          </p>
          <p className="text-sm leading-relaxed text-neutral-300">
            {article.summary}
          </p>
          <motion.span
            whileHover={{ x: 8 }}
            className="self-start px-5 py-2.5 text-xs tracking-widest uppercase text-white inline-block"
            style={{ backgroundColor: article.accentColor }}
          >
            Read Article &rarr;
          </motion.span>
        </motion.div>
      </div>
    </motion.div>
  );

  if (article.slug) {
    return <Link href={article.href}>{inner}</Link>;
  }
  return inner;
}

export default function NarrativesClient({ articles }: { articles: HomepageArticle[] }) {
  const [displayedCount, setDisplayedCount] = useState(6);

  const featured = articles[0] ?? null;
  const rest = articles.slice(1);

  return (
    <>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.8 }}
        className="px-10 pt-10 pb-8 border-b border-neutral-200"
      >
        <span className="text-[11px] tracking-widest uppercase text-[var(--accent-narratives)] block mb-3">
          Brown Music Review
        </span>
        <h1 className="text-4xl text-[var(--accent-narratives)] mb-3 font-display font-bold italic">
          Narratives
        </h1>
        <motion.div
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ delay: 0.3, duration: 0.5 }}
          className="h-[2px] w-14 bg-black origin-left mb-4"
        />
        <p className="text-base text-neutral-500 max-w-xl leading-relaxed">
          Blending storytelling and critique to paint a vivid picture of the music&apos;s sound,
          mood, and emotional impact.
        </p>
      </motion.div>

      {featured && <FeaturedArticle article={featured} />}

      <div className="px-10 py-12">
        <div className="flex items-center gap-4 mb-8">
          <h2 className="text-2xl font-display font-bold italic">
            All Narratives
          </h2>
          <div className="h-[2px] w-10 bg-[var(--accent-narratives)]" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 max-w-[1100px] mx-auto">
          {rest.slice(0, displayedCount).map((article, idx) => (
            <ArticleCard key={article.id} article={article} index={idx} />
          ))}
        </div>

        {displayedCount < rest.length && (
          <div className="flex justify-center mt-8">
            <motion.button
              whileHover={{ scale: 1.05 }}
              onClick={() => setDisplayedCount((prev) => Math.min(prev + 3, rest.length))}
              className="px-6 py-2.5 text-xs tracking-widest uppercase bg-[var(--accent-narratives)] text-white rounded-none cursor-pointer"
            >
              Load More
            </motion.button>
          </div>
        )}
      </div>

      <EmailSignup />
    </>
  );
}
