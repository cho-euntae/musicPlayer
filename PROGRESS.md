# 개발 진행 현황

## ✅ 완료된 기능

### 기반 구조

- [x] Expo Router 기반 탭 네비게이션 (Home / Library / Playlists)
- [x] Zustand 전역 상태 관리 (재생 상태, 큐, 즐겨찾기, 플레이리스트)
- [x] AsyncStorage 영구 저장 (앱 재시작해도 데이터 유지)
- [x] AudioPlayerContext - 단일 오디오 인스턴스 (앱 전체 공유)

### 음악 불러오기

- [x] 기기 오디오 파일 전체 로드 (expo-media-library)
- [x] 권한 요청 (Android 오디오 권한)
- [x] 통화 녹음 파일 자동 제외 (TPhoneCallRecords 등)

### 재생

- [x] 트랙 재생 / 일시정지
- [x] 이전 곡 / 다음 곡
- [x] 셔플 모드
- [x] 반복 모드 (off / 전체 / 한 곡)
- [x] 시크바 (재생 위치 탐색)
- [x] 트랙 종료 시 자동 다음 곡 재생
- [x] 트랙 전환 시 중복 재생 방지

### UI 컴포넌트

- [x] TrackItem - 트랙 목록 아이템 (즐겨찾기 표시, ⋮ 메뉴)
- [x] MiniPlayer - 탭바 위 고정 미니 플레이어
- [x] 풀스크린 플레이어 (진행 바 + 컨트롤)
- [x] TrackOptionsModal - 트랙 옵션 바텀 시트
- [x] 현재 재생 큐 화면
- [x] 홈 화면 재생 중심 개편

### 플레이리스트

- [x] 즐겨찾기 (자동 생성)
- [x] 최근 재생 (자동 기록, 최대 50곡)
- [x] 커스텀 플레이리스트 생성 / 삭제
- [x] 플레이리스트에 트랙 추가
- [x] 플레이리스트 전체 재생

---

## 🔲 예정된 기능

### 핵심 안정화 (필수)

- [x] 백그라운드 재생 안정화 (화면 꺼짐/앱 백그라운드 유지)
- [x] 오디오 포커스 처리 (전화/알람/다른 앱 재생 시 pause, 끝나면 resume)
- [x] 헤드셋 / 블루투스 버튼 제어 + 락스크린 컨트롤 (setActiveForLockScreen)
- [x] 마지막 재생 상태 복원 (큐/현재곡/위치 5초마다 저장, 앱 재시작 시 복원)

### 검색 / 정렬

- [x] Library 검색 (곡 이름 / 아티스트 / 앨범으로 필터링)
- [x] 정렬 기능 (이름순 / 최신순 / 재생 횟수순)
- [x] 재생 횟수 기록
- [x] 검색 debounce 적용 (성능 최적화)

### 플레이리스트 개선

- [x] 플레이리스트에서 곡 제거 (휴지통 버튼 + 확인 알림)
- [x] 플레이리스트 순서 변경 (드래그)
- [x] 플레이리스트 이름 변경
- [x] 플레이리스트 중복 곡 추가 정책 (동일 id 중복 방지, 건너뜀 알림)
- [x] 다중 선택 후 플레이리스트에 일괄 추가 (롱프레스로 선택 모드 진입)
- [x] 현재 재생 큐를 플레이리스트로 저장

### 플레이어 기능 추가

- [x] 재생 속도 조절 (0.75x ~ 2.0x)
- [x] 슬립 타이머 (N분 후 자동 정지)
- [x] 구간 반복 (A-B 반복) — 풀스크린 플레이어 A/B 칩, 곡 변경 시 자동 해제
- [x] 현재 재생 큐 화면 (순서 변경 / 제거 / 우선 재생)
- [ ] 볼륨 처리 정책 정리 (시스템 볼륨 연동)
- [ ] 다른 앱이 소리를 내면 일시정지 (2026-11-30 요청) — 코드 수정함, 폰에서 확인 전
  - 증상: 재생 중 유튜브 뮤직이나 녹음을 켜면 두 소리가 겹침
  - 원인: `setupPlayer()`의 `autoHandleInterruptions`가 기본값(꺼짐)이라 오디오 포커스를 잃어도 재생이 계속됨
  - 수정: `context/audio-player-context.tsx`에서 `autoHandleInterruptions: true`
  - 확인할 것: 유튜브 뮤직 재생 / 녹음 앱 / 전화 / 알림음
  - 알려진 한계: 전화처럼 잠깐 포커스를 잃는 동안 화면은 "재생 중"으로 남고 진행 바만 멈춤 (소리는 멈추고, 끝나면 이어서 재생)
  - 이제 `alwaysPauseOnInterruption: true`는 효과가 없음 — 알림음에는 멈추지 않고 소리만 줄어듦
