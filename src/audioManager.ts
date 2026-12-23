/**
 * Unlimited Audio & Voice Manager.
 *
 * Supports two modes:
 * 1. "unlimited" (DEFAULT): Uses the device's built-in natural/neural voices
 *    via Web Speech API with ZERO daily quota limits and full offline support
 *    (Android APK, Windows EXE, and desktop/mobile browsers). Casts distinct
 *    male voices for Narrator, Jesus, and Peter/men, and distinct female voices
 *    for Mary, Martha, and the Samaritan Woman.
 * 2. "studio": Uses server-side Gemini 3.8 TTS (/api/tts) with persistent
 *    caching and graceful fallback to "unlimited" voices if a quota/rate limit
 *    is reached — so narration never stops or hits a hard cap.
 */

export type VoiceMode = 'unlimited' | 'studio';

export type VoiceSpeaker =
  | 'Narrator'
  | 'Jesus'
  | 'Mary'
  | 'Woman'
  | 'Martha'
  | 'Peter'
  | 'Man'
  | 'Female'
  | string;

export interface SpeakOptions {
  speaker?: VoiceSpeaker;
  gender?: 'male' | 'female';
  isJesus?: boolean;
  onStart?: () => void;
  onEnd?: () => void;
  onNotice?: (message: string) => void;
  onError?: (message: string) => void;
}

export interface SpeechStatus {
  speaking: boolean;
  loading: boolean;
  isJesus: boolean;
  speaker: string | null;
  voiceMode: VoiceMode;
  activeVoiceName: string | null;
}

type SpeechStateListener = (speaking: boolean, isJesus: boolean) => void;
type SpeechDetailListener = (status: SpeechStatus) => void;

const VOICE_MODE_KEY = 'gospel_john_voice_mode_v1';
const VOICE_PREFS_KEY = 'gospel_john_voice_prefs_v1';

export interface VoicePrefs {
  jesusVoiceURI: string | null;
  maleVoiceURI: string | null;
  femaleVoiceURI: string | null;
  jesusPitch: number;
  jesusRate: number;
}

const DEFAULT_VOICE_PREFS: VoicePrefs = {
  jesusVoiceURI: null,
  maleVoiceURI: null,
  femaleVoiceURI: null,
  jesusPitch: 0.85,
  jesusRate: 0.9,
};

// Known natural male & female English voice patterns across Windows/Edge, Chrome, macOS, iOS, Android
const MALE_VOICE_RE =
  /\b(daniel|george|arthur|oliver|christopher|guy|brian|andrew|ryan|eric|david|mark|richard|steffan|roger|aaron|fred|alex|nathan|thomas|matthew|william|james|luke|john|paul|michael|adam|liam|connor|davis|tony|jason|jacob|brandon|sam|wayne|mitchell|edward|alfie|rishi|male|man|lee|gordon|arthur|martin|alan|stephen|henry|charles|peter|joseph|robert|edwin)\b|google uk english male|en-(us|gb)-x-(tpd|iol|iom|gbb|gbd|rjs|tpf|lbc)/i;

const FEMALE_VOICE_RE =
  /\b(aria|jenny|emma|ava|sonia|libby|natasha|samantha|victoria|karen|moira|tessa|serena|allison|susan|zira|hazel|catherine|linda|michelle|sarah|claire|hannah|grace|emily|sophia|olivia|charlotte|fiona|veena|nancy|amber|ana|ashley|cora|elizabeth|jane|monica|ava|kate|martha|helen|joanna|kimberly|kendra|salli|ivy|ruth|amy|maya|female|woman)\b|google uk english female|^google us english$|en-(us|gb)-x-(sfg|tpc|iob|iog|fis|gba|gbc)/i;

function scoreVoiceQuality(v: SpeechSynthesisVoice): number {
  let score = 0;
  const name = v.name || '';
  if (/natural|neural|online/i.test(name)) score += 60;
  else if (/enhanced|premium|studio/i.test(name)) score += 45;
  else if (/google/i.test(name)) score += 35;
  else if (/siri|apple|microsoft/i.test(name)) score += 25;

  if (v.lang === 'en-GB') score += 10;
  else if (v.lang === 'en-US') score += 9;
  else if (v.lang.startsWith('en')) score += 5;

  if (/espeak|festival|compact|novelty|albert|bad news|bahh|bells|boing|bubbles|cellos|deranged|good news|hysterical|jester|organ|pipe|superstar|trinoids|whisper|zarvox/i.test(name)) {
    score -= 100;
  }
  return score;
}

