/**
 * Time-of-day picker (HH:mm, 24-hour).
 *
 * Plain React Native, like DatePickerSheet: no native module to rebuild, and it
 * looks the same on iOS and Android. Minutes step in 15s, which is all a
 * quiet-hours or reminder schedule needs.
 */

import React, { useState } from 'react';
import { View, Text, Modal, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { X } from 'lucide-react-native';
import { SPACING, FONT_SIZES, BORDER_RADIUS } from '../../utils/constants';
import { useColors, useThemedStyles } from '../../theme/useTheme';
import type { Palette } from '../../theme/palettes';
import { Button } from './Button';

const HOURS = Array.from({ length: 24 }, (_, h) => h);
const MINUTES = [0, 15, 30, 45];

const pad = (n: number) => String(n).padStart(2, '0');

/** Splits "HH:mm" into numbers, snapping minutes down to the 15-minute grid. */
export function parseTime(value: string | undefined, fallback = '22:00'): { hour: number; minute: number } {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value ?? '') ?? /^(\d{1,2}):(\d{2})$/.exec(fallback)!;
  const hour = Math.min(23, Math.max(0, Number(match[1])));
  const minute = Math.floor(Math.min(59, Math.max(0, Number(match[2]))) / 15) * 15;
  return { hour, minute };
}

export const formatTime = (hour: number, minute: number) => `${pad(hour)}:${pad(minute)}`;

interface TimePickerSheetProps {
  visible: boolean;
  /** Current time as "HH:mm". */
  value?: string;
  title?: string;
  onClose: () => void;
  /** Receives the chosen time as "HH:mm". */
  onSelect: (time: string) => void;
}

export function TimePickerSheet({ visible, value, title = 'Select time', onClose, onSelect }: TimePickerSheetProps) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      {/* Mounted per opening, so it starts from the saved value each time. */}
      {visible && <TimePickerBody value={value} title={title} onClose={onClose} onSelect={onSelect} />}
    </Modal>
  );
}

function TimePickerBody({
  value,
  title,
  onClose,
  onSelect,
}: Omit<TimePickerSheetProps, 'visible' | 'title'> & { title: string }) {
  const styles = useThemedStyles(createStyles);
  const COLORS = useColors();
  const [hour, setHour] = useState(() => parseTime(value).hour);
  const [minute, setMinute] = useState(() => parseTime(value).minute);

  return (
    <View style={styles.overlay}>
      <View style={styles.sheet}>
        <View style={styles.header}>
          <Text style={styles.title}>{title}</Text>
          <TouchableOpacity
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Close time picker"
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <X size={22} color={COLORS.gray[500]} />
          </TouchableOpacity>
        </View>

        <Text style={styles.preview}>{formatTime(hour, minute)}</Text>

        <Text style={styles.label}>Hour</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
          {HOURS.map((h) => (
            <TouchableOpacity
              key={h}
              style={[styles.chip, h === hour && styles.chipSelected]}
              onPress={() => setHour(h)}
              accessibilityRole="button"
              accessibilityState={{ selected: h === hour }}
            >
              <Text style={[styles.chipText, h === hour && styles.chipTextSelected]}>{pad(h)}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <Text style={styles.label}>Minute</Text>
        <View style={styles.row}>
          {MINUTES.map((m) => (
            <TouchableOpacity
              key={m}
              style={[styles.chip, m === minute && styles.chipSelected]}
              onPress={() => setMinute(m)}
              accessibilityRole="button"
              accessibilityState={{ selected: m === minute }}
            >
              <Text style={[styles.chipText, m === minute && styles.chipTextSelected]}>{pad(m)}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <Button
          title="Done"
          onPress={() => onSelect(formatTime(hour, minute))}
          variant="primary"
          fullWidth
          style={styles.done}
        />
      </View>
    </View>
  );
}

const createStyles = (COLORS: Palette) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.5)',
      justifyContent: 'flex-end',
    },
    sheet: {
      backgroundColor: COLORS.white,
      borderTopLeftRadius: BORDER_RADIUS.xl,
      borderTopRightRadius: BORDER_RADIUS.xl,
      padding: SPACING.lg,
      paddingBottom: SPACING.xxl,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: SPACING.md,
    },
    title: {
      fontSize: FONT_SIZES.lg,
      fontWeight: '600',
      color: COLORS.gray[900],
    },
    preview: {
      fontSize: 40,
      fontWeight: '700',
      color: COLORS.gray[900],
      textAlign: 'center',
      marginBottom: SPACING.md,
      fontVariant: ['tabular-nums'],
    },
    label: {
      fontSize: FONT_SIZES.sm,
      fontWeight: '500',
      color: COLORS.gray[500],
      marginBottom: SPACING.xs,
    },
    row: {
      flexDirection: 'row',
      gap: SPACING.sm,
      paddingBottom: SPACING.md,
    },
    chip: {
      minWidth: 48,
      alignItems: 'center',
      paddingHorizontal: SPACING.md,
      paddingVertical: SPACING.sm,
      borderRadius: BORDER_RADIUS.full,
      backgroundColor: COLORS.gray[100],
    },
    chipSelected: {
      backgroundColor: COLORS.primary,
    },
    chipText: {
      fontSize: FONT_SIZES.md,
      fontWeight: '500',
      color: COLORS.gray[700],
      fontVariant: ['tabular-nums'],
    },
    chipTextSelected: {
      color: COLORS.white,
    },
    done: {
      marginTop: SPACING.sm,
    },
  });
