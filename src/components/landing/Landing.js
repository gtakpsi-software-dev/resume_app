"use client";

import { useEffect, useState } from "react";
import { GFS_Didot } from "next/font/google";
import Button from "@/components/ui/Button";
import { publicAPI } from "@/lib/api";
import HeroPhoto from "./HeroPhoto";
import Stat from "./Stat";
import styles from "./landing.module.css";

const didot = GFS_Didot({ weight: "400", subsets: ["greek"], display: "swap" });

const NAVY_DEEP = "#001f3a";
const FOUNDED = 1904;

const useNavyPage = () => {
  useEffect(() => {
    const html = document.documentElement;
    const previous = html.style.backgroundColor;
    html.style.backgroundColor = NAVY_DEEP;
    return () => {
      html.style.backgroundColor = previous;
    };
  }, []);
};

const useStats = () => {
  const [stats, setStats] = useState(null);
  useEffect(() => {
    let alive = true;
    publicAPI
      .stats()
      .then(({ data }) => alive && setStats(data.data))
      .catch(() => alive && setStats({}));
    return () => {
      alive = false;
    };
  }, []);
  return stats;
};

const delay = (ms) => ({ animationDelay: `${ms}ms` });

export default function Landing() {
  useNavyPage();
  const stats = useStats();

  return (
    <section className="relative isolate flex min-h-[100svh] flex-1 flex-col overflow-hidden bg-navy-deep text-paper">
      <HeroPhoto />
      <h1
        className={`${didot.className} ${styles.letters} relative mt-[calc(env(safe-area-inset-top)+5.5rem)] text-center text-[min(9.5rem,36vw)] leading-none sm:text-[11rem] md:text-[13rem] lg:mt-[16vh] lg:text-[15rem]`}
      >
        ΑΚΨ
      </h1>
      <div className="relative mx-auto mt-auto w-full max-w-md px-6 pb-[calc(env(safe-area-inset-bottom)+3.5rem)] text-center lg:max-w-lg lg:pb-20">
        <p className={`${styles.rise} font-display text-[11px] uppercase leading-[1.9] tracking-[0.24em] text-gold-light sm:text-xs`} style={delay(500)}>
          Georgia Institute of Technology
          <br />
          <span className="opacity-75">Epsilon Sigma Chapter</span>
        </p>
        <div className={`${styles.rise} mt-7`} style={delay(700)}>
          <Button href="/auth/login" variant="gold" size="lg" className="w-full">
            Sign in
          </Button>
        </div>
        {stats && (
          <div className={`${styles.rise} mt-7 flex border-t border-gold/30 pt-5`} style={delay(900)}>
            {Number.isFinite(stats.brothers) && <Stat value={stats.brothers} label="Brothers" />}
            {Number.isFinite(stats.alumni) && <Stat value={stats.alumni} label="Alumni" />}
            <Stat value={FOUNDED} from={1800} label="Founded" plain />
          </div>
        )}
      </div>
    </section>
  );
}
