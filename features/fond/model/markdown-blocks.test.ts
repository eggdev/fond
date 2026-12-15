import { expect, test } from 'bun:test';

import * as MarkdownBlocks from '@features/fond/model/markdown-blocks';

test('parseInlineSpans parses bold and inline code without leaving stray asterisks', () => {
  expect(MarkdownBlocks.parseInlineSpans('**Protein:** `52g` and **620 kcal**')).toEqual([
    { text: 'Protein:', bold: true },
    { text: ' ', bold: false },
    { text: '52g', bold: false, code: true },
    { text: ' and ', bold: false },
    { text: '620 kcal', bold: true },
  ]);

  expect(MarkdownBlocks.parseInlineSpans('Use *fresh* limes and **stray bold')).toEqual([
    { text: 'Use fresh limes and stray bold', bold: false },
  ]);

  expect(MarkdownBlocks.parseInlineSpans('Multiply 2 * 3 servings')).toEqual([
    { text: 'Multiply 2 * 3 servings', bold: false },
  ]);
});

test('parseMarkdownBlocks splits headings, bullets, numbered items, and paragraphs', () => {
  const input = [
    '## Dinner Plan',
    '',
    'Here is a **high-protein** steak bowl',
    'that fits your `2250 kcal` cut.',
    '',
    '- **Shaved steak** — 1 lb',
    '* Limes and *slaw mix*',
    '• Chimichurri',
    '',
    '### Steps',
    '1. Sear the **steak** for `4 min`.',
    '2) Toss slaw with lime juice.',
  ].join('\n');

  const blocks = MarkdownBlocks.parseMarkdownBlocks(input);

  expect(blocks).toEqual([
    { kind: 'heading', spans: [{ text: 'Dinner Plan', bold: false }] },
    {
      kind: 'paragraph',
      spans: [
        { text: 'Here is a ', bold: false },
        { text: 'high-protein', bold: true },
        { text: ' steak bowl that fits your ', bold: false },
        { text: '2250 kcal', bold: false, code: true },
        { text: ' cut.', bold: false },
      ],
    },
    {
      kind: 'bullet',
      spans: [
        { text: 'Shaved steak', bold: true },
        { text: ' — 1 lb', bold: false },
      ],
    },
    {
      kind: 'bullet',
      spans: [{ text: 'Limes and slaw mix', bold: false }],
    },
    {
      kind: 'bullet',
      spans: [{ text: 'Chimichurri', bold: false }],
    },
    { kind: 'heading', spans: [{ text: 'Steps', bold: false }] },
    {
      kind: 'numbered',
      number: '1',
      spans: [
        { text: 'Sear the ', bold: false },
        { text: 'steak', bold: true },
        { text: ' for ', bold: false },
        { text: '4 min', bold: false, code: true },
        { text: '.', bold: false },
      ],
    },
    {
      kind: 'numbered',
      number: '2',
      spans: [{ text: 'Toss slaw with lime juice.', bold: false }],
    },
  ]);
});

test('parseMarkdownBlocks handles empty text, horizontal rules, and leading bold paragraphs', () => {
  expect(MarkdownBlocks.parseMarkdownBlocks('   \n\n  ')).toEqual([]);
  expect(
    MarkdownBlocks.parseMarkdownBlocks('**Summary:** Ready to cook.\n---\nNext step.'),
  ).toEqual([
    {
      kind: 'paragraph',
      spans: [
        { text: 'Summary:', bold: true },
        { text: ' Ready to cook.', bold: false },
      ],
    },
    {
      kind: 'paragraph',
      spans: [{ text: 'Next step.', bold: false }],
    },
  ]);
});
