const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');

function replaceOnce(contents, from, to, label) {
  if (!contents.includes(from)) {
    return { contents, changed: false };
  }

  return {
    contents: contents.replace(from, to),
    changed: true,
    label,
  };
}

function patchExpoDevTools(contents) {
  return replaceOnce(
    contents,
    `  // This hook can be optionally imported because __DEV__ never changes during runtime.
  // Using __DEV__ like this enables tree shaking to remove the hook in production.
  const useOptionalKeepAwake: (tag?: string) => void = (() => {
    try {
      // Optionally import expo-keep-awake
      const { useKeepAwake, ExpoKeepAwakeTag } = require('expo-keep-awake');
      return () => useKeepAwake(ExpoKeepAwakeTag, { suppressDeactivateWarnings: true });
    } catch {}
    return () => {};
  })();
`,
    `  const useOptionalKeepAwake: (tag?: string) => void = () => {};
`,
    'expo dev tools patch'
  );
}

function patchTrackPlayerNullability(contents) {
  let next = replaceOnce(
    contents,
    `        if (index >= 0 && index < musicService.tracks.size) {
            callback.resolve(Arguments.fromBundle(musicService.tracks[index].originalItem))
        } else {
            callback.resolve(null)
        }
`,
    `        if (index >= 0 && index < musicService.tracks.size) {
            val originalItem = musicService.tracks[index].originalItem
            callback.resolve(originalItem?.let { Arguments.fromBundle(it) })
        } else {
            callback.resolve(null)
        }
`,
    'track-player getTrack nullability patch'
  );

  const nextStep = replaceOnce(
    next.contents,
    `        callback.resolve(
            if (musicService.tracks.isEmpty()) null
            else Arguments.fromBundle(
                musicService.tracks[musicService.getCurrentTrackIndex()].originalItem
            )
        )
`,
    `        val originalItem = musicService.tracks
            .getOrNull(musicService.getCurrentTrackIndex())
            ?.originalItem
        callback.resolve(originalItem?.let { Arguments.fromBundle(it) })
`,
    'track-player getActiveTrack nullability patch'
  );

  return {
    contents: nextStep.contents,
    changed: next.changed || nextStep.changed,
  };
}

// New Architecture(Bridgeless) 환경에서 RNTP 4.1.x의 MusicService.emit() 가
// reactNativeHost.reactInstanceManager.currentReactContext 만 참조해 null 을
//돌려주는 버그를 우회한다. Bridgeless 에서는 reactInstanceManager 가 없고
// reactHost 가 ReactContext 를 들고 있으므로 그쪽을 먼저 본다.
//
// 증상:
//   - 알림센터/잠금화면의 재생/일시정지/이전/다음 버튼이 시각적으로는 눌리지만
//     RemotePlay/RemotePause/RemoteNext/RemotePrevious 이벤트가 JS 로 오지 않음.
//   - newArchEnabled: true 인 RN 0.74+ 환경에서만 발생.
function patchTrackPlayerBridgelessEmit(contents) {
  const oldEmit = `    @MainThread
    private fun emit(event: String, data: Bundle? = null) {
        reactNativeHost.reactInstanceManager.currentReactContext
            ?.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
            ?.emit(event, data?.let { Arguments.fromBundle(it) })
    }

    @MainThread
    private fun emitList(event: String, data: List<Bundle> = emptyList()) {
        val payload = Arguments.createArray()
        data.forEach { payload.pushMap(Arguments.fromBundle(it)) }

        reactNativeHost.reactInstanceManager.currentReactContext
            ?.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
            ?.emit(event, payload)
    }`;

  const newEmit = `    /* etmusic:bridgeless-emit */
    @MainThread
    private fun resolveReactContext(): com.facebook.react.bridge.ReactContext? {
        // Bridgeless(New Architecture) 우선, 실패 시 legacy 경로 fallback.
        return try {
            reactHost?.currentReactContext
        } catch (_: Throwable) {
            null
        } ?: try {
            reactNativeHost.reactInstanceManager.currentReactContext
        } catch (_: Throwable) {
            null
        }
    }

    @MainThread
    private fun emit(event: String, data: Bundle? = null) {
        resolveReactContext()
            ?.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
            ?.emit(event, data?.let { Arguments.fromBundle(it) })
    }

    @MainThread
    private fun emitList(event: String, data: List<Bundle> = emptyList()) {
        val payload = Arguments.createArray()
        data.forEach { payload.pushMap(Arguments.fromBundle(it)) }

        resolveReactContext()
            ?.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
            ?.emit(event, payload)
    }`;

  if (contents.includes('/* etmusic:bridgeless-emit */')) {
    return { contents, changed: false };
  }

  return replaceOnce(contents, oldEmit, newEmit, 'track-player bridgeless emit patch');
}

function patchTrackPlayerTurboModuleInterop(contents) {
  if (!contents.includes('= scope.launch {')) {
    return { contents, changed: false };
  }

  const lines = contents.split('\n');
  const updatedLines = [];
  let changed = false;
  let launchDepth = null;

  for (const line of lines) {
    if (launchDepth === null && line.includes('= scope.launch {')) {
      updatedLines.push(line.replace('= scope.launch {', '{'));
      updatedLines.push('        scope.launch {');
      launchDepth = 1;
      changed = true;
      continue;
    }

    updatedLines.push(line);

    if (launchDepth !== null) {
      const opens = (line.match(/\{/g) || []).length;
      const closes = (line.match(/\}/g) || []).length;
      launchDepth += opens - closes;

      if (launchDepth === 0) {
        updatedLines.push('    }');
        launchDepth = null;
      }
    }
  }

  const updated = updatedLines.join('\n');
  return {
    contents: updated,
    changed,
  };
}

