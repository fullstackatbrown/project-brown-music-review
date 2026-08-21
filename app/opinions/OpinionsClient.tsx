"use client";
import Image from "next/image";
import Link from "next/link";
import EmailSignup from "../components/EmailSignup";
import { useState, useRef } from "react";
import { motion, useInView } from "framer-motion";
import type { HomepageArticle } from "@/lib/types";

function OpinionCard({ article, index }: { article: HomepageArticle; index: number }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: "-60px" });
  const [hovered, setHovered] = useState(false);
  const isLarge = index === 0;

  const card = (
    <motion.div ref={ref} initial={{ opacity: 0, y: 32 }} animate={inView ? { opacity: 1, y: 0 } : {}} transition={{ duration: 0.5, delay: index * 0.06 }} onHoverStart={() => setHovered(true)} onHoverEnd={() => setHovered(false)} className={`group cursor-pointer ${isLarge ? "md:col-span-2 md:row-span-2" : ""}`}>
      <div className={`flex flex-col h-full rounded-none border-l-4 bg-white transition-all ${hovered ? "shadow-lg" : "shadow-sm"}`} style={{ borderLeftColor: hovered ? article.accentColor : "#e5e5e5" }}>
        {isLarge && (
          <div className="relative w-full aspect-[16/9] overflow-hidden bg-neutral-200">
            {article.coverImage ? <Image src={article.coverImage} alt={article.title} fill className="object-cover" priority /> : <div className="w-full h-full bg-gradient-to-br from-neutral-200 to-neutral-300" />}
          </div>
        )}
        <div className="p-5 flex flex-col gap-3 flex-1">
          <div className="flex items-center gap-3">
            <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: article.accentColor }} />
            <span className="text-[11px] tracking-widest uppercase text-neutral-400">{article.typeLabel} &middot; {article.year}</span>
          </div>
          <h3 className={`font-bold leading-snug transition-colors ${isLarge ? "text-2xl" : "text-base"}`} style={{ color: hovered ? article.accentColor : "#0a0a0a" }}>{article.title}</h3>
          <p className={`text-neutral-500 leading-relaxed ${isLarge ? "text-sm line-clamp-4" : "text-[13px] line-clamp-3"}`}>{article.summary}</p>
          <div className="mt-auto pt-3"><span className="text-xs font-medium text-neutral-600">{article.reviewer}</span></div>
        </div>
      </div>
    </motion.div>
  );

  if (article.slug) return <Link href={article.href}>{card}</Link>;
  return card;
}

function FeaturedOpinion({ article }: { article: HomepageArticle }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: "-100px" });

  const inner = (
    <motion.div ref={ref} initial={{ opacity: 0 }} animate={inView ? { opacity: 1 } : {}} transition={{ duration: 0.6 }} className="w-full bg-black text-white overflow-hidden" style={{ padding: "56px 40px" }}>
      <div className="max-w-[900px] mx-auto flex flex-col items-center text-center gap-6">
        <span className="text-[11px] tracking-widest uppercase text-[var(--accent-opinions)]">Featured</span>
        {article.coverImage ? (
          <div
            className="relative w-[200px] h-[200px] md:w-[240px] md:h-[240px] overflow-hidden shadow-2xl"
            style={{ border: `2px solid var(--accent-opinions)` }}
          >
            <Image src={article.coverImage} alt={article.title} fill className="object-cover" priority sizes="320px" />
          </div>
        ) : null}
        <h2 className="text-3xl md:text-4xl leading-tight max-w-3xl font-display font-bold italic">&ldquo;{article.title}&rdquo;</h2>
        <div className="w-12 h-[2px] bg-[var(--accent-opinions)]" />
        <p className="text-sm leading-relaxed text-neutral-300 max-w-xl">{article.summary}</p>
        <p className="text-xs tracking-wide uppercase text-neutral-500">{article.reviewer} &middot; {article.year}</p>
        <motion.span whileHover={{ scale: 1.05 }} className="px-6 py-2.5 bg-[var(--accent-opinions)] text-black text-xs tracking-widest uppercase inline-block">Read the Full Take &rarr;</motion.span>
      </div>
    </motion.div>
  );

  if (article.slug) return <Link href={article.href}>{inner}</Link>;
  return inner;
}

export default function OpinionsClient({ articles }: { articles: HomepageArticle[] }) {
  const [displayedCount, setDisplayedCount] = useState(7);
  const featured = articles[0] ?? null;
  const rest = articles.slice(1);

  return (
    <>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8 }} className="px-10 pt-10 pb-8 border-b border-neutral-200">
        <span className="text-[11px] tracking-widest uppercase text-[var(--accent-opinions)] block mb-3">Brown Music Review</span>
        <h1 className="text-4xl text-[var(--accent-opinions)] mb-3 font-display font-bold italic">Opinions</h1>
        <motion.div initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ delay: 0.3, duration: 0.5 }} className="h-[2px] w-14 bg-black origin-left mb-4" />
        <p className="text-base text-neutral-500 max-w-xl leading-relaxed">Bold takes, hot debates, and the arguments that keep us up at night. We don&apos;t do lukewarm.</p>
      </motion.div>

      {featured && <FeaturedOpinion article={featured} />}

      <div className="px-10 py-12">
        <div className="flex items-center gap-4 mb-8">
          <h2 className="text-2xl font-display font-bold italic">All Opinions</h2>
          <div className="h-[2px] w-10 bg-[var(--accent-opinions)]" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 max-w-[1100px] mx-auto">
          {rest.slice(0, displayedCount).map((article, idx) => (
            <OpinionCard key={article.id} article={article} index={idx} />
          ))}
        </div>
        {displayedCount < rest.length && (
          <div className="flex justify-center mt-8">
            <motion.button whileHover={{ scale: 1.05 }} onClick={() => setDisplayedCount((prev) => Math.min(prev + 3, rest.length))} className="px-6 py-2.5 text-xs tracking-widest uppercase bg-[var(--accent-opinions)] text-black cursor-pointer">Load More</motion.button>
          </div>
        )}
      </div>
      <EmailSignup />
    </>
  );
}
