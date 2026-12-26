import { Compass, X } from 'lucide-react';
import { OPEN_WORLD_IDEAS } from '../game/types';

interface IdeaDeckModalProps {
  onClose: () => void;
  onPlayNow: () => void;
}

export function IdeaDeckModal({ onClose, onPlayNow }: IdeaDeckModalProps) {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 sm:p-6"
      style={{ backgroundColor: 'rgba(10, 22, 31, 0.72)' }}
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[86vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#d8b06a]/30 text-[#f6efe2] shadow-2xl"
        style={{ backgroundColor: 'rgba(16, 31, 41, 0.96)' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#f6efe2]/10 px-6 py-4">
          <div className="flex items-center gap-3">
            <Compass className="h-5 w-5 text-[#e8a84a]" />
            <div>
              <h2 className="font-display text-lg font-semibold tracking-wide text-[#f6efe2]">
                5 Ide Game Open World
              </h2>
              <p className="text-xs text-[#c7beab]">
                Konsep dunia terbuka bernuansa Nusantara — satu sudah bisa langsung dimainkan
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup daftar ide"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[#f6efe2]/15 text-[#d7cfbe] transition-colors hover:border-[#e8a84a]/60 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Idea List */}
        <div className="grid gap-3.5 overflow-y-auto p-6 sm:grid-cols-2">
          {OPEN_WORLD_IDEAS.map((idea) => (
            <div
              key={idea.id}
              className={`flex flex-col justify-between rounded-xl border p-4 ${
                idea.playableHere
                  ? 'border-[#e8a84a]/55 sm:col-span-2'
                  : 'border-[#f6efe2]/12'
              }`}
              style={{
                backgroundColor: idea.playableHere
                  ? 'rgba(34, 49, 54, 0.92)'
                  : 'rgba(22, 39, 50, 0.85)',
              }}
            >
              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <span
                    className="text-[11px] font-semibold uppercase tracking-widest"
                    style={{ color: idea.accent }}
                  >
                    {idea.genre}
                  </span>
                  {idea.playableHere && (
                    <span className="rounded border border-[#e8a84a]/50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#f3cb7e]">
                      Dapat Dimainkan
                    </span>
                  )}
                </div>
                <h3 className="font-display text-base font-semibold text-[#f8f2e6]">
                  {idea.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#d9d0be]">
                  {idea.tagline}
                </p>

                <dl className="mt-3 space-y-1.5 border-t border-[#f6efe2]/10 pt-2.5 text-[11px] leading-snug text-[#bfb6a4]">
                  <div>
                    <dt className="inline font-semibold text-[#e5dcc9]">Dunia: </dt>
                    <dd className="inline">{idea.world}</dd>
                  </div>
                  <div>
                    <dt className="inline font-semibold text-[#e5dcc9]">Inti Bermain: </dt>
                    <dd className="inline">{idea.coreLoop}</dd>
                  </div>
                  <div>
                    <dt className="inline font-semibold text-[#e5dcc9]">Fitur Khas: </dt>
                    <dd className="inline">{idea.signatureMechanic}</dd>
                  </div>
                </dl>
              </div>

              {idea.playableHere && (
                <div className="mt-4 flex justify-end">
                  <button
                    type="button"
                    onClick={onPlayNow}
                    className="cursor-pointer rounded-lg bg-[#e09d3e] px-4 py-2 text-xs font-semibold uppercase tracking-wider text-[#14222c] transition-colors hover:bg-[#f0b457]"
                  >
                    Mainkan Sekarang
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
