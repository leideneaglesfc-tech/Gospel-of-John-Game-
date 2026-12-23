import { DialogueLine, SceneId } from './data/types';
import { EnvType, JOHN_21_SCENES, JourneySceneData } from './data/johnJourneyScenes';

export type ChapterSubSceneId =
  | 'ch1_word'
  | 'ch1_witness'
  | 'ch1_lamb'
  | 'ch1_disciples'
  | 'ch1_figtree'
  | `ch_${number}`;

export interface PlayableSceneData extends JourneySceneData {
  sceneKey: ChapterSubSceneId;
  sceneNumber: number;
  totalScenesInChapter: number;
  sceneShortTitle: string;
  interactActionLabel: string;
  isCosmicIntro?: boolean;
  hasDove?: boolean;
  hasFigTree?: boolean;
  hasPriests?: boolean;
  cameraPreset?: 'cosmic' | 'river' | 'close' | 'figtree';
}

export interface ChapterDefinition {
  chapter: number;
  title: string;
  location: string;
  summary: string;
  scenes: PlayableSceneData[];
}

/**
 * Chapter 1 — The Gospel of John (NKJV)
 * Five playable scenes strictly following John 1:1–51 at Bethabara beyond the Jordan & Galilee.
 */
const CHAPTER_1_SCENES: PlayableSceneData[] = [
  {
    id: 'cana',
    sceneKey: 'ch1_word',
    chapter: 1,
    sceneNumber: 1,
    totalScenesInChapter: 5,
    order: 1,
    envType: 'jordan',
    shortLabel: 'The Word',
    sceneShortTitle: 'The Word',
    title: 'In the Beginning Was the Word',
    location: 'Cosmos to Bethabara',
    reference: 'John 1:1-18',
    readerBook: 'John',
    readerChapter: 1,
    summary:
      'From the starry heavens where the eternal Word shone in the darkness, descend to the Jordan River where the Word became flesh and dwelt among us.',
    teachingPrompt:
      'Look up into the starry night above the Jordan and listen as John introduces the eternal Word.',
    interactActionLabel: 'Descend to Jordan',
    isCosmicIntro: true,
    cameraPreset: 'cosmic',
    lines: [
      {
        speaker: 'Narrator',
        reference: 'John 1:1-5',
        text: 'In the beginning was the Word, and the Word was with God, and the Word was God. He was in the beginning with God. All things were made through Him, and without Him nothing was made that was made. In Him was life, and the life was the light of men. And the light shines in the darkness, and the darkness did not comprehend it.',
        isJesusSpeaking: false,
      },
      {
        speaker: 'Narrator',
        reference: 'John 1:14',
        text: 'And the Word became flesh and dwelt among us, and we beheld His glory, the glory as of the only begotten of the Father, full of grace and truth.',
        isJesusSpeaking: false,
      },
      {
        speaker: 'Narrator',
        reference: 'John 1:17-18',
        text: 'For the law was given through Moses, but grace and truth came through Jesus Christ. No one has seen God at any time. The only begotten Son, who is in the bosom of the Father, He has declared Him.',
        isJesusSpeaking: false,
      },
    ] satisfies DialogueLine[],
    skyTop: 0x091124,
    skyHorizon: 0x2c4268,
    fogColor: 0x1b2b48,
    fogDensity: 0.015,
    sunColor: 0xd9c28c,
    sunIntensity: 1.15,
    sunPos: [14, 18, -16],
    hemiSky: 0x5c7eb5,
    hemiGround: 0x4b3f2e,
    hemiIntensity: 0.72,
    spawnPos: [-2.8, 0, 3.4],
    interactPoint: [0.2, 0, -2.0],
    interactLabel: 'Light in Darkness',
  },
  {
    id: 'cana',
    sceneKey: 'ch1_witness',
    chapter: 1,
    sceneNumber: 2,
    totalScenesInChapter: 5,
    order: 2,
    envType: 'jordan',
    shortLabel: 'The Voice',
    sceneShortTitle: 'Priests & Levites',
    title: 'A Voice in the Wilderness',
    location: 'Bethabara beyond the Jordan',
    reference: 'John 1:19-28',
    readerBook: 'John',
    readerChapter: 1,
    summary:
      'Priests and Levites sent from Jerusalem question John the Baptist beside the Jordan River about who he is and why he baptizes.',
    teachingPrompt:
      'Stand with John by the river as priests and Levites from Jerusalem question him.',
    interactActionLabel: 'Hear Testimony',
    hasPriests: true,
    cameraPreset: 'river',
    lines: [
      {
        speaker: 'Narrator',
        reference: 'John 1:19-21',
        text: 'Now this is the testimony of John, when the Jews sent priests and Levites from Jerusalem to ask him, Who are you? He confessed, and did not deny, but confessed, I am not the Christ.',
        isJesusSpeaking: false,
      },
      {
        speaker: 'Priest',
        reference: 'John 1:22',
        text: 'Who are you, that we may give an answer to those who sent us? What do you say about yourself?',
        isJesusSpeaking: false,
      } as unknown as DialogueLine,
      {
        speaker: 'Peter',
        reference: 'John 1:23',
        text: 'I am the voice of one crying in the wilderness: Make straight the way of the Lord, as the prophet Isaiah said.',
        isJesusSpeaking: false,
      },
      {
        speaker: 'Peter',
        reference: 'John 1:26-27',
        text: 'I baptize with water, but there stands One among you whom you do not know. It is He who, coming after me, is preferred before me, whose sandal strap I am not worthy to loose.',
        isJesusSpeaking: false,
      },
    ],
    skyTop: 0x3b6fa2,
    skyHorizon: 0xf1dbb4,
    fogColor: 0xe3cfa7,
    fogDensity: 0.013,
    sunColor: 0xffe6b5,
    sunIntensity: 2.3,
    sunPos: [16, 18, 12],
    hemiSky: 0x9ac6ed,
    hemiGround: 0x987d56,
    hemiIntensity: 0.92,
    spawnPos: [-3.4, 0, 3.6],
    interactPoint: [0.4, 0, -1.8],
    interactLabel: 'John at Jordan',
  },
  {
    id: 'cana',
    sceneKey: 'ch1_lamb',
    chapter: 1,
    sceneNumber: 3,
    totalScenesInChapter: 5,
    order: 3,
    envType: 'jordan',
    shortLabel: 'Lamb of God',
    sceneShortTitle: 'Dove Descends',
    title: 'Behold! The Lamb of God',
    location: 'Jordan River, Bethabara',
    reference: 'John 1:29-34',
    readerBook: 'John',
    readerChapter: 1,
    summary:
      'As Jesus walks toward the Jordan River, John declares Him the Lamb of God and testifies that the Spirit descended from heaven like a dove.',
    teachingPrompt:
      'Press Interact / Sign to watch the white dove descend in golden light above Jesus.',
    interactActionLabel: 'Dove Descends',
    hasDove: true,
    cameraPreset: 'river',
    lines: [
      {
        speaker: 'Narrator',
        reference: 'John 1:29',
        text: 'The next day John saw Jesus coming toward him, and cried out by the Jordan River.',
        isJesusSpeaking: false,
      },
      {
        speaker: 'Peter',
        reference: 'John 1:29-30',
        text: 'Behold! The Lamb of God who takes away the sin of the world! This is He of whom I said, After me comes a Man who is preferred before me, for He was before me.',
        isJesusSpeaking: false,
      },
      {
        speaker: 'Peter',
        reference: 'John 1:32-34',
        text: 'I saw the Spirit descending from heaven like a dove, and He remained upon Him. This is He who baptizes with the Holy Spirit. And I have seen and testified that this is the Son of God.',
        isJesusSpeaking: false,
      },
    ],
    skyTop: 0x2e649c,
    skyHorizon: 0xf7e1b6,
    fogColor: 0xe6cfa4,
    fogDensity: 0.012,
    sunColor: 0xffebc0,
    sunIntensity: 2.55,
    sunPos: [10, 24, 6],
    hemiSky: 0xaad0f2,
    hemiGround: 0x997d56,
    hemiIntensity: 0.96,
    spawnPos: [-2.2, 0, 2.8],
    interactPoint: [0.0, 0, -1.6],
    interactLabel: 'Descending Dove',
  },
  {
    id: 'cana',
    sceneKey: 'ch1_disciples',
    chapter: 1,
    sceneNumber: 4,
    totalScenesInChapter: 5,
    order: 4,
    envType: 'jordan',
    shortLabel: 'Come & See',
    sceneShortTitle: 'First Disciples',
    title: 'Come and See — Cephas',
    location: 'Path beside the Jordan',
    reference: 'John 1:35-42',
    readerBook: 'John',
    readerChapter: 1,
    summary:
      'Andrew and another disciple follow Jesus along the Jordan bank. Jesus turns to invite them, and renames Simon the son of Jonah to Cephas.',
    teachingPrompt:
      'Listen as Jesus invites the first disciples with “What do you seek?” and “Come and see.”',
    interactActionLabel: 'Greet Disciples',
    cameraPreset: 'close',
    lines: [
      {
        speaker: 'Narrator',
        reference: 'John 1:35-37',
        text: 'Again, the next day, John stood with two of his disciples. Looking at Jesus as He walked, he said, Behold the Lamb of God! The two disciples heard him speak, and they followed Jesus.',
        isJesusSpeaking: false,
      },
      {
        speaker: 'Jesus',
        reference: 'John 1:38',
        text: 'What do you seek?',
        isJesusSpeaking: true,
      },
      {
        speaker: 'Peter',
        reference: 'John 1:38',
        text: 'Rabbi, where are You staying?',
        isJesusSpeaking: false,
      },
      {
        speaker: 'Jesus',
        reference: 'John 1:39',
        text: 'Come and see.',
        isJesusSpeaking: true,
      },
      {
        speaker: 'Narrator',
        reference: 'John 1:41-42',
        text: 'Andrew first found his own brother Simon, and said to him, We have found the Messiah! And he brought him to Jesus.',
        isJesusSpeaking: false,
      },
      {
        speaker: 'Jesus',
        reference: 'John 1:42',
        text: 'You are Simon the son of Jonah. You shall be called Cephas.',
        isJesusSpeaking: true,
      },
    ],
    skyTop: 0x3f6ea0,
    skyHorizon: 0xf4cfa0,
    fogColor: 0xe6c8a0,
    fogDensity: 0.013,
    sunColor: 0xffdca1,
    sunIntensity: 2.35,
    sunPos: [-16, 15, 10],
    hemiSky: 0xa2c5e6,
    hemiGround: 0x9c7b52,
    hemiIntensity: 0.92,
    spawnPos: [-2.0, 0, 2.4],
    interactPoint: [0.5, 0, -0.8],
    interactLabel: 'Andrew & Simon',
  },
  {
    id: 'cana',
    sceneKey: 'ch1_figtree',
    chapter: 1,
    sceneNumber: 5,
    totalScenesInChapter: 5,
    order: 5,
    envType: 'jordan',
    shortLabel: 'Fig Tree',
    sceneShortTitle: 'Nathanael',
    title: 'Philip & Nathanael by the Fig Tree',
    location: 'On the Way to Galilee',
    reference: 'John 1:43-51',
    readerBook: 'John',
    readerChapter: 1,
    summary:
      'Heading into Galilee, Jesus calls Philip and amazes Nathanael beneath the leafy shade of a fig tree, promising heaven opened over the Son of Man.',
    teachingPrompt:
      'Walk to the shaded fig tree where Philip introduces Nathanael to Jesus.',
    interactActionLabel: 'Open Heavens',
    hasFigTree: true,
    cameraPreset: 'figtree',
    lines: [
      {
        speaker: 'Jesus',
        reference: 'John 1:43',
        text: 'Follow Me.',
        isJesusSpeaking: true,
      },
      {
        speaker: 'Narrator',
        reference: 'John 1:45-46',
        text: 'Philip found Nathanael and said, We have found Him of whom Moses and the prophets wrote—Jesus of Nazareth. Nathanael said, Can anything good come out of Nazareth? Philip said, Come and see.',
        isJesusSpeaking: false,
      },
      {
        speaker: 'Jesus',
        reference: 'John 1:47',
        text: 'Behold, an Israelite indeed, in whom is no deceit!',
        isJesusSpeaking: true,
      },
      {
        speaker: 'Peter',
        reference: 'John 1:48',
        text: 'How do You know me?',
        isJesusSpeaking: false,
      },
      {
        speaker: 'Jesus',
        reference: 'John 1:48',
        text: 'Before Philip called you, when you were under the fig tree, I saw you.',
        isJesusSpeaking: true,
      },
      {
        speaker: 'Peter',
        reference: 'John 1:49',
        text: 'Rabbi, You are the Son of God! You are the King of Israel!',
        isJesusSpeaking: false,
      },
      {
        speaker: 'Jesus',
        reference: 'John 1:50-51',
        text: 'Because I said to you, I saw you under the fig tree, do you believe? You will see greater things than these. Most assuredly, I say to you, hereafter you shall see heaven open, and the angels of God ascending and descending upon the Son of Man.',
        isJesusSpeaking: true,
      },
    ],
    skyTop: 0x3b6f9e,
    skyHorizon: 0xf4dca8,
    fogColor: 0xe3cfa3,
    fogDensity: 0.013,
    sunColor: 0xffe4aa,
    sunIntensity: 2.4,
    sunPos: [14, 17, 10],
    hemiSky: 0xa2c8eb,
    hemiGround: 0x7e8a55,
    hemiIntensity: 0.94,
    spawnPos: [-2.8, 0, 3.0],
    interactPoint: [0.0, 0, -1.6],
    interactLabel: 'Galilee Fig Tree',
  },
];

