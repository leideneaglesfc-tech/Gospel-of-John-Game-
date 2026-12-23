import { useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  Compass,
  HelpCircle,
  LogOut,
  Maximize2,
  Minimize2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { StoryScene } from './StoryScene';
import { BibleReader } from './BibleReader';
import { QuizGame } from './QuizGame';
import { SceneId } from './nkjvData';
import { audioManager } from './audioManager';

type AppMode = 'menu' | 'story' | 'reader' | 'quiz';

export default function App() {
  const [mode, setMode] = useState<AppMode>('menu');
  const [storySceneId, setStorySceneId] = useState<SceneId>('cana');
  const [readerTarget, setReaderTarget] = useState<{ book: string; chapter: number }>({
    book: 'John',
    chapter: 1,
  });
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [muted, setMuted] = useState(() => audioManager.isMuted());
  const [exitMessage, setExitMessage] = useState(false);

  // Unlock Web Audio API & Speech Synthesis safely on first user gesture
  useEffect(() => {
    const unlockOnce = () => {
      audioManager.unlock();
    };
    window.addEventListener('pointerdown', unlockOnce, { once: true });
    window.addEventListener('keydown', unlockOnce, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
    };
  }, []);

  // Track Fullscreen state & support F11 on desktop builds
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F11') {
        e.preventDefault();
        void toggleFullscreen();
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      window.removeEventListener('keydown', onKeyDown);
    };
  });

  const toggleFullscreen = useCallback(async () => {
    audioManager.unlock();
    audioManager.playClick();
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Fullscreen may be restricted inside some preview iframes
    }
  }, []);

  const toggleMute = () => {
    audioManager.unlock();
    const next = !muted;
    audioManager.setMuted(next);
    setMuted(next);
  };

  const openReaderAt = (book: string, chapter: number) => {
    setReaderTarget({ book, chapter });
    setMode('reader');
  };

  const handleExitGame = () => {
    audioManager.stopSpeech();
    audioManager.playClick();
    try {
      window.close();
    } catch {
      // ignore
    }
    // Show subtle in-app notice if the host browser refuses window.close()
    window.setTimeout(() => {
      setExitMessage(true);
    }, 200);
  };

  if (mode === 'story') {
    return (
      <StoryScene
        initialChapter={1}
        initialSceneId={storySceneId}
        onExitToMenu={() => setMode('menu')}
        onOpenReader={openReaderAt}
        onOpenQuiz={() => setMode('quiz')}
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
      />
    );
  }

  if (mode === 'reader') {
    return (
      <BibleReader
        initialBook={readerTarget.book}
        initialChapter={readerTarget.chapter}
        onExitToMenu={() => setMode('menu')}
      />
    );
  }

  if (mode === 'quiz') {
    return (
      <QuizGame
        onExitToMenu={() => setMode('menu')}
        onOpenReader={openReaderAt}
      />
    );
  }

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#1c150e] text-[#f5efe2]">
      {/* Live 3D Golden-Hour Preview Backdrop */}
      <div className="absolute inset-0">
        <StoryScene previewOnly initialSceneId="cana" />
      </div>

      {/* Measured contrast scrim ensuring AA legibility across all screen luminance */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#17110b]/92 via-[#17110b]/68 to-[#17110b]/30" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#17110b]/85 via-transparent to-[#17110b]/55" />

      {/* Top utility row */}
      <div className="safe-top safe-x relative z-10 flex items-center justify-between">
        <span className="font-display text-sm font-medium tracking-[0.18em] text-[#e6c37a]">
          Gospel of John
        </span>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-[#d4af5f]/35 bg-[#1c150e]/80 text-[#f5efe2] transition-colors hover:bg-[#2d2217]"
          >
            {muted ? <VolumeX className="h-4 w-4 text-[#d8a484]" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label="Toggle fullscreen"
            title="Fullscreen (F11)"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-[#d4af5f]/35 bg-[#1c150e]/80 text-[#f5efe2] transition-colors hover:bg-[#2d2217]"
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Main Hero Menu Content */}
      <div className="safe-x safe-bottom relative z-10 flex h-[calc(100%-76px)] flex-col justify-center">
        <div className="max-w-xl">
          <div className="text-xs font-medium tracking-wider text-[#e6c37a]">
            Interactive 3D Journey · Scripture Reader · Bible Quiz
          </div>

          <h1
            className="font-display mt-3 font-semibold leading-[1.08] text-[#fbf6ea]"
            style={{
              fontSize: 'clamp(2.25rem, 5vw, 4rem)',
              textWrap: 'balance',
            }}
          >
            The Gospel of John
          </h1>

          <p className="mt-4 max-w-md text-base leading-relaxed text-[#e5dac6] sm:text-lg">
            Experience all 21 chapters of the Gospel of John in voiced 3D—from the Jordan River and Cana through the cross, empty tomb, and Sea of Galilee—alongside the 66-book Bible Reader and Quiz.
          </p>

          {/* Primary Action + Secondary Mode Actions */}
          <div className="mt-8 flex flex-col gap-3 sm:max-w-sm">
            <button
              type="button"
              onClick={() => {
                audioManager.unlock();
                audioManager.playClick();
                setStorySceneId('cana');
                setMode('story');
              }}
              className="flex min-h-[52px] w-full items-center justify-center gap-2.5 rounded-lg bg-[#cfa246] px-6 text-base font-semibold text-[#1c150e] transition-colors hover:bg-[#e0b65e]"
            >
              <Compass className="h-5 w-5" />
              Begin Journey
            </button>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  audioManager.unlock();
                  audioManager.playClick();
                  setMode('reader');
                }}
                className="flex min-h-[48px] items-center justify-center gap-2 rounded-lg border border-[#d4af5f]/45 bg-[#1c150e]/85 px-4 text-sm font-semibold text-[#f5efe2] transition-colors hover:border-[#e6c37a] hover:bg-[#2c2116]"
              >
                <BookOpen className="h-4 w-4 text-[#e6c37a]" />
                Holy Bible (NKJV)
              </button>

              <button
                type="button"
                onClick={() => {
                  audioManager.unlock();
                  audioManager.playClick();
                  setMode('quiz');
                }}
                className="flex min-h-[48px] items-center justify-center gap-2 rounded-lg border border-[#d4af5f]/45 bg-[#1c150e]/85 px-4 text-sm font-semibold text-[#f5efe2] transition-colors hover:border-[#e6c37a] hover:bg-[#2c2116]"
              >
                <HelpCircle className="h-4 w-4 text-[#e6c37a]" />
                Bible Quiz
              </button>
            </div>

            <button
              type="button"
              onClick={handleExitGame}
              className="mt-1 flex min-h-[44px] w-fit items-center gap-2 rounded-md px-2 text-sm font-medium text-[#d4c4a8] transition-colors hover:text-[#f5efe2]"
            >
              <LogOut className="h-4 w-4" />
              Exit Game
            </button>
          </div>

          {exitMessage && (
            <div className="mt-4 max-w-sm rounded-lg border border-[#d4af5f]/40 bg-[#1c150e]/92 px-4 py-3 text-xs leading-relaxed text-[#e5dac6]">
              On desktop builds, this closes the application window. In a web browser tab, you can safely close this tab anytime.
              <button
                type="button"
                onClick={() => setExitMessage(false)}
                className="ml-2 font-semibold text-[#e6c37a] underline"
              >
                Dismiss
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Subtle Bottom Scene Shortcuts */}
      <div className="safe-bottom safe-x pointer-events-none fixed right-0 bottom-0 left-0 z-10 hidden items-center justify-between text-xs text-[#d6c6aa] sm:flex">
        <div className="pointer-events-auto flex items-center gap-4">
          <span>All 21 Chapters</span>
          <span aria-hidden="true">·</span>
          <span>John 1–21</span>
          <span aria-hidden="true">·</span>
          <span>Jordan to Galilee</span>
        </div>
        <div>WASD / Touch Joystick · Drag to Orbit · F11 Fullscreen</div>
      </div>
    </div>
  );
}
