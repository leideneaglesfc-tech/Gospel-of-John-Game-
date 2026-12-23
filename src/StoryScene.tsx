import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  HelpCircle,
  Home,
  Loader2,
  Maximize2,
  Minimize2,
  Music,
  Play,
  RotateCcw,
  ScrollText,
  Sliders,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  CHAPTERS_DATA,
  PlayableSceneData,
  getChapterDefinition,
  getPlayableScene,
} from './chaptersData';
import { SceneId, getChapter } from './nkjvData';
import { audioManager, inferSpeakerGender, VoiceMode } from './audioManager';
import { SceneRig, buildStoryScene } from './three/sceneEnvironments';
import { updateCharacterAnimation } from './CharacterBuilder';
import { VoicePickerModal } from './components/VoicePickerModal';

interface StorySceneProps {
  previewOnly?: boolean;
  initialChapter?: number;
  initialSceneId?: SceneId;
  onExitToMenu?: () => void;
  onOpenReader?: (book: string, chapter: number) => void;
  onOpenQuiz?: () => void;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
}

const SCENE_ID_TO_CHAPTER: Record<SceneId, number> = {
  cana: 2,
  well: 4,
  bethany: 11,
  galilee: 21,
};

function getZMinForScene(meta: PlayableSceneData): number {
  if (meta.hasFigTree) return -1.8;
  if (meta.envType === 'galilee') return -2.8;
  if (meta.envType === 'jordan') return -1.8;
  if (meta.envType === 'bethesda') return -0.6;
  if (meta.envType === 'siloam') return 0.9;
  if (meta.envType === 'bethany' || meta.envType === 'empty_tomb') return -2.1;
  if (meta.envType === 'golgotha') return -2.0;
  return -2.4;
}

function pickVerseSpeaker(text: string): {
  speaker: 'Narrator' | 'Jesus' | 'Mary' | 'Woman' | 'Martha';
  gender: 'male' | 'female';
} {
  const trimmed = text.trim();
  if (/^(Mary|Martha)\s+(said|replied|answered|told|cried)/i.test(trimmed)) {
    return { speaker: trimmed.startsWith('Martha') ? 'Martha' : 'Mary', gender: 'female' };
  }
  if (/^The\s+woman\s+(said|replied|answered)/i.test(trimmed)) {
    return { speaker: 'Woman', gender: 'female' };
  }
  if (/^"/.test(trimmed) || /Jesus\s+(said|answered|replied|declared|cried)/i.test(trimmed)) {
    return { speaker: 'Jesus', gender: 'male' };
  }
  return { speaker: 'Narrator', gender: 'male' };
}

const _moveVec = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _desiredCamPos = new THREE.Vector3();
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _rayHit = new THREE.Vector3();

