"use client";

import React from "react";
import { BenchmarkData } from "@/lib/types";
import { ExtendedBenchData } from "@/lib/extended-data";
import { Navbar } from "./Navbar";
import { HeroCommandDeck } from "./HeroCommandDeck";
import { DialectMarquee } from "./DialectMarquee";
import { ProofBadgesSplit } from "./ProofBadgesSplit";
import { Wall128KSection } from "./Wall128KSection";
import { Ecosystem3MSection } from "./Ecosystem3MSection";
import { RealPRsSection } from "./RealPRsSection";
import { FeatureTrioGrid } from "./FeatureTrioGrid";
import { DarkStatsBand } from "./DarkStatsBand";
import { InteractiveWorkbenchSection } from "./InteractiveWorkbenchSection";
import { BacktraceSplitSection } from "./BacktraceSplitSection";
import { VerticalTabsArchitecture } from "./VerticalTabsArchitecture";
import { Footer } from "./Footer";

interface PrecogLandingProps {
  data: BenchmarkData;
  extended: ExtendedBenchData;
}

export function PrecogLanding({ data, extended }: PrecogLandingProps) {
  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#1A1A1A]">
      <Navbar oracleCases={data.corpus.oracle_cases} />
      <main>
        <HeroCommandDeck data={data} />
        <DialectMarquee />
        <ProofBadgesSplit />
        <Wall128KSection
          data={data}
          ecosystem={extended.ecosystem}
          armEComplete={extended.armEComplete}
        />
        <Ecosystem3MSection ecosystem={extended.ecosystem} />
        <RealPRsSection realPrs={extended.realPrs} />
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