- [x] 손상 파일 / 재생 불가 파일 예외 처리

### UI / 디자인

- [x] 홈 화면 개선 (최근 재생, 즐겨찾기 빠른 접근)
- [x] 애니메이션 개선 — reanimated 미니플레이어 슬라이드인/페이드, 바텀시트 스프링
- [x] 풀스크린 플레이어 동적 그라디언트 배경 (앨범 아트 dominant 색)
- [x] frosted 글래스 (미니플레이어, 바텀시트)
- [x] 빈 상태 화면 (곡 없음 / 플레이리스트 없음 / 검색 결과 없음)
- [x] 권한 거부 안내 UI (미디어 권한 요청 가이드)
- [x] 풀스크린 플레이어를 스크롤 없이 한 화면에 담기 (2026-11-30 요청 · 같은 날 S24 Ultra 에서 확인)
  - 앨범 아트는 다른 컨트롤을 놓고 남은 자리에 맞춘다(최대 320). 내용이 다 들면 스크롤을 끈다
  - 앨범 아트가 없거나 못 불러온 곡의 자리 채움 상자는 절반 크기
  - 칩 줄(큐 / 가사 / 속도 / 타이머 / A / B)은 한 줄. 넘치면 옆으로 민다

### 라이브러리 고도화

- [ ] ~~아티스트 / 앨범 / 폴더 분류~~ — 하지 않는다 (2026-11-30). 내 녹음본을 듣는 앱이라 아티스트 · 앨범이 하나뿐이다
- [x] 중복 파일 필터링
- [ ] 스캔 제외 폴더 설정
- [x] 메타데이터 fallback 처리 (제목/아티스트 없음 대응)

### 설정

- [x] 통화녹음 숨기기 on/off
- [x] 최근 재생 저장 개수 설정
- [x] 기본 정렬 방식 설정
- [x] 테마 설정 (시스템/다크/라이트) — 시스템 자동 추종, 설정 화면 + 상태바 시각 적용 (다른 화면은 점진적 확장 예정)
- [x] 배터리 절약 모드 — BlurView/LinearGradient/image-colors OFF 토글

### 빌드 / 배포

- [x] 릴리즈 APK 빌드 완료
- [x] 앱 아이콘 / 스플래시 화면 커스텀 (2026-11-30) — 어두운 바탕에 큰 소리 막대 다섯 개, 그 아래 작은 「ET」. `python3 scripts/make-icons.py` 로 다시 만든다

---

## 작업 로그

### 2026-12-04 (큐에서 곡 빼기, 미니 플레이어 제스처)

- 재생 큐: 재생 중인 곡을 빼면 다음 곡이 0초부터 시작한다. 전에는 뺀 곡의 위치에서 시작했다. 다른 곡을 빼면 듣던 곡이 위치 그대로 이어진다
- 큐 동기화: 밀려난 동기화가 다음 동기화의 되살릴 위치를 지우지 않는다
- 미니 플레이어: 옛 `PanGestureHandler`를 `usePanGesture` + `GestureDetector`(gesture-handler 3)로 바꿨다. 왼쪽은 다음 곡, 오른쪽은 이전 곡, 위쪽은 재생 화면이다. 아래쪽은 무시한다
- `INSPECTION_REPORT.md`: 옛 바텀시트 설명에 고친 날짜와 지금 구조를 적었다

### 2026-12-04 (라이브러리 올리기)

