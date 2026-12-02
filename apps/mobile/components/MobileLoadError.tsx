import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

interface MobileLoadErrorProps {
  message: string;
  onRetry: () => void;
  actionLabel?: string;
}

export function MobileLoadError({ message, onRetry, actionLabel = 'Try again' }: MobileLoadErrorProps) {
  return (
    <View style={styles.container}>
      <Text accessibilityRole="alert" style={styles.message}>{message}</Text>
      <TouchableOpacity style={styles.button} onPress={onRetry} accessibilityRole="button">
        <Text style={styles.buttonText}>{actionLabel}</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28 },
  message: { color: '#991B1B', fontSize: 14, lineHeight: 21, textAlign: 'center' },
  button: { marginTop: 16, borderRadius: 8, backgroundColor: '#245B45', paddingHorizontal: 16, paddingVertical: 10 },
  buttonText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
});
