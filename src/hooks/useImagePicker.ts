import { useState } from 'react';
import { Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';

interface PickedImage {
  uri: string;
  width: number;
  height: number;
}

export function useImagePicker() {
  const [isPickerLoading, setIsPickerLoading] = useState(false);

  const pickFromGallery = async (): Promise<PickedImage | null> => {
    setIsPickerLoading(true);
    try {
      if (Platform.OS !== 'web') {
        const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permission.granted) {
          throw new Error('Permission to access photo library is required');
        }
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        const asset = result.assets[0];
        return {
          uri: asset.uri,
          width: asset.width,
          height: asset.height,
        };
      }
      return null;
    } finally {
      setIsPickerLoading(false);
    }
  };

  const takePhoto = async (): Promise<PickedImage | null> => {
    setIsPickerLoading(true);
    try {
      if (Platform.OS === 'web') {
        throw new Error('Camera is not available on web');
      }

      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        throw new Error('Permission to access camera is required');
      }

      const result = await ImagePicker.launchCameraAsync({
        allowsEditing: false,
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        const asset = result.assets[0];
        return {
          uri: asset.uri,
          width: asset.width,
          height: asset.height,
        };
      }
      return null;
    } finally {
      setIsPickerLoading(false);
    }
  };

  return { pickFromGallery, takePhoto, isPickerLoading };
}