export const StoryScene: React.FC<StorySceneProps> = ({
  previewOnly = false,
  initialChapter,
  initialSceneId,
  onExitToMenu,
  onOpenReader,
  onOpenQuiz,
  isFullscreen = false,
  onToggleFullscreen,
}) => {
  const startChapter =
    initialChapter ?? (initialSceneId ? SCENE_ID_TO_CHAPTER[initialSceneId] : previewOnly ? 2 : 1);

  const mountRef = useRef<HTMLDivElement | null>(null);
  const [chapter, setChapter] = useState<number>(startChapter);
  const [sceneNumber, setSceneNumber] = useState<number>(1);
  const [dockOpen, setDockOpen] = useState(true);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [scrollOpen, setScrollOpen] = useState(false);
  const [journeyComplete, setJourneyComplete] = useState(false);

  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [activeLineIdx, setActiveLineIdx] = useState<number | null>(null);
  const [readingFullVerse, setReadingFullVerse] = useState<number | null>(null);
  const [miracleActive, setMiracleActive] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isVoiceLoading, setIsVoiceLoading] = useState(false);
  const [voiceMode, setVoiceMode] = useState<VoiceMode>(() => audioManager.getVoiceMode());
  const [voicePickerOpen, setVoicePickerOpen] = useState(false);
  const [activeVoiceName, setActiveVoiceName] = useState<string | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [isMuted, setIsMuted] = useState(() => audioManager.isMuted());
  const [ambientOn, setAmbientOn] = useState(() => audioManager.isAmbientPlaying());
  const [webglError, setWebglError] = useState(false);

  // Touch virtual joystick state
  const joyBaseRef = useRef<HTMLDivElement | null>(null);
  const [joyKnob, setJoyKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const joyVecRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const joyPointerId = useRef<number | null>(null);

  const chapterRef = useRef<number>(chapter);
  const sceneNumberRef = useRef<number>(sceneNumber);
  const previewRef = useRef(previewOnly);
  const miracleTargetRef = useRef(0);
  const miracleProgressRef = useRef(0);
  const jesusSpeakingRef = useRef(false);
  const keysRef = useRef<Record<string, boolean>>({});
  const walkTargetRef = useRef<THREE.Vector3 | null>(null);
  const orbitYawRef = useRef(0.42);
  const orbitPitchRef = useRef(0.32);
  const orbitDistRef = useRef(9.2);
  const draggingRef = useRef(false);
  const lastPtrRef = useRef<{ x: number; y: number; downX: number; downY: number }>({
    x: 0,
    y: 0,
    downX: 0,
    downY: 0,
  });
  const footstepTimerRef = useRef(0);
  const activeLineRef = useRef<number | null>(null);
  const narrationAbortRef = useRef(false);
  const rebuildSceneRef = useRef<((ch: number, sNum: number) => void) | null>(null);
  const scrollBodyRef = useRef<HTMLDivElement | null>(null);

  const chapterDef = useMemo(() => getChapterDefinition(chapter), [chapter]);
  const currentScene: PlayableSceneData = useMemo(
    () => getPlayableScene(chapter, sceneNumber),
    [chapter, sceneNumber]
  );

  const fullChapterData = useMemo(() => getChapter('John', chapter), [chapter]);

  useEffect(() => {
    previewRef.current = previewOnly;
  }, [previewOnly]);

  useEffect(() => {
    const unsub = audioManager.onSpeechDetail((status) => {
      setIsSpeaking(status.speaking);
      setIsVoiceLoading(status.loading);
      setActiveVoiceName(status.activeVoiceName);
      jesusSpeakingRef.current = status.speaking && status.isJesus;
    });
    return unsub;
  }, []);

  useEffect(() => {
    return () => {
      narrationAbortRef.current = true;
      audioManager.stopSpeech();
    };
  }, []);

  // When chapter or sub-scene changes, rebuild 3D world and apply camera preset
  useEffect(() => {
    chapterRef.current = chapter;
    sceneNumberRef.current = sceneNumber;
    narrationAbortRef.current = true;
    audioManager.stopSpeech();
    setActiveLineIdx(null);
    activeLineRef.current = null;
    setReadingFullVerse(null);
    setMiracleActive(false);
    setJourneyComplete(false);
    miracleTargetRef.current = 0;
    miracleProgressRef.current = 0;
    walkTargetRef.current = null;

    const meta = getPlayableScene(chapter, sceneNumber);
    if (meta.cameraPreset === 'cosmic') {
      orbitYawRef.current = 0.08;
      orbitPitchRef.current = 0.14;
      orbitDistRef.current = 12.2;
    } else if (meta.cameraPreset === 'close') {
      orbitYawRef.current = 0.36;
      orbitPitchRef.current = 0.24;
      orbitDistRef.current = 7.4;
    } else if (meta.cameraPreset === 'figtree') {
      orbitYawRef.current = 0.28;
      orbitPitchRef.current = 0.26;
      orbitDistRef.current = 9.0;
    } else {
      orbitYawRef.current =
        meta.envType === 'bethany' || meta.envType === 'empty_tomb' || meta.envType === 'golgotha'
          ? 0.16
          : 0.42;
      orbitPitchRef.current = 0.3;
      orbitDistRef.current =
        meta.envType === 'galilee' || meta.envType === 'jordan' || meta.envType === 'temple'
          ? 10.0
          : 9.2;
    }

    if (scrollBodyRef.current) {
      scrollBodyRef.current.scrollTop = 0;
    }
    rebuildSceneRef.current?.(chapter, sceneNumber);
  }, [chapter, sceneNumber]);

  const stopAllSpeech = () => {
    narrationAbortRef.current = true;
    audioManager.stopSpeech();
    setActiveLineIdx(null);
    activeLineRef.current = null;
    setReadingFullVerse(null);
  };

  const playNarrationFrom = (startIdx = 0) => {
    audioManager.unlock();
    setVoiceError(null);
    setReadingFullVerse(null);
    narrationAbortRef.current = false;
    const lines = currentScene.lines;
    const activeChapter = currentScene.chapter;
    const activeSceneNum = currentScene.sceneNumber;
    const totalScenes = currentScene.totalScenesInChapter;

    const step = (idx: number) => {
      if (narrationAbortRef.current || idx >= lines.length) {
        if (!narrationAbortRef.current) {
          setActiveLineIdx(null);
          activeLineRef.current = null;
          if (activeChapter === 21 && activeSceneNum === totalScenes) {
            setJourneyComplete(true);
          }
        }
        return;
      }
      const line = lines[idx];
      setActiveLineIdx(idx);
      activeLineRef.current = idx;
      if (line.isJesusSpeaking || currentScene.hasDove) {
        setMiracleActive(true);
        miracleTargetRef.current = 1;
        if (line.isJesusSpeaking) audioManager.playMiracleChime();
      }

      if (!voiceEnabled) {
        // Silent subtitle reading mode when Voice is toggled Off
        const readMs = Math.max(2600, Math.min(7200, line.text.length * 48));
        jesusSpeakingRef.current = line.isJesusSpeaking;
        window.setTimeout(() => {
          jesusSpeakingRef.current = false;
          if (!narrationAbortRef.current) step(idx + 1);
        }, readMs);
        return;
      }

      const nextLine = lines[idx + 1];
      if (nextLine) {
        audioManager.prefetch(nextLine.text, {
          speaker: nextLine.speaker,
          gender: inferSpeakerGender(nextLine.speaker),
        });
      }

      audioManager.speak(line.text, {
        speaker: line.speaker,
        gender: inferSpeakerGender(line.speaker),
        isJesus: line.isJesusSpeaking,
        onEnd: () => {
          if (!narrationAbortRef.current) {
            window.setTimeout(() => step(idx + 1), 280);
          }
        },
        onError: (msg) => {
          if (!narrationAbortRef.current) {
            setVoiceError(msg);
            setActiveLineIdx(null);
            activeLineRef.current = null;
          }
        },
        onNotice: (msg) => setVoiceError(msg),
      });
    };
    step(startIdx);
  };

  const handleToggleNarration = () => {
    audioManager.playClick();
    if (activeLineIdx !== null || readingFullVerse !== null || isSpeaking || isVoiceLoading) {
      stopAllSpeech();
    } else {
      playNarrationFrom(0);
    }
  };

  const handleReplay = () => {
    audioManager.playClick();
    stopAllSpeech();
    window.setTimeout(() => playNarrationFrom(0), 60);
  };

  const handleReadFullChapter = () => {
    audioManager.unlock();
    setVoiceError(null);
    if (readingFullVerse !== null) {
      stopAllSpeech();
      return;
    }
    if (!fullChapterData) return;

    stopAllSpeech();
    narrationAbortRef.current = false;
    const verses = fullChapterData.verses;

    const readIdx = (idx: number) => {
      if (narrationAbortRef.current || idx >= verses.length) {
        if (!narrationAbortRef.current) {
          setReadingFullVerse(null);
          if (chapter === 21) setJourneyComplete(true);
        }
        return;
      }
      const v = verses[idx];
      const cast = pickVerseSpeaker(v.text);
      setReadingFullVerse(v.verse);
      const el = document.getElementById(`inscene-verse-${v.verse}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

      if (cast.speaker === 'Jesus') {
        setMiracleActive(true);
        miracleTargetRef.current = 1;
      }

      if (!voiceEnabled) {
        jesusSpeakingRef.current = cast.speaker === 'Jesus';
        window.setTimeout(() => {
          jesusSpeakingRef.current = false;
          if (!narrationAbortRef.current) readIdx(idx + 1);
        }, Math.max(2000, Math.min(5800, v.text.length * 42)));
        return;
      }

      const nextV = verses[idx + 1];
      if (nextV) {
        audioManager.prefetch(nextV.text, pickVerseSpeaker(nextV.text));
      }

      audioManager.speak(v.text, {
        speaker: cast.speaker,
        gender: cast.gender,
        isJesus: cast.speaker === 'Jesus',
        onEnd: () => {
          if (!narrationAbortRef.current) window.setTimeout(() => readIdx(idx + 1), 160);
        },
        onError: (msg) => {
          if (!narrationAbortRef.current) {
            setVoiceError(msg);
            setReadingFullVerse(null);
          }
        },
        onNotice: (msg) => setVoiceError(msg),
      });
    };

    const heading = `The Gospel of John, Chapter ${fullChapterData.chapter}. ${fullChapterData.title ?? ''}`;
    setReadingFullVerse(0);
    if (!voiceEnabled) {
      readIdx(0);
      return;
    }
    audioManager.speak(heading, {
      speaker: 'Narrator',
      gender: 'male',
      isJesus: false,
      onEnd: () => {
        if (!narrationAbortRef.current) readIdx(0);
      },
      onError: (msg) => {
        if (!narrationAbortRef.current) {
          setVoiceError(msg);
          setReadingFullVerse(null);
        }
      },
      onNotice: (msg) => setVoiceError(msg),
    });
  };

  const handleInteract = () => {
    audioManager.unlock();
    const next = !miracleActive;
    setMiracleActive(next);
    miracleTargetRef.current = next ? 1 : 0;
    if (next) {
      audioManager.playMiracleChime();
      // Gently dip camera from the starry heavens toward the Jordan on Scene 1
      if (currentScene.isCosmicIntro) {
        orbitPitchRef.current = 0.28;
        orbitDistRef.current = 9.4;
      }
      if (activeLineIdx === null && !isSpeaking) {
        playNarrationFrom(0);
      }
    } else {
      audioManager.playClick();
    }
  };

  const goToChapter = (nextCh: number, nextScene = 1) => {
    audioManager.playClick();
    const clamped = Math.max(1, Math.min(21, nextCh));
    setPickerOpen(false);
    setChapter(clamped);
    setSceneNumber(nextScene);
  };

  const handleNextStep = () => {
    audioManager.playClick();
    setPickerOpen(false);
    if (sceneNumber < currentScene.totalScenesInChapter) {
      setSceneNumber(sceneNumber + 1);
    } else if (chapter < 21) {
      setChapter(chapter + 1);
      setSceneNumber(1);
    } else {
      stopAllSpeech();
      setJourneyComplete(true);
    }
  };

  const handlePrevStep = () => {
    audioManager.playClick();
    setPickerOpen(false);
    if (sceneNumber > 1) {
      setSceneNumber(sceneNumber - 1);
    } else if (chapter > 1) {
      const prevDef = getChapterDefinition(chapter - 1);
      setChapter(chapter - 1);
      setSceneNumber(prevDef.scenes.length);
    }
  };

  useEffect(() => {
    if (previewOnly) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
        e.preventDefault();
      }
      keysRef.current[k] = true;
      if (k === ' ') handleToggleNarration();
      else if (k === 'e' || k === 'm') handleInteract();
      else if (k === 'h') setDockOpen((o) => !o);
      else if (k === 'r') setScrollOpen((o) => !o);
      else if (k === '[') handlePrevStep();
      else if (k === ']') handleNextStep();
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.key.toLowerCase()] = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  });

  // Main Three.js mount effect
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      48,
      (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight),
      0.15,
      180
    );

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const sunLight = new THREE.DirectionalLight(0xffe4ad, 2.3);
    sunLight.castShadow = !isSoftwareGl;
    sunLight.shadow.mapSize.width = 1024;
    sunLight.shadow.mapSize.height = 1024;
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 55;
    sunLight.shadow.camera.left = -16;
    sunLight.shadow.camera.right = 16;
    sunLight.shadow.camera.top = 16;
    sunLight.shadow.camera.bottom = -16;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.02;
    scene.add(sunLight);

    const hemiLight = new THREE.HemisphereLight(0x9ec0e6, 0x9a7a52, 0.9);
    scene.add(hemiLight);

    const rimLight = new THREE.DirectionalLight(0xf6d598, 0.55);
    rimLight.position.set(-14, 10, -14);
    scene.add(rimLight);

    let rig: SceneRig | null = null;
    const loadScene = (ch: number, sNum: number) => {
      const meta = getPlayableScene(ch, sNum);
      if (rig) {
        scene.remove(rig.group);
        rig.dispose();
        rig = null;
      }
      scene.background = new THREE.Color(meta.fogColor);
      scene.fog = new THREE.FogExp2(meta.fogColor, meta.fogDensity);
      sunLight.color.setHex(meta.sunColor);
      sunLight.intensity = meta.sunIntensity;
      sunLight.position.set(...meta.sunPos);
      hemiLight.color.setHex(meta.hemiSky);
      hemiLight.groundColor.setHex(meta.hemiGround);
      hemiLight.intensity = meta.hemiIntensity;

      rig = buildStoryScene(meta.envType, meta);
      scene.add(rig.group);
      for (const npc of rig.npcs) {
        npc.targetLookAt = rig.jesus.group.position;
      }
      _camTarget.copy(rig.jesus.group.position).add(new THREE.Vector3(0, meta.isCosmicIntro ? 3.2 : 1.35, 0));
    };

    rebuildSceneRef.current = loadScene;
    loadScene(chapterRef.current, sceneNumberRef.current);

    if (!isSoftwareGl) {
      try {
        renderer.compile(scene, camera);
      } catch {
        // ignore compile hint issues
      }
    }

    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();

    const handlePointerDown = (e: PointerEvent) => {
      if (previewRef.current) return;
      audioManager.unlock();
      draggingRef.current = true;
      lastPtrRef.current = { x: e.clientX, y: e.clientY, downX: e.clientX, downY: e.clientY };
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (!draggingRef.current || previewRef.current) return;
      const dx = e.clientX - lastPtrRef.current.x;
      const dy = e.clientY - lastPtrRef.current.y;
      lastPtrRef.current.x = e.clientX;
      lastPtrRef.current.y = e.clientY;
      orbitYawRef.current -= dx * 0.0065;
      orbitPitchRef.current = THREE.MathUtils.clamp(orbitPitchRef.current + dy * 0.0045, 0.1, 0.92);
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (!draggingRef.current || previewRef.current) return;
      draggingRef.current = false;
      const moved = Math.hypot(
        e.clientX - lastPtrRef.current.downX,
        e.clientY - lastPtrRef.current.downY
      );
      if (moved < 8 && rig) {
        const rect = renderer.domElement.getBoundingClientRect();
        ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(ndc, camera);
        if (raycaster.ray.intersectPlane(_groundPlane, _rayHit)) {
          const zMin = getZMinForScene(getPlayableScene(chapterRef.current, sceneNumberRef.current));
          _rayHit.x = THREE.MathUtils.clamp(_rayHit.x, -7.0, 7.0);
          _rayHit.z = THREE.MathUtils.clamp(_rayHit.z, zMin, 6.2);
          walkTargetRef.current = _rayHit.clone();
          rig.walkTargetMarker.position.set(_rayHit.x, 0.04, _rayHit.z);
          (rig.walkTargetMarker.material as THREE.MeshBasicMaterial).opacity = 0.78;
        }
      }
    };

    const handleWheel = (e: WheelEvent) => {
      if (previewRef.current) return;
      orbitDistRef.current = THREE.MathUtils.clamp(orbitDistRef.current + e.deltaY * 0.005, 5.0, 16.0);
    };

    const handleContextLost = (e: Event) => e.preventDefault();

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    renderer.domElement.addEventListener('wheel', handleWheel, { passive: true });
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    const handleResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = Math.max(1, container.clientHeight || window.innerHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    let frameId = 0;
    let disposed = false;
    const clock = new THREE.Clock();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (gl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) frameId = window.setTimeout(poll, 5);
          else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    }

    function tick() {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.elapsedTime;

      if (rig) {
        const activeMeta = getPlayableScene(chapterRef.current, sceneNumberRef.current);
        const jesusPos = rig.jesus.group.position;
        let moving = false;

        if (!previewRef.current) {
          let inputX = joyVecRef.current.x;
          let inputY = joyVecRef.current.y;
          const k = keysRef.current;
          if (k['w'] || k['arrowup']) inputY -= 1;
          if (k['s'] || k['arrowdown']) inputY += 1;
          if (k['a'] || k['arrowleft']) inputX -= 1;
          if (k['d'] || k['arrowright']) inputX += 1;

          _moveVec.set(0, 0, 0);
          if (Math.abs(inputX) > 0.08 || Math.abs(inputY) > 0.08) {
            walkTargetRef.current = null;
            _forward.set(-Math.sin(orbitYawRef.current), 0, -Math.cos(orbitYawRef.current));
            _right.set(Math.cos(orbitYawRef.current), 0, -Math.sin(orbitYawRef.current));
            _moveVec.addScaledVector(_forward, -inputY).addScaledVector(_right, inputX);
            if (_moveVec.lengthSq() > 1) _moveVec.normalize();
          } else if (walkTargetRef.current) {
            _moveVec.subVectors(walkTargetRef.current, jesusPos);
            _moveVec.y = 0;
            if (_moveVec.length() < 0.22) {
              walkTargetRef.current = null;
              _moveVec.set(0, 0, 0);
            } else {
              _moveVec.normalize();
            }
          }

          if (_moveVec.lengthSq() > 0.01) {
            moving = true;
            const speed = 3.25;
            const zMin = getZMinForScene(activeMeta);
            jesusPos.x = THREE.MathUtils.clamp(jesusPos.x + _moveVec.x * speed * delta, -7.0, 7.0);
            jesusPos.z = THREE.MathUtils.clamp(jesusPos.z + _moveVec.z * speed * delta, zMin, 6.2);
            const targetYaw = Math.atan2(_moveVec.x, _moveVec.z);
            let diff = targetYaw - rig.jesus.group.rotation.y;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            rig.jesus.group.rotation.y += diff * Math.min(1, delta * 10);

            footstepTimerRef.current += delta;
            if (footstepTimerRef.current > 0.42) {
              footstepTimerRef.current = 0;
              audioManager.playFootstep();
            }
          }
        }

        const markerMat = rig.walkTargetMarker.material as THREE.MeshBasicMaterial;
        const targetOpacity = walkTargetRef.current ? 0.65 + Math.sin(elapsed * 5) * 0.15 : 0;
        markerMat.opacity = THREE.MathUtils.damp(markerMat.opacity, targetOpacity, 6, delta);

        rig.jesus.state = moving ? 'walk' : jesusSpeakingRef.current ? 'speak' : 'idle';
        updateCharacterAnimation(rig.jesus, elapsed, delta, jesusSpeakingRef.current);

        for (const npc of rig.npcs) {
          npc.state = 'idle';
          updateCharacterAnimation(npc, elapsed, delta, jesusSpeakingRef.current || previewRef.current);
        }

        miracleProgressRef.current = THREE.MathUtils.damp(
          miracleProgressRef.current,
          miracleTargetRef.current,
          1.4,
          delta
        );
        rig.updateMiracle(miracleProgressRef.current, elapsed);
        rig.updateEnvironment(elapsed, delta);

        if (previewRef.current) {
          const yaw = Math.sin(elapsed * 0.18) * 0.48 + 0.15;
          const dist = 9.4;
          _camTarget.set(0.2, 1.45, -1.3);
          _desiredCamPos.set(_camTarget.x + Math.sin(yaw) * dist, 3.35, _camTarget.z + Math.cos(yaw) * dist);
          camera.position.lerp(_desiredCamPos, 1 - Math.exp(-3 * delta));
          camera.lookAt(_camTarget);
        } else {
          const lookY = activeMeta.isCosmicIntro
            ? THREE.MathUtils.lerp(3.1, 1.35, miracleProgressRef.current)
            : 1.35;
          const lookX = jesusPos.x * 0.72;
          const lookZ = jesusPos.z * 0.72 - 0.5;
          _camTarget.x = THREE.MathUtils.damp(_camTarget.x, lookX, 5.5, delta);
          _camTarget.y = THREE.MathUtils.damp(_camTarget.y, lookY, 3.2, delta);
          _camTarget.z = THREE.MathUtils.damp(_camTarget.z, lookZ, 5.5, delta);

          const dist = orbitDistRef.current;
          const cp = Math.cos(orbitPitchRef.current);
          _desiredCamPos.set(
            _camTarget.x + Math.sin(orbitYawRef.current) * cp * dist,
            _camTarget.y + Math.sin(orbitPitchRef.current) * dist,
            _camTarget.z + Math.cos(orbitYawRef.current) * cp * dist
          );
          camera.position.x = THREE.MathUtils.damp(camera.position.x, _desiredCamPos.x, 7.5, delta);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, _desiredCamPos.y, 7.5, delta);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, _desiredCamPos.z, 7.5, delta);
          camera.lookAt(_camTarget);
        }
      }

      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('wheel', handleWheel);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      if (rig) {
        rig.dispose();
        rig = null;
      }
      if (scene.environment) scene.environment.dispose();
      renderer.dispose();
      rebuildSceneRef.current = null;
    };
  }, []);

  const updateJoystick = (clientX: number, clientY: number) => {
    const base = joyBaseRef.current;
    if (!base) return;
    const rect = base.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.38;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setJoyKnob({ x: dx, y: dy });
    joyVecRef.current = { x: dx / maxR, y: dy / maxR };
  };

  const handleJoyDown = (e: React.PointerEvent) => {
    e.stopPropagation();
    audioManager.unlock();
    joyPointerId.current = e.pointerId;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    updateJoystick(e.clientX, e.clientY);
  };

  const handleJoyMove = (e: React.PointerEvent) => {
    if (joyPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    updateJoystick(e.clientX, e.clientY);
  };

  const handleJoyUp = (e: React.PointerEvent) => {
    if (joyPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    joyPointerId.current = null;
    setJoyKnob({ x: 0, y: 0 });
    joyVecRef.current = { x: 0, y: 0 };
  };

  const activeLine = activeLineIdx !== null ? currentScene.lines[activeLineIdx] : null;
  const anySpeaking =
    activeLineIdx !== null || readingFullVerse !== null || isSpeaking || isVoiceLoading;
  const isAtStart = chapter === 1 && sceneNumber === 1;
  const isAtEnd = chapter === 21 && sceneNumber === currentScene.totalScenesInChapter;

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#1c150e] select-none">
      <div
        ref={mountRef}
        className="absolute inset-0 h-full w-full touch-none"
        aria-label={`3D Scene: John ${currentScene.chapter} - ${currentScene.title}`}
      />

      {webglError && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#241b12] px-6 text-center text-[#f5efe2]">
          <h2 className="font-display text-2xl font-semibold text-[#e6c37a]">
            3D Scene Unavailable
          </h2>
          <p className="mt-2 max-w-md text-sm text-[#d8c8aa]">
            Your device browser does not currently expose WebGL rendering. You can still read all 21 chapters of John and play the Bible Quiz.
          </p>
          {onOpenReader && (
            <button
              type="button"
              onClick={() => onOpenReader('John', chapter)}
              className="mt-5 min-h-[44px] rounded-md bg-[#b88830] px-5 py-2.5 text-sm font-semibold text-[#1c150e] hover:bg-[#cfa246]"
            >
              Open Holy Bible (NKJV)
            </button>
          )}
        </div>
      )}

      {!previewOnly && (
        <>
          {/* Top-Left Title Strip & Top-Right Audio/Voice/Menu Actions */}
          <div className="safe-top safe-x pointer-events-none absolute top-0 right-0 left-0 z-10 flex items-start justify-between gap-3">
            <div className="pointer-events-auto max-w-[60vw] rounded-lg border border-[#d4af5f]/35 bg-[#1c150e]/88 px-3.5 py-2 text-[#f5efe2] sm:max-w-md sm:px-4 sm:py-2.5">
              <div className="truncate text-[11px] font-medium tracking-wider text-[#e6c37a]">
                John {currentScene.chapter}
                {currentScene.totalScenesInChapter > 1
                  ? ` · Scene ${currentScene.sceneNumber}/${currentScene.totalScenesInChapter}`
                  : ' of 21'}{' '}
                · {currentScene.reference}
              </div>
              <h1 className="font-display truncate text-sm font-semibold leading-tight sm:text-lg">
                {currentScene.title}
              </h1>
            </div>

            <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => {
                  audioManager.unlock();
                  audioManager.playClick();
                  const next = !voiceEnabled;
                  setVoiceEnabled(next);
                  if (!next) audioManager.stopSpeech();
                }}
                title={voiceEnabled ? 'Voice Narration On (click to turn Off)' : 'Voice Narration Off (click to turn On)'}
                className={`flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 text-xs font-semibold transition-colors sm:px-3 ${
                  voiceEnabled
                    ? 'border-[#e6c37a]/65 bg-[#1c150e]/88 text-[#e6c37a] hover:bg-[#2a2016]'
                    : 'border-[#c9745b]/50 bg-[#2b1713]/90 text-[#f3cfc5]'
                }`}
              >
                {voiceEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
                <span className="hidden md:inline">{voiceEnabled ? 'Voice On' : 'Voice Off'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  audioManager.unlock();
                  audioManager.playClick();
                  setVoicePickerOpen(true);
                }}
                title="Choose male/female voices for Jesus, Narrator, and Women"
                className="flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#d4af5f]/45 bg-[#1c150e]/88 px-2.5 text-xs font-semibold text-[#e6c37a] transition-colors hover:bg-[#2a2016] sm:px-3"
              >
                <Sliders className="h-3.5 w-3.5" />
                <span>Voices</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const res = audioManager.toggleAmbient();
                  setAmbientOn(res);
                  if (res && isMuted) {
                    audioManager.setMuted(false);
                    setIsMuted(false);
                  }
                }}
                aria-label="Toggle peaceful harp background music"
                title="Background Harp Music"
                className={`flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border text-[#f5efe2] transition-colors ${
                  ambientOn
                    ? 'border-[#e6c37a]/70 bg-[#9a6c1f]/85'
                    : 'border-[#d4af5f]/35 bg-[#1c150e]/88 hover:bg-[#2a2016]'
                }`}
              >
                <Music className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => {
                  const next = !isMuted;
                  audioManager.setMuted(next);
                  setIsMuted(next);
                  if (next) setAmbientOn(false);
                }}
                aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
                title={isMuted ? 'Unmute' : 'Mute'}
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-[#d4af5f]/35 bg-[#1c150e]/88 text-[#f5efe2] transition-colors hover:bg-[#2a2016]"
              >
                {isMuted ? <VolumeX className="h-4 w-4 text-[#d8a484]" /> : <Volume2 className="h-4 w-4" />}
              </button>

              {onToggleFullscreen && (
                <button
                  type="button"
                  onClick={onToggleFullscreen}
                  aria-label="Toggle fullscreen"
                  title="Fullscreen (F11)"
                  className="hidden min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-[#d4af5f]/35 bg-[#1c150e]/88 text-[#f5efe2] transition-colors hover:bg-[#2a2016] sm:flex"
                >
                  {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
                </button>
              )}

              {onExitToMenu && (
                <button
                  type="button"
                  onClick={() => {
                    audioManager.playClick();
                    stopAllSpeech();
                    onExitToMenu();
                  }}
                  className="flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-lg border border-[#d4af5f]/35 bg-[#1c150e]/88 px-3 text-sm font-medium text-[#f5efe2] transition-colors hover:bg-[#2a2016] sm:px-3.5"
                >
                  <Home className="h-4 w-4 text-[#e6c37a]" />
                  <span className="hidden sm:inline">Menu</span>
                </button>
              )}
            </div>
          </div>

          {/* Active Scripture Dialogue Subtitle */}
          {activeLine && !scrollOpen && !journeyComplete && (
            <div className="pointer-events-none fixed inset-x-0 top-[76px] z-10 flex justify-center px-4 sm:top-[84px]">
              <div className="max-w-2xl rounded-lg border border-[#e6c37a]/45 bg-[#1c150e]/94 px-5 py-3 text-center text-[#f5efe2]">
                <div className="mb-1 flex items-center justify-center gap-2 text-xs font-medium tracking-wide text-[#e6c37a]">
                  <span>
                    {activeLine.speaker === 'Woman'
                      ? 'Samaritan Woman'
                      : activeLine.speaker === 'Peter' && currentScene.chapter === 1 && currentScene.sceneNumber <= 3
                        ? 'John the Baptist'
                        : activeLine.speaker === 'Peter' && currentScene.sceneKey === 'ch1_figtree'
                          ? 'Nathanael'
                          : activeLine.speaker}{' '}
                    · {activeLine.reference}
                  </span>
                  {activeVoiceName && isSpeaking && (
                    <span className="hidden text-[10px] text-[#cbbca3] sm:inline">
                      ({activeVoiceName})
                    </span>
                  )}
                  {isVoiceLoading && (
                    <span className="inline-flex items-center gap-1 text-[11px] text-[#d6c6aa]">
                      <Loader2 className="h-3 w-3 animate-spin" />
                      Preparing voice
                    </span>
                  )}
                </div>
                <p className="font-body text-sm leading-relaxed sm:text-base">
                  “{activeLine.text}”
                </p>
              </div>
            </div>
          )}

          {/* Voice notice */}
          {voiceError && (
            <div className="fixed inset-x-0 top-[76px] z-30 flex justify-center px-4 sm:top-[84px]">
              <div className="flex max-w-lg items-center gap-3 rounded-lg border border-[#c9745b]/60 bg-[#2b1713]/95 px-4 py-2.5 text-xs text-[#f8e4dd]">
                <span className="flex-1">{voiceError}</span>
                <button
                  type="button"
                  onClick={() => setVoiceError(null)}
                  className="shrink-0 font-semibold text-[#e6c37a] underline"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}

          {/* In-Scene Full Chapter Scroll Panel */}
          {scrollOpen && fullChapterData && (
            <aside
              aria-label={`Full text of John Chapter ${chapter}`}
              className="safe-top fixed top-[74px] right-3 bottom-[168px] z-30 flex w-[min(430px,calc(100vw-24px))] flex-col overflow-hidden rounded-xl border border-[#b58d3e]/55 bg-[#f7f0e1] text-[#2b2016] shadow-2xl sm:top-[82px] sm:right-5 sm:bottom-[140px]"
            >
              <div className="flex items-start justify-between gap-2 border-b border-[#d5c3a0] bg-[#efe3cb] px-4 py-3">
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#7e5817]">
                    Gospel of John · Chapter {fullChapterData.chapter} (NKJV)
                  </div>
                  <h2 className="font-display truncate text-base font-semibold text-[#2b2016]">
                    {fullChapterData.title ?? currentScene.title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    audioManager.playClick();
                    setScrollOpen(false);
                  }}
                  aria-label="Close chapter scroll"
                  className="flex min-h-[38px] min-w-[38px] shrink-0 items-center justify-center rounded-md text-[#5b4328] hover:bg-[#e3d2b1]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex items-center gap-2 border-b border-[#e2d4b8] bg-[#f4ebd8] px-4 py-2">
                <button
                  type="button"
                  onClick={handleReadFullChapter}
                  className={`flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-colors ${
                    readingFullVerse !== null
                      ? 'bg-[#8f3829] text-[#f5efe2] hover:bg-[#a64433]'
                      : 'bg-[#b88830] text-[#1c150e] hover:bg-[#cca044]'
                  }`}
                >
                  {readingFullVerse !== null ? (
                    <>
                      <Square className="h-3.5 w-3.5 fill-current" />
                      Stop Reading
                    </>
                  ) : (
                    <>
                      <Volume2 className="h-3.5 w-3.5" />
                      Read All Verses ({fullChapterData.verses.length})
                    </>
                  )}
                </button>
                {onOpenReader && (
                  <button
                    type="button"
                    onClick={() => {
                      audioManager.playClick();
                      stopAllSpeech();
                      onOpenReader('John', chapter);
                    }}
                    className="flex min-h-[40px] items-center gap-1.5 rounded-md border border-[#c4aa79] bg-[#faf5ea] px-3 text-xs font-semibold text-[#5a3f15] hover:bg-[#ede0c5]"
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    Full Reader
                  </button>
                )}
              </div>

              <div
                ref={scrollBodyRef}
                className="parchment-scroll flex-1 space-y-2.5 overflow-y-auto px-4 py-3 text-sm leading-relaxed"
              >
                {fullChapterData.verses.map((v) => {
                  const isReading = readingFullVerse === v.verse;
                  return (
                    <p
                      key={v.verse}
                      id={`inscene-verse-${v.verse}`}
                      className={`rounded-md px-2 py-1 transition-colors ${
                        isReading ? 'bg-[#f0dba6] text-[#1e1409]' : 'text-[#2e2318]'
                      }`}
                    >
                      <span className="mr-1.5 font-sans text-[11px] font-bold text-[#8c6118]">
                        {v.verse}
                      </span>
                      {v.text}
                    </p>
                  );
                })}
              </div>
            </aside>
          )}

          {/* 21-Chapter Grid Picker Drawer */}
          {pickerOpen && (
            <div className="safe-bottom fixed right-0 bottom-[154px] left-0 z-30 flex justify-center px-3 sm:bottom-[138px]">
              <div className="w-full max-w-3xl rounded-xl border border-[#d4af5f]/50 bg-[#1c150e]/96 p-3.5 text-[#f5efe2] shadow-2xl">
                <div className="mb-2.5 flex items-center justify-between">
                  <div className="text-xs font-semibold uppercase tracking-wider text-[#e6c37a]">
                    All 21 Chapters · The Gospel of John
                  </div>
                  <button
                    type="button"
                    onClick={() => setPickerOpen(false)}
                    aria-label="Close chapter list"
                    className="flex min-h-[34px] min-w-[34px] items-center justify-center rounded-md text-[#e5d9c3] hover:bg-white/10"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="grid max-h-[42vh] grid-cols-3 gap-1.5 overflow-y-auto pr-0.5 sm:grid-cols-5 md:grid-cols-7">
                  {CHAPTERS_DATA.map((c) => {
                    const active = c.chapter === chapter;
                    return (
                      <button
                        key={c.chapter}
                        type="button"
                        onClick={() => goToChapter(c.chapter, 1)}
                        className={`flex min-h-[46px] flex-col items-start justify-center rounded-md border px-2 py-1 text-left transition-colors ${
                          active
                            ? 'border-[#e6c37a] bg-[#b88830] text-[#1c150e]'
                            : 'border-[#d4af5f]/25 bg-white/5 text-[#ece2cf] hover:bg-white/12'
                        }`}
                      >
                        <span className="text-[10px] font-bold leading-none opacity-80">
                          Ch. {c.chapter}
                          {c.scenes.length > 1 ? ` (${c.scenes.length})` : ''}
                        </span>
                        <span className="mt-0.5 w-full truncate text-[11px] font-semibold leading-tight">
                          {c.scenes[0]?.shortLabel ?? c.title}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Journey Complete Card */}
          {journeyComplete && (
            <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#120d08]/82 px-4">
              <div className="w-full max-w-md rounded-2xl border border-[#e6c37a]/55 bg-[#211810] p-6 text-center text-[#f5efe2] shadow-2xl sm:p-7">
                <div className="text-xs font-semibold uppercase tracking-[0.2em] text-[#e6c37a]">
                  John 1 – 21 Complete
                </div>
                <h2 className="font-display mt-2 text-2xl font-semibold text-[#fbf6ea] sm:text-3xl">
                  Journey Complete
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-[#dfd1b8]">
                  “And truly Jesus did many other signs in the presence of His disciples… but these are written that you may believe that Jesus is the Christ, the Son of God.”
                </p>
                <div className="mt-1 text-xs font-medium text-[#e6c37a]">
                  John 20:30–31
                </div>

                <div className="mt-6 flex flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      audioManager.playClick();
                      setJourneyComplete(false);
                      goToChapter(1, 1);
                    }}
                    className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-[#cfa246] px-4 text-sm font-semibold text-[#1c150e] hover:bg-[#e0b65e]"
                  >
                    <RotateCcw className="h-4 w-4" />
                    Restart at John 1
                  </button>
                  <div className="grid grid-cols-2 gap-2.5">
                    {onOpenReader && (
                      <button
                        type="button"
                        onClick={() => {
                          audioManager.playClick();
                          onOpenReader('John', 1);
                        }}
                        className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-[#d4af5f]/45 bg-white/5 px-3 text-sm font-semibold text-[#f5efe2] hover:bg-white/10"
                      >
                        <BookOpen className="h-4 w-4 text-[#e6c37a]" />
                        Holy Bible
                      </button>
                    )}
                    {onOpenQuiz && (
                      <button
                        type="button"
                        onClick={() => {
                          audioManager.playClick();
                          onOpenQuiz();
                        }}
                        className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-[#d4af5f]/45 bg-white/5 px-3 text-sm font-semibold text-[#f5efe2] hover:bg-white/10"
                      >
                        <HelpCircle className="h-4 w-4 text-[#e6c37a]" />
                        Bible Quiz
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setJourneyComplete(false)}
                    className="mt-1 min-h-[40px] text-xs font-medium text-[#cbbca3] hover:text-[#f5efe2]"
                  >
                    Stay on Sea of Galilee
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Mobile Touch Virtual Joystick */}
          <div
            ref={joyBaseRef}
            onPointerDown={handleJoyDown}
            onPointerMove={handleJoyMove}
            onPointerUp={handleJoyUp}
            onPointerCancel={handleJoyUp}
            className="safe-bottom fixed bottom-36 left-4 z-20 flex h-24 w-24 touch-none items-center justify-center rounded-full border border-[#d4af5f]/40 bg-[#1c150e]/65 sm:bottom-6 sm:left-6 md:hidden"
            aria-label="Touch movement joystick"
          >
            <div
              style={{ transform: `translate3d(${joyKnob.x}px, ${joyKnob.y}px, 0)` }}
              className="h-10 w-10 rounded-full border border-[#f5efe2]/60 bg-[#cfa246]/80"
            />
          </div>

          {/* Collapsible Unified Bottom Control Dock */}
          <div className="safe-bottom fixed bottom-0 left-1/2 z-20 flex w-[min(1000px,96vw)] -translate-x-1/2 flex-col items-center">
            <button
              type="button"
              onClick={() => {
                audioManager.playClick();
                setDockOpen((o) => !o);
                if (dockOpen) setPickerOpen(false);
              }}
              className="mb-1.5 flex min-h-[34px] items-center gap-1.5 whitespace-nowrap rounded-md border border-[#d4af5f]/35 bg-[#1c150e]/88 px-3 py-1 text-xs font-medium text-[#e6c37a] hover:bg-[#2a2016]"
            >
              {dockOpen ? (
                <>
                  <ChevronDown className="h-3.5 w-3.5" />
                  Hide Controls
                </>
              ) : (
                <>
                  <ChevronUp className="h-3.5 w-3.5" />
                  Show Controls
                </>
              )}
            </button>

            <div
              className={`w-full overflow-hidden rounded-xl border border-[#d4af5f]/35 bg-[#1c150e]/92 p-2.5 text-[#f5efe2] transition-transform duration-200 sm:p-3 ${
                dockOpen ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-[120%] opacity-0'
              }`}
            >
              {/* Multi-scene pill strip for multi-scene chapters (Chapter 1 Scenes 1–5) */}
              {chapterDef.scenes.length > 1 && (
                <div className="mb-2 flex items-center gap-1.5 overflow-x-auto border-b border-white/10 pb-2">
                  {chapterDef.scenes.map((sc) => {
                    const active = sc.sceneNumber === sceneNumber;
                    return (
                      <button
                        key={sc.sceneKey}
                        type="button"
                        onClick={() => {
                          audioManager.playClick();
                          setSceneNumber(sc.sceneNumber);
                        }}
                        className={`min-h-[34px] shrink-0 whitespace-nowrap rounded-md px-2.5 text-[11px] font-semibold transition-colors sm:text-xs ${
                          active
                            ? 'bg-[#e6c37a] text-[#1c150e]'
                            : 'bg-white/6 text-[#dfd2ba] hover:bg-white/14'
                        }`}
                      >
                        {sc.sceneNumber}. {sc.sceneShortTitle}
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                {/* Prev / Chapter Picker / Next */}
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={isAtStart}
                    onClick={handlePrevStep}
                    aria-label="Previous scene or chapter"
                    className="flex min-h-[42px] items-center gap-1 whitespace-nowrap rounded-md border border-[#d4af5f]/35 bg-white/5 px-2.5 text-xs font-semibold text-[#f5efe2] hover:bg-white/12 disabled:opacity-35 sm:px-3 sm:text-sm"
                  >
                    <ChevronLeft className="h-4 w-4 text-[#e6c37a]" />
                    <span className="hidden sm:inline">Prev</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      audioManager.playClick();
                      setPickerOpen((o) => !o);
                    }}
                    className="flex min-h-[42px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-md bg-[#b88830] px-3 text-xs font-semibold text-[#1c150e] hover:bg-[#cfa246] sm:flex-none sm:text-sm"
                  >
                    <span>
                      Ch. {chapter} / 21 · {currentScene.sceneShortTitle}
                    </span>
                    <ChevronUp className={`h-3.5 w-3.5 transition-transform ${pickerOpen ? 'rotate-180' : ''}`} />
                  </button>

                  <button
                    type="button"
                    onClick={handleNextStep}
                    aria-label={isAtEnd ? 'Finish journey' : 'Next scene or chapter'}
                    className="flex min-h-[42px] items-center gap-1 whitespace-nowrap rounded-md border border-[#d4af5f]/35 bg-white/5 px-2.5 text-xs font-semibold text-[#f5efe2] hover:bg-white/12 sm:px-3 sm:text-sm"
                  >
                    <span className="hidden sm:inline">{isAtEnd ? 'Finish' : 'Next'}</span>
                    <ChevronRight className="h-4 w-4 text-[#e6c37a]" />
                  </button>
                </div>

                {/* Action buttons: Speak / Replay / Interact / Full Ch */}
                <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                  <button
                    type="button"
                    onClick={handleToggleNarration}
                    className={`flex min-h-[42px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-3 text-xs font-semibold transition-colors sm:flex-none sm:px-3.5 sm:text-sm ${
                      anySpeaking
                        ? 'bg-[#8f3829] text-[#f5efe2] hover:bg-[#a64433]'
                        : 'bg-[#cfa246] text-[#1c150e] hover:bg-[#dfb45a]'
                    }`}
                  >
                    {isVoiceLoading && anySpeaking ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Stop
                      </>
                    ) : anySpeaking ? (
                      <>
                        <Square className="h-3.5 w-3.5 fill-current" />
                        Stop
                      </>
                    ) : (
                      <>
                        <Play className="h-3.5 w-3.5 fill-current" />
                        Speak
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleReplay}
                    title="Replay scene narration"
                    aria-label="Replay scene narration"
                    className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-md border border-[#d4af5f]/40 bg-white/5 text-[#e5d9c3] hover:bg-white/10"
                  >
                    <RotateCcw className="h-4 w-4 text-[#e6c37a]" />
                  </button>

                  <button
                    type="button"
                    onClick={handleInteract}
                    className={`flex min-h-[42px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-md border px-2.5 text-xs font-semibold transition-colors sm:flex-none sm:px-3 sm:text-sm ${
                      miracleActive
                        ? 'border-[#e6c37a] bg-[#9a6c1f]/50 text-[#f8e7be]'
                        : 'border-[#d4af5f]/40 bg-white/5 text-[#e5d9c3] hover:bg-white/10'
                    }`}
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[#e6c37a]" />
                    <span>{miracleActive ? 'Reset' : currentScene.interactActionLabel}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      audioManager.playClick();
                      setPickerOpen(false);
                      setScrollOpen((o) => !o);
                    }}
                    className={`flex min-h-[42px] items-center justify-center gap-1.5 whitespace-nowrap rounded-md border px-2.5 text-xs font-semibold transition-colors sm:px-3 sm:text-sm ${
                      scrollOpen
                        ? 'border-[#e6c37a] bg-[#9a6c1f]/50 text-[#f8e7be]'
                        : 'border-[#d4af5f]/40 bg-white/5 text-[#e5d9c3] hover:bg-white/10'
                    }`}
                  >
                    <ScrollText className="h-4 w-4 text-[#e6c37a]" />
                    <span>Full Ch.</span>
                  </button>
                </div>
              </div>
              <div className="mt-2 hidden items-center justify-between border-t border-white/10 pt-1.5 text-[11px] text-[#cbbca3] sm:flex">
                <span>Move: WASD / Arrows or tap ground · Orbit: Drag · Zoom: Scroll</span>
                <span>[ / ]: Prev/Next · Space: Speak · E: Interact · R: Full Ch · H: Dock</span>
              </div>
            </div>
          </div>
          <VoicePickerModal
            open={voicePickerOpen}
            onClose={() => setVoicePickerOpen(false)}
            onVoiceModeChange={(m) => {
              setVoiceMode(m);
              void voiceMode;
            }}
          />
        </>
      )}
    </div>
  );
};
