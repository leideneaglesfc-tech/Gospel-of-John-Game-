import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Menu,
  Search,
  Sliders,
  Square,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import {
  BIBLE_BOOKS,
  BookmarkEntry,
  Testament,
  getChapter,
  getLoadedChapterNumbers,
  searchScripture,
} from './nkjvData';
import { audioManager, VoiceMode } from './audioManager';
import { VoicePickerModal } from './components/VoicePickerModal';

const BOOKMARKS_KEY = 'gospel_john_bookmarks_v1';

interface BibleReaderProps {
  initialBook?: string;
  initialChapter?: number;
  onExitToMenu: () => void;
}

export const BibleReader: React.FC<BibleReaderProps> = ({
  initialBook = 'John',
  initialChapter = 1,
  onExitToMenu,
}) => {
  const [selectedBook, setSelectedBook] = useState(initialBook);
  const [selectedChapter, setSelectedChapter] = useState(initialChapter);
  const [testamentFilter, setTestamentFilter] = useState<'ALL' | Testament | 'BOOKMARKS'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [readingVerse, setReadingVerse] = useState<number | null>(null);
  const [voiceLoading, setVoiceLoading] = useState(false);
  const [voiceMode, setVoiceMode] = useState<VoiceMode>(() => audioManager.getVoiceMode());
  const [voicePickerOpen, setVoicePickerOpen] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [highlightVerse, setHighlightVerse] = useState<number | null>(null);
  const [bookmarks, setBookmarks] = useState<BookmarkEntry[]>(() => {
    try {
      const raw = localStorage.getItem(BOOKMARKS_KEY);
      return raw ? (JSON.parse(raw) as BookmarkEntry[]) : [];
    } catch {
      return [];
    }
  });

  const readingAbortRef = useRef(false);
  const contentRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(bookmarks));
    } catch {
      // ignore quota errors
    }
  }, [bookmarks]);

  useEffect(() => {
    const unsub = audioManager.onSpeechDetail((status) => {
      setVoiceLoading(status.loading);
    });
    return () => {
      unsub();
      readingAbortRef.current = true;
      audioManager.stopSpeech();
    };
  }, []);

  const stopReading = () => {
    readingAbortRef.current = true;
    audioManager.stopSpeech();
    setReadingVerse(null);
    setVoiceLoading(false);
  };

  // Stop speech whenever changing chapter/book
  useEffect(() => {
    stopReading();
    if (contentRef.current) {
      contentRef.current.scrollTop = 0;
    }
  }, [selectedBook, selectedChapter]);

  const currentMeta = useMemo(
    () => BIBLE_BOOKS.find((b) => b.name === selectedBook) ?? BIBLE_BOOKS[42],
    [selectedBook]
  );
  const loadedChapters = useMemo(
    () => getLoadedChapterNumbers(selectedBook),
    [selectedBook]
  );
  const chapterData = useMemo(
    () => getChapter(selectedBook, selectedChapter),
    [selectedBook, selectedChapter]
  );

  const filteredBooks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return BIBLE_BOOKS.filter((b) => {
      if (testamentFilter === 'OT' && b.testament !== 'OT') return false;
      if (testamentFilter === 'NT' && b.testament !== 'NT') return false;
      if (!q) return true;
      return (
        b.name.toLowerCase().includes(q) ||
        b.category.toLowerCase().includes(q) ||
        b.summary.toLowerCase().includes(q)
      );
    });
  }, [testamentFilter, searchQuery]);

  const verseHits = useMemo(() => {
    if (searchQuery.trim().length < 2) return [];
    return searchScripture(searchQuery, 28);
  }, [searchQuery]);

  const bookmarkedIds = useMemo(
    () => new Set(bookmarks.map((b) => b.id)),
    [bookmarks]
  );

  const toggleBookmark = (book: string, chapter: number, verse: number, text: string) => {
    audioManager.playClick();
    const id = `${book}-${chapter}-${verse}`;
    setBookmarks((prev) => {
      if (prev.some((b) => b.id === id)) {
        return prev.filter((b) => b.id !== id);
      }
      return [{ id, book, chapter, verse, text, createdAt: Date.now() }, ...prev];
    });
  };

  const jumpTo = (book: string, chapter: number, verse?: number) => {
    audioManager.playClick();
    const nums = getLoadedChapterNumbers(book);
    setSelectedBook(book);
    setSelectedChapter(nums.includes(chapter) ? chapter : nums[0] ?? 1);
    setSidebarOpen(false);
    if (verse) {
      setHighlightVerse(verse);
      window.setTimeout(() => {
        const el = document.getElementById(`verse-${verse}`);
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 120);
      window.setTimeout(() => setHighlightVerse(null), 3200);
    }
  };

  const handleReadAloud = () => {
    audioManager.unlock();
    setVoiceError(null);
    if (readingVerse !== null || voiceLoading) {
      stopReading();
      return;
    }
    if (!chapterData) return;

    readingAbortRef.current = false;
    const verses = chapterData.verses;

    // Assign natural human narrator voice by default, and Jesus' voice when verse is direct speech of Jesus in John
    const pickSpeaker = (book: string, text: string): { speaker: 'Narrator' | 'Jesus' | 'Mary' | 'Woman' | 'Martha'; gender: 'male' | 'female' } => {
      const trimmed = text.trim();
      if (book === 'John') {
        if (/^(Mary|Martha)\s+(said|replied|answered|told|cried)/i.test(trimmed)) {
          return { speaker: trimmed.startsWith('Martha') ? 'Martha' : 'Mary', gender: 'female' };
        }
        if (/^The\s+woman\s+(said|replied|answered)/i.test(trimmed)) {
          return { speaker: 'Woman', gender: 'female' };
        }
        if (/^"/.test(trimmed) || /Jesus\s+(said|answered|replied|declared|cried)/i.test(trimmed)) {
          return { speaker: 'Jesus', gender: 'male' };
        }
      }
      return { speaker: 'Narrator', gender: 'male' };
    };

    const readIdx = (idx: number) => {
      if (readingAbortRef.current || idx >= verses.length) {
        if (!readingAbortRef.current) setReadingVerse(null);
        return;
      }
      const v = verses[idx];
      const cast = pickSpeaker(chapterData.book, v.text);
      setReadingVerse(v.verse);
      const el = document.getElementById(`verse-${v.verse}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

      // Prefetch next verse while current verse plays for smooth chapter reading
      const nextV = verses[idx + 1];
      if (nextV) {
        const nextCast = pickSpeaker(chapterData.book, nextV.text);
        audioManager.prefetch(nextV.text, nextCast);
      }

      audioManager.speak(v.text, {
        speaker: cast.speaker,
        gender: cast.gender,
        isJesus: cast.speaker === 'Jesus',
        onEnd: () => {
          if (!readingAbortRef.current) {
            window.setTimeout(() => readIdx(idx + 1), 160);
          }
        },
        onError: (msg) => {
          if (!readingAbortRef.current) {
            setVoiceError(msg);
            setReadingVerse(null);
          }
        },
        onNotice: (msg) => {
          setVoiceError(msg);
        },
      });
    };

    const heading = `${chapterData.book}, Chapter ${chapterData.chapter}. ${chapterData.title ?? ''}`;
    if (verses[0]) {
      const firstCast = pickSpeaker(chapterData.book, verses[0].text);
      audioManager.prefetch(verses[0].text, firstCast);
    }

    setReadingVerse(0);
    audioManager.speak(heading, {
      speaker: 'Narrator',
      gender: 'male',
      isJesus: false,
      onEnd: () => {
        if (!readingAbortRef.current) readIdx(0);
      },
      onError: (msg) => {
        if (!readingAbortRef.current) {
          setVoiceError(msg);
          setReadingVerse(null);
        }
      },
      onNotice: (msg) => {
        setVoiceError(msg);
      },
    });
  };

  const currentLoadedIdx = loadedChapters.indexOf(selectedChapter);
  const canPrev = currentLoadedIdx > 0;
  const canNext = currentLoadedIdx >= 0 && currentLoadedIdx < loadedChapters.length - 1;

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#f5efe2] text-[#241b12]">
      {/* Clean Top Bar (3 zones) */}
      <header className="safe-top flex shrink-0 items-center justify-between gap-4 border-b border-[#d8c8aa] bg-[#ebe1cc] px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => {
              audioManager.playClick();
              stopReading();
              onExitToMenu();
            }}
            className="flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-[#c9b48d] bg-[#f5efe2] px-3 text-sm font-medium text-[#241b12] transition-colors hover:bg-[#e5d6ba]"
          >
            <ArrowLeft className="h-4 w-4 text-[#6e4b12]" />
            <span>Menu</span>
          </button>
          <button
            type="button"
            onClick={() => setSidebarOpen((o) => !o)}
            className="flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-md border border-[#c9b48d] bg-[#f5efe2] text-[#241b12] lg:hidden"
            aria-label="Toggle 66-book index"
          >
            <Menu className="h-4 w-4" />
          </button>
          <span className="font-display truncate text-base font-semibold tracking-wide text-[#241b12] sm:text-lg">
            Scripture Reader
          </span>
        </div>

        <div className="hidden text-xs text-[#5d5041] sm:block whitespace-nowrap shrink-0">
          66 Books · 39 Old Testament · 27 New Testament
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => {
              audioManager.unlock();
              audioManager.playClick();
              setVoicePickerOpen(true);
            }}
            className="flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-md border border-[#c9b48d] bg-[#f5efe2] px-3 text-xs font-semibold text-[#6e4b12] transition-colors hover:bg-[#e5d6ba]"
            title="Choose male/female voices for Jesus, Narrator, and Women"
          >
            <Sliders className="h-3.5 w-3.5" />
            <span>Voices</span>
          </button>
          {chapterData && (
            <button
              type="button"
              onClick={handleReadAloud}
              className={`flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-md px-3.5 text-sm font-semibold transition-colors ${
                readingVerse !== null || voiceLoading
                  ? 'bg-[#8f3829] text-[#f5efe2] hover:bg-[#a64433]'
                  : 'bg-[#9a6c1f] text-[#f5efe2] hover:bg-[#825918]'
              }`}
            >
              {voiceLoading && readingVerse !== null ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Stop Voice
                </>
              ) : readingVerse !== null ? (
                <>
                  <Square className="h-3.5 w-3.5 fill-current" />
                  Stop Voice
                </>
              ) : (
                <>
                  <Volume2 className="h-4 w-4" />
                  Read Aloud
                </>
              )}
            </button>
          )}
        </div>
      </header>

      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {/* Mobile Backdrop */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 z-20 bg-[#1c150e]/50 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* Left 66-Book Index & Search Sidebar */}
        <aside
          className={`fixed inset-y-0 left-0 z-30 flex w-[min(320px,88vw)] flex-col border-r border-[#d8c8aa] bg-[#efe6d4] transition-transform duration-200 lg:static lg:z-0 lg:w-80 lg:translate-x-0 ${
            sidebarOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="flex items-center justify-between border-b border-[#d8c8aa] px-4 py-3 lg:hidden">
            <span className="font-display text-sm font-semibold">Bible Index</span>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-md hover:bg-[#e1d4ba]"
              aria-label="Close index"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Search Bar */}
          <div className="border-b border-[#d8c8aa] p-3">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#6f604e]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search books or verses..."
                className="min-h-[40px] w-full rounded-md border border-[#cbb794] bg-[#f8f3e8] py-2 pr-8 pl-9 text-sm text-[#241b12] placeholder-[#7d6e5a] focus:border-[#9a6c1f] focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute top-1/2 right-2 -translate-y-1/2 p-1 text-[#6f604e] hover:text-[#241b12]"
                  aria-label="Clear search"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Filter Tabs */}
            <div className="mt-2.5 grid grid-cols-4 gap-1 rounded-md bg-[#e3d6bc] p-1">
              {(
                [
                  { id: 'ALL', label: 'All' },
                  { id: 'OT', label: 'OT (39)' },
                  { id: 'NT', label: 'NT (27)' },
                  { id: 'BOOKMARKS', label: `Saved` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    audioManager.playClick();
                    setTestamentFilter(tab.id);
                  }}
                  className={`min-h-[34px] whitespace-nowrap rounded px-1 text-[11px] font-semibold transition-colors ${
                    testamentFilter === tab.id
                      ? 'bg-[#f8f3e8] text-[#241b12] shadow-sm'
                      : 'text-[#5d5041] hover:text-[#241b12]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Scrollable List: Bookmarks, Verse Search Hits, or 66 Books */}
          <div className="parchment-scroll min-h-0 flex-1 overflow-y-auto p-2">
            {testamentFilter === 'BOOKMARKS' ? (
              bookmarks.length === 0 ? (
                <div className="px-4 py-10 text-center text-sm text-[#6f604e]">
                  No saved bookmarks yet. Tap the bookmark icon beside any verse while reading.
                </div>
              ) : (
                <div className="space-y-1.5">
                  {bookmarks.map((bm) => (
                    <div
                      key={bm.id}
                      className="group rounded-md border border-[#d8c8aa] bg-[#f8f3e8] p-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => jumpTo(bm.book, bm.chapter, bm.verse)}
                          className="text-left text-xs font-semibold text-[#6e4b12] hover:underline tabular-nums"
                        >
                          {bm.book} {bm.chapter}:{bm.verse}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setBookmarks((prev) => prev.filter((item) => item.id !== bm.id))
                          }
                          className="p-1 text-[#7d6e5a] hover:text-[#8f3829]"
                          aria-label="Remove bookmark"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#463a2d]">
                        {bm.text}
                      </p>
                    </div>
                  ))}
                </div>
              )
            ) : (
              <>
                {verseHits.length > 0 && (
                  <div className="mb-3 border-b border-[#d8c8aa] pb-2">
                    <div className="px-2 py-1 text-[11px] font-semibold text-[#6e4b12]">
                      Matching Verses ({verseHits.length})
                    </div>
                    <div className="space-y-1">
                      {verseHits.map((hit) => (
                        <button
                          key={`${hit.book}-${hit.chapter}-${hit.verse}`}
                          type="button"
                          onClick={() => jumpTo(hit.book, hit.chapter, hit.verse)}
                          className="w-full rounded-md px-2 py-2 text-left transition-colors hover:bg-[#e5d8be]"
                        >
                          <div className="text-xs font-semibold text-[#6e4b12] tabular-nums">
                            {hit.book} {hit.chapter}:{hit.verse}
                          </div>
                          <div className="line-clamp-2 text-xs text-[#463a2d]">{hit.text}</div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-0.5">
                  {filteredBooks.map((book) => {
                    const loaded = getLoadedChapterNumbers(book.name);
                    const active = book.name === selectedBook;
                    return (
                      <button
                        key={book.id}
                        type="button"
                        onClick={() => jumpTo(book.name, loaded[0] ?? 1)}
                        className={`flex min-h-[42px] w-full items-center justify-between gap-2 rounded-md px-3 py-2 text-left text-sm transition-colors ${
                          active
                            ? 'bg-[#241b12] font-semibold text-[#f5efe2]'
                            : 'text-[#241b12] hover:bg-[#e5d8be]'
                        }`}
                      >
                        <span className="truncate">{book.name}</span>
                        <span
                          className={`shrink-0 text-[11px] tabular-nums ${
                            active
                              ? 'text-[#e6c37a]'
                              : loaded.length > 0
                                ? 'font-semibold text-[#6e4b12]'
                                : 'text-[#7d6e5a]'
                          }`}
                        >
                          {loaded.length > 0
                            ? `${loaded.length}/${book.chapters}`
                            : `${book.chapters} ch`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </aside>

        {/* Main Scripture Reading Column */}
        <main
          ref={contentRef}
          className="parchment-scroll min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-8 sm:py-8"
        >
          <div className="mx-auto max-w-[70ch]">
            {/* Book header & chapter selector */}
            <div className="border-b border-[#d8c8aa] pb-5">
              <div className="text-xs font-medium text-[#6e4b12]">
                {currentMeta.testament === 'OT' ? 'Old Testament' : 'New Testament'} · {currentMeta.category} · {currentMeta.author}
              </div>
              <h1 className="font-display mt-1 text-2xl font-semibold text-[#241b12] sm:text-4xl">
                {currentMeta.name}
                {chapterData ? ` ${chapterData.chapter}` : ''}
              </h1>
              {chapterData?.title && (
                <p className="mt-1.5 text-base italic text-[#5d5041]">{chapterData.title}</p>
              )}

              {/* Chapter quick-jump buttons */}
              {loadedChapters.length > 0 && (
                <div className="mt-4 flex flex-wrap items-center gap-1.5">
                  {loadedChapters.map((chNum) => (
                    <button
                      key={chNum}
                      type="button"
                      onClick={() => jumpTo(selectedBook, chNum)}
                      className={`min-h-[36px] min-w-[36px] rounded-md border px-2 text-xs font-semibold tabular-nums transition-colors ${
                        selectedChapter === chNum
                          ? 'border-[#9a6c1f] bg-[#9a6c1f] text-[#f5efe2]'
                          : 'border-[#cbb794] bg-[#f8f3e8] text-[#3a2f22] hover:bg-[#e5d8be]'
                      }`}
                    >
                      {chNum}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {chapterData ? (
              <>
                {voiceError && (
                  <div className="mt-4 flex items-center justify-between gap-3 rounded-md border border-[#c9745b]/60 bg-[#f7e7e2] px-4 py-2.5 text-xs text-[#69271b]">
                    <span>{voiceError}</span>
                    <button
                      type="button"
                      onClick={() => setVoiceError(null)}
                      className="shrink-0 font-semibold underline"
                    >
                      Dismiss
                    </button>
                  </div>
                )}

                {/* Chapter edition note */}
                <p className="mt-4 text-xs text-[#6f604e]">
                  {selectedBook === 'John' && selectedChapter <= 10
                    ? 'Scripture text · Gospel of John full chapter'
                    : 'Open-license faithful verse-by-verse rendering · modular data schema supports importing additional translations'}
                </p>

                {/* Verses */}
                <div className="mt-6 space-y-3.5 text-[16px] leading-[1.78] sm:text-[17.5px]">
                  {chapterData.verses.map((v) => {
                    const bmId = `${selectedBook}-${selectedChapter}-${v.verse}`;
                    const isBookmarked = bookmarkedIds.has(bmId);
                    const isReading = readingVerse === v.verse;
                    const isHighlighted = highlightVerse === v.verse;
                    return (
                      <div
                        key={v.verse}
                        id={`verse-${v.verse}`}
                        className={`group flex items-start gap-2 rounded-md px-2.5 py-1.5 transition-colors ${
                          isReading
                            ? 'bg-[#e6c37a]/35'
                            : isHighlighted
                              ? 'bg-[#e6c37a]/25'
                              : 'hover:bg-[#ebe1cc]/60'
                        }`}
                      >
                        <span className="mt-1 w-6 shrink-0 text-right text-xs font-semibold text-[#6e4b12] tabular-nums">
                          {v.verse}
                        </span>
                        <p className="flex-1 text-[#241b12]">{v.text}</p>
                        <button
                          type="button"
                          onClick={() =>
                            toggleBookmark(selectedBook, selectedChapter, v.verse, v.text)
                          }
                          aria-label={
                            isBookmarked
                              ? `Remove bookmark for ${selectedBook} ${selectedChapter}:${v.verse}`
                              : `Bookmark ${selectedBook} ${selectedChapter}:${v.verse}`
                          }
                          className={`mt-0.5 flex min-h-[32px] min-w-[32px] shrink-0 items-center justify-center rounded transition-colors ${
                            isBookmarked
                              ? 'text-[#9a6c1f]'
                              : 'text-[#9c8d77] opacity-70 hover:text-[#6e4b12] sm:opacity-0 sm:group-hover:opacity-100'
                          }`}
                        >
                          <Bookmark className={`h-4 w-4 ${isBookmarked ? 'fill-current' : ''}`} />
                        </button>
                      </div>
                    );
                  })}
                </div>

                {/* Prev / Next Chapter Nav */}
                <div className="safe-bottom mt-10 flex items-center justify-between border-t border-[#d8c8aa] pt-5">
                  <button
                    type="button"
                    disabled={!canPrev}
                    onClick={() => canPrev && jumpTo(selectedBook, loadedChapters[currentLoadedIdx - 1])}
                    className="flex min-h-[44px] items-center gap-1.5 rounded-md border border-[#cbb794] bg-[#f8f3e8] px-4 text-sm font-medium text-[#241b12] transition-colors hover:bg-[#e5d8be] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    Previous
                  </button>
                  <span className="text-xs text-[#6f604e] tabular-nums">
                    {selectedBook} {selectedChapter}
                  </span>
                  <button
                    type="button"
                    disabled={!canNext}
                    onClick={() => canNext && jumpTo(selectedBook, loadedChapters[currentLoadedIdx + 1])}
                    className="flex min-h-[44px] items-center gap-1.5 rounded-md border border-[#cbb794] bg-[#f8f3e8] px-4 text-sm font-medium text-[#241b12] transition-colors hover:bg-[#e5d8be] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Next
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </>
            ) : (
              /* Study Overview card for books without full bundled chapters yet */
              <div className="mt-8 rounded-lg border border-[#d8c8aa] bg-[#f8f3e8] p-6 sm:p-8">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#6e4b12]">
                  <BookOpen className="h-4 w-4" />
                  Book Study Summary
                </div>
                <p className="mt-3 text-base leading-relaxed text-[#241b12]">
                  {currentMeta.summary}
                </p>
                <div className="mt-5 grid gap-3 border-t border-[#e2d4b8] pt-4 text-sm sm:grid-cols-3">
                  <div>
                    <div className="text-xs text-[#6f604e]">Chapters</div>
                    <div className="mt-0.5 font-semibold text-[#241b12] tabular-nums">
                      {currentMeta.chapters}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-[#6f604e]">Author</div>
                    <div className="mt-0.5 font-semibold text-[#241b12]">{currentMeta.author}</div>
                  </div>
                  <div>
                    <div className="text-xs text-[#6f604e]">Key Reference</div>
                    <div className="mt-0.5 font-semibold text-[#6e4b12]">{currentMeta.keyVerse}</div>
                  </div>
                </div>
                <p className="mt-5 text-xs leading-relaxed text-[#6f604e]">
                  Full bundled chapters in this edition include all 21 chapters of the Gospel of John, plus Genesis 1–3, Exodus 20, Psalm 23, Psalm 91, Proverbs 3, Isaiah 53, Matthew 5–7, Luke 2, Acts 2, Romans 8, 1 Corinthians 13, and Revelation 21–22. Additional books can be added cleanly in the Scripture library data modules.
                </p>
                <div className="mt-5 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => jumpTo('John', 1)}
                    className="min-h-[44px] rounded-md bg-[#9a6c1f] px-4 text-sm font-semibold text-[#f5efe2] transition-colors hover:bg-[#825918]"
                  >
                    Read Gospel of John
                  </button>
                  <button
                    type="button"
                    onClick={() => jumpTo('Psalms', 23)}
                    className="min-h-[44px] rounded-md border border-[#cbb794] bg-[#efe6d4] px-4 text-sm font-semibold text-[#241b12] transition-colors hover:bg-[#e5d8be]"
                  >
                    Read Psalm 23
                  </button>
                </div>
              </div>
            )}
          </div>
        </main>
      </div>
      <VoicePickerModal
        open={voicePickerOpen}
        onClose={() => setVoicePickerOpen(false)}
        onVoiceModeChange={(m) => {
          setVoiceMode(m);
          void voiceMode;
        }}
      />
    </div>
  );
};
