import { Feather } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import Animated, {
    interpolateColor,
    useAnimatedStyle,
    useSharedValue,
    withSpring,
    withTiming,
} from 'react-native-reanimated';

type InputBarProps = {
  value: string;
  onChangeText: (text: string) => void;
  onSend: () => void;
  disabled?: boolean;
};

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function InputBar({ value, onChangeText, onSend, disabled }: InputBarProps) {
  const isFocused = useSharedValue(0);
  const sendScale = useSharedValue(1);

  const inputGlowStyle = useAnimatedStyle(() => {
    return {
      borderColor: interpolateColor(isFocused.value, [0, 1], ['#1F1F1F', '#00FF9C']),
      shadowOpacity: 0.12 + isFocused.value * 0.22,
      shadowRadius: 10 + isFocused.value * 8,
    };
  });

  const sendButtonStyle = useAnimatedStyle(() => {
    return {
      transform: [{ scale: sendScale.value }],
    };
  });

  const pressIn = () => {
    sendScale.value = withTiming(0.95, { duration: 80 });
  };

  const pressOut = () => {
    sendScale.value = withSpring(1, {
      damping: 11,
      stiffness: 280,
      mass: 0.4,
    });
  };

  return (
    <View style={styles.container}>
      <Animated.View style={[styles.inputShell, inputGlowStyle]}>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder="State your objective"
          placeholderTextColor="#6B7280"
          multiline
          maxLength={560}
          onFocus={() => {
            isFocused.value = withTiming(1, { duration: 200 });
          }}
          onBlur={() => {
            isFocused.value = withTiming(0, { duration: 200 });
          }}
          style={styles.input}
          selectionColor="#00FF9C"
          returnKeyType="send"
          onSubmitEditing={onSend}
        />

        <Pressable style={styles.iconButton} accessibilityLabel="Voice input">
          <Feather name="mic" size={18} color="#8B8F98" />
        </Pressable>

        <AnimatedPressable
          accessibilityLabel="Send message"
          disabled={disabled}
          onPress={onSend}
          onPressIn={pressIn}
          onPressOut={pressOut}
          style={[
            styles.sendButton,
            disabled ? styles.sendButtonDisabled : null,
            sendButtonStyle,
          ]}>
          <Feather name="arrow-up" size={18} color={disabled ? '#646A73' : '#0B0B0B'} />
        </AnimatedPressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 14,
    backgroundColor: '#0B0B0B',
    borderTopWidth: 1,
    borderTopColor: '#171717',
  },
  inputShell: {
    minHeight: 56,
    borderRadius: 20,
    borderWidth: 1.2,
    backgroundColor: '#111111',
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingLeft: 16,
    paddingRight: 8,
    paddingVertical: 8,
    shadowColor: '#00FF9C',
    shadowOffset: { width: 0, height: 0 },
    elevation: 6,
  },
  input: {
    flex: 1,
    maxHeight: 120,
    color: '#FFFFFF',
    fontSize: 15,
    lineHeight: 21,
    paddingTop: 10,
    paddingBottom: 10,
    fontWeight: '500',
  },
  iconButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 4,
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#00FF9C',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#00FF9C',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 7,
  },
  sendButtonDisabled: {
    backgroundColor: '#1C1C1C',
    shadowOpacity: 0,
  },
});