- `fuzzysort` 3 → 4. 점수가 0~1 로 바뀌어 검색 점수 계산을 다시 썼다. 줄 세우는 순서는 제목 > 아티스트 > 앨범 그대로다
- Expo 패치: `expo` 58.1.1, `expo-router` 58.0.34, `expo-file-system` 58.0.16
- `eslint` 10 은 못 올렸다. `eslint-config-expo` 58 이 쓰는 `eslint-plugin-react` 와 `eslint-plugin-import` 가 9 까지만 지원한다. 올리면 플러그인이 죽어 오류 98개가 난다
- `async-storage` 3 은 올리지 않았다. Expo SDK 58 은 2.2.0 에 맞춰져 있다. 3 은 저장 장소가 바뀌어 플레이리스트 · 즐겨찾기 · 재생 위치를 옮겨야 한다. Expo 가 3 을 기본으로 삼는 SDK 로 올릴 때 함께 옮긴다
- 검증: `tsc`, `expo lint`, `jest`(47개), Debug 빌드 통과. SM-S928N 에서 영문 · 숫자 · 글자 빠진 검색어 · 없는 검색어 확인. 한글 검색은 확인 전
- APK 가 90.8MB → 94.8MB 로 늘었다. 원인은 확인 전

### 2026-12-03 (앱을 닫았다 열 때 이어 듣기)

- 재생 큐: ∧∨ 화살표를 16px → 24px, 단추를 44×32로 키웠다. 빼기 단추의 터치 영역이 [아래로 옮기기]를 덮던 것을 고쳤다
- 밀어 닫기: 최근 앱 목록에서 밀어 닫으면 재생을 멈추고 알림을 지운다(`StopPlaybackAndRemoveNotification`). 다른 앱으로 옮기거나 화면을 꺼도 재생은 계속된다
- 위치 저장: 화면 밖에서는 `setInterval`이 돌지 않아 저장이 멈췄다. 플레이어가 1초마다 보내는 진행 신호에 맞춰 저장한다. 화면 안 15초, 화면 밖 60초 간격이다. 화면을 벗어날 때와 일시정지할 때는 바로 저장한다
- 복원 버그 1: 앱을 다시 열면 첫 곡 0:00으로 돌아갔다. `setQueue` 때 플레이어가 보내는 "0번 곡" 신호를 그대로 받아들인 탓이다. 신호의 곡 번호를 믿지 않고 플레이어에 다시 묻는다(`adoptNativeActiveIndex`). 큐를 넣는 중에 읽은 값은 버린다
- 복원 버그 2: 곡은 맞는데 위치만 0:00이 됐다. 큐 동기화 두 개가 겹친 탓이다. 동기화를 하나씩 차례로 돌린다(`queueSyncChainRef`)
- 16KB 페이지: 폰의 앱 기록에서 `pageSizeCompat=0`을 확인했다
- 검증: `tsc`, `expo lint` 통과. SM-S928N에서 완전히 끄고 켜기 6번 모두 듣던 곡과 위치로 복원. 밀어 닫고 다시 열기, 화면 밖 60초 저장, 큐에서 곡 옮기기 확인
- 확인함: 12-01에 남긴 "곡을 위로 옮긴 뒤 큐 복원 순서"는 문제 없었다
- 한계: 밀어 닫기 직전 최대 60초는 저장되지 않을 수 있다. 화면을 완전히 끈 상태로는 재 보지 않았다

### 2026-12-02 (APK 크기 줄이기)

- Debug APK 325MB → 90MB
- `plugins/with-android-archs.js`: 빌드 대상 CPU를 `arm64-v8a` 하나로 줄였다. 네 가지를 다 넣던 것이 크기의 대부분이었다
- `react-native-pitchy` 1.3.1 → 1.2.0 고정. onnxruntime이 빠졌다
- 16KB 페이지: pitchy의 `CMakeLists.txt`에 링크 옵션(`max-page-size=16384`)을 넣는 패치를 추가했다. APK 안 네이티브 라이브러리 27개가 모두 16KB 기준이다. 경고 창을 숨기던 `android:pageSizeCompat`을 뺐다
- 검증: `tsc`, `jest`(47개) 통과, Debug 빌드 성공. 노래 연습(Trainer)은 폰에서 확인 전

### 2026-12-01 (SDK 58 뒤 깨진 조작 고치기)

