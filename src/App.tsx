import { useCallback, useEffect, useState } from 'react';
import ChromeDieScene from './components/ChromeDieScene';
import HalftoneStarsBackdrop from './components/HalftoneStarsBackdrop';
import PinkPreloader from './components/PinkPreloader';
import PspShowcaseSection from './components/PspShowcaseSection';
import { RecordIsland } from './components/record-island/RecordIsland';
import SkillsCurtainTransition from './components/SkillsCurtainTransition';
import StickyStarLogo from './components/StickyStarLogo';
import { TransferSkillCard, type SkillSubpage } from './components/transfer-card/TransferSkillCard';
import AsciiGlitchRipple from './components/ui/ascii-glitch-ripple';
import LineWipeText from './components/ui/line-wipe-text';
import VectorWordmark from './components/VectorWordmark';
import { musicPlayer } from './utils/musicPlayer';

type ActivePage = 'home' | SkillSubpage;

const SUBPAGE_COPY: Record<SkillSubpage, { tag: string; line: string }> = {
  'creative-art': {
    tag: '01 · CREATIVE & ART',
    line: 'Sketchbooks, anatomy studies, and late-night visual experiments — coming soon.',
  },
  'my-cat': {
    tag: '02 · MY CAT',
    line: 'Chief supervisor of every late-night coding and sketching session.',
  },
  'books-read': {
    tag: '03 · BOOKS I HAVE READ',
    line: 'A shelf of philosophy, fiction, and late-night rabbit holes — notes coming soon.',
  },
};

