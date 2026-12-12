import React, { useRef, useEffect } from 'react';
import { View, StyleSheet, Pressable, Animated, LayoutChangeEvent } from 'react-native';
import { Text } from 'react-native-paper';
import { useTheme } from '../theme/ThemeContext';

export type TogglePosition = 'left' | 'center' | 'right';

interface VersionToggleProps {
  value: TogglePosition;
  onChange: (position: TogglePosition) => void;
  onRightDoubleTap?: () => void;
  leftLabel: string;
  centerLabel: string;
  rightLabel: string;
  leftColor?: string;
  rightColor?: string;
}

const POSITIONS: TogglePosition[] = ['left', 'center', 'right'];

export default function VersionToggle({
  value,
  onChange,
  onRightDoubleTap,
  leftLabel,
  centerLabel,
  rightLabel,
  leftColor,
  rightColor,
}: VersionToggleProps) {
  const { colors } = useTheme();
  const leftDotColor = leftColor ?? colors.accent;
  const rightDotColor = rightColor ?? colors.accent;
  const containerWidth = useRef(0);
  const animatedValue = useRef(new Animated.Value(POSITIONS.indexOf(value))).current;

  useEffect(() => {
    const toIndex = POSITIONS.indexOf(value);
    Animated.timing(animatedValue, {
      toValue: toIndex,
      duration: 180,
      useNativeDriver: true,
    }).start();
  }, [value, animatedValue]);

  const handleLayout = (event: LayoutChangeEvent) => {
    containerWidth.current = event.nativeEvent.layout.width;
  };

  const segmentWidth = containerWidth.current / 3 || 70;
  const thumbWidth = segmentWidth - 4;

  const translateX = animatedValue.interpolate({
    inputRange: [0, 1, 2],
    outputRange: [2, segmentWidth + 2, segmentWidth * 2 + 2],
  });

  const handlePress = (position: TogglePosition) => {
    if (position === 'right' && value === 'right' && onRightDoubleTap) {
      onRightDoubleTap();
    } else if (position !== value) {
      onChange(position);
    }
  };

  const getTextColor = (position: TogglePosition) => {
    if (value === position) {
      if (position === 'left') return leftDotColor;
      if (position === 'right') return rightDotColor;
      return colors.accent;
    }
    return colors.textMuted;
  };

  return (
    <View style={styles.container} onLayout={handleLayout}>
      <View style={[styles.track, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}>
        <Animated.View
          style={[
            styles.thumb,
            { backgroundColor: colors.accentSoft, borderColor: colors.accent },
            {
              width: thumbWidth > 0 ? thumbWidth : 66,
              transform: [{ translateX }],
            },
          ]}
        />
        
        <Pressable
          style={styles.segment}
          onPress={() => handlePress('left')}
          accessibilityRole="button"
          accessibilityState={{ selected: value === 'left' }}
        >
          <View style={[styles.dot, { backgroundColor: leftDotColor }]} />
          <Text style={[styles.label, { color: getTextColor('left') }]}>
            {leftLabel}
          </Text>
        </Pressable>

        <Pressable
          style={styles.segment}
          onPress={() => handlePress('center')}
          accessibilityRole="button"
          accessibilityState={{ selected: value === 'center' }}
        >
          <Text style={[styles.label, { color: getTextColor('center') }]}>
            {centerLabel}
          </Text>
        </Pressable>

        <Pressable
          style={styles.segment}
          onPress={() => handlePress('right')}
          accessibilityRole="button"
          accessibilityState={{ selected: value === 'right' }}
        >
          <View style={[styles.dot, { backgroundColor: rightDotColor }]} />
          <Text style={[styles.label, { color: getTextColor('right') }]}>
            {rightLabel}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignSelf: 'center',
  },
  track: {
    flexDirection: 'row',
    borderRadius: 20,
    padding: 2,
    borderWidth: 1,
  },
  thumb: {
    position: 'absolute',
    top: 2,
    bottom: 2,
    borderRadius: 18,
    borderWidth: 1,
  },
  segment: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    minWidth: 70,
    gap: 4,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  label: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
});