- 선택 창: `@gorhom/bottom-sheet`가 SDK 58에서 열리지 않아 뺐다. `OptionsSheetModal`은 React Native 기본 `Modal`로 만든다. 아래 2026-04-29 기록의 바텀시트 설명은 옛 내용이다
- 게이지: 손을 뗄 때 한 번만 탐색한다. 터치 높이를 4dp → 32dp로 넓혔다. 탐색 중 지나가는 상태(Loading · Buffering · Ready)는 재생 단추에 반영하지 않는다
- 재생 큐: 한 칸 옮길 때 전체 곡을 다시 넣던 것을 `TrackPlayer.move`로 바꿨다. 738곡에서 몇 초 멈추고 재생이 끊기던 문제를 없앴다
- 플레이리스트: 끌어서 옮기기를 빼고 재생 큐처럼 ∧∨ 단추로 옮긴다. `react-native-draggable-flatlist`와 그 패치 3개를 지웠다
- 검증: `tsc`, `expo lint`, `jest`(47개) 통과. SM-S928N(Android 17)에서 네 가지 모두 확인
- 확인 못 함: 곡을 위로 옮긴 뒤 플레이어 안쪽 목록(`getQueue`)의 순서. 앱을 강제로 닫았다 열 때 큐 복원 순서에만 영향이 있다

### 2026-11-30 (폴더 이동 + Expo SDK 58 업그레이드)

- 프로젝트 폴더를 `~/Dev/choeuntae/music-player`로 옮김. Android SDK를 다시 설치함
- Expo SDK 54 → 58, React Native 0.81.5 → 0.88.1, React 19.3, gesture-handler 3.3, reanimated 4.7.1, TypeScript 6
- `expo-media-library`는 `expo-media-library/legacy`로 가져옴 (곡 id 유지). 새 객체 API로 옮기는 일은 남음
- 탭 바 `BottomTabBar`는 `expo-router/js-tabs`에서 가져옴. `@react-navigation/*` 3개 제거
- `app.json`: `newArchEnabled`, `edgeToEdgeEnabled` 제거. expo-audio `enableBackgroundPlayback: false` (track-player 서비스와 겹침 방지)
- `plugins/with-kotlin-jvm-target.js`: Kotlin 2.2에 맞춰 `kotlinOptions` → `compilerOptions`
- `scripts/apply-dev-patches.js`에 패치 2개 추가
  - track-player `updateMetadataForTrack`이 `Job`을 돌려줘 RN 0.88에서 모듈 로드 실패(스플래시에서 멈춤) → `Unit`으로
  - draggable-flatlist의 `InteractionManager`(RN 0.87에서 제거) → `requestAnimationFrame`
- React 린트 규칙 강화로 걸린 7곳 수정 (`player.tsx`, `range-test.tsx`, `progress-bar.tsx`, `text-input-modal.tsx`, `track-artwork.tsx`)
- 검증: `tsc`, `expo lint`, `jest`(47개) 통과. Debug APK 빌드 후 SM-S928N(Android 17)에서 실행 / 라이브러리 738곡 / 재생 / 미디어 키 일시정지 확인
- 확인 못 함: 플레이리스트 드래그 정렬, 바텀시트, 노래 연습(pitchy 1.3.1), 다른 앱 재생 시 일시정지, iOS

#### 업그레이드 뒤 남은 위험

- [ ] `react-native-track-player` v4는 개발 중단. 지금은 패치 3개로 동작. 대체(`expo-audio`, `react-native-nitro-player`, `@rntp/player` v5) 검토
- [x] `react-native-draggable-flatlist`는 SDK 58에서 끌기가 안 되어 뺐다 (2026-12-01). 플레이리스트도 재생 큐처럼 ∧∨ 단추로 옮긴다
- [x] 16KB 페이지: `react-native-pitchy`는 1.2.0으로 고정했다 (1.3.x는 onnxruntime을 끌고 온다). `libreact-native-pitchy.so`는 `scripts/apply-dev-patches.js`가 16KB 기준으로 링크하게 한다. 4KB 라이브러리가 0개가 되어 `with-page-size-compat` 플러그인을 지웠다 (2026-12-02). NDK 28 이상으로 올리면 이 패치도 지운다
- [ ] `fuzzysort` 4, `eslint` 10, `async-storage` 3은 메이저 변경이라 올리지 않음
- [ ] iOS는 Xcode가 없어 빌드하지 못함. `ios/` 폴더는 SDK 54 때 것

