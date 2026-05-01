// BodyDiagram — tap muscles to add/remove them from the goal set.
// Wraps react-native-body-highlighter; provides our typed MuscleGroup interface.

import React, { useMemo } from 'react';
import { View, StyleSheet, Pressable, Text } from 'react-native';
import Body, { type Slug } from 'react-native-body-highlighter';

import type { MuscleGroup } from '../types/plan';

// Map our domain MuscleGroup -> the slug strings react-native-body-highlighter expects.
// Lib's full slug set: "abs" | "adductors" | "ankles" | "biceps" | "calves" | "chest"
// | "deltoids" | "feet" | "forearm" | "gluteal" | "hamstring" | "hands" | "hair" |
// "head" | "knees" | "lower-back" | "neck" | "obliques" | "quadriceps" | "tibialis" |
// "trapezius" | "triceps" | "upper-back"
const MUSCLE_TO_SLUG: Record<MuscleGroup, Slug[]> = {
  chest: ['chest'],
  'upper-back': ['upper-back'],
  'lower-back': ['lower-back'],
  shoulders: ['deltoids'],
  biceps: ['biceps'],
  triceps: ['triceps'],
  forearms: ['forearm'],
  abs: ['abs'],
  obliques: ['obliques'],
  quads: ['quadriceps'],
  hamstrings: ['hamstring'],
  glutes: ['gluteal'],
  calves: ['calves'],
  traps: ['trapezius'],
  lats: ['upper-back'], // lib has no separate "lats" slug; approximate via upper-back
};

const SLUG_TO_MUSCLE = Object.entries(MUSCLE_TO_SLUG)
  .flatMap(([m, slugs]) => slugs.map((s) => [s, m as MuscleGroup] as const))
  .reduce((acc, [slug, m]) => {
    acc[slug] = m;
    return acc;
  }, {} as Record<Slug, MuscleGroup>);

interface BodyDiagramProps {
  selected: MuscleGroup[];
  onToggle: (muscle: MuscleGroup) => void;
}

export function BodyDiagram({ selected, onToggle }: BodyDiagramProps) {
  // Build the data array the lib wants: { slug, intensity }
  const data = useMemo(() => {
    return selected.flatMap((m) =>
      MUSCLE_TO_SLUG[m].map((slug) => ({ slug, intensity: 2 }))
    );
  }, [selected]);

  const handlePress = (part: { slug?: Slug } | undefined) => {
    if (!part?.slug) return;
    const muscle = SLUG_TO_MUSCLE[part.slug];
    if (muscle) onToggle(muscle);
  };

  return (
    <View style={styles.container}>
      <View style={styles.bodyRow}>
        <Body
          data={data}
          onBodyPartPress={handlePress}
          gender="male"
          side="front"
          scale={1.1}
        />
        <Body
          data={data}
          onBodyPartPress={handlePress}
          gender="male"
          side="back"
          scale={1.1}
        />
      </View>

      {selected.length > 0 && (
        <View style={styles.chipRow}>
          {selected.map((m) => (
            <Pressable key={m} onPress={() => onToggle(m)} style={styles.chip}>
              <Text style={styles.chipText}>{m} ✕</Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    paddingVertical: 16,
  },
  bodyRow: {
    flexDirection: 'row',
    gap: 24,
    justifyContent: 'center',
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 16,
    justifyContent: 'center',
  },
  chip: {
    backgroundColor: '#0a7ea4',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 16,
  },
  chipText: {
    color: 'white',
    fontSize: 13,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
});