/**
 * Modular Chapter-by-Chapter registry:
 * Chapter 1 has 5 playable scenes; Chapters 2–21 wrap JOHN_21_SCENES seamlessly
 * so future chapters can be expanded into multi-scene arcs without rewriting the engine.
 */
export const CHAPTERS_DATA: ChapterDefinition[] = [
  {
    chapter: 1,
    title: 'The Eternal Word & Calling of First Disciples',
    location: 'Bethabara beyond the Jordan & Galilee',
    summary:
      'Follow the opening chapter of John (verses 1–51) across 5 interactive 3D scenes from the starry cosmos to the Jordan River and the fig tree of Galilee.',
    scenes: CHAPTER_1_SCENES,
  },
  ...JOHN_21_SCENES.filter((s) => s.chapter >= 2).map((s) => ({
    chapter: s.chapter,
    title: s.title,
    location: s.location,
    summary: s.summary,
    scenes: [
      {
        ...s,
        sceneKey: `ch_${s.chapter}` as ChapterSubSceneId,
        sceneNumber: 1,
        totalScenesInChapter: 1,
        sceneShortTitle: s.shortLabel,
        interactActionLabel: 'Witness Sign',
      } satisfies PlayableSceneData,
    ],
  })),
];

export function getChapterDefinition(chapter: number): ChapterDefinition {
  return CHAPTERS_DATA.find((c) => c.chapter === chapter) ?? CHAPTERS_DATA[0];
}

export function getPlayableScene(chapter: number, sceneNumber = 1): PlayableSceneData {
  const def = getChapterDefinition(chapter);
  return def.scenes.find((s) => s.sceneNumber === sceneNumber) ?? def.scenes[0];
}

export function getTotalChapters(): number {
  return CHAPTERS_DATA.length;
}

export type { EnvType, SceneId };
