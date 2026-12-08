import test from 'node:test';
import assert from 'node:assert/strict';
import { parseInlineMarkdown, parseMarkdownBlocks } from './markdown';

test('parseInlineMarkdown parses bold, italic, and inline code without raw HTML', () => {
  const tokens = parseInlineMarkdown('Use `sqlite_schema` for **tables** and *views*.');
  assert.deepEqual(tokens, [
    { type: 'text', value: 'Use ' },
    { type: 'code', value: 'sqlite_schema' },
    { type: 'text', value: ' for ' },
    { type: 'bold', value: 'tables' },
    { type: 'text', value: ' and ' },
    { type: 'italic', value: 'views' },
    { type: 'text', value: '.' },
  ]);
});

test('parseMarkdownBlocks parses headings, lists, code blocks, and paragraphs', () => {
  const input = [
    '### 1. Overview',
    '',
    'First paragraph line.',
    '',
    '* **Item A:** details',
    '* **Item B:** more',
    '',
    '1. Step one',
    '2. Step two',
    '',
    '```sql',
    'SELECT * FROM users;',
    '```',
  ].join('\n');

  const blocks = parseMarkdownBlocks(input);
  assert.equal(blocks.length, 5);
  assert.equal(blocks[0].type, 'heading');
  assert.equal(blocks[1].type, 'paragraph');
  assert.equal(blocks[2].type, 'ul');
  assert.equal(blocks[3].type, 'ol');
  assert.deepEqual(blocks[4], {
    type: 'code',
    language: 'sql',
    value: 'SELECT * FROM users;',
  });
});

test('parseMarkdownBlocks parses blockquotes and horizontal rules cleanly', () => {
  const input = [
    '> Note: **WAL mode** improves concurrency.',
    '',
    '---',
    '',
    'Final paragraph.',
  ].join('\n');

  const blocks = parseMarkdownBlocks(input);
  assert.equal(blocks.length, 3);
  assert.equal(blocks[0].type, 'blockquote');
  assert.deepEqual(blocks[1], { type: 'hr' });
  assert.equal(blocks[2].type, 'paragraph');
});
