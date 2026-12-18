export type LineEnding = '\r\n' | '\n';

export interface MermaidMarkdownBlock {
  /** 0-based index among Mermaid fenced blocks in the Markdown document. */
  index: number;
  /** Extracted Mermaid diagram source (normalized to `\n`). */
  code: string;
  /** Nearest preceding Markdown heading, if any. */
  heading?: string;
  /** Display title resolved from info string, YAML frontmatter, or preceding heading. */
  title?: string;
  /** 1-based inclusive line number of the opening fence. */
  startLine: number;
  /** 1-based inclusive line number of the closing fence (or last line if unclosed). */
  endLine: number;
  /** 1-based line number where the diagram body begins. */
  contentStartLine: number;
  /** 1-based line number where the diagram body ends. */
  contentEndLine: number;
  /** Fence sequence used to open the block (e.g. '```' or '~~~'). */
  fence: string;
  /** Trimmed fence info string (e.g. 'mermaid'). */
  info: string;
  /** Dominant line ending used by this block. */
  lineEnding: LineEnding;
}

interface InternalBlock extends MermaidMarkdownBlock {
  codeEndOffset: number;
  codeStartOffset: number;
  hasClosingFence: boolean;
  indent: string;
}

interface LineToken {
  endOffset: number;
  eol: LineEnding | '';
  lineNumber: number;
  startOffset: number;
  text: string;
}

const OPENING_FENCE_RE = /^([ ]{0,3})(`{3,}|~{3,})(.*)$/;
const ATX_HEADING_RE = /^[ ]{0,3}#{1,6}[ \t]+(.+?)(?:[ \t]+#+[ \t]*)?$/;
const SETEXT_UNDERLINE_RE = /^[ ]{0,3}(?:=+|-+)[ \t]*$/;
const MERMAID_INFO_RE = /^mermaid(?:$|[\s{])/i;
const INFO_TITLE_RE = /\btitle\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s}]+))/i;
const FRONTMATTER_TITLE_RE =
  /^---\r?\n[\s\S]*?^[ \t]*title:\s*(?:"([^"]*)"|'([^']*)'|([^\r\n]+))\r?$/m;

const splitLinesWithOffsets = (markdown: string): LineToken[] => {
  const tokens: LineToken[] = [];
  let offset = 0;
  let lineNumber = 1;

  while (offset < markdown.length) {
    const lfIndex = markdown.indexOf('\n', offset);
    if (lfIndex === -1) {
      tokens.push({
        endOffset: markdown.length,
        eol: '',
        lineNumber,
        startOffset: offset,
        text: markdown.slice(offset)
      });
      break;
    }

    const isCrlf = lfIndex > offset && markdown[lfIndex - 1] === '\r';
    const textEnd = isCrlf ? lfIndex - 1 : lfIndex;
    const eol: LineEnding = isCrlf ? '\r\n' : '\n';
    tokens.push({
      endOffset: lfIndex + 1,
      eol,
      lineNumber,
      startOffset: offset,
      text: markdown.slice(offset, textEnd)
    });
    offset = lfIndex + 1;
    lineNumber++;
  }

  return tokens;
};

const extractInfoTitle = (info: string): string | undefined => {
  const match = INFO_TITLE_RE.exec(info);
  const value = match?.[1] ?? match?.[2] ?? match?.[3];
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : undefined;
};

const extractFrontmatterTitle = (code: string): string | undefined => {
  if (!code.startsWith('---\n') && !code.startsWith('---\r\n')) {
    return undefined;
  }
  const endMatch = /\r?\n---(?:\r?\n|$)/.exec(code.slice(3));
  if (!endMatch) {
    return undefined;
  }
  const frontmatter = code.slice(0, 3 + endMatch.index + endMatch[0].length);
  const match = FRONTMATTER_TITLE_RE.exec(frontmatter);
  const value = match?.[1] ?? match?.[2] ?? match?.[3];
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : undefined;
};

const isClosingFenceFor = (text: string, fenceChar: string, fenceLength: number): boolean => {
  const match = /^[ ]{0,3}(`{3,}|~{3,})[ \t]*$/.exec(text);
  if (!match) {
    return false;
  }
  const marker = match[1];
  return marker[0] === fenceChar && marker.length >= fenceLength;
};

const detectDocumentLineEnding = (markdown: string): LineEnding =>
  markdown.includes('\r\n') ? '\r\n' : '\n';

