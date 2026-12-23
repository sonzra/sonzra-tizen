import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Music,
  ArrowLeft,
  Activity,
  Shuffle,
  SkipBack,
  Play,
  Pause,
  SkipForward,
  Repeat,
  Repeat1,
  Heart,
  ListMusic,
  List,
  Radio,
  Mic2,
  RotateCcw,
} from 'lucide-react';
import { Track } from '../types/music';
import { usePlayer } from '../context/PlayerContext';
import { useSpatialNav } from '../navigation/SpatialNavigationContext';
import { Focusable } from '../navigation/Focusable';

function formatTime(seconds: number): string {
  if (!seconds || isNaN(seconds)) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

interface CompactQueueRowProps {
  track: Track;
  indexNumber: number;
  focusId: string;
  fallbackArtwork?: string;
  onSelect: (trackId: string) => void;
}

const CompactQueueRow = React.memo<CompactQueueRowProps>(
  ({ track, indexNumber, focusId, fallbackArtwork, onSelect }) => {
    const handleEnterOrClick = useCallback(() => {
      onSelect(track.id);
    }, [onSelect, track.id]);

    return (
      <Focusable
        focusId={focusId}
        group="now-playing-queue"
        className="w-full rounded-xl cursor-pointer"
        onFocus={(el) => {
          (el || document.getElementById(`tv-node-${focusId}`))?.scrollIntoView({
            block: 'nearest',
            inline: 'nearest',
          });
        }}
        onEnter={handleEnterOrClick}
        onClick={handleEnterOrClick}
      >
        {({ isFocused }) => (
          <div
            className={`grid grid-cols-[44px_40px_1.6fr_1fr_1fr_72px] items-center gap-4 px-4 py-2 rounded-xl transition-all cursor-pointer ${
              isFocused
                ? 'bg-surface-container-high ring-2 ring-secondary shadow-[0_0_18px_rgba(73,220,202,0.45)] scale-[1.01]'
                : 'bg-white/[0.02] border border-white/[0.04] hover:bg-surface-container-high/60'
            }`}
          >
            <span
              className={`font-mono text-xs text-center ${
                isFocused ? 'text-secondary font-bold' : 'text-outline'
              }`}
            >
              {String(indexNumber).padStart(2, '0')}
            </span>
            <div className="w-9 h-9 rounded-lg overflow-hidden bg-surface-container-highest shrink-0 border border-white/[0.06]">
              <img
                className="w-full h-full object-cover"
                src={track.artworkUrl || fallbackArtwork || './sonzra-mark.svg'}
                alt={track.title}
                onError={(e) => {
                  (e.target as HTMLImageElement).src = './sonzra-mark.svg';
                }}
              />
            </div>
            <span
              className={`text-[15px] font-bold truncate ${
                isFocused ? 'text-secondary' : 'text-on-surface'
              }`}
            >
              {track.title}
            </span>
            <span className="text-sm text-on-surface-variant truncate">{track.artist}</span>
            <span className="text-sm text-outline truncate">{track.album}</span>
            <span
              className={`text-sm font-mono tabular-nums text-right ${
                isFocused ? 'text-secondary font-bold' : 'text-outline'
              }`}
            >
              {formatTime(track.duration)}
            </span>
          </div>
        )}
      </Focusable>
    );
  }
);
CompactQueueRow.displayName = 'CompactQueueRow';

export const NowPlayingView: React.FC = () => {
  const {
    currentTrack,
    queue,
    history,
    currentIndex,
    playbackStatus,
    currentTime,
    duration,
    shuffle,
    repeat,
    radioEnabled,
    togglePlayPause,
    next,
    prev,
    seek,
    toggleShuffle,
    cycleRepeat,
    toggleRadio,
    playTracks,
    playTrack,
    lyrics,
    lyricsLoading,
    lyricsFollowing,
    setLyricsFollowing,
    loadLyrics,
  } = usePlayer();

  const { goBack, goToView } = useSpatialNav();
  const [isFavorite, setIsFavorite] = useState<boolean>(false);
  const [isScrubbing, setIsScrubbing] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'queue' | 'lyrics' | 'full-queue'>('queue');

  const handleSelectQueueTrack = useCallback(
    (trackId: string) => {
      if (currentTrack && trackId === currentTrack.id) {
        togglePlayPause();
        return;
      }
      if (queue.length > 0) {
        const targetIdx = queue.findIndex((t) => t.id === trackId);
        if (targetIdx >= 0) {
          playTracks(queue, targetIdx);
          return;
        }
      }
      const historyTrack = history.find((t) => t.id === trackId);
      if (historyTrack) {
        playTrack(historyTrack);
        return;
      }
      const fullList = currentTrack ? [currentTrack, ...queue] : queue;
      const targetIdx = fullList.findIndex((t) => t.id === trackId);
      playTracks(fullList, targetIdx >= 0 ? targetIdx : 0);
    },
    [queue, history, currentTrack, playTracks, playTrack, togglePlayPause]
  );

  const handleSwitchToLyrics = useCallback(() => {
    setActiveTab('lyrics');
    if (currentTrack?.id) {
      loadLyrics(currentTrack.id);
    }
  }, [currentTrack?.id, loadLyrics]);

  const handleSwitchToQueue = useCallback(() => {
    setActiveTab('queue');
  }, []);

  const handleSwitchToFullQueue = useCallback(() => {
    setActiveTab('full-queue');
  }, []);

  // Build 5-slot proportional coverflow carousel items (prev2, prev1, current, next1, next2)
  const carouselSlots = useMemo(() => {
    if (!currentTrack) return [];
    const prev1 =
      currentIndex >= 1
        ? queue[currentIndex - 1]
        : history.length >= 1
        ? history[history.length - 1]
        : null;
    const prev2 =
      currentIndex >= 2
        ? queue[currentIndex - 2]
        : history.length >= 2
        ? history[history.length - 2]
        : null;
    const next1 =
      currentIndex >= 0 && currentIndex + 1 < queue.length
        ? queue[currentIndex + 1]
        : null;
    const next2 =
      currentIndex >= 0 && currentIndex + 2 < queue.length
        ? queue[currentIndex + 2]
        : null;

    return [
      { key: 'prev-2', role: 'PREVIOUS', track: prev2, sizeClass: 'w-[170px] h-[170px]', textClass: 'text-sm', opacityClass: 'opacity-45', isCurrent: false },
      { key: 'prev-1', role: 'PREVIOUS', track: prev1, sizeClass: 'w-[235px] h-[235px]', textClass: 'text-base', opacityClass: 'opacity-75', isCurrent: false },
      { key: 'current', role: 'CURRENTLY PLAYING', track: currentTrack, sizeClass: 'w-[310px] h-[310px] xl:w-[330px] xl:h-[330px]', textClass: 'text-xl', opacityClass: 'opacity-100', isCurrent: true },
      { key: 'next-1', role: 'UP NEXT', track: next1, sizeClass: 'w-[235px] h-[235px]', textClass: 'text-base', opacityClass: 'opacity-85', isCurrent: false },
      { key: 'next-2', role: 'LATER', track: next2, sizeClass: 'w-[170px] h-[170px]', textClass: 'text-sm', opacityClass: 'opacity-50', isCurrent: false },
    ];
  }, [currentTrack, queue, history, currentIndex]);

  if (!currentTrack) {
    return (
      <div className="relative w-full flex-1 flex flex-col items-center justify-center text-center p-8 select-none my-12">
        <div className="w-24 h-24 rounded-full bg-surface-container-high flex items-center justify-center mb-6 shadow-2xl border border-white/5">
          <Music className="w-12 h-12 text-secondary" />
        </div>
        <h2 className="text-3xl font-bold font-sans text-on-surface mb-2">No Music Playing</h2>
        <p className="text-on-surface-variant max-w-md text-base mb-8">
          Select an album or track from your Sonzra library to experience Hi-Res audiophile streaming.
        </p>
        <Focusable
          focusId="np-btn-browse-library"
          group="now-playing-idle"
          autoFocus={true}
          className="rounded-full cursor-pointer"
          onEnter={() => goToView('library')}
          onClick={() => goToView('library')}
        >
          {({ isFocused }) => (
            <button
              className={`flex items-center gap-3 px-8 py-3.5 rounded-full font-bold text-lg transition-all cursor-pointer ${
                isFocused
                  ? 'bg-secondary text-on-secondary shadow-[0_0_24px_rgba(73,220,202,0.8)] scale-105'
                  : 'bg-primary-container text-on-primary-container hover:bg-tertiary-container'
              }`}
            >
              <Music className="w-6 h-6" />
              <span>Browse Library</span>
            </button>
          )}
        </Focusable>
      </div>
    );
  }

  const activeTrack = currentTrack;
  const isPlaying = playbackStatus === 'playing';
  const displayDuration = duration > 0 ? duration : activeTrack.duration || 0;
  const progressPercent = displayDuration > 0 ? (currentTime / displayDuration) * 100 : 0;

  // Upcoming tracks from the active queue
  const upcomingTracks =
    queue.length > 0 && currentIndex >= 0 ? queue.slice(currentIndex + 1) : [];

  // Synchronized active lyric calculation
  const activeLyricIndex =
    lyrics?.synchronized && lyrics.lines && lyrics.lines.length > 0
      ? lyrics.lines.reduce((activeIdx, line, idx) => {
          return line.start !== null && line.start !== undefined && line.start <= currentTime
            ? idx
            : activeIdx;
        }, -1)
      : -1;

  // Auto-follow scrolling effect for synchronized lyrics
  useEffect(() => {
    if (activeTab === 'lyrics' && lyricsFollowing && activeLyricIndex >= 0) {
      const el = document.getElementById(`tv-node-np-lyric-${activeLyricIndex}`);
      el?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }, [activeTab, lyricsFollowing, activeLyricIndex]);

  return (
    <div className="relative w-full flex-1 flex flex-col justify-between overflow-visible select-none gap-4">
      {/* Top Header (Real server-backed info only: Back + Now Playing indicator) */}
      <header className="relative z-20 flex items-center justify-between w-full h-14 shrink-0 px-1">
        <div className="flex items-center gap-3">
          <Focusable
            focusId="np-btn-back"
            group="now-playing-header"
            className="rounded-full cursor-pointer"
            onEnter={goBack}
            onClick={goBack}
          >
            {({ isFocused }) => (
              <button
                className={`w-11 h-11 rounded-full flex items-center justify-center transition-all cursor-pointer ${
                  isFocused
                    ? 'bg-surface-container-high ring-2 ring-secondary text-secondary scale-105'
                    : 'bg-surface-container-high/80 text-on-surface-variant hover:text-on-surface border border-outline-variant/30'
                }`}
                title="Back"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
            )}
          </Focusable>

          <div className="flex items-center gap-2.5 bg-surface-container-high/90 border border-outline-variant/30 backdrop-blur-xl px-4 py-1.5 rounded-full shadow-lg">
            <span
              className={`w-2.5 h-2.5 rounded-full bg-secondary shadow-[0_0_8px_#49dcca] ${
                isPlaying ? 'animate-pulse' : ''
              }`}
            ></span>
            <span className="font-label-md text-sm font-bold tracking-wider text-secondary uppercase">
              Now Playing
            </span>
          </div>
        </div>
        <div></div>
      </header>

      {/* =========================================================================
          UPPER STAGE (65% Height): Right-Aligned Tabs + Carousel / Lyrics / Full Queue List
         ========================================================================= */}
      <section
        data-testid="now-playing-right-panel"
        className="relative z-10 flex-1 min-h-0 flex flex-col justify-between"
      >
        {/* Right-Aligned Tab Bar: Up Next | Lyrics | View Full Queue List (N) */}
        <div className="flex items-center justify-between shrink-0 mb-3">
          <div>
            {activeTab === 'lyrics' && lyrics?.synchronized && (
              <span className="text-xs font-mono tracking-wider uppercase text-secondary/90 bg-secondary/10 px-3 py-1 rounded-full border border-secondary/20">
                Synced
              </span>
            )}
          </div>

          <div className="flex items-center gap-3">
            <Focusable
              focusId="np-tab-queue"
              group="now-playing-tabs"
              className="rounded-full cursor-pointer"
              onEnter={handleSwitchToQueue}
              onClick={handleSwitchToQueue}
            >
              {({ isFocused }) => (
                <button
                  className={`flex items-center gap-2 px-5 py-2 rounded-full text-sm font-bold transition-all cursor-pointer ${
                    isFocused
                      ? 'bg-secondary text-on-secondary shadow-[0_0_16px_rgba(73,220,202,0.8)] scale-105'
                      : activeTab === 'queue'
                      ? 'bg-surface-container-high text-secondary border border-secondary/35'
                      : 'bg-white/[0.03] text-on-surface-variant border border-white/[0.06] hover:text-on-surface'
                  }`}
                >
                  <ListMusic className="w-4 h-4" />
                  <span>Up Next</span>
                </button>
              )}
            </Focusable>

            <Focusable
              focusId="np-tab-lyrics"
              group="now-playing-tabs"
              className="rounded-full cursor-pointer"
              onEnter={handleSwitchToLyrics}
              onClick={handleSwitchToLyrics}
            >
              {({ isFocused }) => (
                <button
                  className={`flex items-center gap-2 px-5 py-2 rounded-full text-sm font-bold transition-all cursor-pointer ${
                    isFocused
                      ? 'bg-secondary text-on-secondary shadow-[0_0_16px_rgba(73,220,202,0.8)] scale-105'
                      : activeTab === 'lyrics'
                      ? 'bg-surface-container-high text-secondary border border-secondary/35'
                      : 'bg-white/[0.03] text-on-surface-variant border border-white/[0.06] hover:text-on-surface'
                  }`}
                >
                  <Mic2 className="w-4 h-4" />
                  <span>Lyrics</span>
                </button>
              )}
            </Focusable>

            <Focusable
              focusId="np-tab-full-queue"
              group="now-playing-tabs"
              className="rounded-full cursor-pointer"
              onEnter={handleSwitchToFullQueue}
              onClick={handleSwitchToFullQueue}
            >
              {({ isFocused }) => (
                <button
                  className={`flex items-center gap-2 px-5 py-2 rounded-full text-sm font-bold transition-all cursor-pointer ${
                    isFocused
                      ? 'bg-secondary text-on-secondary shadow-[0_0_16px_rgba(73,220,202,0.8)] scale-105'
                      : activeTab === 'full-queue'
                      ? 'bg-surface-container-high text-secondary border border-secondary/35'
                      : 'bg-white/[0.03] text-on-surface-variant border border-white/[0.06] hover:text-on-surface'
                  }`}
                >
                  <List className="w-4 h-4" />
                  <span>View Full Queue List ({upcomingTracks.length})</span>
                </button>
              )}
            </Focusable>
          </div>
        </div>

        {/* TAB 1: UP NEXT — 5-Card Proportional Coverflow Carousel */}
        {activeTab === 'queue' && (
          <div className="flex-1 min-h-0 flex items-center justify-center gap-8 xl:gap-10 py-2">
            {carouselSlots.map((slot) => {
              if (!slot.track) {
                return (
                  <div
                    key={slot.key}
                    aria-hidden="true"
                    className={`${slot.sizeClass} shrink-0 invisible pointer-events-none`}
                  />
                );
              }
              const track = slot.track;
              const focusId = slot.isCurrent ? 'np-carousel-current' : `np-queue-${slot.key}-${track.id}`;

              return (
                <Focusable
                  key={slot.key}
                  focusId={focusId}
                  group="now-playing-queue"
                  className="rounded-2xl cursor-pointer shrink-0"
                  onEnter={() => handleSelectQueueTrack(track.id)}
                  onClick={() => handleSelectQueueTrack(track.id)}
                >
                  {({ isFocused }) => (
                    <div
                      className={`flex flex-col items-center transition-all duration-150 ${
                        isFocused ? 'opacity-100 scale-105' : slot.opacityClass
                      }`}
                    >
                      <span
                        className={`font-mono text-[11px] font-bold tracking-widest uppercase mb-2.5 ${
                          slot.isCurrent || isFocused ? 'text-secondary' : 'text-outline'
                        }`}
                      >
                        {slot.role}
                      </span>
                      <div
                        className={`${slot.sizeClass} rounded-2xl overflow-hidden bg-surface-container-high shadow-2xl transition-all ${
                          isFocused
                            ? 'ring-2 ring-secondary shadow-[0_0_32px_rgba(73,220,202,0.75)]'
                            : slot.isCurrent
                            ? 'border border-secondary/40 shadow-[0_0_50px_rgba(67,215,198,0.2)]'
                            : 'border border-white/10'
                        }`}
                      >
                        <img
                          className="w-full h-full object-cover"
                          src={track.artworkUrl || activeTrack.artworkUrl || './sonzra-mark.svg'}
                          alt={track.title}
                          onError={(e) => {
                            (e.target as HTMLImageElement).src = './sonzra-mark.svg';
                          }}
                        />
                      </div>
                      <div className="mt-3 text-center max-w-[300px] px-1">
                        <div
                          className={`${slot.textClass} font-bold truncate ${
                            isFocused || slot.isCurrent ? 'text-on-surface' : 'text-on-surface-variant'
                          }`}
                        >
                          {track.title}
                        </div>
                        <div
                          className={`text-sm font-semibold truncate mt-0.5 ${
                            slot.isCurrent ? 'text-primary' : 'text-outline'
                          }`}
                        >
                          {track.artist}
                        </div>
                      </div>
                    </div>
                  )}
                </Focusable>
              );
            })}
          </div>
        )}

        {/* TAB 2: LYRICS — Full-Stage Centered Synchronized / Plain Lyrics */}
        {activeTab === 'lyrics' && (
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden relative">
            {!lyricsFollowing && lyrics?.synchronized && lyrics.lines && lyrics.lines.length > 0 && (
              <div className="mb-2 flex justify-center shrink-0">
                <Focusable
                  focusId="np-lyrics-resume-follow"
                  group="now-playing-lyrics"
                  className="rounded-full cursor-pointer"
                  onEnter={() => {
                    setLyricsFollowing(true);
                    if (activeLyricIndex >= 0) {
                      const el = document.getElementById(`tv-node-np-lyric-${activeLyricIndex}`);
                      el?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
                    }
                  }}
                  onClick={() => {
                    setLyricsFollowing(true);
                    if (activeLyricIndex >= 0) {
                      const el = document.getElementById(`tv-node-np-lyric-${activeLyricIndex}`);
                      el?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
                    }
                  }}
                >
                  {({ isFocused }) => (
                    <button
                      className={`flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-bold tracking-wide transition-all shadow-lg cursor-pointer ${
                        isFocused
                          ? 'bg-secondary text-on-secondary shadow-[0_0_16px_rgba(73,220,202,0.8)] scale-105'
                          : 'bg-secondary/20 text-secondary border border-secondary/40 hover:bg-secondary/30'
                      }`}
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Resume Auto-Follow</span>
                    </button>
                  )}
                </Focusable>
              </div>
            )}

            {lyricsLoading ? (
              <div className="flex flex-col items-center justify-center p-8 text-center text-outline gap-3 my-auto">
                <Activity className="w-8 h-8 text-secondary animate-pulse" />
                <span className="text-sm text-secondary font-mono tracking-wider font-semibold">
                  Loading lyrics…
                </span>
              </div>
            ) : !lyrics?.available || !lyrics.lines || lyrics.lines.length === 0 ? (
              <div className="flex flex-col items-center justify-center p-8 text-center text-outline gap-3 my-auto">
                <Mic2 className="w-12 h-12 text-outline-variant/60" />
                <span className="text-lg font-semibold text-on-surface">No Lyrics Available</span>
                <span className="text-sm text-on-surface-variant max-w-md">
                  No lyrics available for this track.
                </span>
              </div>
            ) : (
              <div className="relative flex-1 min-h-0 overflow-hidden">
                <div className="flex flex-col gap-3 overflow-y-auto overflow-x-hidden h-full max-w-[1280px] mx-auto px-6 py-4 pb-14 text-center">
                  {lyrics.lines.map((line, idx) => {
                    const isCurrent = idx === activeLyricIndex;
                    const isTimed = line.start !== null && line.start !== undefined;
                    const focusId = `np-lyric-${idx}`;

                    const handleSelectLyric = () => {
                      if (isTimed && line.start !== null && line.start !== undefined) {
                        seek(line.start);
                        setLyricsFollowing(true);
                      }
                    };

                    return (
                      <Focusable
                        key={idx}
                        focusId={focusId}
                        group="now-playing-lyrics"
                        className="rounded-xl cursor-pointer transition-all"
                        onFocus={(el) => {
                          setLyricsFollowing(false);
                          (el || document.getElementById(`tv-node-${focusId}`))?.scrollIntoView({
                            block: 'nearest',
                            inline: 'nearest',
                          });
                        }}
                        onEnter={handleSelectLyric}
                        onClick={handleSelectLyric}
                      >
                        {({ isFocused }) => (
                          <div
                            className={`px-6 py-2.5 rounded-xl transition-all duration-150 cursor-pointer ${
                              isFocused
                                ? 'bg-surface-container-high ring-2 ring-secondary shadow-[0_0_16px_rgba(73,220,202,0.4)] scale-[1.02]'
                                : isCurrent
                                ? 'bg-secondary/10 shadow-sm'
                                : 'hover:bg-white/5'
                            }`}
                          >
                            <p
                              className={`leading-snug transition-all ${
                                isCurrent
                                  ? 'text-secondary font-extrabold text-2xl xl:text-4xl drop-shadow-[0_0_16px_rgba(73,220,202,0.55)]'
                                  : isFocused
                                  ? 'text-on-surface font-semibold text-2xl xl:text-3xl'
                                  : 'text-[#E2E1E6]/75 font-normal text-2xl xl:text-3xl'
                              }`}
                            >
                              {line.text}
                            </p>
                          </div>
                        )}
                      </Focusable>
                    );
                  })}
                </div>
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-background to-transparent" />
              </div>
            )}
          </div>
        )}

        {/* TAB 3: VIEW FULL QUEUE LIST — Option 2B Compact Single-Column Plain List */}
        {activeTab === 'full-queue' && (
          <div className="relative flex-1 min-h-0 overflow-hidden">
            {upcomingTracks.length === 0 ? (
              <div className="flex flex-col items-center justify-center p-8 text-center text-outline gap-2 h-full">
                <ListMusic className="w-10 h-10 text-outline" />
                <span className="text-base text-on-surface-variant font-medium">
                  No more tracks in queue
                </span>
              </div>
            ) : (
              <div className="flex flex-col gap-1.5 overflow-y-auto overflow-x-hidden h-full max-w-[1440px] mx-auto px-4 py-2 pb-12">
                {upcomingTracks.map((track, idx) => (
                  <CompactQueueRow
                    key={`${track.id}-${idx}`}
                    track={track}
                    indexNumber={idx + 1}
                    focusId={`np-queue-${track.id}`}
                    fallbackArtwork={activeTrack.artworkUrl}
                    onSelect={handleSelectQueueTrack}
                  />
                ))}
              </div>
            )}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-background to-transparent" />
          </div>
        )}
      </section>

      {/* =========================================================================
          LOWER THEATER BAR (34% Height): Art + Info | Scrub + Transport | Actions
         ========================================================================= */}
      <footer className="relative z-20 shrink-0 rounded-3xl bg-surface-container-low/90 border border-white/[0.08] px-8 py-5 grid grid-cols-12 items-center gap-8 shadow-2xl">
        {/* Left (5 cols): Artwork + Real Track Info */}
        <div className="col-span-12 lg:col-span-5 flex items-center gap-5 min-w-0">
          <div className="relative w-[136px] h-[136px] xl:w-[152px] xl:h-[152px] rounded-2xl overflow-hidden bg-surface-container-high border border-white/10 shrink-0 shadow-xl">
            <img
              className="w-full h-full object-cover"
              src={activeTrack.artworkUrl || './sonzra-mark.svg'}
              alt={activeTrack.title}
              onError={(e) => {
                (e.target as HTMLImageElement).src = './sonzra-mark.svg';
              }}
            />
          </div>

          <div className="flex flex-col min-w-0">
            <div className="flex items-center gap-2 mb-1 font-mono text-xs text-secondary font-bold uppercase tracking-wider min-w-0">
              {activeTrack.trackNumber ? (
                <span className="shrink-0">
                  Track {String(activeTrack.trackNumber).padStart(2, '0')}
                </span>
              ) : null}
              {activeTrack.trackNumber && activeTrack.album ? (
                <span className="text-outline shrink-0">•</span>
              ) : null}
              <span className="truncate text-on-surface-variant">{activeTrack.album}</span>
            </div>

            <h1 className="text-2xl xl:text-3xl font-extrabold text-on-surface tracking-tight leading-tight truncate font-sans">
              {activeTrack.title}
            </h1>

            <span className="text-lg xl:text-xl font-bold text-primary truncate mt-1">
              {activeTrack.artist}
            </span>
          </div>
        </div>

        {/* Center (4 cols): Scrub Bar + Primary Transport Controls */}
        <div className="col-span-12 lg:col-span-4 flex flex-col gap-3">
          <div className="w-full flex flex-col gap-1">
            <Focusable
              focusId="np-scrub-bar"
              group="now-playing-controls"
              className="w-full cursor-pointer py-1.5"
              onEnter={() => setIsScrubbing((prev) => !prev)}
              onClick={() => setIsScrubbing((prev) => !prev)}
              onBlur={() => setIsScrubbing(false)}
              onArrow={(direction) => {
                if (!isScrubbing) return false;
                if (direction === 'left') {
                  seek(Math.max(0, currentTime - 10));
                  return true;
                }
                if (direction === 'right') {
                  seek(Math.min(displayDuration, currentTime + 10));
                  return true;
                }
                return false;
              }}
            >
              {({ isFocused }) => (
                <div
                  className={`relative w-full h-3 bg-surface-container-highest rounded-full overflow-visible flex items-center transition-all ${
                    isFocused
                      ? isScrubbing
                        ? 'ring-2 ring-secondary shadow-[0_0_20px_rgba(73,220,202,0.9)] animate-pulse'
                        : 'ring-2 ring-secondary/80 shadow-[0_0_12px_rgba(73,220,202,0.5)]'
                      : ''
                  }`}
                >
                  <div
                    className="h-full bg-gradient-to-r from-primary-container to-secondary rounded-full relative transition-all duration-100"
                    style={{ width: `${Math.min(100, Math.max(0, progressPercent))}%` }}
                  >
                    <div className="absolute -right-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-on-surface border-2 border-secondary shadow-[0_0_14px_rgba(73,220,202,0.95)] flex items-center justify-center">
                      <div
                        className={`w-2 h-2 rounded-full ${
                          isScrubbing ? 'bg-secondary animate-ping' : 'bg-secondary'
                        }`}
                      ></div>
                    </div>
                  </div>
                </div>
              )}
            </Focusable>

            <div className="flex justify-between items-center text-xs font-mono text-on-surface-variant px-0.5">
              <span className="text-secondary font-bold">{formatTime(currentTime || 0)}</span>
              {isScrubbing ? (
                <span className="text-[11px] text-secondary uppercase tracking-wider font-semibold animate-pulse">
                  Seek Mode • Press Enter to lock
                </span>
              ) : null}
              <span className="text-outline">{formatTime(displayDuration)}</span>
            </div>
          </div>

          {/* Primary Transport Row */}
          <div className="flex items-center justify-center gap-4">
            <Focusable
              focusId="np-ctrl-shuffle"
              group="now-playing-controls"
              className="rounded-full cursor-pointer"
              onEnter={toggleShuffle}
              onClick={toggleShuffle}
            >
              {({ isFocused }) => (
                <button
                  className={`w-11 h-11 rounded-full border border-outline-variant/30 flex items-center justify-center transition-all shadow-md cursor-pointer ${
                    isFocused
                      ? 'bg-surface-container-high ring-2 ring-secondary text-secondary scale-110'
                      : shuffle
                      ? 'bg-surface-container-high text-secondary border-secondary/40'
                      : 'bg-surface-container-high text-on-surface-variant hover:text-on-surface'
                  }`}
                  title="Shuffle"
                >
                  <Shuffle className="w-4 h-4" />
                </button>
              )}
            </Focusable>

            <Focusable
              focusId="np-ctrl-prev"
              group="now-playing-controls"
              className="rounded-full cursor-pointer"
              onEnter={prev}
              onClick={prev}
            >
              {({ isFocused }) => (
                <button
                  className={`w-12 h-12 rounded-full border border-outline-variant/30 flex items-center justify-center transition-all shadow-md cursor-pointer ${
                    isFocused
                      ? 'bg-surface-container-high ring-2 ring-secondary text-secondary scale-110'
                      : 'bg-surface-container-high text-on-surface hover:bg-surface-container-highest'
                  }`}
                  title="Previous"
                >
                  <SkipBack className="w-5 h-5" />
                </button>
              )}
            </Focusable>

            <Focusable
              focusId="np-ctrl-play"
              group="now-playing-controls"
              autoFocus={true}
              className="rounded-full cursor-pointer"
              onEnter={togglePlayPause}
              onClick={togglePlayPause}
            >
              {({ isFocused }) => (
                <button
                  className={`w-16 h-16 rounded-full flex items-center justify-center transition-all shadow-[0_0_25px_rgba(122,90,248,0.5)] cursor-pointer ${
                    isFocused
                      ? 'bg-secondary text-on-secondary ring-4 ring-secondary/50 shadow-[0_0_32px_rgba(73,220,202,0.85)] scale-110'
                      : 'bg-primary-container text-on-primary-container hover:bg-tertiary-container'
                  }`}
                  title={isPlaying ? 'Pause' : 'Play'}
                >
                  {isPlaying ? (
                    <Pause className="w-7 h-7 fill-current" />
                  ) : (
                    <Play className="w-7 h-7 fill-current ml-1" />
                  )}
                </button>
              )}
            </Focusable>

            <Focusable
              focusId="np-ctrl-next"
              group="now-playing-controls"
              className="rounded-full cursor-pointer"
              onEnter={next}
              onClick={next}
            >
              {({ isFocused }) => (
                <button
                  className={`w-12 h-12 rounded-full border border-outline-variant/30 flex items-center justify-center transition-all shadow-md cursor-pointer ${
                    isFocused
                      ? 'bg-surface-container-high ring-2 ring-secondary text-secondary scale-110'
                      : 'bg-surface-container-high text-on-surface hover:bg-surface-container-highest'
                  }`}
                  title="Next"
                >
                  <SkipForward className="w-5 h-5" />
                </button>
              )}
            </Focusable>

            <Focusable
              focusId="np-ctrl-repeat"
              group="now-playing-controls"
              className="rounded-full cursor-pointer"
              onEnter={cycleRepeat}
              onClick={cycleRepeat}
            >
              {({ isFocused }) => (
                <button
                  className={`w-11 h-11 rounded-full border border-outline-variant/30 flex items-center justify-center transition-all shadow-md cursor-pointer ${
                    isFocused
                      ? 'bg-surface-container-high ring-2 ring-secondary text-secondary scale-110'
                      : repeat !== 'off'
                      ? 'bg-surface-container-high text-secondary border-secondary/40'
                      : 'bg-surface-container-high text-on-surface-variant hover:text-on-surface'
                  }`}
                  title="Repeat"
                >
                  {repeat === 'one' ? (
                    <Repeat1 className="w-4 h-4" />
                  ) : (
                    <Repeat className="w-4 h-4" />
                  )}
                </button>
              )}
            </Focusable>
          </div>
        </div>

        {/* Right (3 cols): Secondary Actions (Radio, Lyrics, Favorite) */}
        <div className="col-span-12 lg:col-span-3 flex items-center justify-end gap-4">
          <Focusable
            focusId="np-ctrl-radio"
            group="now-playing-controls"
            className="rounded-full cursor-pointer"
            onEnter={toggleRadio}
            onClick={toggleRadio}
          >
            {({ isFocused }) => (
              <button
                className={`w-12 h-12 rounded-full border border-outline-variant/30 flex items-center justify-center transition-all shadow-md cursor-pointer ${
                  isFocused
                    ? 'bg-surface-container-high ring-2 ring-secondary text-secondary scale-110 shadow-[0_0_16px_rgba(73,220,202,0.6)]'
                    : radioEnabled
                    ? 'bg-surface-container-high text-secondary border-secondary/40 shadow-[0_0_10px_rgba(73,220,202,0.4)]'
                    : 'bg-surface-container-high text-on-surface-variant hover:text-on-surface'
                }`}
                title="Track Radio"
              >
                <Radio className="w-5 h-5" />
              </button>
            )}
          </Focusable>

          <Focusable
            focusId="np-ctrl-lyrics"
            group="now-playing-controls"
            className="rounded-full cursor-pointer"
            onEnter={() => (activeTab === 'lyrics' ? handleSwitchToQueue() : handleSwitchToLyrics())}
            onClick={() => (activeTab === 'lyrics' ? handleSwitchToQueue() : handleSwitchToLyrics())}
          >
            {({ isFocused }) => (
              <button
                className={`w-12 h-12 rounded-full border border-outline-variant/30 flex items-center justify-center transition-all shadow-md cursor-pointer ${
                  isFocused
                    ? 'bg-surface-container-high ring-2 ring-secondary text-secondary scale-110'
                    : activeTab === 'lyrics'
                    ? 'bg-surface-container-high text-secondary border-secondary/40'
                    : 'bg-surface-container-high text-on-surface-variant hover:text-on-surface'
                }`}
                title="Lyrics"
              >
                <Mic2 className="w-5 h-5" />
              </button>
            )}
          </Focusable>

          <Focusable
            focusId="np-ctrl-fav"
            group="now-playing-controls"
            className="rounded-full cursor-pointer"
            onEnter={() => setIsFavorite(!isFavorite)}
            onClick={() => setIsFavorite(!isFavorite)}
          >
            {({ isFocused }) => (
              <button
                className={`w-12 h-12 rounded-full border border-outline-variant/30 flex items-center justify-center transition-all shadow-md cursor-pointer ${
                  isFocused
                    ? 'bg-surface-container-high ring-2 ring-secondary text-error scale-110'
                    : isFavorite
                    ? 'bg-surface-container-high text-error'
                    : 'bg-surface-container-high text-on-surface-variant hover:text-on-surface'
                }`}
                title="Favorite"
              >
                <Heart className={`w-5 h-5 ${isFavorite ? 'fill-current' : ''}`} />
              </button>
            )}
          </Focusable>
        </div>
      </footer>
    </div>
  );
};
