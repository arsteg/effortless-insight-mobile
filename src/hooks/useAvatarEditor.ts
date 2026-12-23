/**
 * Change or remove the signed-in user's profile photo. Shared by the Profile tab
 * and Edit Profile so both offer the same camera / library / remove choices.
 */

import { useState } from 'react';
import { Alert } from 'react-native';
import * as Linking from 'expo-linking';
import { useAuthStore, useUIStore } from '../stores';
import { usersApi, getApiErrorMessage } from '../services/api';
import {
  takeAvatarPhoto,
  pickAvatarFromLibrary,
  permissionMessage,
  AVATAR_MIME,
  type AvatarPickResult,
} from '../services/avatar';
import { useTranslation } from './useTranslation';

export function useAvatarEditor() {
  const { t } = useTranslation();
  const user = useAuthStore((state) => state.user);
  const refreshProfile = useAuthStore((state) => state.refreshProfile);
  const showToast = useUIStore((state) => state.showToast);
  const [avatarBusy, setAvatarBusy] = useState(false);

  /**
   * Offer both sources, then upload. The picker's `allowsEditing` with a 1:1
   * aspect gives the square crop; the circular mask is the avatar's overflow.
   */
  const handleChangeAvatar = () => {
    const run = async (pick: () => Promise<AvatarPickResult>) => {
      const picked = await pick();
      if (picked.status === 'cancelled') return;
      if (picked.status === 'permission-denied') {
        Alert.alert('Permission needed', permissionMessage(picked.source), [
          { text: 'Open Settings', onPress: () => Linking.openSettings() },
          { text: 'Cancel', style: 'cancel' },
        ]);
        return;
      }

      setAvatarBusy(true);
      try {
        await usersApi.uploadAvatar({
          uri: picked.uri,
          type: AVATAR_MIME,
          name: 'avatar.jpg',
        });
        // Re-read rather than patching locally: the server returns the stored
        // URL, and the profile is shared with every other screen.
        await refreshProfile();
        showToast('success', t('profile.avatarUpdated'));
      } catch (error) {
        showToast('error', getApiErrorMessage(error));
      } finally {
        setAvatarBusy(false);
      }
    };

    const options: Parameters<typeof Alert.alert>[2] = [
      { text: t('profile.takePhoto'), onPress: () => void run(takeAvatarPhoto) },
      { text: t('profile.chooseFromLibrary'), onPress: () => void run(pickAvatarFromLibrary) },
    ];

    if (user?.avatarUrl) {
      options.push({
        text: t('profile.removePhoto'),
        style: 'destructive',
        onPress: () => {
          setAvatarBusy(true);
          usersApi
            .deleteAvatar()
            .then(() => refreshProfile())
            .then(() => showToast('success', t('profile.avatarRemoved')))
            .catch((error) => showToast('error', getApiErrorMessage(error)))
            .finally(() => setAvatarBusy(false));
        },
      });
    }

    options.push({ text: t('profile.cancel'), style: 'cancel' });
    Alert.alert(t('profile.profilePhoto'), undefined, options);
  };

  return { avatarBusy, handleChangeAvatar };
}