const scanMermaidBlocks = (markdown: string): InternalBlock[] => {
  const lines = splitLinesWithOffsets(markdown);
  const docEol = detectDocumentLineEnding(markdown);
  const blocks: InternalBlock[] = [];

  let activeHeading: string | undefined;
  let openFence: {
    char: string;
    codeLines: string[];
    codeStartOffset: number;
    eol: LineEnding;
    fence: string;
    heading?: string;
    indent: string;
    info: string;
    isMermaid: boolean;
    length: number;
    startLine: number;
  } | null = null;

  for (let i = 0; i < lines.length; i++) {
    const token = lines[i];

    if (openFence) {
      if (isClosingFenceFor(token.text, openFence.char, openFence.length)) {
        if (openFence.isMermaid) {
          const code = openFence.codeLines.join('\n');
          const infoTitle = extractInfoTitle(openFence.info);
          const fmTitle = extractFrontmatterTitle(code);
          const contentStartLine = openFence.startLine + 1;
          const contentEndLine = Math.max(openFence.startLine, token.lineNumber - 1);
          blocks.push({
            code,
            codeEndOffset: token.startOffset,
            codeStartOffset: openFence.codeStartOffset,
            contentEndLine,
            contentStartLine,
            endLine: token.lineNumber,
            fence: openFence.fence,
            hasClosingFence: true,
            ...(openFence.heading ? { heading: openFence.heading } : {}),
            indent: openFence.indent,
            index: blocks.length,
            info: openFence.info,
            lineEnding: openFence.eol,
            startLine: openFence.startLine,
            ...(infoTitle || fmTitle || openFence.heading
              ? { title: infoTitle ?? fmTitle ?? openFence.heading }
              : {})
          });
        }
        openFence = null;
        continue;
      }

      if (openFence.isMermaid) {
        openFence.codeLines.push(token.text);
      }
      continue;
    }

    const fenceMatch = OPENING_FENCE_RE.exec(token.text);
    if (fenceMatch) {
      const [, indent, fence, rawInfo] = fenceMatch;
      const fenceChar = fence[0];
      const info = rawInfo.trim();
      // Per CommonMark, backtick fence info strings cannot contain backticks.
      const validBacktickInfo = !(fenceChar === '`' && info.includes('`'));
      if (validBacktickInfo) {
        const isMermaid = MERMAID_INFO_RE.test(info);
        openFence = {
          char: fenceChar,
          codeLines: [],
          codeStartOffset: token.endOffset,
          eol: token.eol || docEol,
          fence,
          heading: activeHeading,
          indent,
          info,
          isMermaid,
          length: fence.length,
          startLine: token.lineNumber
        };
        continue;
      }
    }

    const headingMatch = ATX_HEADING_RE.exec(token.text);
    if (headingMatch) {
      activeHeading = headingMatch[1].trim();
      continue;
    }

    if (
      i + 1 < lines.length &&
      token.text.trim().length > 0 &&
      SETEXT_UNDERLINE_RE.test(lines[i + 1].text)
    ) {
      activeHeading = token.text.trim();
      i++;
    }
  }

  // Handle an unclosed Mermaid fence reaching EOF cleanly.
  if (openFence?.isMermaid) {
    const code = openFence.codeLines.join('\n');
    const infoTitle = extractInfoTitle(openFence.info);
    const fmTitle = extractFrontmatterTitle(code);
    const lastLine = lines.at(-1)?.lineNumber ?? openFence.startLine;
    const contentStartLine = openFence.startLine + 1;
    const contentEndLine = Math.max(openFence.startLine, lastLine);
    blocks.push({
      code,
      codeEndOffset: markdown.length,
      codeStartOffset: openFence.codeStartOffset,
      contentEndLine,
      contentStartLine,
      endLine: lastLine,
      fence: openFence.fence,
      hasClosingFence: false,
      ...(openFence.heading ? { heading: openFence.heading } : {}),
      indent: openFence.indent,
      index: blocks.length,
      info: openFence.info,
      lineEnding: openFence.eol,
      startLine: openFence.startLine,
      ...(infoTitle || fmTitle || openFence.heading
        ? { title: infoTitle ?? fmTitle ?? openFence.heading }
        : {})
    });
  }

  return blocks;
};

/**
 * Extracts all ```` ```mermaid ```` and `~~~mermaid` fenced blocks from a Markdown document.
 */
export const extractMermaidBlocks = (markdown: string): MermaidMarkdownBlock[] =>
  scanMermaidBlocks(markdown).map((block) => {
    const publicBlock: MermaidMarkdownBlock = {
      code: block.code,
      contentEndLine: block.contentEndLine,
      contentStartLine: block.contentStartLine,
      endLine: block.endLine,
      fence: block.fence,
      index: block.index,
      info: block.info,
      lineEnding: block.lineEnding,
      startLine: block.startLine
    };
    if (block.heading !== undefined) publicBlock.heading = block.heading;
    if (block.title !== undefined) publicBlock.title = block.title;
    return publicBlock;
  });

/**
 * Replaces the exact fenced Mermaid block at `blockIndex`, preserving line endings
 * and all surrounding Markdown text byte-for-byte.
 */
export const replaceMermaidBlock = (
  markdown: string,
  blockIndex: number,
  newCode: string
): string => {
  const blocks = scanMermaidBlocks(markdown);
  if (!Number.isInteger(blockIndex) || blockIndex < 0 || blockIndex >= blocks.length) {
    throw new RangeError(
      `Mermaid block index ${blockIndex} out of range (found ${blocks.length} block${blocks.length === 1 ? '' : 's'})`
    );
  }

  const target = blocks[blockIndex];
  const normalizedBody = newCode.replace(/\r?\n$/, '').replaceAll('\r\n', '\n');
  const convertedBody =
    target.lineEnding === '\r\n' ? normalizedBody.replaceAll('\n', '\r\n') : normalizedBody;

  const before = markdown.slice(0, target.codeStartOffset);
  const after = markdown.slice(target.codeEndOffset);

  if (!target.hasClosingFence) {
    const needsOpeningEol = before.length > 0 && !before.endsWith('\n') && !before.endsWith('\r\n');
    const prefix = needsOpeningEol ? target.lineEnding : '';
    const bodyPart = convertedBody.length > 0 ? `${convertedBody}${target.lineEnding}` : '';
    return `${before}${prefix}${bodyPart}${target.indent}${target.fence}`;
  }

  const bodyPart = convertedBody.length > 0 ? `${convertedBody}${target.lineEnding}` : '';
  return `${before}${bodyPart}${after}`;
};
