import { describe, expect, it } from 'vitest';
import { extractMermaidBlocks, replaceMermaidBlock } from './markdownBlocks';

describe('extractMermaidBlocks', () => {
  it('extracts backtick and tilde mermaid blocks with index, heading/title context, and line ranges', () => {
    const md = [
      '# Architecture Overview',
      '',
      'Intro paragraph.',
      '',
      '```mermaid',
      'flowchart TD',
      '  A --> B',
      '```',
      '',
      '## Sequence Details ##',
      '',
      '~~~mermaid title="Login Flow"',
      'sequenceDiagram',
      '  Alice->>Bob: Hi',
      '~~~',
      ''
    ].join('\n');

    const blocks = extractMermaidBlocks(md);
    expect(blocks).toHaveLength(2);

    expect(blocks[0]).toEqual({
      code: 'flowchart TD\n  A --> B',
      contentEndLine: 7,
      contentStartLine: 6,
      endLine: 8,
      fence: '```',
      heading: 'Architecture Overview',
      index: 0,
      info: 'mermaid',
      lineEnding: '\n',
      startLine: 5,
      title: 'Architecture Overview'
    });

    expect(blocks[1]).toEqual({
      code: 'sequenceDiagram\n  Alice->>Bob: Hi',
      contentEndLine: 14,
      contentStartLine: 13,
      endLine: 15,
      fence: '~~~',
      heading: 'Sequence Details',
      index: 1,
      info: 'mermaid title="Login Flow"',
      lineEnding: '\n',
      startLine: 12,
      title: 'Login Flow'
    });
  });

  it('ignores mermaid fences nested inside outer non-mermaid code fences and ignores mermaid-* languages', () => {
    const md = [
      '# Real Heading',
      '',
      '````markdown',
      '# Fake Heading Inside Code',
      '```mermaid',
      'graph TD',
      '  Fake --> Node',
      '```',
      '````',
      '',
      '```mermaid-custom',
      'not a standard mermaid block',
      '```',
      '',
      '```mermaid',
      'pie',
      '  "A": 1',
      '```'
    ].join('\n');

    const blocks = extractMermaidBlocks(md);
    expect(blocks).toHaveLength(1);
    expect(blocks[0].code).toBe('pie\n  "A": 1');
    expect(blocks[0].heading).toBe('Real Heading');
    expect(blocks[0].startLine).toBe(15);
    expect(blocks[0].endLine).toBe(18);
  });

  it('reads YAML frontmatter title and Setext headings', () => {
    const md = [
      'System Diagram',
      '==============',
      '',
      '```mermaid',
      '---',
      'title: Frontmatter Title',
      '---',
      'graph LR',
      '  X --> Y',
      '```'
    ].join('\n');

    const blocks = extractMermaidBlocks(md);
    expect(blocks).toHaveLength(1);
    expect(blocks[0].heading).toBe('System Diagram');
    expect(blocks[0].title).toBe('Frontmatter Title');
  });

  it('handles empty mermaid blocks and unclosed EOF fences', () => {
    const md = ['```mermaid', '```', '', '```mermaid', 'graph TD', '  U --> V'].join('\n');
    const blocks = extractMermaidBlocks(md);
    expect(blocks).toHaveLength(2);
    expect(blocks[0].code).toBe('');
    expect(blocks[1].code).toBe('graph TD\n  U --> V');
  });
});

describe('replaceMermaidBlock', () => {
  it('replaces the targeted block while preserving surrounding markdown and LF line endings', () => {
    const md = [
      '# Doc',
      '',
      '```mermaid',
      'graph TD',
      '  A --> B',
      '```',
      '',
      'Some prose between diagrams.',
      '',
      '~~~mermaid',
      'pie',
      '  "One": 1',
      '~~~',
      '',
      'Footer line'
    ].join('\n');

    const updated = replaceMermaidBlock(md, 1, 'pie\n  "One": 2\n  "Two": 3\n');
    expect(updated).toBe(
      [
        '# Doc',
        '',
        '```mermaid',
        'graph TD',
        '  A --> B',
        '```',
        '',
        'Some prose between diagrams.',
        '',
        '~~~mermaid',
        'pie',
        '  "One": 2',
        '  "Two": 3',
        '~~~',
        '',
        'Footer line'
      ].join('\n')
    );
  });

  it('preserves CRLF line endings when updating a CRLF markdown file', () => {
    const md = ['# Title', '', '```mermaid', 'graph TD', '  A --> B', '```', '', 'End'].join(
      '\r\n'
    );
    const updated = replaceMermaidBlock(md, 0, 'flowchart LR\n  C --> D');
    expect(updated).toBe(
      ['# Title', '', '```mermaid', 'flowchart LR', '  C --> D', '```', '', 'End'].join('\r\n')
    );
    expect(updated).not.toMatch(/[^\r]\n/);
  });

  it('replaces an empty block cleanly and closes unclosed EOF blocks', () => {
    const emptyMd = '```mermaid\n```';
    expect(replaceMermaidBlock(emptyMd, 0, 'graph TD\n  A --> B')).toBe(
      '```mermaid\ngraph TD\n  A --> B\n```'
    );
    expect(replaceMermaidBlock('```mermaid\nA-->B\n```', 0, '')).toBe('```mermaid\n```');

    const unclosed = '```mermaid\nA-->B';
    expect(replaceMermaidBlock(unclosed, 0, 'C-->D')).toBe('```mermaid\nC-->D\n```');
  });

  it('throws RangeError for invalid block index', () => {
    const md = '```mermaid\nA-->B\n```';
    expect(() => replaceMermaidBlock(md, -1, 'X')).toThrow(RangeError);
    expect(() => replaceMermaidBlock(md, 1, 'X')).toThrow(RangeError);
    expect(() => replaceMermaidBlock('no blocks here', 0, 'X')).toThrow(RangeError);
  });
});
