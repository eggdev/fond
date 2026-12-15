import { expect, test } from 'bun:test';

import type { ImagePickerOptions } from 'expo-image-picker';

import * as PhotoCapture from '@/lib/photo-capture';

function makeFakePicker(overrides: Partial<PhotoCapture.ImagePickerModule> = {}) {
  const cameraCalls: (ImagePickerOptions | undefined)[] = [];
  const libraryCalls: (ImagePickerOptions | undefined)[] = [];

  const module: PhotoCapture.ImagePickerModule = {
    requestCameraPermissionsAsync: () => Promise.resolve({ granted: true }),
    requestMediaLibraryPermissionsAsync: () => Promise.resolve({ granted: true }),
    launchCameraAsync: (options) => {
      cameraCalls.push(options);
      return Promise.resolve({ canceled: true });
    },
    launchImageLibraryAsync: (options) => {
      libraryCalls.push(options);
      return Promise.resolve({ canceled: true });
    },
    ...overrides,
  };

  return {
    cameraCalls,
    libraryCalls,
    loadImagePicker: () => Promise.resolve(module),
  };
}

test('capturePhoto returns an error without launching the camera when camera permission is denied', async () => {
  let launched = false;
  const fake = makeFakePicker({
    requestCameraPermissionsAsync: () => Promise.resolve({ granted: false }),
    launchCameraAsync: () => {
      launched = true;
      return Promise.resolve({ canceled: true });
    },
  });

  const adapter = PhotoCapture.createPhotoCapture({ loadImagePicker: fake.loadImagePicker });
  const result = await adapter.capturePhoto('camera');

  expect(launched).toBe(false);
  expect(result).toEqual({
    ok: false,
    cancelled: false,
    error: 'Camera permission is required to photograph meals and receipts. Enable it in Settings.',
  });
});

test('capturePhoto returns an error without opening the library when library permission is denied', async () => {
  let launched = false;
  const fake = makeFakePicker({
    requestMediaLibraryPermissionsAsync: () => Promise.resolve({ granted: false }),
    launchImageLibraryAsync: () => {
      launched = true;
      return Promise.resolve({ canceled: true });
    },
  });

  const adapter = PhotoCapture.createPhotoCapture({ loadImagePicker: fake.loadImagePicker });
  const result = await adapter.capturePhoto('library');

  expect(launched).toBe(false);
  expect(result).toEqual({
    ok: false,
    cancelled: false,
    error:
      'Photo library permission is required to pick meal and receipt photos. Enable it in Settings.',
  });
});

test('capturePhoto reports user cancellation cleanly for both camera and library', async () => {
  const fake = makeFakePicker();
  const adapter = PhotoCapture.createPhotoCapture({ loadImagePicker: fake.loadImagePicker });

  expect(await adapter.capturePhoto('camera')).toEqual({ ok: false, cancelled: true });
  expect(await adapter.capturePhoto('library')).toEqual({ ok: false, cancelled: true });
  expect(fake.cameraCalls).toEqual([
    { mediaTypes: ['images'], base64: true, quality: 0.65, allowsEditing: false },
  ]);
  expect(fake.libraryCalls).toEqual([
    { mediaTypes: ['images'], base64: true, quality: 0.65, allowsEditing: false },
  ]);
});

test('capturePhoto returns normalized base64 photo data from camera and library', async () => {
  const cameraFake = makeFakePicker({
    launchCameraAsync: () =>
      Promise.resolve({
        canceled: false,
        assets: [
          {
            uri: 'file:///tmp/meal.jpg',
            base64: '  /9j/4AAQSkZJRg==  ',
            mimeType: null,
            width: 1200,
            height: 900,
          },
        ],
      }),
  });

  const cameraAdapter = PhotoCapture.createPhotoCapture({
    loadImagePicker: cameraFake.loadImagePicker,
  });
  expect(await cameraAdapter.capturePhoto('camera')).toEqual({
    ok: true,
    photo: {
      base64: '/9j/4AAQSkZJRg==',
      mimeType: 'image/jpeg',
      uri: 'file:///tmp/meal.jpg',
      width: 1200,
      height: 900,
    },
  });

  const libraryFake = makeFakePicker({
    launchImageLibraryAsync: () =>
      Promise.resolve({
        canceled: false,
        assets: [
          {
            uri: 'file:///tmp/receipt.png',
            base64: 'iVBORw0KGgo=',
            mimeType: 'image/png',
          },
        ],
      }),
  });

  const libraryAdapter = PhotoCapture.createPhotoCapture({
    loadImagePicker: libraryFake.loadImagePicker,
  });
  expect(await libraryAdapter.capturePhoto('library')).toEqual({
    ok: true,
    photo: {
      base64: 'iVBORw0KGgo=',
      mimeType: 'image/png',
      uri: 'file:///tmp/receipt.png',
    },
  });
});

test('capturePhoto handles missing base64 data and unexpected picker errors', async () => {
  const emptyFake = makeFakePicker({
    launchCameraAsync: () =>
      Promise.resolve({
        canceled: false,
        assets: [{ uri: 'file:///tmp/empty.jpg', base64: null }],
      }),
  });
  const emptyAdapter = PhotoCapture.createPhotoCapture({
    loadImagePicker: emptyFake.loadImagePicker,
  });
  expect(await emptyAdapter.capturePhoto('camera')).toEqual({
    ok: false,
    cancelled: false,
    error: 'No photo data was returned. Try again.',
  });

  const failingAdapter = PhotoCapture.createPhotoCapture({
    loadImagePicker: () => Promise.reject(new Error('Camera unavailable on simulator')),
  });
  expect(await failingAdapter.capturePhoto('camera')).toEqual({
    ok: false,
    cancelled: false,
    error: 'Camera unavailable on simulator',
  });
});
