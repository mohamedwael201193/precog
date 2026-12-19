"use client";

import React from "react";
import { BenchmarkData } from "@/lib/types";
import { Navbar } from "./Navbar";
import { HeroCommandDeck } from "./HeroCommandDeck";
import { DialectMarquee } from "./DialectMarquee";
import { ProofBadgesSplit } from "./ProofBadgesSplit";
import { FeatureTrioGrid } from "./FeatureTrioGrid";
import { DarkStatsBand } from "./DarkStatsBand";
import { InteractiveWorkbenchSection } from "./InteractiveWorkbenchSection";
import { BacktraceSplitSection } from "./BacktraceSplitSection";
import { VerticalTabsArchitecture } from "./VerticalTabsArchitecture";
import { Footer } from "./Footer";

interface PrecogLandingProps {
  data: BenchmarkData;
}

export function PrecogLanding({ data }: PrecogLandingProps) {
  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#1A1A1A]">
      <Navbar oracleCases={data.corpus.oracle_cases} />
      <main>
        <HeroCommandDeck data={data} />
        <DialectMarquee />
        <ProofBadgesSplit />
        <FeatureTrioGrid data={data} />
        <DarkStatsBand />
        <InteractiveWorkbenchSection data={data} />
        <BacktraceSplitSection />
        <VerticalTabsArchitecture />
      </main>
      <Footer corpusSha256={data.corpus.sha256} />
    </div>
  );
}