### 2026-04-29 (배터리 최적화 스프린트)

- 마지막 재생 위치 저장 주기 5초 -> 15초 (시간당 720회 -> 240회 AsyncStorage 쓰기)
- AppState 'change' 리스너로 백그라운드 진입 시 즉시 한 번 저장 후 인터벌 정지, 포그라운드 복귀 시 재시작 — 화면 꺼진 채 재생할 때 디스크 IO 0회/h
- 배터리 절약 모드 토글 신규 (`batterySaverEnabled`, partialize). 활성 시:
  * 미니플레이어 / 바텀시트 BlurView 미렌더 (단색 반투명만 사용 → GPU 절감)
  * 풀스크린 플레이어 LinearGradient 대신 단색 다크 배경
  * react-native-image-colors의 getColors 호출 자체를 스킵 (트랙 변경 시 dominant 색 추출 비용 0)
- `app/player.tsx`의 배경 처리를 모듈 스코프 `PlayerBackground` 컴포넌트로 분리해 컴포넌트 정체성 고정 (함수 내부에서 정의하면 매 렌더마다 새 컴포넌트로 인식돼 자식이 unmount/remount되는 함정 회피)
- 검증: `npx tsc --noEmit` 통과, `npm run lint` 통과

### 2026-04-29 (A-B 반복 + 라이브러리 폴리싱 스프린트)

- A-B 구간 반복: `store/player-store.ts`에 `loopStart`/`loopEnd` 세션 필드 + `setLoopStart`/`setLoopEnd`/`clearLoop` 액션. `audio-player-context`의 progress 콜백에서 position이 loopEnd를 넘으면 loopStart로 자동 시킹, 트랙 변경 시 자동 해제. 풀스크린 플레이어 보조 컨트롤 row에 A / B 칩 추가 (위치 표시 + 활성 시각화)
- 라이브러리 추가: `react-native-image-colors`, `expo-linear-gradient`, `@gorhom/bottom-sheet`, `react-native-reanimated`(+`react-native-worklets`), `expo-blur`, `fuzzysort`. babel-preset-expo 54.0.10이 worklets/plugin을 자동 등록하므로 `babel.config.js` 별도 작성 불필요. 새 네이티브 모듈 추가로 다음 빌드 전 `npx expo run:android --device`로 APK 재빌드 필요
- 풀스크린 플레이어 동적 그라디언트: `hooks/use-artwork-colors.ts` 신규 — react-native-image-colors로 트랙 artwork에서 primary/secondary/accent 3색 팔레트 추출(URI 단위 메모이즈). expo-linear-gradient의 LinearGradient로 풀스크린 배경 적용. 추출 실패는 다크톤 fallback
- 바텀시트 마이그레이션: `OptionsSheetModal` 내부 구현을 RN Modal -> @gorhom/bottom-sheet로 교체. 외부 API(visible/onClose)는 그대로 유지하여 호출자(player.tsx, settings.tsx) 코드 무변경. 드래그 다운 닫기, 백드롭 탭 닫기, enableDynamicSizing, 스프링 슬라이드 모션 적용. `app/_layout.tsx`에 BottomSheetModalProvider 추가
- reanimated 슬라이드 애니메이션: 미니플레이어 mount 시 80dp 아래 + opacity 0에서 spring + cubic ease-out 페이드인. 트랙 사라지면 역방향 사라짐
- frosted 글래스: 미니플레이어 컨테이너에 BlurView(intensity=45, tint=dark) absoluteFill + rgba(30,30,30,0.55) 반투명 base. 바텀시트 표면도 동일 패턴(intensity=55) 적용
- 라이브러리 검색 fuzzysort: 기존 substring 매칭을 퍼지 매칭으로 교체. title -> artist -> album 순 가중치, 검색 시에는 sort 모드 무시하고 score 순 정렬, limit 500 / threshold -10000으로 관대한 매칭
- 검증: `npx tsc --noEmit` (`app-example/` 템플릿 제외 오류 없음), `npm run lint` 통과

