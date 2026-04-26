import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
    Easing,
    FadeInUp,
    SharedValue,
    useAnimatedStyle,
    useSharedValue,
    withRepeat,
    withTiming,
} from 'react-native-reanimated';

export type ChatMessage = {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  isTyping?: boolean;
};

type MessageBubbleProps = {
  message: ChatMessage;
};

type TypingDotProps = {
  index: number;
  progress: SharedValue<number>;
};

function TypingDot({ index, progress }: TypingDotProps) {
  const animatedStyle = useAnimatedStyle(() => {
    const shifted = (progress.value + index * 0.2) % 1;
    const wave = 1 - Math.abs(shifted * 2 - 1);
    return {
      opacity: 0.25 + wave * 0.75,
      transform: [{ scale: 0.8 + wave * 0.25 }],
    };
  });

  return <Animated.View style={[styles.typingDot, animatedStyle]} />;
}

function TypingIndicator() {
  const progress = useSharedValue(0);

  React.useEffect(() => {
    progress.value = withRepeat(
      withTiming(1, {
        duration: 1200,
        easing: Easing.linear,
      }),
      -1,
      false
    );
  }, [progress]);

  return (
    <View style={styles.typingRow}>
      {[0, 1, 2].map((index) => (
        <TypingDot key={index} index={index} progress={progress} />
      ))}
    </View>
  );
}

export function MessageBubble({ message }: MessageBubbleProps) {
  const isUser = message.role === 'user';

  return (
    <Animated.View
      entering={FadeInUp.duration(260)}
      style={[styles.row, isUser ? styles.rowRight : styles.rowLeft]}>
      <View style={[styles.bubble, isUser ? styles.userBubble : styles.assistantBubble]}>
        {message.isTyping ? (
          <TypingIndicator />
        ) : (
          <Text style={[styles.text, isUser ? styles.userText : styles.assistantText]}>{message.text}</Text>
        )}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: {
    width: '100%',
    marginBottom: 12,
  },
  rowRight: {
    alignItems: 'flex-end',
  },
  rowLeft: {
    alignItems: 'flex-start',
  },
  bubble: {
    maxWidth: '84%',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 12,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 5,
  },
  userBubble: {
    backgroundColor: '#00FF9C',
    borderTopRightRadius: 8,
  },
  assistantBubble: {
    backgroundColor: '#151515',
    borderTopLeftRadius: 8,
    borderWidth: 1,
    borderColor: '#242424',
  },
  text: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  userText: {
    color: '#06120D',
  },
  assistantText: {
    color: '#FFFFFF',
  },
  typingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 18,
    paddingVertical: 2,
  },
  typingDot: {
    height: 7,
    width: 7,
    borderRadius: 3.5,
    backgroundColor: '#9CA3AF',
  },
});
