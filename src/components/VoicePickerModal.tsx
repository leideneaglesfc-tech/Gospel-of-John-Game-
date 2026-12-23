import React, { useEffect, useMemo, useState } from 'react';
import { Play, RotateCcw, Sliders, X } from 'lucide-react';
import { audioManager, VoiceMode, VoicePrefs } from '../audioManager';

interface VoicePickerModalProps {
  open: boolean;
  onClose: () => void;
  onVoiceModeChange?: (mode: VoiceMode) => void;
}

export const VoicePickerModal: React.FC<VoicePickerModalProps> = ({
  open,
  onClose,
  onVoiceModeChange,
}) => {
  const [voices, setVoices] = useState(() => audioManager.getAvailableEnglishVoices());
  const [prefs, setPrefs] = useState<VoicePrefs>(() => audioManager.getVoicePrefs());
  const [voiceMode, setVoiceMode] = useState<VoiceMode>(() => audioManager.getVoiceMode());
  const [lastTested, setLastTested] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const sync = () => {
      setVoices(audioManager.getAvailableEnglishVoices());
      setPrefs(audioManager.getVoicePrefs());
      setVoiceMode(audioManager.getVoiceMode());
    };
    sync();
    const unsub = audioManager.onVoicesChanged(sync);
    // Re-poll once shortly after open for browsers that populate getVoices() lazily
    const t = window.setTimeout(sync, 450);
    return () => {
      unsub();
      window.clearTimeout(t);
    };
  }, [open]);

  const grouped = useMemo(() => {
    const male = voices.filter((v) => v.gender === 'male');
    const female = voices.filter((v) => v.gender === 'female');
    const other = voices.filter((v) => v.gender === 'unknown');
    return { male, female, other };
  }, [voices]);

  if (!open) return null;

  const updatePref = (patch: Partial<VoicePrefs>) => {
    audioManager.setVoicePrefs(patch);
    setPrefs(audioManager.getVoicePrefs());
  };

  const handleTest = (role: 'jesus' | 'narrator' | 'mary', label: string) => {
    audioManager.playClick();
    setLastTested(label);
    audioManager.testVoice(role);
  };

  const renderSelect = (
    id: string,
    label: string,
    value: string | null,
    onChange: (val: string | null) => void,
    role: 'jesus' | 'narrator' | 'mary'
  ) => (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-xs font-semibold uppercase tracking-wider text-[#6e4b12]">
        {label}
      </label>
      <div className="flex items-center gap-2">
        <select
          id={id}
          value={value ?? ''}
          onChange={(e) => onChange(e.target.value || null)}
          className="min-h-[42px] min-w-0 flex-1 rounded-md border border-[#c9b48d] bg-[#fdfaf3] px-3 text-sm text-[#241b12] focus:border-[#9a6c1f] focus:outline-none"
        >
          <option value="">Auto-Select Best Match</option>
          {grouped.male.length > 0 && (
            <optgroup label={`Male Voices (${grouped.male.length})`}>
              {grouped.male.map(({ voice }) => (
                <option key={voice.voiceURI} value={voice.voiceURI}>
                  {voice.name} ({voice.lang})
                </option>
              ))}
            </optgroup>
          )}
          {grouped.other.length > 0 && (
            <optgroup label={`Other Device Voices (${grouped.other.length})`}>
              {grouped.other.map(({ voice }) => (
                <option key={voice.voiceURI} value={voice.voiceURI}>
                  {voice.name} ({voice.lang})
                </option>
              ))}
            </optgroup>
          )}
          {grouped.female.length > 0 && (
            <optgroup label={`Female Voices (${grouped.female.length})`}>
              {grouped.female.map(({ voice }) => (
                <option key={voice.voiceURI} value={voice.voiceURI}>
                  {voice.name} ({voice.lang})
                </option>
              ))}
            </optgroup>
          )}
        </select>

        <button
          type="button"
          onClick={() => handleTest(role, label)}
          className="flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-md bg-[#9a6c1f] px-3.5 text-xs font-semibold text-[#f5efe2] transition-colors hover:bg-[#825918]"
        >
          <Play className="h-3.5 w-3.5 fill-current" />
          Test
        </button>
      </div>
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#120d08]/78 px-4"
      role="dialog"
      aria-modal="true"
      aria-label="Voice Settings"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#b58d3e]/60 bg-[#f7f0e1] text-[#241b12] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#d8c8aa] bg-[#ebe1cc] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Sliders className="h-4 w-4 text-[#6e4b12]" />
            <h2 className="font-display text-lg font-semibold">Voice Settings & Casting</h2>
          </div>
          <button
            type="button"
            onClick={() => {
              audioManager.playClick();
              onClose();
            }}
            aria-label="Close voice settings"
            className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-md text-[#5d4728] hover:bg-[#dfd0b3]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          {/* Voice Engine Switch */}
          <div className="grid grid-cols-2 gap-2 rounded-lg border border-[#d8c8aa] bg-[#efe6d4] p-1">
            <button
              type="button"
              onClick={() => {
                audioManager.setVoiceMode('unlimited');
                setVoiceMode('unlimited');
                onVoiceModeChange?.('unlimited');
              }}
              className={`min-h-[38px] rounded-md text-xs font-semibold transition-colors ${
                voiceMode === 'unlimited'
                  ? 'bg-[#9a6c1f] text-[#f5efe2]'
                  : 'text-[#5d4728] hover:bg-[#e5d8be]'
              }`}
            >
              Device Voices (Unlimited)
            </button>
            <button
              type="button"
              onClick={() => {
                audioManager.setVoiceMode('studio');
                setVoiceMode('studio');
                onVoiceModeChange?.('studio');
              }}
              className={`min-h-[38px] rounded-md text-xs font-semibold transition-colors ${
                voiceMode === 'studio'
                  ? 'bg-[#9a6c1f] text-[#f5efe2]'
                  : 'text-[#5d4728] hover:bg-[#e5d8be]'
              }`}
            >
              Studio AI Voices
            </button>
          </div>

          {grouped.male.length === 0 && (
            <div className="rounded-lg border border-[#c9884b]/60 bg-[#f6e6cf] p-3 text-xs leading-relaxed text-[#5c3d15]">
              <strong>No labeled male voice detected on this device/browser</strong> ({voices.length} voice{voices.length === 1 ? '' : 's'} found).
              The app automatically deepens the pitch for Jesus and men—or switch to <strong>Studio AI Voices</strong> above, or pick any voice manually below and lower Jesus’ pitch slider.
            </div>
          )}

          {grouped.male.length > 0 && (
            <p className="text-xs text-[#5d5041]">
              Found <strong>{grouped.male.length} male</strong> and <strong>{grouped.female.length} female</strong> voice{grouped.female.length === 1 ? '' : 's'} on your device. Choose any voice below or test each role.
            </p>
          )}

          {renderSelect(
            'voice-jesus',
            'Jesus Voice (Male)',
            prefs.jesusVoiceURI,
            (v) => updatePref({ jesusVoiceURI: v }),
            'jesus'
          )}

          {renderSelect(
            'voice-men',
            'Narrator, John the Baptist & Men',
            prefs.maleVoiceURI,
            (v) => updatePref({ maleVoiceURI: v }),
            'narrator'
          )}

          {renderSelect(
            'voice-women',
            'Mary, Martha & Women',
            prefs.femaleVoiceURI,
            (v) => updatePref({ femaleVoiceURI: v }),
            'mary'
          )}

          {/* Jesus Pitch & Rate sliders */}
          <div className="grid grid-cols-2 gap-4 rounded-lg border border-[#e0d1b5] bg-[#efe6d4] p-3.5">
            <div>
              <div className="flex justify-between text-xs font-semibold text-[#5d4728]">
                <label htmlFor="jesus-pitch">Jesus Pitch</label>
                <span>{prefs.jesusPitch.toFixed(2)}</span>
              </div>
              <input
                id="jesus-pitch"
                type="range"
                min={0.55}
                max={1.1}
                step={0.05}
                value={prefs.jesusPitch}
                onChange={(e) => updatePref({ jesusPitch: Number(e.target.value) })}
                className="mt-1.5 w-full accent-[#9a6c1f]"
              />
            </div>
            <div>
              <div className="flex justify-between text-xs font-semibold text-[#5d4728]">
                <label htmlFor="jesus-rate">Jesus Speed</label>
                <span>{prefs.jesusRate.toFixed(2)}</span>
              </div>
              <input
                id="jesus-rate"
                type="range"
                min={0.75}
                max={1.1}
                step={0.05}
                value={prefs.jesusRate}
                onChange={(e) => updatePref({ jesusRate: Number(e.target.value) })}
                className="mt-1.5 w-full accent-[#9a6c1f]"
              />
            </div>
          </div>

          {lastTested && (
            <div className="text-center text-xs text-[#6e4b12]">
              Testing: <strong>{lastTested}</strong>
            </div>
          )}

          <div className="flex items-center justify-between border-t border-[#d8c8aa] pt-3">
            <button
              type="button"
              onClick={() => {
                audioManager.playClick();
                audioManager.resetVoicePrefs();
                setPrefs(audioManager.getVoicePrefs());
              }}
              className="flex min-h-[40px] items-center gap-1.5 rounded-md border border-[#cbb794] bg-[#fdfaf3] px-3 text-xs font-semibold text-[#5d4728] hover:bg-[#ebe1cc]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Auto-Cast
            </button>

            <button
              type="button"
              onClick={() => {
                audioManager.playClick();
                onClose();
              }}
              className="min-h-[40px] rounded-md bg-[#9a6c1f] px-5 text-sm font-semibold text-[#f5efe2] hover:bg-[#825918]"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
