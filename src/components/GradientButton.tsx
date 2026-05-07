// Shared gradient CTA — matches the v0 design system.
// Two variants: 'teal' (primary actions), 'ai' (purple, for adaptive replan).

import React from 'react';
import { Pressable, Text, View, ActivityIndicator, type PressableProps } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

type Variant = 'teal' | 'ai';

const GRADIENTS: Record<Variant, [string, string]> = {
  teal: ['#0a7ea4', '#0fb6e0'],
  ai: ['#8b5cf6', '#a78bfa'],
};

interface GradientButtonProps extends Omit<PressableProps, 'children'> {
  label: string;
  loading?: boolean;
  loadingLabel?: string;
  variant?: Variant;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  size?: 'md' | 'lg';
}

export function GradientButton({
  label,
  loading,
  loadingLabel,
  variant = 'teal',
  leftIcon,
  rightIcon,
  size = 'lg',
  disabled,
  ...rest
}: GradientButtonProps) {
  const heightClass = size === 'lg' ? 'h-16' : 'h-14';
  const isDisabled = disabled || loading;

  return (
    <Pressable disabled={isDisabled} {...rest}>
      {({ pressed }) => (
        <LinearGradient
          colors={GRADIENTS[variant]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          className={`${heightClass} rounded-2xl items-center justify-center flex-row gap-3 ${
            isDisabled ? 'opacity-60' : ''
          } ${pressed ? 'opacity-90' : ''}`}
          style={{
            shadowColor: variant === 'ai' ? '#8b5cf6' : '#0fb6e0',
            shadowOffset: { width: 0, height: 0 },
            shadowOpacity: 0.3,
            shadowRadius: 30,
            elevation: 8,
          }}>
          {loading ? (
            <>
              <ActivityIndicator color="#fff" />
              <Text className="text-white text-base font-bold">
                {loadingLabel ?? label}
              </Text>
            </>
          ) : (
            <>
              {leftIcon}
              <Text className="text-white text-base font-bold tracking-wide">{label}</Text>
              {rightIcon}
            </>
          )}
        </LinearGradient>
      )}
    </Pressable>
  );
}

/** Outlined ghost button — for secondary actions. */
interface OutlineButtonProps extends Omit<PressableProps, 'children'> {
  label: string;
  leftIcon?: React.ReactNode;
}

export function OutlineButton({ label, leftIcon, ...rest }: OutlineButtonProps) {
  return (
    <Pressable {...rest}>
      {({ pressed }) => (
        <View
          className={`h-12 rounded-2xl border border-border-subtle bg-transparent items-center justify-center flex-row gap-2 ${
            pressed ? 'bg-bg-card' : ''
          }`}>
          {leftIcon}
          <Text className="text-ink-muted text-sm font-semibold">{label}</Text>
        </View>
      )}
    </Pressable>
  );
}
