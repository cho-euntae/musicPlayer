/**
 * Expo config plugin: 16KB 페이지 호환 모드를 켠다.
 *
 * react-native-pitchy(libreact-native-pitchy.so)가 4KB 기준으로 빌드돼 있다.
 * 새 안드로이드는 이런 앱을 켤 때마다 "Android 앱 호환성" 창을 띄운다.
 * android:pageSizeCompat="enabled" 를 두면 시스템이 창 없이 호환 모드로 돌린다.
 *
 * 임시 조치다. 라이브러리가 16KB 로 빌드되면 이 플러그인을 지운다.
 * (PROGRESS.md 「업그레이드 뒤 남은 위험」 참고)
 */
const { withAndroidManifest } = require('expo/config-plugins');

module.exports = function withPageSizeCompat(config) {
  return withAndroidManifest(config, (mod) => {
    const application = mod.modResults.manifest.application?.[0];
    if (application) {
      application.$['android:pageSizeCompat'] = 'enabled';
    }
    return mod;
  });
};