// 위 패치는 "= scope.launch {" 가 한 줄에 있는 메서드만 잡는다.
// updateMetadataForTrack 은 "=" 뒤에서 줄이 바뀌어 빠져 있었다.
// React Native 0.88 은 Job 을 돌려주는 @ReactMethod 가 하나라도 있으면
// TrackPlayerModule 을 아예 불러오지 못한다 (앱이 스플래시에서 멈춤).
function patchTrackPlayerUpdateMetadataInterop(contents) {
  const head = replaceOnce(
    contents,
    `    fun updateMetadataForTrack(index: Int, map: ReadableMap?, callback: Promise) =
        scope.launch {`,
    `    fun updateMetadataForTrack(index: Int, map: ReadableMap?, callback: Promise) {
        scope.launch {`,
    'track-player updateMetadataForTrack interop patch'
  );
  if (!head.changed) {
    return head;
  }
  const tail = replaceOnce(
    head.contents,
    `                musicService.updateMetadataForTrack(index, track)

                callback.resolve(null)
            }
        }
`,
    `                musicService.updateMetadataForTrack(index, track)

                callback.resolve(null)
            }
        }
    }
`,
    'track-player updateMetadataForTrack interop patch'
  );
  // 앞쪽만 바뀌고 닫는 중괄호를 못 넣으면 Kotlin 컴파일이 깨진다. 그때는 원본을 그대로 둔다.
  return tail.changed ? tail : { contents, changed: false };
}

// react-native-draggable-flatlist 4.0.3 은 InteractionManager 를 쓴다.
// React Native 0.87 에서 이 API 가 없어져 앱이 죽는다. requestAnimationFrame 으로 바꾼다.
// 라이브러리가 고쳐지거나 다른 라이브러리로 옮기면 이 패치를 지운다.
function patchDraggableFlatListInteractionManager(contents) {
  const withoutImport = replaceOnce(contents, '  InteractionManager,\n', '', 'import');
  const withoutCall = replaceOnce(
    withoutImport.contents,
    'InteractionManager.runAfterInteractions(() => {',
    'requestAnimationFrame(() => {',
    'call'
  );
  return {
    contents: withoutCall.contents,
    changed: withoutImport.changed || withoutCall.changed,
  };
}

// 빌드된 출력(lib/)은 형태가 달라 호출부만 바꾼다. jest 나 웹이 이쪽을 읽는다.
function patchDraggableFlatListBuiltOutput(contents) {
  const pattern = /(?:_reactNative\.)?InteractionManager\.runAfterInteractions\(/g;
  if (!pattern.test(contents)) {
    return { contents, changed: false };
  }
  return { contents: contents.replace(pattern, 'requestAnimationFrame('), changed: true };
}

const patchers = [
  {
    file: path.join(
      rootDir,
      'node_modules/react-native-draggable-flatlist/src/components/DraggableFlatList.tsx'
    ),
    apply: patchDraggableFlatListInteractionManager,
    stillBrokenIf: 'InteractionManager',
  },
  {
    file: path.join(
      rootDir,
      'node_modules/react-native-draggable-flatlist/lib/commonjs/components/DraggableFlatList.js'
    ),
    apply: patchDraggableFlatListBuiltOutput,
    stillBrokenIf: 'InteractionManager.runAfterInteractions',
  },
  {
    file: path.join(
      rootDir,
      'node_modules/react-native-draggable-flatlist/lib/module/components/DraggableFlatList.js'
    ),
    apply: patchDraggableFlatListBuiltOutput,
    stillBrokenIf: 'InteractionManager.runAfterInteractions',
  },
  {
    file: path.join(rootDir, 'node_modules/expo/src/launch/withDevTools.tsx'),
    apply: patchExpoDevTools,
  },
  {
    file: path.join(
      rootDir,
      'node_modules/react-native-track-player/android/src/main/java/com/doublesymmetry/trackplayer/module/MusicModule.kt'
    ),
    apply: (contents) => {
      const nullability = patchTrackPlayerNullability(contents);
      const turboModule = patchTrackPlayerTurboModuleInterop(nullability.contents);
      const updateMetadata = patchTrackPlayerUpdateMetadataInterop(turboModule.contents);
      return {
        contents: updateMetadata.contents,
        changed: nullability.changed || turboModule.changed || updateMetadata.changed,
      };
    },
    stillBrokenIf: 'callback: Promise) =',
  },
  {
    file: path.join(
      rootDir,
      'node_modules/react-native-track-player/android/src/main/java/com/doublesymmetry/trackplayer/service/MusicService.kt'
    ),
    apply: patchTrackPlayerBridgelessEmit,
  },
];

for (const patch of patchers) {
  if (!fs.existsSync(patch.file)) {
    continue;
  }

  const original = fs.readFileSync(patch.file, 'utf8');
  const result = patch.apply(original);

  if (result.changed) {
    fs.writeFileSync(patch.file, result.contents, 'utf8');
    console.log(`Patched ${path.relative(rootDir, patch.file)}`);
  }

  // 패치 대상 문구가 바뀌어 패치가 조용히 빠지면 앱이 실행 중에 죽는다. 설치 때 알린다.
  if (patch.stillBrokenIf && result.contents.includes(patch.stillBrokenIf)) {
    console.warn(
      `[apply-dev-patches] 패치가 적용되지 않았습니다: ${path.relative(rootDir, patch.file)} ` +
        `("${patch.stillBrokenIf}" 가 남아 있음). 라이브러리 버전을 확인하세요.`
    );
  }
}