export function classifyVoiceGender(v: SpeechSynthesisVoice): 'male' | 'female' | 'unknown' {
  const name = (v.name || '').trim();
  const uri = (v.voiceURI || '').trim();
  const combined = `${name} ${uri}`;
  if (MALE_VOICE_RE.test(combined)) return 'male';
  if (FEMALE_VOICE_RE.test(combined)) return 'female';
  return 'unknown';
}

export function inferSpeakerGender(speaker?: string): 'male' | 'female' {
  const s = (speaker ?? '').toLowerCase();
  if (s.includes('mary') || s.includes('martha') || s.includes('woman') || s.includes('female')) {
    return 'female';
  }
  return 'male';
}

function base64ToBlobUrl(base64: string, mimeType: string): string {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mimeType || 'audio/wav' });
  return URL.createObjectURL(blob);
}

interface CharacterTuning {
  rate: number;
  pitch: number;
  slotIndex: number;
}

const CHARACTER_TUNING: Record<string, CharacterTuning> = {
  narrator: { rate: 0.94, pitch: 0.96, slotIndex: 0 },
  jesus: { rate: 0.9, pitch: 0.85, slotIndex: 1 },
  peter: { rate: 0.98, pitch: 1.03, slotIndex: 2 },
  priest: { rate: 0.94, pitch: 0.9, slotIndex: 0 },
  man: { rate: 0.97, pitch: 1.0, slotIndex: 2 },
  mary: { rate: 0.92, pitch: 1.04, slotIndex: 0 },
  woman: { rate: 0.97, pitch: 1.12, slotIndex: 1 },
  martha: { rate: 0.93, pitch: 0.96, slotIndex: 2 },
  female: { rate: 0.95, pitch: 1.04, slotIndex: 0 },
};

class AudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private ambientOscs: OscillatorNode[] = [];
  private harpTimer: number | null = null;
  private harpStep = 0;
  private ambientEnabled = false;
  private sfxMuted = false;
  private unlocked = false;

  private voiceMode: VoiceMode = 'unlimited';
  private studioQuotaExhausted = false;

  // Real audio / speech state
  private currentAudio: HTMLAudioElement | null = null;
  private fetchAbort: AbortController | null = null;
  private blobCache = new Map<string, string>();
  private inflight = new Map<string, Promise<string>>();
  private fallbackTimer: number | null = null;
  private listeners = new Set<SpeechStateListener>();
  private detailListeners = new Set<SpeechDetailListener>();
  private speechGen = 0;

  private cachedVoices: SpeechSynthesisVoice[] = [];
  private voicesBound = false;
  private voiceListListeners = new Set<() => void>();
  private voicePrefs: VoicePrefs = { ...DEFAULT_VOICE_PREFS };

  private status: SpeechStatus = {
    speaking: false,
    loading: false,
    isJesus: false,
    speaker: null,
    voiceMode: 'unlimited',
    activeVoiceName: null,
  };

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem(VOICE_MODE_KEY);
        if (saved === 'studio' || saved === 'unlimited') {
          this.voiceMode = saved;
          this.status.voiceMode = saved;
        }
        const savedPrefs = localStorage.getItem(VOICE_PREFS_KEY);
        if (savedPrefs) {
          this.voicePrefs = { ...DEFAULT_VOICE_PREFS, ...(JSON.parse(savedPrefs) as Partial<VoicePrefs>) };
        }
      } catch {
        // ignore
      }
      this.bindVoices();
    }
  }

  private bindVoices(): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return;
    }
    const refresh = () => {
      try {
        const list = window.speechSynthesis.getVoices();
        const en = list.filter((v) => v.lang.toLowerCase().startsWith('en'));
        this.cachedVoices = en.length > 0 ? en : list;
        this.voiceListListeners.forEach((fn) => fn());
      } catch {
        this.cachedVoices = [];
      }
    };
    refresh();
    if (!this.voicesBound) {
      this.voicesBound = true;
      window.speechSynthesis.addEventListener?.('voiceschanged', refresh);
      if ('onvoiceschanged' in window.speechSynthesis) {
        window.speechSynthesis.onvoiceschanged = refresh;
      }
    }
  }

  public onVoicesChanged(listener: () => void): () => void {
    this.voiceListListeners.add(listener);
    this.bindVoices();
    return () => {
      this.voiceListListeners.delete(listener);
    };
  }

  public getAvailableEnglishVoices(): Array<{
    voice: SpeechSynthesisVoice;
    gender: 'male' | 'female' | 'unknown';
  }> {
    this.bindVoices();
    const list = [...this.cachedVoices].sort((a, b) => scoreVoiceQuality(b) - scoreVoiceQuality(a));
    return list.map((voice) => ({ voice, gender: classifyVoiceGender(voice) }));
  }

  public getVoicePrefs(): VoicePrefs {
    return { ...this.voicePrefs };
  }

  public setVoicePrefs(partial: Partial<VoicePrefs>): void {
    this.voicePrefs = { ...this.voicePrefs, ...partial };
    try {
      localStorage.setItem(VOICE_PREFS_KEY, JSON.stringify(this.voicePrefs));
    } catch {
      // ignore
    }
  }

  public resetVoicePrefs(): void {
    this.voicePrefs = { ...DEFAULT_VOICE_PREFS };
    try {
      localStorage.removeItem(VOICE_PREFS_KEY);
    } catch {
      // ignore
    }
  }

  public testVoice(role: 'jesus' | 'narrator' | 'mary'): void {
    this.unlock();
    const prevMode = this.voiceMode;
    this.voiceMode = 'unlimited';
    try {
      if (role === 'jesus') {
        this.speak('Come and see. Peace I leave with you.', {
          speaker: 'Jesus',
          gender: 'male',
          isJesus: true,
        });
      } else if (role === 'mary') {
        this.speak('Whatever He says to you, do it.', {
          speaker: 'Mary',
          gender: 'female',
          isJesus: false,
        });
      } else {
        this.speak('In the beginning was the Word, and the Word was with God.', {
          speaker: 'Narrator',
          gender: 'male',
          isJesus: false,
        });
      }
    } finally {
      this.voiceMode = prevMode;
    }
  }

  public getVoiceMode(): VoiceMode {
    return this.voiceMode;
  }

  public setVoiceMode(mode: VoiceMode): void {
    this.voiceMode = mode;
    if (mode === 'studio') {
      this.studioQuotaExhausted = false;
    }
    try {
      localStorage.setItem(VOICE_MODE_KEY, mode);
    } catch {
      // ignore
    }
    this.emitStatus({
      ...this.status,
      voiceMode: mode,
    });
  }

  private selectVoiceForCharacter(
    speaker: string,
    gender: 'male' | 'female'
  ): { voice: SpeechSynthesisVoice | null; rate: number; pitch: number } {
    this.bindVoices();
    let all: SpeechSynthesisVoice[] = [];
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const live = window.speechSynthesis.getVoices();
      const en = live.filter((v) => v.lang.toLowerCase().startsWith('en'));
      all = en.length > 0 ? en : live;
    }
    if (all.length === 0) all = this.cachedVoices;

    const key = speaker.trim().toLowerCase();
    const isJesus = key === 'jesus';
    const tuning =
      CHARACTER_TUNING[key] ??
      (gender === 'female' ? CHARACTER_TUNING.female : CHARACTER_TUNING.man);

    const baseRate = isJesus ? this.voicePrefs.jesusRate : tuning.rate;
    const basePitch = isJesus ? this.voicePrefs.jesusPitch : tuning.pitch;

    if (all.length === 0) {
      return { voice: null, rate: baseRate, pitch: basePitch };
    }

    // 1. Respect explicit user Voice Picker overrides first!
    const overrideURI = isJesus
      ? this.voicePrefs.jesusVoiceURI || this.voicePrefs.maleVoiceURI
      : gender === 'female'
        ? this.voicePrefs.femaleVoiceURI
        : this.voicePrefs.maleVoiceURI;

    if (overrideURI) {
      const matched = all.find((v) => v.voiceURI === overrideURI || v.name === overrideURI);
      if (matched) {
        return { voice: matched, rate: baseRate, pitch: basePitch };
      }
    }

    // 2. Otherwise auto-cast preferring real male voices for men/Jesus and female voices for women
    const sorted = [...all].sort((a, b) => scoreVoiceQuality(b) - scoreVoiceQuality(a));
    const malePool = sorted.filter((v) => classifyVoiceGender(v) === 'male');
    const femalePool = sorted.filter((v) => classifyVoiceGender(v) === 'female');
    const unknownPool = sorted.filter((v) => classifyVoiceGender(v) === 'unknown');

    let chosen: SpeechSynthesisVoice | null = null;
    if (gender === 'male') {
      if (malePool.length > 0) {
        chosen = malePool[tuning.slotIndex % malePool.length];
      } else if (unknownPool.length > 0) {
        chosen = unknownPool[tuning.slotIndex % unknownPool.length];
      } else {
        chosen = sorted[0] ?? null;
      }
    } else {
      if (femalePool.length > 0) {
        chosen = femalePool[tuning.slotIndex % femalePool.length];
      } else if (unknownPool.length > 0) {
        chosen = unknownPool[tuning.slotIndex % unknownPool.length];
      } else {
        chosen = sorted[0] ?? null;
      }
    }

    // 3. Apply clear deep pitch shift whenever the device lacks a matching male voice
    let pitch = basePitch;
    if (chosen) {
      const actualGender = classifyVoiceGender(chosen);
      if (gender === 'male' && actualGender === 'female') {
        pitch = isJesus ? 0.68 : 0.74;
      } else if (gender === 'male' && actualGender === 'unknown') {
        pitch = isJesus ? Math.min(basePitch, 0.76) : Math.min(basePitch, 0.82);
      } else if (gender === 'female' && actualGender === 'male') {
        pitch = Math.min(1.42, basePitch + 0.28);
      }
    }

    return { voice: chosen, rate: baseRate, pitch };
  }

  public unlock(): void {
    if (this.unlocked && this.ctx?.state === 'running') return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        if (!this.ctx) {
          this.ctx = new AudioCtx();
          this.masterGain = this.ctx.createGain();
          this.masterGain.gain.value = this.sfxMuted ? 0 : 0.45;
          this.masterGain.connect(this.ctx.destination);
        }
        if (this.ctx.state === 'suspended') {
          void this.ctx.resume().catch(() => {});
        }
      }
      this.unlocked = true;
    } catch {
      // Ignore environments without Web Audio
    }
  }

  public isMuted(): boolean {
    return this.sfxMuted;
  }

  public setMuted(muted: boolean): void {
    this.sfxMuted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        muted ? 0 : 0.45,
        this.ctx.currentTime,
        0.08
      );
    }
    if (this.currentAudio) {
      this.currentAudio.muted = muted;
    }
    if (muted) {
      this.stopSpeech();
      this.stopAmbient();
    } else if (this.ambientEnabled) {
      this.startAmbient();
    }
  }

  public isAmbientPlaying(): boolean {
    return this.ambientEnabled && !this.sfxMuted;
  }

  public toggleAmbient(): boolean {
    this.unlock();
    this.ambientEnabled = !this.ambientEnabled;
    if (this.ambientEnabled && !this.sfxMuted) {
      this.startAmbient();
    } else {
      this.stopAmbient();
    }
    return this.ambientEnabled;
  }

  private playHarpPluck(freq: number): void {
    if (!this.ctx || !this.masterGain || this.sfxMuted || this.ctx.state !== 'running') return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const overtone = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      overtone.type = 'sine';
      overtone.frequency.setValueAtTime(freq * 2, now);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1100, now);
      filter.frequency.exponentialRampToValueAtTime(340, now + 2.4);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.068, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + 2.9);

      const otGain = this.ctx.createGain();
      otGain.gain.value = 0.25;

      osc.connect(filter);
      overtone.connect(otGain);
      otGain.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);

      osc.start(now);
      overtone.start(now);
      osc.stop(now + 3.0);
      overtone.stop(now + 3.0);
    } catch {
      // ignore
    }
  }

  private startAmbient(): void {
    if (!this.ctx || !this.masterGain || this.ambientOscs.length > 0) return;
    try {
      const now = this.ctx.currentTime;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.038, now + 1.4);

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      filter.Q.value = 1.0;

      const freqs = [146.83, 220.0, 293.66];
      const oscs: OscillatorNode[] = [];
      for (let i = 0; i < freqs.length; i++) {
        const osc = this.ctx.createOscillator();
        osc.type = i === 0 ? 'sine' : 'triangle';
        osc.frequency.value = freqs[i];
        osc.detune.value = (i - 1) * 3.0;

        const oscGain = this.ctx.createGain();
        oscGain.gain.value = i === 0 ? 0.55 : i === 1 ? 0.3 : 0.14;
        osc.connect(oscGain);
        oscGain.connect(filter);
        osc.start(now);
        oscs.push(osc);
      }

      filter.connect(gain);
      gain.connect(this.masterGain);
      this.ambientGain = gain;
      this.ambientOscs = oscs;

      // Peaceful ambient harp arpeggio in D major pentatonic / modal progression
      const arpNotes = [
        293.66, 369.99, 440.0, 587.33,
        246.94, 369.99, 440.0, 493.88,
        196.0, 293.66, 369.99, 440.0,
        220.0, 329.63, 440.0, 554.37,
      ];
      this.harpStep = 0;
      this.playHarpPluck(arpNotes[0]);
      this.harpTimer = window.setInterval(() => {
        if (!this.ambientEnabled || this.sfxMuted) return;
        this.harpStep = (this.harpStep + 1) % arpNotes.length;
        this.playHarpPluck(arpNotes[this.harpStep]);
      }, 1350);
    } catch {
      // ignore
    }
  }

  private stopAmbient(): void {
    if (this.harpTimer !== null) {
      window.clearInterval(this.harpTimer);
      this.harpTimer = null;
    }
    if (!this.ctx || this.ambientOscs.length === 0) return;
    const now = this.ctx.currentTime;
    const oscs = this.ambientOscs;
    const gain = this.ambientGain;
    this.ambientOscs = [];
    this.ambientGain = null;

    try {
      if (gain) {
        gain.gain.cancelScheduledValues(now);
        gain.gain.setTargetAtTime(0.0001, now, 0.25);
      }
      window.setTimeout(() => {
        for (const osc of oscs) {
          try {
            osc.stop();
            osc.disconnect();
          } catch {
            // ignore
          }
        }
        try {
          gain?.disconnect();
        } catch {
          // ignore
        }
      }, 650);
    } catch {
      // ignore
    }
  }

  public playClick(): void {
    if (this.sfxMuted) return;
    this.unlock();
    if (!this.ctx || !this.masterGain) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(340, now + 0.06);
      gain.gain.setValueAtTime(0.075, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.07);
    } catch {
      // ignore
    }
  }

  public playFootstep(): void {
    if (this.sfxMuted) return;
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    try {
      const now = this.ctx.currentTime;
      const bufferSize = Math.floor(this.ctx.sampleRate * 0.05);
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.35));
      }
      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 320 + Math.random() * 140;
      filter.Q.value = 1.4;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.045, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      noise.start(now);
    } catch {
      // ignore
    }
  }

  public playMiracleChime(): void {
    if (this.sfxMuted) return;
    this.unlock();
    if (!this.ctx || !this.masterGain) return;
    try {
      const now = this.ctx.currentTime;
      const notes = [293.66, 369.99, 440.0, 587.33, 739.99];
      notes.forEach((freq, idx) => {
        if (!this.ctx || !this.masterGain) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        const start = now + idx * 0.095;
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(0.11, start + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.0008, start + 1.35);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(start);
        osc.stop(start + 1.4);
      });
    } catch {
      // ignore
    }
  }

  public playQuizResult(correct: boolean): void {
    if (this.sfxMuted) return;
    this.unlock();
    if (!this.ctx || !this.masterGain) return;
    try {
      const now = this.ctx.currentTime;
      const notes = correct ? [440, 554.37, 659.25] : [261.63, 220];
      notes.forEach((freq, idx) => {
        if (!this.ctx || !this.masterGain) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = correct ? 'sine' : 'triangle';
        const t = now + idx * 0.09;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.11, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + (correct ? 0.35 : 0.25));
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(t);
        osc.stop(t + 0.4);
      });
    } catch {
      // ignore
    }
  }

  public onSpeechState(listener: SpeechStateListener): () => void {
    this.listeners.add(listener);
    listener(this.status.speaking, this.status.isJesus);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public onSpeechDetail(listener: SpeechDetailListener): () => void {
    this.detailListeners.add(listener);
    listener(this.status);
    return () => {
      this.detailListeners.delete(listener);
    };
  }

  private emitStatus(next: SpeechStatus): void {
    this.status = next;
    this.listeners.forEach((fn) => fn(next.speaking, next.isJesus));
    this.detailListeners.forEach((fn) => fn(next));
  }

  public isSpeaking(): boolean {
    return this.status.speaking;
  }

  public isJesusSpeaking(): boolean {
    return this.status.isJesus;
  }

  private makeCacheKey(text: string, speaker: string, gender: string): string {
    return `${speaker.toLowerCase()}::${gender}::${text.trim()}`;
  }

  private async fetchVoiceUrl(
    text: string,
    speaker: string,
    gender: 'male' | 'female',
    signal?: AbortSignal
  ): Promise<string> {
    const key = this.makeCacheKey(text, speaker, gender);
    const cached = this.blobCache.get(key);
    if (cached) return cached;

    const existing = this.inflight.get(key);
    if (existing) return existing;

    const promise = (async () => {
      const response = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: text.trim(), speaker, gender }),
        signal,
      });

      if (!response.ok) {
        let msg = `Voice request failed (${response.status}).`;
        try {
          const data = (await response.json()) as { error?: string };
          if (data?.error) msg = data.error;
        } catch {
          // ignore
        }
        const err = new Error(msg) as Error & { status?: number };
        err.status = response.status;
        throw err;
      }

      const data = (await response.json()) as {
        audioBase64?: string;
        mimeType?: string;
      };
      if (!data?.audioBase64) {
        throw new Error('Voice server returned empty audio.');
      }

      const url = base64ToBlobUrl(data.audioBase64, data.mimeType || 'audio/wav');
      this.blobCache.set(key, url);
      return url;
    })().finally(() => {
      this.inflight.delete(key);
    });

    this.inflight.set(key, promise);
    return promise;
  }

  public prefetch(
    text: string,
    opts?: { speaker?: VoiceSpeaker; gender?: 'male' | 'female' }
  ): void {
    // Only prefetch server audio when Studio AI Voices are explicitly chosen & available
    if (this.voiceMode !== 'studio' || this.studioQuotaExhausted || this.sfxMuted) {
      return;
    }
    const cleaned = text.trim();
    if (!cleaned) return;
    const speaker = opts?.speaker ?? 'Narrator';
    const gender = opts?.gender ?? inferSpeakerGender(speaker);
    void this.fetchVoiceUrl(cleaned, speaker, gender).catch(() => {
      // silent background prefetch
    });
  }

  public stopSpeech(): void {
    this.speechGen += 1;
    if (this.fallbackTimer !== null) {
      window.clearTimeout(this.fallbackTimer);
      this.fallbackTimer = null;
    }
    if (this.fetchAbort) {
      this.fetchAbort.abort();
      this.fetchAbort = null;
    }
    if (this.currentAudio) {
      try {
        this.currentAudio.pause();
        this.currentAudio.src = '';
      } catch {
        // ignore
      }
      this.currentAudio = null;
    }
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    } catch {
      // ignore
    }
    if (this.status.speaking || this.status.loading) {
      this.emitStatus({
        speaking: false,
        loading: false,
        isJesus: false,
        speaker: null,
        voiceMode: this.voiceMode,
        activeVoiceName: null,
      });
    }
  }

  private speakUnlimited(
    gen: number,
    text: string,
    speaker: string,
    gender: 'male' | 'female',
    isJesus: boolean,
    opts?: SpeakOptions
  ): void {
    const { voice, rate, pitch } = this.selectVoiceForCharacter(speaker, gender);
    const words = text.split(/\s+/).length;
    const estimatedMs = Math.max(1800, Math.min(60000, (words / (2.35 * rate)) * 1000 + 800));

    let finished = false;
    const finish = () => {
      if (finished || gen !== this.speechGen) return;
      finished = true;
      if (this.fallbackTimer !== null) {
        window.clearTimeout(this.fallbackTimer);
        this.fallbackTimer = null;
      }
      this.emitStatus({
        speaking: false,
        loading: false,
        isJesus: false,
        speaker: null,
        voiceMode: this.voiceMode,
        activeVoiceName: null,
      });
      opts?.onEnd?.();
    };

    if (
      typeof window === 'undefined' ||
      !('speechSynthesis' in window) ||
      this.sfxMuted
    ) {
      this.emitStatus({
        speaking: true,
        loading: false,
        isJesus,
        speaker,
        voiceMode: this.voiceMode,
        activeVoiceName: voice?.name ?? 'Unlimited Voice',
      });
      opts?.onStart?.();
      this.fallbackTimer = window.setTimeout(finish, estimatedMs);
      return;
    }

    try {
      const synth = window.speechSynthesis;
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = rate;
      utterance.pitch = pitch;
      utterance.lang = voice?.lang || 'en-US';
      if (voice) utterance.voice = voice;

      utterance.onstart = () => {
        if (gen !== this.speechGen) return;
        this.emitStatus({
          speaking: true,
          loading: false,
          isJesus,
          speaker,
          voiceMode: this.voiceMode,
          activeVoiceName: voice?.name ?? 'Device Voice',
        });
        opts?.onStart?.();
      };
      utterance.onend = finish;
      utterance.onerror = finish;

      this.emitStatus({
        speaking: true,
        loading: false,
        isJesus,
        speaker,
        voiceMode: this.voiceMode,
        activeVoiceName: voice?.name ?? 'Device Voice',
      });
      opts?.onStart?.();
      try {
        synth.resume();
      } catch {
        // ignore
      }
      synth.speak(utterance);

      // Guardrail timer for WebViews that occasionally skip onend
      this.fallbackTimer = window.setTimeout(finish, estimatedMs + 4000);
    } catch {
      this.fallbackTimer = window.setTimeout(finish, estimatedMs);
    }
  }

  public speak(text: string, opts?: SpeakOptions): void {
    this.unlock();
    this.stopSpeech();

    const gen = ++this.speechGen;
    const cleaned = text.trim();
    if (!cleaned) {
      opts?.onEnd?.();
      return;
    }

    const speaker = opts?.speaker ?? (opts?.isJesus ? 'Jesus' : 'Narrator');
    const isJesus = opts?.isJesus ?? speaker.toLowerCase() === 'jesus';
    const gender = opts?.gender ?? inferSpeakerGender(speaker);

    // Unlimited mode (DEFAULT): zero daily cap, works offline, distinct male/female voices
    if (this.voiceMode === 'unlimited' || this.studioQuotaExhausted) {
      this.speakUnlimited(gen, cleaned, speaker, gender, isJesus, opts);
      return;
    }

    // Studio AI Voice mode (with instant fallback to unlimited voices if quota is reached)
    this.emitStatus({
      speaking: false,
      loading: true,
      isJesus,
      speaker,
      voiceMode: this.voiceMode,
      activeVoiceName: 'Studio AI Voice',
    });

    const controller = new AbortController();
    this.fetchAbort = controller;

    void (async () => {
      try {
        const audioUrl = await this.fetchVoiceUrl(
          cleaned,
          speaker,
          gender,
          controller.signal
        );
        if (gen !== this.speechGen) return;

        const audio = new Audio(audioUrl);
        audio.muted = this.sfxMuted;
        audio.preload = 'auto';
        this.currentAudio = audio;

        let settled = false;
        const finish = () => {
          if (settled || gen !== this.speechGen) return;
          settled = true;
          this.currentAudio = null;
          this.emitStatus({
            speaking: false,
            loading: false,
            isJesus: false,
            speaker: null,
            voiceMode: this.voiceMode,
            activeVoiceName: null,
          });
          opts?.onEnd?.();
        };

        audio.onplaying = () => {
          if (gen !== this.speechGen) return;
          this.emitStatus({
            speaking: true,
            loading: false,
            isJesus,
            speaker,
            voiceMode: this.voiceMode,
            activeVoiceName: 'Studio AI Voice',
          });
          opts?.onStart?.();
        };
        audio.onended = finish;
        audio.onerror = () => {
          if (settled || gen !== this.speechGen) return;
          settled = true;
          this.currentAudio = null;
          this.speakUnlimited(gen, cleaned, speaker, gender, isJesus, opts);
        };

        await audio.play();
      } catch (err) {
        if (gen !== this.speechGen) return;
        if (err instanceof DOMException && err.name === 'AbortError') return;

        const status = (err as { status?: number })?.status;
        if (status === 429 || status === 503 || status === 403 || status === 500) {
          this.studioQuotaExhausted = true;
          opts?.onNotice?.(
            'Studio AI voice quota reached — switched seamlessly to Unlimited Voices so playback continues without limits.'
          );
        } else {
          opts?.onNotice?.(
            'Switched to Unlimited Voices for uninterrupted playback.'
          );
        }
        this.speakUnlimited(gen, cleaned, speaker, gender, isJesus, opts);
      }
    })();
  }
}

export const audioManager = new AudioManager();
