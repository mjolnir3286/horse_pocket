/**
 * Vite plugin (build only) that adds the Bible text's sources to licenses.txt after the shared
 * licenseNotices plugin writes it. List it after licenseNotices in vite.config.ts.
 */
export const BIBLE_NOTICE = [
  'Bible text',
  '',
  'Sift includes the text of two public-domain Bible translations, taken from eBible.org:',
  '',
  '- World English Bible (WEB), Protestant canon edition: https://ebible.org/find/details.php?id=engwebp',
  '  Public domain. "World English Bible" is a trademark of eBible.org.',
  '- King James Version (KJV), 1769 text: https://ebible.org/find/details.php?id=eng-kjv2006',
  '  Public domain outside the United Kingdom, where the Crown holds rights to it.',
  '',
  'Sift shows the 66 books of the Protestant canon. The KJV brackets that mark supplied words and its',
  'paragraph marks are left out.',
  '',
].join('\n');

export function bibleNotice({ fileName = 'licenses.txt' } = {}) {
  return {
    name: 'sift-bible-notice',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const file = bundle[fileName];
      if (!file || file.type !== 'asset') this.error(`bibleNotice: ${fileName} was not written; list bibleNotice() after licenseNotices()`);
      const rule = '-'.repeat(72);
      file.source = `${String(file.source).trimEnd()}\n\n${rule}\n\n${BIBLE_NOTICE}`;
    },
  };
}