export default function App() {
  const [stageState, setStageState] = useState<'loading' | 'ready'>('loading');
  const [inverted, setInverted] = useState(false);
  const [musicOn, setMusicOn] = useState(false);

  const [activePage, setActivePage] = useState<ActivePage>('home');
  const [preloaderReplayKey, setPreloaderReplayKey] = useState(0);

  const [curtainTopic, setCurtainTopic] = useState<SkillSubpage | null>(null);
  const [curtainRunId, setCurtainRunId] = useState(0);

  const handleCurtainLift = useCallback(() => {
    setStageState('ready');
  }, []);

  const handleToggleInvert = useCallback(() => {
    setInverted((prev) => !prev);
  }, []);

  const handleToggleMusic = useCallback(() => {
    musicPlayer.toggle();
  }, []);

  const handleNavigateSubpage = useCallback((target: SkillSubpage) => {
    setCurtainTopic(target);
    setCurtainRunId((id) => id + 1);
  }, []);

  const handleSubpageCovered = useCallback((target: SkillSubpage) => {
    setActivePage(target);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  const handleLogoReturnHome = useCallback(() => {
    if (activePage !== 'home') {
      setStageState('loading');
      setActivePage('home');
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
      setPreloaderReplayKey((k) => k + 1);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [activePage]);

  useEffect(() => {
    const unsubscribe = musicPlayer.subscribe((snap) => {
      setMusicOn(snap.isPlaying);
    });
    return () => {
      unsubscribe();
      musicPlayer.dispose();
    };
  }, []);

  const borderSubtle = inverted ? 'border-black/15' : 'border-white/15';
  const mutedText = inverted ? 'text-black/60' : 'text-white/60';
  const bodyText = inverted ? 'text-black/80' : 'text-white/80';
  const bracketBorder = inverted ? 'rgba(9,9,11,0.35)' : 'rgba(255,255,255,0.35)';

  return (
    <main
      data-stage={stageState}
      data-theme={inverted ? 'inverted' : 'dark'}
      className={`relative min-h-screen w-full overflow-x-clip select-none transition-colors duration-300 ${
        inverted ? 'bg-[#f4f4f6] text-[#09090b]' : 'bg-black text-white'
      }`}
    >
      {/* 5-Column Pink Preloader & Multilingual Greeting Sequence (also replays when returning home via star logo) */}
      <PinkPreloader replayKey={preloaderReplayKey} onCurtainLift={handleCurtainLift} />

      {/* 5-Column Staggered Pink Curtain Transition for Skill Cards (covers star logo & Record Island) */}
      <SkillsCurtainTransition
        topic={curtainTopic}
        runId={curtainRunId}
        onCovered={handleSubpageCovered}
      />

      {/* Top-Center Notch Record Island Music Player (persistent across all pages) */}
      <RecordIsland inverted={inverted} />

      {/* Top-Right Star -> Rolls to Small Rotating Top-Left Logo on Scroll / Docked on Subpages */}
      <StickyStarLogo
        inverted={inverted}
        forceDocked={activePage !== 'home'}
        onLogoClick={handleLogoReturnHome}
      />

      {activePage === 'home' ? (
        <>
          {/* Centered 3D Liquid-Chrome Die (rolls off left edge on scroll) */}
          <ChromeDieScene inverted={inverted} />

          {/* =========================================================
              SECTION 1: HERO STAGE (100vh)
              ========================================================= */}
          <section className="relative h-screen w-full overflow-hidden">
            {/* Bottom-Left Rotating Halftone Star + Technical Reticles */}
            <HalftoneStarsBackdrop inverted={inverted} variant="hero" />

            {/* Animated WebGL Wordmark ("AFNAN") with Dotted Outline Reveal & 3 Tracking Handles */}
            <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
              <VectorWordmark
                text="AFNAN"
                background="transparent"
                textColor={inverted ? '#09090b' : '#ffffff'}
                shade={inverted ? '#52525b' : '#b4c0dc'}
                accent={inverted ? 'rgba(9, 9, 11, 0.82)' : 'rgba(255, 255, 255, 0.82)'}
                reach={320}
                speed={50}
                damping={60}
                handles={{ size: 109, labels: true, spread: 27 }}
                font={{
                  fontFamily: '"Plus Jakarta Sans", "Inter", system-ui, sans-serif',
                  fontWeight: 800,
                  fontSize: '275px',
                  lineHeight: '1em',
                  letterSpacing: '0.07em',
                  textAlign: 'center',
                }}
              />
            </div>

            {/* Editorial Framing Captions aligned to AFNAN Wordmark */}
            <div
              className="pointer-events-none absolute inset-0 z-20"
              aria-label="Portfolio captions"
            >
              <p
                style={{
                  position: 'absolute',
                  left: 'clamp(24px, 11.2vw, 172px)',
                  bottom: 'calc(50vh + clamp(114px, 11.4vw, 168px))',
                  margin: 0,
                  fontFamily: '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace',
                  fontSize: 'clamp(13px, 1.35vw, 20px)',
                  fontWeight: 400,
                  letterSpacing: '0.24em',
                  color: inverted ? 'rgba(9, 9, 11, 0.86)' : 'rgba(255, 255, 255, 0.86)',
                }}
              >
                HI, I AM
              </p>

              <p
                style={{
                  position: 'absolute',
                  right: 'clamp(24px, 7.8vw, 118px)',
                  top: 'calc(50vh + clamp(102px, 9.6vw, 140px))',
                  margin: 0,
                  fontFamily: '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace',
                  fontSize: 'clamp(13px, 1.38vw, 21px)',
                  fontWeight: 400,
                  letterSpacing: '0.1em',
                  color: inverted ? 'rgba(9, 9, 11, 0.9)' : 'rgba(255, 255, 255, 0.9)',
                }}
              >
                just the guy you know..
              </p>
            </div>
          </section>

          {/* =========================================================
              SECTION 2: ORIGIN ("THE GUY YOU KNOW FROM JUGRANWALA" LineWipeText + AsciiGlitchRipple)
              ========================================================= */}
          <section
            aria-label="Origin"
            className={`relative z-10 overflow-hidden border-t ${borderSubtle} px-6 py-20 sm:px-12 md:py-28`}
          >
            <HalftoneStarsBackdrop inverted={inverted} variant="section" />
            <div className="relative z-10 mx-auto max-w-5xl select-text">
              <article className={`relative border ${borderSubtle} p-7 sm:p-12`}>
                <span
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    top: -1,
                    left: -1,
                    width: 14,
                    height: 14,
                    borderTop: `1px solid ${bracketBorder}`,
                    borderLeft: `1px solid ${bracketBorder}`,
                  }}
                />
                <span
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    bottom: -1,
                    right: -1,
                    width: 14,
                    height: 14,
                    borderBottom: `1px solid ${bracketBorder}`,
                    borderRight: `1px solid ${bracketBorder}`,
                  }}
                />

                <p
                  className={`font-mono text-xs tracking-[0.2em] uppercase ${mutedText}`}
                  style={{ fontFamily: '"JetBrains Mono", ui-monospace, monospace' }}
                >
                  01 · Origin
                </p>

                <div className="mt-4">
                  <LineWipeText
                    as="h2"
                    text={'THE GUY YOU KNOW\nFROM JUGRANWALA'}
                    className="text-3xl font-medium uppercase tracking-tight sm:text-5xl md:text-6xl"
                  />
                </div>

                <div className={`mt-5 max-w-3xl text-base leading-relaxed sm:text-lg ${bodyText}`}>
                  <AsciiGlitchRipple as="p" dur={1000} className="block">
                    I did my intermediate at Punjab College, where I was honestly just an average student—surviving exams, doodling in the margins, and figuring things out as I went. Now I’m building random web projects and learning as much as I can along the way.
                  </AsciiGlitchRipple>
                </div>
              </article>
            </div>
          </section>

          {/* =========================================================
              SECTION 3: STICKY 3D PSP-1000 & "ABOUT ME" SHOWCASE
              ========================================================= */}
          <PspShowcaseSection inverted={inverted} />

          {/* =========================================================
              SECTION 4: WHAT I LOVE DOING & MY SKILLS (INTERACTIVE TRANSFER CARDS)
              ========================================================= */}
          <section
            aria-label="What I Love Doing and Skills"
            className={`relative z-10 overflow-hidden border-t ${borderSubtle} px-6 pb-32 pt-20 sm:px-12 md:pb-36 md:pt-28`}
          >
            <HalftoneStarsBackdrop inverted={inverted} variant="section" />
            <div className="relative z-10 mx-auto max-w-5xl select-text space-y-20 md:space-y-24">
              {/* 2. What I Love Doing */}
              <article className="grid grid-cols-1 gap-8 md:grid-cols-12 md:gap-12">
                <div className="md:col-span-5">
                  <p
                    className={`font-mono text-xs tracking-[0.2em] uppercase ${mutedText}`}
                    style={{ fontFamily: '"JetBrains Mono", ui-monospace, monospace' }}
                  >
                    02 · Off Screen
                  </p>
                  <h2 className="mt-3 text-2xl font-bold tracking-tight sm:text-4xl [text-wrap:balance]">
                    2. What I Love Doing
                  </h2>
                </div>

                <div className={`md:col-span-7 border-t ${borderSubtle} pt-6 md:border-t-0 md:pt-2`}>
                  <p className={`text-base leading-relaxed sm:text-lg ${bodyText}`}>
                    When I’m not staring at a screen, you’ll find me sketching in my notebook,
                    exploring museums and classic artworks, or yapping for hours about music taste,
                    random philosophy, and late-night theories. Also, befriending every stray cat I
                    pass is basically a full-time hobby.
                  </p>
                </div>
              </article>

              {/* 3. My Skills — Two Monochrome Interactive Transfer Cards */}
              <article className={`border-t ${borderSubtle} pt-16 md:pt-20`}>
                <div className="mb-10">
                  <p
                    className={`font-mono text-xs tracking-[0.2em] uppercase ${mutedText}`}
                    style={{ fontFamily: '"JetBrains Mono", ui-monospace, monospace' }}
                  >
                    03 · Capabilities
                  </p>
                  <h2 className="mt-3 text-2xl font-bold tracking-tight sm:text-4xl">
                    3. My Skills
                  </h2>
                </div>

                <div className="grid grid-cols-1 gap-10 md:grid-cols-2">
                  <TransferSkillCard variant="creative" onNavigate={handleNavigateSubpage} />
                  <TransferSkillCard variant="soft" onNavigate={handleNavigateSubpage} />
                </div>
              </article>
            </div>
          </section>
        </>
      ) : (
        /* =========================================================
           MINIMAL SKILL / OFF-SCREEN SUBPAGES (Creative & Art, My Cat, Books I Have Read)
           Click top-left rotating star logo to trigger Hello preloader & return to AFNAN landing page
           ========================================================= */
        <section
          aria-label={SUBPAGE_COPY[activePage].tag}
          className="relative flex min-h-screen w-full flex-col items-center justify-center overflow-hidden px-6 py-28 text-center"
        >
          <HalftoneStarsBackdrop inverted={inverted} variant="section" />
          <div className="relative z-10 mx-auto max-w-xl select-text">
            <p
              className={`font-mono text-xs uppercase tracking-[0.26em] ${mutedText}`}
              style={{ fontFamily: '"JetBrains Mono", ui-monospace, monospace' }}
            >
              {SUBPAGE_COPY[activePage].tag}
            </p>
            <p className={`mt-4 text-lg font-light tracking-tight sm:text-2xl ${bodyText}`}>
              {SUBPAGE_COPY[activePage].line}
            </p>
          </div>
        </section>
      )}

      {/* Minimal Bottom-Right Controls matching Reference Layout */}
      <div className="fixed bottom-6 right-7 z-30 flex flex-col items-end gap-2">
        <button
          type="button"
          onClick={handleToggleInvert}
          aria-pressed={inverted}
          className={`cursor-pointer bg-transparent px-1 py-0.5 text-[13px] font-normal tracking-[0.01em] transition-opacity hover:opacity-75 focus-visible:outline-2 focus-visible:outline-offset-4 ${
            inverted
              ? 'text-[#09090b] focus-visible:outline-[#09090b]'
              : 'text-white focus-visible:outline-white'
          }`}
        >
          invert
        </button>

        <button
          type="button"
          onClick={handleToggleMusic}
          aria-pressed={musicOn}
          className={`cursor-pointer bg-transparent px-1 py-0.5 text-[13px] font-normal tracking-[0.01em] underline underline-offset-4 transition-opacity hover:opacity-75 focus-visible:outline-2 focus-visible:outline-offset-4 ${
            inverted
              ? 'text-[#09090b] focus-visible:outline-[#09090b]'
              : 'text-white focus-visible:outline-white'
          } ${musicOn ? 'opacity-100 font-medium' : 'opacity-90'}`}
        >
          {musicOn ? 'music on' : 'music on/off'}
        </button>
      </div>
    </main>
  );
}
