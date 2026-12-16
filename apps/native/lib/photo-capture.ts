import type { ImagePickerOptions } from 'expo-image-picker';

import * as FondNative from '@/lib/fond-native';

export const MAX_PHOTO_DIMENSION = 1440;
export const PHOTO_JPEG_QUALITY = 0.72;

export type PhotoSource = 'camera' | 'library';

export type CapturedPhoto = {
  readonly base64: string;
  readonly mimeType: string;
  readonly uri: string;
  readonly width?: number | undefined;
  readonly height?: number | undefined;
};

export type PhotoCaptureResult =
  | { readonly ok: true; readonly photo: CapturedPhoto }
  | { readonly ok: false; readonly cancelled: boolean; readonly error?: string | undefined };

export type PickerPermission = {
  readonly granted: boolean;
};

export type PickerAsset = {
  readonly uri: string;
  readonly base64?: string | null | undefined;
  readonly mimeType?: string | null | undefined;
  readonly width?: number | undefined;
  readonly height?: number | undefined;
};

export type PickerLaunchResult =
  | { readonly canceled: true; readonly assets?: null | ReadonlyArray<PickerAsset> | undefined }
  | { readonly canceled: false; readonly assets: ReadonlyArray<PickerAsset> };

export type ImagePickerModule = {
  readonly requestCameraPermissionsAsync: () => Promise<PickerPermission>;
  readonly requestMediaLibraryPermissionsAsync: () => Promise<PickerPermission>;
  readonly launchCameraAsync: (options?: ImagePickerOptions) => Promise<PickerLaunchResult>;
  readonly launchImageLibraryAsync: (options?: ImagePickerOptions) => Promise<PickerLaunchResult>;
};

export type PhotoCaptureDeps = {
  readonly loadImagePicker: () => Promise<ImagePickerModule>;
  readonly resizePhotoBase64?: (
    uri: string,
    maxDimension: number,
    quality: number,
  ) => Promise<FondNative.ResizedPhoto | null>;
};

const defaultDeps: PhotoCaptureDeps = {
  loadImagePicker: () => import('expo-image-picker'),
  resizePhotoBase64: FondNative.resizePhotoBase64,
};

const pickerOptions: ImagePickerOptions = {
  mediaTypes: ['images'],
  base64: true,
  quality: 0.65,
  allowsEditing: false,
};

function finiteDimension(value: number | undefined): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : undefined;
}

function formatError(error: unknown): string {
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message.trim();
  }
  return 'Could not capture photo. Try again.';
}

function permissionError(source: PhotoSource): string {
  return source === 'camera'
    ? 'Camera permission is required to photograph meals and receipts. Enable it in Settings.'
    : 'Photo library permission is required to pick meal and receipt photos. Enable it in Settings.';
}

async function normalizeCapturedAsset(
  asset: PickerAsset | undefined,
  resize: NonNullable<PhotoCaptureDeps['resizePhotoBase64']>,
): Promise<PhotoCaptureResult> {
  const uri = asset?.uri.trim() ?? '';
  if (!asset || uri.length === 0) {
    return { ok: false, cancelled: false, error: 'No photo data was returned. Try again.' };
  }
  const resized = await resize(uri, MAX_PHOTO_DIMENSION, PHOTO_JPEG_QUALITY);
  const base64 = resized?.base64.trim() || asset.base64?.trim() || '';
  if (base64.length === 0) {
    return { ok: false, cancelled: false, error: 'No photo data was returned. Try again.' };
  }
  const mimeType = resized?.mimeType || asset.mimeType?.trim() || 'image/jpeg';
  const width = finiteDimension(resized?.width) ?? finiteDimension(asset.width);
  const height = finiteDimension(resized?.height) ?? finiteDimension(asset.height);
  return {
    ok: true,
    photo: {
      base64,
      mimeType,
      uri,
      ...(width === undefined ? {} : { width }),
      ...(height === undefined ? {} : { height }),
    },
  };
}

/**
 * Builds the native photo capture adapter around a lazy `expo-image-picker`
 * loader so Node and Vitest runs never touch React Native's native bridge.
 */
export function createPhotoCapture(deps: PhotoCaptureDeps = defaultDeps) {
  return {
    capturePhoto: async (source: PhotoSource): Promise<PhotoCaptureResult> => {
      try {
        const picker = await deps.loadImagePicker();
        const permission =
          source === 'camera'
            ? await picker.requestCameraPermissionsAsync()
            : await picker.requestMediaLibraryPermissionsAsync();

        if (!permission.granted) {
          return { ok: false, cancelled: false, error: permissionError(source) };
        }

        const result =
          source === 'camera'
            ? await picker.launchCameraAsync(pickerOptions)
            : await picker.launchImageLibraryAsync(pickerOptions);

        if (result.canceled) {
          return { ok: false, cancelled: true };
        }

        const resize = deps.resizePhotoBase64 ?? FondNative.resizePhotoBase64;
        return await normalizeCapturedAsset(result.assets[0], resize);
      } catch (error) {
        return { ok: false, cancelled: false, error: formatError(error) };
      }
    },
  };
}

const defaultPhotoCapture = createPhotoCapture(defaultDeps);

/** Captures a meal or grocery receipt photo from the native camera or photo library. */
export function capturePhoto(source: PhotoSource): Promise<PhotoCaptureResult> {
  return defaultPhotoCapture.capturePhoto(source);
}