### 2026-04-29 (사용자 편의성 5종 스프린트)

- 미니플레이어 제스처 추가: `react-native-gesture-handler`의 `PanGestureHandler`로 좌(다음 곡) / 우(이전 곡, 스마트) / 위(풀스크린 열기) / 아래(큐 비우고 닫기) 스와이프 지원. `activeOffsetX/Y=12`로 일반 탭(재생/다음 버튼)과 분리, 거리 50dp 또는 속도 600dp/s 임계값 만족 시 인식. `expo-haptics`로 가벼운 햅틱 피드백
- 똑똑한 "이전 곡" 버튼: `audio-player-context`에 `playPrev` 신규. `TrackPlayer.getProgress()`의 실시간 position을 읽어 5초 이내면 스토어 `playPrev()`로 진짜 이전 트랙 이동, 5초 이후면 `seekTo(0)`으로 현재 곡 처음부터. 스토어 `playPrev`는 단순화(항상 이전 트랙으로). 기존 3초 임계값 → 5초로 확장
- ±10초 / ±30초 스킵 버튼: `audio-player-context`에 `skipBy(deltaMs)` 신규, 현재 위치 + delta를 트랙 길이로 클램프하여 시킹. 풀스크린 플레이어 진행 바 아래에 4개 버튼 칩 row 추가 (-30 / -10 / +10 / +30)
- 앨범 아트 표시: `components/track-artwork.tsx` 신규 — `<Image>` 로드 시도 → `onError` fallback으로 트랙 ID 해시 기반 12색 팔레트 + 첫 글자(한글/영문/숫자/이모지 모두 한 글자) 카드. `use-media-library`에서 Android `albumId` 존재 시 `content://media/external/audio/albumart/<id>` URI를 `track.artwork`에 자동 매핑(미디어스토어 표준). 트랙 리스트, 미니플레이어, 풀스크린 플레이어 3곳에 적용. iOS/aritwork 부재 시 모두 fallback이 자동 표시
- 시스템 테마 자동 추종: `hooks/use-theme.ts` 신규 — `RN useColorScheme()`과 스토어 `themeMode`를 결합해 effective scheme + ThemeColors 토큰 반환. `themeMode='system'`이면 디바이스 다크/라이트 따라 자동 전환. `app/_layout.tsx`의 StatusBar를 `<ThemedStatusBar />`로 분리해 색상도 자동 전환. `app/settings.tsx`를 `createStyles(colors)` 패턴으로 리팩토링해 라이트/다크 양쪽 시각 적용. 기타 화면(Home/Library/Playlists/Player/MiniPlayer 등)은 점진적 적용 예정
- 검증: `npx tsc --noEmit` (`app-example/` 템플릿 제외 오류 없음), `npm run lint` 통과

### 2026-04-29 (B-2 스프린트)

- 1번 알림 일시정지 동작 복구: `TrackPlayer.registerPlaybackService` 호출이 React 컴포넌트 트리(`_layout.tsx`) 내부에서만 실행돼 헤드리스 알림 액션 시 `RemotePause`/`RemotePlay` 핸들러가 비어 있던 문제 수정. 진입점 `index.js` 신설, `expo-router/entry` 이전에 service를 등록하도록 순서 보장. `package.json` `main` → `index.js`
- 2번 빈 상태 화면 통일: 라이브러리에 곡 0개 / 스캔 실패 카드 추가(`다시 스캔` / `다시 시도` 버튼, 스캔 중엔 인디케이터). 큐 화면 빈 상태를 다른 화면(즐겨찾기/최근/플레이리스트/홈)과 동일한 카드+아이콘+액션 버튼 패턴으로 일관화
- 3번 설정 화면 추가: `app/settings.tsx` 신설, 홈 헤더에 톱니 아이콘 진입점. 스토어에 `hideCallRecordings` / `recentlyPlayedLimit` (`20|50|100|200`) / `themeMode` 필드와 액션 추가, partialize에 포함해 영속화. `useMediaLibrary` 통화녹음 필터를 토글 연동, 토글 즉시 `refresh()` 재스캔. `addToRecentlyPlayed` 슬라이스 길이를 `recentlyPlayedLimit`과 연동, 설정 변경 시 즉시 잘라냄. 기본 정렬은 기존 `librarySortMode` 노출. 테마는 값만 보관(다크 외 선택 시 안내 알림)

