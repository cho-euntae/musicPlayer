import { useRef, useState } from 'react';
import { type GestureResponderEvent, StyleSheet, Text, View } from 'react-native';

interface ProgressBarProps {
  position: number;   // ms
  duration: number;   // ms
  onSeek: (positionMs: number) => void;
}

// 손가락이 닿는 영역의 높이. 보이는 막대(4dp)만으로는 누르기 어렵다.
const TOUCH_HEIGHT = 32;
const BAR_HEIGHT = 4;
const TOUCH_OVERFLOW = (TOUCH_HEIGHT - BAR_HEIGHT) / 2;

function formatTime(ms: number) {
  const totalSec = Math.floor(ms / 1000);
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${min}:${sec.toString().padStart(2, '0')}`;
}

function clampRatio(value: number) {
  return Math.max(0, Math.min(value, 1));
}

export function ProgressBar({ position, duration, onSeek }: ProgressBarProps) {
  const [barWidth, setBarWidth] = useState(0);
  // 끄는 동안의 위치(0~1). 끌지 않을 때는 null.
  const [dragRatio, setDragRatio] = useState<number | null>(null);
  // 화면 기준 막대 왼쪽 끝 좌표. 누르는 순간에 계산한다.
  const barLeftRef = useRef(0);

  const playedRatio = duration > 0 ? clampRatio(position / duration) : 0;
  const shownRatio = dragRatio ?? playedRatio;
  const shownPosition = dragRatio !== null ? dragRatio * duration : position;

  const ratioFromEvent = (e: GestureResponderEvent) =>
    barWidth > 0 ? clampRatio((e.nativeEvent.pageX - barLeftRef.current) / barWidth) : 0;

  const handleGrant = (e: GestureResponderEvent) => {
    barLeftRef.current = e.nativeEvent.pageX - e.nativeEvent.locationX;
    setDragRatio(ratioFromEvent(e));
    // true 를 돌려주면 바깥 ScrollView 가 끄는 동작을 가로채지 못한다.
    return true;
  };

  const handleMove = (e: GestureResponderEvent) => {
    setDragRatio(ratioFromEvent(e));
  };

  // 손을 뗄 때 한 번만 탐색한다.
  // 끄는 동안 계속 탐색하면 플레이어가 밀려 늦게 이동하고 재생 상태가 흔들린다.
  const handleRelease = (e: GestureResponderEvent) => {
    const ratio = ratioFromEvent(e);
    setDragRatio(null);
    if (duration > 0 && barWidth > 0) {
      onSeek(ratio * duration);
    }
  };

  return (
    <View style={styles.container}>
      <View
        style={styles.touchArea}
        onLayout={(e) => setBarWidth(e.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onResponderGrant={handleGrant}
        onResponderMove={handleMove}
        onResponderRelease={handleRelease}
        onResponderTerminate={() => setDragRatio(null)}
        accessibilityRole="adjustable"
        accessibilityLabel="재생 위치"
        accessibilityValue={{ text: `${formatTime(shownPosition)} / ${formatTime(duration)}` }}
      >
        {/* 자식이 터치를 받으면 locationX 기준이 자식으로 바뀐다. 터치는 바깥 View 만 받는다. */}
        <View style={styles.bar} pointerEvents="none">
          <View style={[styles.fill, { width: `${shownRatio * 100}%` }]} />
          <View
            style={[
              styles.thumb,
              dragRatio !== null && styles.thumbActive,
              { left: `${shownRatio * 100}%` },
            ]}
          />
        </View>
      </View>
      <View style={styles.timeRow} pointerEvents="none">
        <Text style={styles.time}>{formatTime(shownPosition)}</Text>
        <Text style={styles.time}>{formatTime(duration)}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {},
  touchArea: {
    height: TOUCH_HEIGHT,
    justifyContent: 'center',
    // 터치 영역만 위아래로 넓힌다. 음수 여백으로 화면 배치는 예전과 같게 둔다.
    marginVertical: -TOUCH_OVERFLOW,
  },
  bar: {
    height: BAR_HEIGHT,
    backgroundColor: '#3a3a3a',
    borderRadius: 2,
    justifyContent: 'center',
  },
  fill: {
    height: '100%',
    backgroundColor: '#1DB954',
    borderRadius: 2,
  },
  thumb: {
    position: 'absolute',
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#fff',
    marginLeft: -7,
    top: -5,
  },
  thumbActive: {
    transform: [{ scale: 1.4 }],
  },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  time: {
    color: '#888',
    fontSize: 12,
  },
});
