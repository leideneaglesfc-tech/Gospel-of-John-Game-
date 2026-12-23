export type Testament = 'OT' | 'NT';

export interface BibleVerse {
  verse: number;
  text: string;
}

export interface BibleChapter {
  book: string;
  chapter: number;
  title?: string;
  verses: BibleVerse[];
}

export interface BibleBookMeta {
  id: string;
  name: string;
  testament: Testament;
  category: string;
  chapters: number;
  author: string;
  summary: string;
  keyVerse: string;
}

export type SceneId = 'cana' | 'well' | 'bethany' | 'galilee';

export interface DialogueLine {
  speaker: 'Jesus' | 'Narrator' | 'Mary' | 'Woman' | 'Martha' | 'Peter' | 'Priest';
  reference: string;
  text: string;
  isJesusSpeaking: boolean;
}

export interface StorySceneData {
  id: SceneId;
  order: number;
  title: string;
  location: string;
  reference: string;
  readerBook: string;
  readerChapter: number;
  summary: string;
  teachingPrompt: string;
  lines: DialogueLine[];
  skyTop: number;
  skyHorizon: number;
  fogColor: number;
  fogDensity: number;
  sunColor: number;
  sunIntensity: number;
  sunPos: [number, number, number];
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  spawnPos: [number, number, number];
  interactPoint: [number, number, number];
  interactLabel: string;
}

export type QuizCategory = 'john1' | 'john' | 'bible';

export interface QuizQuestion {
  id: string;
  category: QuizCategory;
  question: string;
  options: string[];
  correctIndex: number;
  reference: string;
  scriptureQuote: string;
  explanation: string;
}

export interface BookmarkEntry {
  id: string;
  book: string;
  chapter: number;
  verse: number;
  text: string;
  createdAt: number;
}

export type ChapterMap = Record<string, Record<number, BibleChapter>>;
