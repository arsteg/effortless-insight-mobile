/**
 * Asks before any notice content goes to the third-party AI provider
 * (App Store guideline 5.1.2(i); see stores/aiConsentStore).
 *
 * Mounted once inside the signed-in area. It loads the user's saved answer on
 * sign-in, asks on the first visit, and reappears whenever an AI action calls
 * ensureAiConsent() without consent.
 */

import React, { useEffect } from 'react';
import { View, Text, Modal, StyleSheet, ScrollView, Linking } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { Sparkles, FileText, Mic, Globe, ShieldCheck } from 'lucide-react-native';
import { useAuthStore } from '../stores';
import { useAiConsentStore } from '../stores/aiConsentStore';
import { Button } from './common';
import { SPACING, FONT_SIZES, BORDER_RADIUS } from '../utils/constants';
import { useColors, useThemedStyles } from '../theme/useTheme';
import type { Palette } from '../theme/palettes';

const PRIVACY_URL = 'https://effortlessinsight.in/privacy';

export function AiConsentSheet() {
  const styles = useThemedStyles(createStyles);
  const COLORS = useColors();
  const userId = useAuthStore((state) => state.user?.id);
  const { promptVisible, load, promptIfUnknown, answer } = useAiConsentStore();

  useEffect(() => {
    if (!userId) return;
    load(userId).then(promptIfUnknown);
  }, [userId, load, promptIfUnknown]);

  const openPrivacy = async () => {
    try {
      await WebBrowser.openBrowserAsync(PRIVACY_URL);
    } catch {
      await Linking.openURL(PRIVACY_URL).catch(() => undefined);
    }
  };

  return (
    <Modal visible={promptVisible} transparent animationType="slide" onRequestClose={() => answer(false)}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <ScrollView contentContainerStyle={styles.content}>
            <View style={styles.iconCircle}>
              <Sparkles size={28} color={COLORS.primary} />
            </View>
            <Text style={styles.title}>Allow AI analysis of your notices?</Text>
            <Text style={styles.lead}>
              EffortlessInsight uses a third-party AI service, OpenAI, to explain your GST notices and answer
              your questions. Before we send anything, we need your permission.
            </Text>

            <Point
              icon={<FileText size={20} color={COLORS.gray[600]} />}
              title="What is shared"
              body="The text and images of notices you upload, scan or import (including GSTIN, business name and amounts), and the questions you ask the EI Assistant."
              styles={styles}
            />
            <Point
              icon={<Mic size={20} color={COLORS.gray[600]} />}
              title="Voice questions"
              body="If you ask by voice, the recording is sent to OpenAI to turn it into text."
              styles={styles}
            />
            <Point
              icon={<Globe size={20} color={COLORS.gray[600]} />}
              title="Where it goes"
              body="OpenAI's servers in the United States. It is used only to produce summaries, risk levels, draft replies and answers for you."
              styles={styles}
            />
            <Point
              icon={<ShieldCheck size={20} color={COLORS.gray[600]} />}
              title="How it is protected"
              body="Sent over an encrypted connection. Under OpenAI's API terms it is not used to train their models. Everything else stays on our servers in India."
              styles={styles}
            />

            <Text style={styles.note}>
              If you choose Not now, nothing is sent to the AI service; you can still view notices, tasks and
              deadlines, and we will ask again when you use an AI feature.{' '}
              <Text style={styles.link} onPress={openPrivacy} accessibilityRole="link">
                Privacy Policy
              </Text>
            </Text>
          </ScrollView>

          <View style={styles.actions}>
            <Button title="Allow" onPress={() => answer(true)} variant="primary" fullWidth />
            <Button title="Not now" onPress={() => answer(false)} variant="ghost" fullWidth />
          </View>
        </View>
      </View>
    </Modal>
  );
}

function Point({
  icon,
  title,
  body,
  styles,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
  styles: ReturnType<typeof createStyles>;
}) {
  return (
    <View style={styles.point}>
      <View style={styles.pointIcon}>{icon}</View>
      <View style={styles.pointText}>
        <Text style={styles.pointTitle}>{title}</Text>
        <Text style={styles.pointBody}>{body}</Text>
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
      maxHeight: '92%',
      backgroundColor: COLORS.white,
      borderTopLeftRadius: BORDER_RADIUS.xl,
      borderTopRightRadius: BORDER_RADIUS.xl,
      paddingBottom: SPACING.xl,
    },
    content: {
      padding: SPACING.lg,
      gap: SPACING.md,
    },
    iconCircle: {
      width: 56,
      height: 56,
      borderRadius: 28,
      backgroundColor: COLORS.primaryLight,
      justifyContent: 'center',
      alignItems: 'center',
      alignSelf: 'center',
    },
    title: {
      fontSize: FONT_SIZES.xl,
      fontWeight: '700',
      color: COLORS.gray[900],
      textAlign: 'center',
    },
    lead: {
      fontSize: FONT_SIZES.md,
      color: COLORS.gray[700],
      lineHeight: 22,
      textAlign: 'center',
    },
    point: {
      flexDirection: 'row',
      gap: SPACING.md,
    },
    pointIcon: {
      paddingTop: 2,
    },
    pointText: {
      flex: 1,
      gap: 2,
    },
    pointTitle: {
      fontSize: FONT_SIZES.md,
      fontWeight: '600',
      color: COLORS.gray[900],
    },
    pointBody: {
      fontSize: FONT_SIZES.sm,
      color: COLORS.gray[600],
      lineHeight: 20,
    },
    note: {
      fontSize: FONT_SIZES.sm,
      color: COLORS.gray[500],
      lineHeight: 20,
    },
    link: {
      color: COLORS.primary,
      fontWeight: '500',
    },
    actions: {
      paddingHorizontal: SPACING.lg,
      gap: SPACING.sm,
    },
  });
