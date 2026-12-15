/** The gallery's toast tones: the copy both hosts raise, and the upload the promise toast waits on. */
export const toastToneCopy = {
  saved: { title: 'Draft saved', description: 'Everyone on the team sees the new version.' },
  failed: { title: 'Preview not made', description: 'The file is shared; it shows without one.' },
  uploading: { title: 'Uploading report.pdf' },
  uploaded: (name: string) => ({ title: `${name} uploaded`, description: 'Shared with the team.' }),
  refused: { title: 'report.pdf not uploaded', description: 'It stays in your list to try again.' },
};

/** A gallery simulator: an upload that settles after a second and a half. */
export const simulatedUpload = () =>
  new Promise<string>((resolve) => {
    setTimeout(() => resolve('report.pdf'), 1500);
  });