### 2026-04-20 (B-1 스프린트)

- 슬립 타이머 추가: 스토어에 `sleepTimerEndAt`(앱 재시작 시 초기화) 필드와 `setSleepTimerMinutes` 액션, `AudioPlayerProvider`에서 만료 시각 도달 시 `TrackPlayer.pause()` + 자동 클리어. 풀스크린 플레이어에 달 아이콘 칩 추가, 활성 시 `m:ss` 남은 시간 실시간 표시
- 재생 속도 조절 추가: 스토어에 `playbackRate`(영속화) 필드와 `setPlaybackRate` 액션, `TrackPlayer.setRate()` 동기화. 풀스크린 플레이어에 속도계 아이콘 칩 + 6단계 선택 모달 (0.75× / 1× / 1.25× / 1.5× / 1.75× / 2×)
- 플레이리스트 이름 변경 UI 추가: 커스텀 플레이리스트 상세 화면 상단에 연필 아이콘, 공용 `TextInputModal`에서 이름을 받아 기존 스토어 액션 `renamePlaylist` 연결
- 현재 재생 큐 → 플레이리스트 저장 플로우 추가: 스토어에 `savePlaylistFromTracks` 액션 신규, 큐 화면 헤더에 북마크 아이콘 → `TextInputModal`로 새 플레이리스트 이름 입력 → 저장 후 완료 알림
- 공용 컴포넌트 2종 신규: `components/text-input-modal.tsx`(플레이리스트 이름 변경·큐 저장 공용), `components/options-sheet-modal.tsx`(슬립 타이머·재생 속도 공용). 향후 옵션/입력 다이얼로그가 필요할 때 재사용
- 검증: `npx tsc --noEmit` 오류 없음, `npm run lint` 통과

### 2026-04-20

- 릴리즈 APK 먹통 증상 원인 진단: 설치본이 디버그 빌드여서 Metro(`localhost:8081`) 번들을 기다리다 스플래시에서 정지. `adb logcat`의 `BridgelessDevSupportManager` / `Failed to connect to localhost/127.0.0.1:8081` 메시지로 확정
- 라이브러리 정렬 기능 추가: 스토어에 `librarySortMode` (`name`/`recent`/`playCount`) 필드와 `setLibrarySortMode` 액션, partialize에 포함해 영속화. 라이브러리 화면 헤더 하단에 정렬 칩 3개 UI 추가
- 검색 debounce 도입: `hooks/use-debounce.ts` 추가, 라이브러리 검색 입력을 250ms debounce 처리해 타이핑 중 필터링 비용 절감
- 재생 오류 처리 추가: `Event.PlaybackError` 수신 시 `playback-service`에서 자동으로 다음 곡 스킵, 실패 시 `TrackPlayer.reset()`으로 복구. `AudioPlayerProvider`에서도 같은 이벤트로 `isPlaying=false` 동기화
- 저장소에서 사라진 파일이 `lastQueue`에 남아 복원 시 무한 대기 또는 정지처럼 보이던 문제 해소 (위 PlaybackError 핸들러 경유)
- `_layout.tsx` `AppInitializer`가 `usePlayerStore()`를 통째로 구독하던 것을 필드별 셀렉터로 분리해 매 1초 progress 갱신마다 발생하던 전역 리렌더 제거
- `AudioPlayerProvider`의 스토어 구독도 셀렉터 단위로 전부 분리
- `hooks/use-media-library.ts`를 모듈 스코프 `scanState`로 재구성해 앱 생애주기 동안 전체 오디오 스캔이 최초 1회만 실행되도록 수정. 여러 컴포넌트가 동시에 `useMediaLibrary`를 호출해도 중복 스캔 없음. `tracks`는 이제 스토어의 `libraryTracks`를 직접 반환
- 알림(상단 작업표시줄) 일시정지가 눌려도 즉시 재생 재개되던 증상 수정: `syncPlaybackState` 이펙트의 stale closure + 취소 미적용으로 인한 경합을 제거하기 위해 해당 이펙트를 삭제, `togglePlay`는 네이티브 `getPlaybackState` 기준으로 직접 `TrackPlayer.play()`/`pause()`를 호출하도록 변경. 스토어 `isPlaying`은 네이티브 → 스토어 단방향 동기화만 유지
- 검증: `npx tsc --noEmit` (`app-example/` 템플릿 제외 오류 없음), `npm run lint` 통과

