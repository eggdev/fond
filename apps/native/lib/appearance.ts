type PreferenceFiles = {
  readonly documentDirectory: string;
  readonly FileSystemFile: new (uri: string) => {
    readonly exists: boolean;
    readonly textSync: () => string;
    readonly writeSync: (value: string) => void;
  };
};

function hasPreferenceFiles(value: unknown): value is PreferenceFiles {
  return (
    typeof value === 'object' &&
    value !== null &&
    'documentDirectory' in value &&
    typeof value.documentDirectory === 'string' &&
    value.documentDirectory.startsWith('file://') &&
    'FileSystemFile' in value &&
    typeof value.FileSystemFile === 'function'
  );
}

/** Expo's native FileSystem ships on iOS and Android. Older builds can still switch in memory. */
export function appearanceStorage(files: unknown) {
  if (!hasPreferenceFiles(files)) {
    return;
  }
  const directory = files.documentDirectory.replace(/\/$/u, '');
  const file = new files.FileSystemFile(`${directory}/fond-appearance`);
  return {
    read: () => (file.exists ? file.textSync() : undefined),
    write: (scheme: string) => file.writeSync(scheme),
  };
}
