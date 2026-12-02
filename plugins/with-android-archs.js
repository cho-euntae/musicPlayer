/**
 * Expo config plugin: 안드로이드 빌드 대상 CPU 를 arm64-v8a 하나로 줄인다.
 *
 * 기본값은 네 가지(armeabi-v7a, arm64-v8a, x86, x86_64)다.
 * 네 가지를 다 넣으면 네이티브 라이브러리가 네 벌 들어가 APK 가 4배쯤 커진다.
 * 이 앱을 돌리는 곳은 arm64 폰과 Apple Silicon Mac 의 에뮬레이터(arm64)뿐이다.
 *
 * 다른 CPU 가 필요하면 빌드할 때만 바꾼다:
 *   ./gradlew assembleDebug -PreactNativeArchitectures=arm64-v8a,x86_64
 */
const { withGradleProperties } = require('expo/config-plugins');

const KEY = 'reactNativeArchitectures';
const ARCHS = 'arm64-v8a';

module.exports = function withAndroidArchs(config) {
  return withGradleProperties(config, (mod) => {
    const existing = mod.modResults.find((item) => item.type === 'property' && item.key === KEY);
    if (existing) {
      existing.value = ARCHS;
    } else {
      mod.modResults.push({ type: 'property', key: KEY, value: ARCHS });
    }
    return mod;
  });
};
