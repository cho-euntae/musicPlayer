import { Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export interface OptionItem<V> {
  value: V;
  label: string;
  hint?: string;
}

interface OptionsSheetModalProps<V> {
  visible: boolean;
  title: string;
  description?: string;
  options: OptionItem<V>[];
  selectedValue: V;
  onSelect: (value: V) => void;
  onClose: () => void;
}

// 아래에서 올라오는 선택 창. React Native 기본 Modal 로 만든다.
// @gorhom/bottom-sheet 로 만들었으나 Expo SDK 58(RN 0.88 · reanimated 4.7 · gesture-handler 3.3)
// 로 올린 뒤 눌러도 창이 뜨지 않아 2026-12-01 에 기본 Modal 로 되돌렸다.
// 닫는 길: 바깥 누르기 · [닫기] · 안드로이드 뒤로 가기.
export function OptionsSheetModal<V>({
  visible,
  title,
  description,
  options,
  selectedValue,
  onSelect,
  onClose,
}: OptionsSheetModalProps<V>) {
  // 아래 시스템 내비게이션 바(3버튼 48dp · 제스처 24dp)에 [닫기] 가 가리지 않게 한다.
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <TouchableOpacity
        style={styles.overlay}
        activeOpacity={1}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel="닫기"
      />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + SHEET_BOTTOM_GAP }]}>
        <View style={styles.handle} />
        <View style={styles.header}>
          <Text style={styles.title}>{title}</Text>
          {description ? <Text style={styles.description}>{description}</Text> : null}
        </View>
        <View style={styles.divider} />
        <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
          {options.map((option) => {
            const isSelected = option.value === selectedValue;
            return (
              <TouchableOpacity
                key={String(option.value)}
                style={styles.item}
                onPress={() => onSelect(option.value)}
                accessibilityRole="radio"
                accessibilityState={{ selected: isSelected }}
              >
                <View style={styles.itemInfo}>
                  <Text style={styles.itemLabel}>{option.label}</Text>
                  {option.hint ? <Text style={styles.itemHint}>{option.hint}</Text> : null}
                </View>
                {isSelected ? (
                  <Ionicons name="checkmark-circle" size={22} color="#1DB954" />
                ) : (
                  <Ionicons name="ellipse-outline" size={22} color="#3a3a3a" />
                )}
              </TouchableOpacity>
            );
          })}
        </ScrollView>
        <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
          <Text style={styles.closeText}>닫기</Text>
        </TouchableOpacity>
      </View>
    </Modal>
  );
}

// [닫기] 아래 여백. 시스템 내비게이션 바 높이에 더한다.
const SHEET_BOTTOM_GAP = 16;

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.5)' },
  sheet: {
    backgroundColor: '#1e1e1e',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '75%',
  },
  handle: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#5a5a5a',
    marginTop: 10,
  },
  header: { padding: 20, paddingTop: 14, gap: 4 },
  title: { color: '#fff', fontSize: 17, fontWeight: 'bold' },
  description: { color: '#888', fontSize: 13, lineHeight: 19 },
  divider: { height: 1, backgroundColor: '#2a2a2a', marginHorizontal: 16 },
  list: { flexGrow: 0 },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    gap: 12,
  },
  itemInfo: { flex: 1, gap: 2 },
  itemLabel: { color: '#fff', fontSize: 15, fontWeight: '600' },
  itemHint: { color: '#888', fontSize: 12 },
  closeBtn: {
    marginHorizontal: 16,
    marginTop: 8,
    paddingVertical: 14,
    borderRadius: 10,
    backgroundColor: '#2a2a2a',
    alignItems: 'center',
  },
  closeText: { color: '#fff', fontSize: 15, fontWeight: '500' },
});
