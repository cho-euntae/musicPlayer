import React, { createContext, useCallback, useContext, useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import TrackPlayer, {
  AppKilledPlaybackBehavior,
  Capability,
  Event,
  RepeatMode,
  State,
  type Track as RNTPTrack,
  usePlaybackState,
  useProgress,
  useTrackPlayerEvents,
} from 'react-native-track-player';
import { useCurrentTrack, usePlayerStore, type Track as PlayerTrack } from '@/store/player-store';

interface AudioPlayerContextValue {
  togglePlay: () => void;
  seekTo: (positionMs: number) => void;
  // 5초 이내면 이전 트랙, 5초 이후면 현재 곡 처음부터.
  playPrev: () => void;
  // 현재 위치 기준으로 상대 시킹. 음수면 뒤로, 양수면 앞으로.
  skipBy: (deltaMs: number) => void;
  // 재생 큐에서 곡 하나를 옮긴다. 재생은 끊지 않는다.
  moveInQueue: (fromIndex: number, toIndex: number) => void;
}

const AudioPlayerContext = createContext<AudioPlayerContextValue>({
  togglePlay: () => {},
  seekTo: () => {},
  playPrev: () => {},
  skipBy: () => {},
  moveInQueue: () => {},
});

// 5초 이내에 "이전" 버튼을 누르면 진짜 이전 곡으로,
// 5초 이후에 누르면 현재 곡을 처음부터 다시 재생한다.
const SMART_PREV_THRESHOLD_MS = 5000;

const PLAYER_CAPABILITIES = [
  Capability.Play,
  Capability.Pause,
  Capability.SeekTo,
  Capability.SkipToNext,
  Capability.SkipToPrevious,
] as const;

function isPlayerNotInitialized(error: unknown) {
  return String(error).includes('player is not initialized');
}

function isPlaybackActive(state: State | undefined) {
  return state === State.Playing || state === State.Buffering;
}

// 재생 상태를 화면의 재생/일시정지 표시로 바꾼다.
// Loading · Buffering · Ready 는 탐색이나 곡 전환 중에 잠깐 지나가는 상태다.
// 이때는 null 을 돌려주고, 부르는 쪽은 표시를 그대로 둔다.
// 이 상태들을 반영하면 게이지를 누를 때 버튼이 1초 안에 여러 번 바뀐다.
function resolveIsPlaying(state: State | undefined): boolean | null {
  switch (state) {
    case State.Playing:
      return true;
    case State.Paused:
    case State.Stopped:
    case State.Ended:
    case State.Error:
    case State.None:
      return false;
    default:
      return null;
  }
}

// 탐색 직후 이 시간 동안은 주기적으로 오는 재생 위치를 무시한다.
// 탐색 전에 읽은 옛 위치가 늦게 도착해 게이지가 뒤로 튀는 것을 막는다.
const SEEK_HOLD_MS = 800;
const SAVE_INTERVAL_ACTIVE_MS = 15000;
const SAVE_INTERVAL_BACKGROUND_MS = 60000;

function buildQueueSignature(tracks: PlayerTrack[]) {
  return tracks.map((track) => `${track.id}:${track.uri}`).join('|');
}

function logTrackPlayerError(scope: string, error: unknown) {
  console.error(`[AudioPlayer] ${scope}`, error);
}

async function safeTrackPlayerCall(scope: string, task: () => Promise<void>) {
  try {
    await task();
  } catch (error) {
    logTrackPlayerError(scope, error);
  }
}

function mapRepeatMode(mode: 'off' | 'all' | 'one') {
  switch (mode) {
    case 'all':
      return RepeatMode.Queue;
    case 'one':
      return RepeatMode.Track;
    default:
      return RepeatMode.Off;
  }
}

function toTrackPlayerTrack(track: PlayerTrack) {
  return {
    id: track.id,
    url: track.uri,
    title: track.title,
    artist: track.artist ?? '알 수 없는 아티스트',
    album: track.album,
    artwork: track.artwork,
    duration: track.duration / 1000,
  };
}

function fromTrackPlayerTrack(track: RNTPTrack): PlayerTrack {
  return {
    id: String(track.id),
    uri: track.url,
    title: track.title ?? '알 수 없는 제목',
    artist: track.artist ?? '알 수 없는 아티스트',
    album: typeof track.album === 'string' ? track.album : undefined,
    duration: Math.round((track.duration ?? 0) * 1000),
    artwork: typeof track.artwork === 'string' ? track.artwork : undefined,
  };
}

export function AudioPlayerProvider({ children }: { children: React.ReactNode }) {
  const currentTrack = useCurrentTrack();
  const queue = usePlayerStore((s) => s.queue);
  const currentIndex = usePlayerStore((s) => s.currentIndex);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const repeatMode = usePlayerStore((s) => s.repeatMode);
  const pendingSeekPosition = usePlayerStore((s) => s.pendingSeekPosition);
  const setIsPlaying = usePlayerStore((s) => s.setIsPlaying);
  const setPosition = usePlayerStore((s) => s.setPosition);
  const setDuration = usePlayerStore((s) => s.setDuration);
  const addToRecentlyPlayed = usePlayerStore((s) => s.addToRecentlyPlayed);
  const incrementTrackPlayCount = usePlayerStore((s) => s.incrementTrackPlayCount);
  const savePlaybackState = usePlayerStore((s) => s.savePlaybackState);
  const clearPendingSeekPosition = usePlayerStore((s) => s.clearPendingSeekPosition);

  const playbackState = usePlaybackState();
  const progress = useProgress(1000);
  const setupPromiseRef = useRef<Promise<void> | null>(null);
  const syncedQueueSignatureRef = useRef('');
  const latestProgressRef = useRef(0);
  const lastCountedTrackIdRef = useRef<string | null>(null);
  const seekHoldUntilRef = useRef(0);
  // 전체 큐를 플레이어에 넣는 중인 동기화의 수.
  const queueSyncInFlightRef = useRef(0);
  // 큐 동기화가 시작하거나 끝날 때마다 올린다. 그 전에 읽은 플레이어 값을 버리는 데 쓴다.
  const queueSyncGenerationRef = useRef(0);
  const queueSyncChainRef = useRef<Promise<void>>(Promise.resolve());
  const queueSignature = buildQueueSignature(queue);

  const ensurePlayerSetup = useCallback(async () => {
    if (!setupPromiseRef.current) {
      setupPromiseRef.current = (async () => {
        try {
          await TrackPlayer.getActiveTrackIndex();
        } catch (error) {
          if (!isPlayerNotInitialized(error)) {
            throw error;
          }

          // 다른 앱이 소리를 내면 안드로이드가 오디오 포커스를 가져간다.
          // 이 옵션이 꺼져 있으면(기본값) 포커스를 잃어도 재생이 계속되어 소리가 겹친다.
          await TrackPlayer.setupPlayer({ autoHandleInterruptions: true });
        }

        await TrackPlayer.updateOptions({
          android: {
            // 최근 앱 목록에서 밀어 닫으면 재생을 멈추고 알림도 지운다.
            // 다른 앱으로 옮겨 가거나 화면을 꺼도 재생은 계속된다.
            appKilledPlaybackBehavior: AppKilledPlaybackBehavior.StopPlaybackAndRemoveNotification,
            alwaysPauseOnInterruption: true,
          },
          progressUpdateEventInterval: 1,
          capabilities: [...PLAYER_CAPABILITIES],
          notificationCapabilities: [...PLAYER_CAPABILITIES],
          compactCapabilities: [
            Capability.SkipToPrevious,
            Capability.Play,
            Capability.Pause,
            Capability.SkipToNext,
          ],
        });
      })().catch((error) => {
        setupPromiseRef.current = null;
        throw error;
      });
    }

    await setupPromiseRef.current;
  }, []);

  // 플레이어가 재생 중인 곡 번호를 저장소에 맞춘다.
  // 큐를 넣는 중에는 플레이어가 잠깐 0번 곡을 가리킨다. 그 값을 받아들이면
  // 되살린 곡 번호와 위치가 0으로 덮인다. 그래서 동기화 중이거나, 읽는 사이에
  // 동기화가 있었으면 읽은 값을 버린다.
  const adoptNativeActiveIndex = useCallback(async () => {
    const isSyncing = () =>
      queueSyncInFlightRef.current > 0 || usePlayerStore.getState().pendingSeekPosition !== null;

    if (isSyncing()) return;
    const generation = queueSyncGenerationRef.current;
    const activeIndex = await TrackPlayer.getActiveTrackIndex();
    if (isSyncing() || generation !== queueSyncGenerationRef.current) return;

    const store = usePlayerStore.getState();
    if (typeof activeIndex === 'number' && activeIndex !== store.currentIndex) {
      store.setCurrentIndex(activeIndex);
    }
  }, []);

  const syncFromTrackPlayer = useCallback(async () => {
    await ensurePlayerSetup();

    const [nativeQueue, activeIndex, currentProgress, currentPlaybackState] = await Promise.all([
      TrackPlayer.getQueue(),
      TrackPlayer.getActiveTrackIndex(),
      TrackPlayer.getProgress(),
      TrackPlayer.getPlaybackState(),
    ]);

    const store = usePlayerStore.getState();

    if (store.queue.length === 0 && nativeQueue.length > 0) {
      const restoredQueue = nativeQueue.map(fromTrackPlayerTrack);
      const restoredIndex = typeof activeIndex === 'number' ? activeIndex : 0;
      const restoredPosition = (currentProgress.position ?? 0) * 1000;

      store.restoreQueue(restoredQueue, restoredIndex, restoredPosition);
      syncedQueueSignatureRef.current = buildQueueSignature(restoredQueue);
    }

    await adoptNativeActiveIndex();

    setPosition((currentProgress.position ?? 0) * 1000);
    setDuration((currentProgress.duration ?? 0) * 1000);
    const resolved = resolveIsPlaying(currentPlaybackState.state);
    setIsPlaying(resolved ?? (await TrackPlayer.getPlayWhenReady()));
  }, [adoptNativeActiveIndex, ensurePlayerSetup, setDuration, setIsPlaying, setPosition]);

  useEffect(() => {
    void safeTrackPlayerCall('ensurePlayerSetup', ensurePlayerSetup);
  }, [ensurePlayerSetup]);

  useEffect(() => {
    setDuration((progress.duration ?? 0) * 1000);
    if (Date.now() < seekHoldUntilRef.current) {
      return;
    }
    latestProgressRef.current = progress.position ?? 0;
    setPosition((progress.position ?? 0) * 1000);
  }, [progress.duration, progress.position, setDuration, setPosition]);

  useEffect(() => {
    const resolved = resolveIsPlaying(playbackState.state);
    if (resolved !== null) {
      setIsPlaying(resolved);
    }
  }, [playbackState.state, setIsPlaying]);

  // 백업 경로: usePlaybackState 훅이 New Architecture(Fabric/Bridgeless)에서
  // 가끔 상태 변화를 React 트리로 전달하지 못하는 케이스가 보고됐다.
  // 이벤트 리스너로 직접 구독해 isPlaying을 갱신하는 보조 채널을 둔다.
  useTrackPlayerEvents([Event.PlaybackState], (event) => {
    if ('state' in event) {
      const resolved = resolveIsPlaying(event.state);
      if (resolved !== null) {
        setIsPlaying(resolved);
      }
    }
  });

  useEffect(() => {
    void safeTrackPlayerCall('setRepeatMode', async () => {
      await ensurePlayerSetup();
      await TrackPlayer.setRepeatMode(mapRepeatMode(repeatMode));
    });
  }, [ensurePlayerSetup, repeatMode]);

  const playbackRate = usePlayerStore((s) => s.playbackRate);
  useEffect(() => {
    void safeTrackPlayerCall('setRate', async () => {
      await ensurePlayerSetup();
      await TrackPlayer.setRate(playbackRate);
    });
  }, [ensurePlayerSetup, playbackRate]);

  // A-B 구간 반복: position이 loopEnd를 넘으면 loopStart로 자동 시킹.
  const loopStart = usePlayerStore((s) => s.loopStart);
  const loopEnd = usePlayerStore((s) => s.loopEnd);
  useEffect(() => {
    if (loopStart === null || loopEnd === null) return;
    // 안전장치: 비정상적으로 짧은 구간이 설정된 경우(예: 데이터 손상) 무시.
    // UI에서는 1초 가드를 두지만 스토어를 직접 조작하는 케이스에 대한 방어.
    if (loopEnd - loopStart < 500) return;
    const positionMs = (progress.position ?? 0) * 1000;
    if (positionMs >= loopEnd) {
      void safeTrackPlayerCall('loopAB', async () => {
        await TrackPlayer.seekTo(loopStart / 1000);
        usePlayerStore.getState().setPosition(loopStart);
      });
    }
  }, [progress.position, loopStart, loopEnd]);

  // 트랙이 바뀌면 A-B 마커는 해제 (서로 다른 곡에서 의미 없음).
  useEffect(() => {
    if (!currentTrack) return;
    const store = usePlayerStore.getState();
    if (store.loopStart !== null || store.loopEnd !== null) {
      store.clearLoop();
    }
  }, [currentTrack?.id]);

  // 슬립 타이머: 만료 시각에 도달하면 정지 + 타이머 클리어
  const sleepTimerEndAt = usePlayerStore((s) => s.sleepTimerEndAt);
  useEffect(() => {
    if (sleepTimerEndAt === null) return;

    const remainingMs = sleepTimerEndAt - Date.now();
    if (remainingMs <= 0) {
      usePlayerStore.getState().setSleepTimerMinutes(null);
      void safeTrackPlayerCall('sleepTimerExpireNow', async () => {
        await TrackPlayer.pause();
      });
      return;
    }

    const timeoutId = setTimeout(() => {
      usePlayerStore.getState().setSleepTimerMinutes(null);
      void safeTrackPlayerCall('sleepTimerExpire', async () => {
        await TrackPlayer.pause();
      });
    }, remainingMs);

    return () => clearTimeout(timeoutId);
  }, [sleepTimerEndAt]);

  useEffect(() => {
    let isCancelled = false;

    // 동기화는 한 번에 하나만 돈다. 두 개가 겹치면 뒤의 것이 큐를 다시 넣어
    // 앞의 것이 되살린 위치를 0으로 되돌린다. 그래서 앞의 것이 끝난 뒤에 시작한다.
    const run = async () => {
      if (isCancelled) {
        return;
      }

      await ensurePlayerSetup();

      if (isCancelled) {
        return;
      }

      if (queue.length === 0) {
        syncedQueueSignatureRef.current = '';
        await TrackPlayer.reset();
        setPosition(0);
        setDuration(0);
        return;
      }

      const targetIndex = Math.min(currentIndex, queue.length - 1);
      const queueChanged = syncedQueueSignatureRef.current !== queueSignature;

      // 되살릴 위치는 이 동기화가 끝나면 반드시 지운다.
      // 남아 있으면 위치 저장과 곡 번호 맞추기가 계속 막힌다.
      const clearPendingSeek = () => {
        if (usePlayerStore.getState().pendingSeekPosition !== null) {
          clearPendingSeekPosition();
        }
      };

      try {
        if (queueChanged) {
          // 넣고 건너뛰는 동안 플레이어는 "0번 곡이 됐다"는 신호를 보낸다.
          // 이 신호를 받아들이면 되살린 곡 번호가 0으로 덮인다.
          // 그래서 건너뛰기가 끝날 때까지 동기화 중으로 표시한다.
          // 큐를 다시 넣으면 플레이어 위치가 0이 된다. 넣기 전 위치를 적어 둔다.
          // 이 위치는 같은 곡을 이어 들을 때만 쓴다. 재생 중인 곡을 큐에서 빼면
          // 다음 곡이 그 자리에 온다. 이때는 0초부터 시작한다.
          const [progressBeforeSync, activeTrackBeforeSync] = await Promise.all([
            TrackPlayer.getProgress(),
            TrackPlayer.getActiveTrack(),
          ]);
          const isSameTrack =
            activeTrackBeforeSync != null &&
            String(activeTrackBeforeSync.id) === queue[targetIndex]?.id;
          const positionBeforeSync = isSameTrack ? (progressBeforeSync.position ?? 0) : 0;

          queueSyncInFlightRef.current += 1;
          queueSyncGenerationRef.current += 1;
          try {
            await TrackPlayer.setQueue(queue.map(toTrackPlayerTrack));

            // 넣는 사이에 큐가 또 바뀌었으면 여기서 멈춘다.
            // 서명을 쓰지 않아야 새 동기화가 전체를 다시 맞춘다.
            // 계속 가면 옛 순서 기준으로 다른 곡으로 건너뛴다.
            if (isCancelled) {
              return;
            }

            // 되살릴 위치는 지금 값을 다시 읽는다. 기다리는 사이에 바뀔 수 있다.
            const pendingNow = usePlayerStore.getState().pendingSeekPosition;
            const restorePositionSeconds =
              pendingNow !== null ? pendingNow / 1000 : positionBeforeSync;

            await TrackPlayer.skip(targetIndex, restorePositionSeconds);

            // 건너뛰기까지 끝나야 맞춘 것으로 친다.
            // 중간에 실패하면 다음 동기화가 큐를 다시 넣는다.
            syncedQueueSignatureRef.current = queueSignature;
          } finally {
            queueSyncInFlightRef.current -= 1;
            queueSyncGenerationRef.current += 1;
          }
        } else {
          const activeIndex = await TrackPlayer.getActiveTrackIndex();
          if (activeIndex === targetIndex) {
            // 이미 맞는 곡이다. 재생 상태는 건드리지 않는다.
            clearPendingSeek();
            return;
          }
          await TrackPlayer.skip(targetIndex, 0);
        }

        // 밀려난 동기화는 지우지 않는다. 남은 값은 다음 동기화의 것이다.
        if (isCancelled) {
          return;
        }

        clearPendingSeek();

        if (usePlayerStore.getState().isPlaying) {
          await TrackPlayer.play();
        }
      } catch (error) {
        if (!isCancelled) {
          clearPendingSeek();
        }
        throw error;
      }
    };

    queueSyncChainRef.current = queueSyncChainRef.current.then(() =>
      safeTrackPlayerCall('syncQueue', run),
    );

    return () => {
      isCancelled = true;
    };
  }, [
    clearPendingSeekPosition,
    currentIndex,
    ensurePlayerSetup,
    pendingSeekPosition,
    queue,
    queueSignature,
    setDuration,
    setPosition,
  ]);

  // 신호에 실린 곡 번호는 늦게 도착한 옛 값일 수 있다.
  // 그래서 신호는 "바뀌었다"는 알림으로만 쓰고, 번호는 플레이어에 다시 묻는다.
  useTrackPlayerEvents([Event.PlaybackActiveTrackChanged], () => {
    void safeTrackPlayerCall('adoptNativeActiveIndex', adoptNativeActiveIndex);
  });

  useTrackPlayerEvents([Event.PlaybackError], (event) => {
    console.warn('[AudioPlayer] PlaybackError', event);
    // playback-service가 자동으로 다음 곡 스킵을 시도하지만,
    // 스킵 전까지 UI가 재생 중처럼 보이지 않도록 즉시 정지 상태로 동기화.
    usePlayerStore.getState().setIsPlaying(false);
  });

  useEffect(() => {
    void safeTrackPlayerCall('syncFromTrackPlayer:onMount', syncFromTrackPlayer);

    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void safeTrackPlayerCall('syncFromTrackPlayer:onActive', syncFromTrackPlayer);
      }
    });

    return () => {
      subscription.remove();
    };
  }, [syncFromTrackPlayer]);

  useEffect(() => {
    if (!currentTrack) {
      lastCountedTrackIdRef.current = null;
      return;
    }

    addToRecentlyPlayed(currentTrack.id);

    if (lastCountedTrackIdRef.current !== currentTrack.id) {
      incrementTrackPlayCount(currentTrack.id);
      lastCountedTrackIdRef.current = currentTrack.id;
    }
  }, [addToRecentlyPlayed, currentTrack?.id, incrementTrackPlayCount]);

  // 마지막 재생 위치를 저장소에 저장한다.
  // - 화면이 켜져 있으면 15초마다, 화면 밖에서는 60초마다 저장한다.
  // - 화면을 벗어날 때와 일시정지할 때는 바로 한 번 저장한다.
  // 타이머(setInterval)는 화면 밖에서 돌지 않는다. 그래서 플레이어가
  // 1초마다 보내는 진행 신호에 맞춰 저장한다. 이 신호는 화면 밖에서도 온다.
  const lastSavedAtRef = useRef(0);

  // 화면 밖에서는 useProgress 값이 늦을 수 있어 플레이어에 직접 묻는다.
  const saveNow = useCallback(() => {
    const before = usePlayerStore.getState();
    // 큐를 플레이어에 넣는 중이면 플레이어 위치가 아직 0이다.
    // 이때 저장하면 좋은 위치를 0으로 덮어쓴다.
    if (before.queue.length === 0 || before.pendingSeekPosition !== null) {
      return;
    }
    if (queueSyncInFlightRef.current > 0) {
      return;
    }
    const trackIdBefore = before.queue[before.currentIndex]?.id;
    lastSavedAtRef.current = Date.now();

    void (async () => {
      let positionSeconds = latestProgressRef.current;
      try {
        positionSeconds = (await TrackPlayer.getProgress()).position ?? 0;
      } catch (error) {
        logTrackPlayerError('savePlaybackState', error);
      }

      // 묻는 사이에 곡이 바뀌었으면 버린다. 옛 곡의 위치이기 때문이다.
      const after = usePlayerStore.getState();
      if (after.pendingSeekPosition !== null) return;
      if (after.queue[after.currentIndex]?.id !== trackIdBefore) return;

      savePlaybackState(positionSeconds * 1000);
    })();
  }, [savePlaybackState]);

  useTrackPlayerEvents([Event.PlaybackProgressUpdated], () => {
    const saveIntervalMs =
      AppState.currentState === 'active' ? SAVE_INTERVAL_ACTIVE_MS : SAVE_INTERVAL_BACKGROUND_MS;
    if (Date.now() - lastSavedAtRef.current >= saveIntervalMs) {
      saveNow();
    }
  });

  useEffect(() => {
    if (!isPlaying) {
      return;
    }

    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') {
        saveNow();
      }
    });

    return () => {
      subscription.remove();
      // 일시정지했을 때 마지막 위치를 남긴다.
      saveNow();
    };
  }, [isPlaying, saveNow]);

  const togglePlay = useCallback(() => {
    void safeTrackPlayerCall('togglePlay', async () => {
      await ensurePlayerSetup();
      const state = await TrackPlayer.getPlaybackState();
      const wasActive = isPlaybackActive(state.state);
      // 낙관적 업데이트: native 응답을 기다리지 않고 UI를 즉시 반영해
      // usePlaybackState 훅의 지연/누락에 영향받지 않게 한다.
      // 실패 시 아래 try/catch로 원복.
      setIsPlaying(!wasActive);
      try {
        if (wasActive) {
          await TrackPlayer.pause();
        } else {
          await TrackPlayer.play();
        }
      } catch (error) {
        setIsPlaying(wasActive);
        throw error;
      }
    });
  }, [ensurePlayerSetup, setIsPlaying]);

  const seekTo = useCallback((positionMs: number) => {
    // 게이지를 먼저 옮긴다. 플레이어의 응답을 기다리면 늦게 움직이는 것처럼 보인다.
    seekHoldUntilRef.current = Date.now() + SEEK_HOLD_MS;
    latestProgressRef.current = positionMs / 1000;
    usePlayerStore.getState().setPosition(positionMs);
    void safeTrackPlayerCall('seekTo', async () => {
      await TrackPlayer.seekTo(positionMs / 1000);
    });
  }, []);

  const moveInQueue = useCallback((fromIndex: number, toIndex: number) => {
    const store = usePlayerStore.getState();
    const previousQueue = store.queue;
    store.moveTrackInQueue(fromIndex, toIndex);
    const nextQueue = usePlayerStore.getState().queue;
    if (nextQueue === previousQueue) {
      return;
    }

    // 전체 큐를 넣는 중이면 한 곡 옮기기를 쓰지 않는다.
    // 스토어만 바꿔 두면 큐 동기화가 새 순서로 전체를 다시 넣는다.
    if (queueSyncInFlightRef.current > 0) {
      return;
    }

    // 플레이어 안에서 한 곡만 옮긴다.
    // 서명을 먼저 맞춰 두어 큐 동기화가 전체 곡을 다시 넣지 않게 한다.
    // 전체를 다시 넣으면 곡이 많을 때 앱이 몇 초 멈추고 재생이 끊긴다.
    syncedQueueSignatureRef.current = buildQueueSignature(nextQueue);
    void (async () => {
      try {
        await TrackPlayer.move(fromIndex, toIndex);
      } catch (error) {
        logTrackPlayerError('moveInQueue', error);
        // 실패하면 서명을 지워 다음 동기화 때 전체를 다시 맞춘다.
        syncedQueueSignatureRef.current = '';
      }
    })();
  }, []);

  const playPrev = useCallback(() => {
    void safeTrackPlayerCall('playPrev', async () => {
      await ensurePlayerSetup();
      const { position } = await TrackPlayer.getProgress();
      const positionMs = (position ?? 0) * 1000;

      if (positionMs > SMART_PREV_THRESHOLD_MS) {
        // 현재 곡을 처음부터 다시 재생.
        await TrackPlayer.seekTo(0);
        usePlayerStore.getState().setPosition(0);
        return;
      }

      // 진짜 이전 트랙으로 이동.
      usePlayerStore.getState().playPrev();
    });
  }, [ensurePlayerSetup]);

  const skipBy = useCallback((deltaMs: number) => {
    void safeTrackPlayerCall('skipBy', async () => {
      await ensurePlayerSetup();
      const { position, duration } = await TrackPlayer.getProgress();
      const currentSec = position ?? 0;
      const totalSec = duration ?? 0;
      const targetSec = currentSec + deltaMs / 1000;
      // 트랙 범위를 벗어나지 않도록 클램프.
      const clampedSec = Math.max(0, totalSec > 0 ? Math.min(targetSec, totalSec) : targetSec);
      await TrackPlayer.seekTo(clampedSec);
      usePlayerStore.getState().setPosition(clampedSec * 1000);
    });
  }, [ensurePlayerSetup]);

  return (
    <AudioPlayerContext.Provider value={{ togglePlay, seekTo, playPrev, skipBy, moveInQueue }}>
      {children}
    </AudioPlayerContext.Provider>
  );
}

export function useAudioControl() {
  return useContext(AudioPlayerContext);
}