### 2026-03-30

- 앱 시작 시 저장된 재생 큐 복원이 반복 실행되지 않도록 제한하고, 트랙 변경 시 이전 `expo-audio` 플레이어를 즉시 정지하도록 수정해 중복 재생 문제를 완화
- `SM-S928N` 실기기에서 앱 실행 및 확인
- 개발 서버 없이 실행 가능한 릴리즈 APK를 다시 빌드하고 기기에 설치
- 풀스크린 플레이어에서 진입 가능한 현재 재생 큐 화면 추가
- 재생 큐에서 곡 선택, 위/아래 순서 이동, 개별 삭제, 전체 비우기 기능 추가
- 트랙 옵션 메뉴에 `다음에 재생` 기능 추가
- 홈 화면을 현재 재생 상태, 큐, 최근 재생, 즐겨찾기 중심 구조로 개편
- README에 빠른 실행 순서와 Expo 터미널 단축키 정리
- 커밋: `1e6702e 트랙 전환 시 중복 재생 문제 수정`
- 커밋: `7e8319f 재생 큐 화면과 큐 편집 기능 추가`
- 검증: `npm run lint`

### 2026-04-07

- React Native New Architecture를 활성화하고 Android 네이티브 설정도 함께 맞춰 Legacy Architecture 경고를 제거
- Android `assembleDebug` 빌드와 `npm run lint`로 New Architecture 전환 후 기본 검증 완료
- 풀스크린 플레이어 상단 반복 버튼을 `반복 끔 -> 전체 반복 -> 1곡 반복` 순환 방식으로 정리
- 라이브러리 재스캔 시 `asset.id`가 바뀌어도 즐겨찾기 / 최근 재생 / 플레이리스트 / 현재 큐 / 마지막 큐를 최대한 유지하도록 복구 로직 추가
- 복구 기준을 `id -> uri -> 폴더+생성시각+길이 -> 생성시각+길이 -> 제목/아티스트/길이` 순서로 적용
- 이전 라이브러리 스냅샷을 영구 저장해 앱 재시작 후에도 파일명 변경 복구가 가능하도록 보강
- Library에서 곡 선택 시 이전 곡의 재생 위치가 섞이지 않도록 새 큐 선택은 항상 0초부터 시작하게 수정
- Library에서 곡 선택 직후 바로 재생이 시작되도록 TrackPlayer 큐 동기화 직후 `play()` 호출 보강
- 트랙이 실제 활성화될 때만 누적되는 `trackPlayCounts`를 추가해 재생 횟수 기록 지원
- 커스텀 플레이리스트 상세 화면에 드래그 핸들을 추가하고 순서 변경 결과를 영구 저장하도록 수정
- 검증: `npm run lint`

### 2026-03-19

- `favorites` / `recentlyPlayed` 조회 기준을 현재 `queue`에서 전체 라이브러리로 변경
- `use-media-library`에서 불러온 트랙 목록을 전역 스토어의 `libraryTracks`에 동기화
- 플레이리스트 상세 화면에서 `libraryTracks`를 우선 사용해 즐겨찾기와 최근 재생 목록을 구성하도록 수정
- 마지막 재생 상태 복원을 위해 `restoreQueue`와 `pendingSeekPosition` 추가
- 앱 시작 시 저장된 `lastQueue`, `lastTrackIndex`, `lastPosition`을 사용해 복원하도록 루트 초기화 로직 수정
- 오디오가 실제 로드된 뒤 저장된 위치로 `seek`한 다음 재생을 이어가도록 오디오 컨텍스트 수정
- 곡 변경 시 이전 곡의 `lastPosition`이 잘못 남지 않도록 `setQueue`, `setCurrentIndex`, `playNext`, `playPrev`에서 위치 초기화 정리
- 검증: `npm run lint`
