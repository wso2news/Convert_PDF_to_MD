import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface ConversionOptions {
  detectHeadings: boolean;
  preserveStyles: boolean;
  mergeParagraphs: boolean;
  includePageBreaks: boolean;
  includeFrontmatter: boolean;
}

export const DEFAULT_OPTIONS: ConversionOptions = {
  detectHeadings: true,
  preserveStyles: true,
  mergeParagraphs: true,
  includePageBreaks: true,
  includeFrontmatter: false,
};

export interface PdfMetadata {
  title: string;
  author: string;
  subject: string;
  creator: string;
}

export interface PageExtract {
  pageNumber: number;
  lines: ExtractedLine[];
  rawTextLength: number;
}

export interface ExtractedSpan {
  text: string;
  x: number;
  y: number;
  width: number;
  fontSize: number;
  isBold: boolean;
  isItalic: boolean;
}

export interface ExtractedLine {
  y: number;
  fontSize: number;
  spans: ExtractedSpan[];
  plainText: string;
}

export interface ExtractedDocument {
  fileName: string;
  fileSizeBytes: number;
  pageCount: number;
  metadata: PdfMetadata;
  pages: PageExtract[];
  bodyFontSize: number;
  isLikelyScanned: boolean;
}

export interface ConversionStats {
  pageCount: number;
  wordCount: number;
  charCount: number;
  lineCount: number;
  headingCount: number;
}

interface PdfTextItemLike {
  str: string;
  transform: number[];
  width: number;
  height: number;
  fontName: string;
  hasEOL?: boolean;
}

function isTextItem(item: unknown): item is PdfTextItemLike {
  return (
    typeof item === 'object' &&
    item !== null &&
    'str' in item &&
    'transform' in item &&
    Array.isArray((item as PdfTextItemLike).transform)
  );
}

function detectFontStyle(
  fontName: string,
  styles: Record<string, { fontFamily?: string }> | undefined
): { isBold: boolean; isItalic: boolean } {
  const family = styles?.[fontName]?.fontFamily ?? '';
  const combined = `${fontName} ${family}`.toLowerCase();
  const isBold =
    combined.includes('bold') ||
    combined.includes('heavy') ||
    combined.includes('black') ||
    combined.includes('semibold') ||
    combined.includes('demi') ||
    combined.includes('-bd') ||
    combined.includes('_bd');
  const isItalic =
    combined.includes('italic') ||
    combined.includes('oblique') ||
    combined.includes('slant') ||
    combined.includes('-it') ||
    combined.includes('_it');
  return { isBold, isItalic };
}

export async function extractPdfDocument(
  fileBuffer: ArrayBuffer,
  fileName: string,
  fileSizeBytes: number,
  onProgress?: (current: number, total: number) => void
): Promise<ExtractedDocument> {
  const loadingTask = pdfjsLib.getDocument({ data: fileBuffer });
  const pdf = await loadingTask.promise;

  let metadata: PdfMetadata = {
    title: '',
    author: '',
    subject: '',
    creator: '',
  };

  try {
    const metaResult = await pdf.getMetadata();
    const info = (metaResult?.info ?? {}) as Record<string, unknown>;
    metadata = {
      title: typeof info.Title === 'string' ? info.Title.trim() : '',
      author: typeof info.Author === 'string' ? info.Author.trim() : '',
      subject: typeof info.Subject === 'string' ? info.Subject.trim() : '',
      creator: typeof info.Creator === 'string' ? info.Creator.trim() : '',
    };
  } catch {
    // Metadata extraction is optional; continue safely if missing.
  }

  const totalPages = pdf.numPages;
  const pages: PageExtract[] = [];
  const fontSizeWeights = new Map<number, number>();
  let totalChars = 0;

  for (let pageNumber = 1; pageNumber <= totalPages; pageNumber++) {
    onProgress?.(pageNumber, totalPages);
    const page = await pdf.getPage(pageNumber);
    const textContent = await page.getTextContent();
    const styles = textContent.styles as Record<string, { fontFamily?: string }> | undefined;

    const spans: ExtractedSpan[] = [];

    for (const rawItem of textContent.items) {
      if (!isTextItem(rawItem)) continue;
      const text = rawItem.str;
      if (!text || text.length === 0) continue;

      const scaleX = rawItem.transform[0] ?? 0;
      const skewY = rawItem.transform[1] ?? 0;
      const rawFontSize = Math.hypot(scaleX, skewY) || rawItem.height || 11;
      const fontSize = Math.round(rawFontSize * 2) / 2;
      const x = rawItem.transform[4] ?? 0;
      const y = rawItem.transform[5] ?? 0;
      const { isBold, isItalic } = detectFontStyle(rawItem.fontName ?? '', styles);

      const trimmedLen = text.trim().length;
      if (trimmedLen > 0) {
        totalChars += trimmedLen;
        fontSizeWeights.set(fontSize, (fontSizeWeights.get(fontSize) ?? 0) + trimmedLen);
      }

      spans.push({
        text,
        x,
        y,
        width: rawItem.width ?? 0,
        fontSize,
        isBold,
        isItalic,
      });
    }

    // Group spans into lines by Y proximity, top-to-bottom.
    spans.sort((a, b) => {
      const yDiff = b.y - a.y;
      if (Math.abs(yDiff) > Math.max(2.5, Math.min(a.fontSize, b.fontSize) * 0.38)) {
        return yDiff;
      }
      return a.x - b.x;
    });

    const lines: ExtractedLine[] = [];

    for (const span of spans) {
      const lastLine = lines[lines.length - 1];
      const tolerance = Math.max(2.5, span.fontSize * 0.38);

      if (lastLine && Math.abs(lastLine.y - span.y) <= tolerance) {
        lastLine.spans.push(span);
      } else {
        lines.push({
          y: span.y,
          fontSize: span.fontSize,
          spans: [span],
          plainText: '',
        });
      }
    }

    let pageCharCount = 0;
    for (const line of lines) {
      line.spans.sort((a, b) => a.x - b.x);
      let combined = '';
      let maxWeightedSize = 0;
      const sizeCounts = new Map<number, number>();

      for (let i = 0; i < line.spans.length; i++) {
        const current = line.spans[i];
        const prev = i > 0 ? line.spans[i - 1] : null;

        if (prev) {
          const gap = current.x - (prev.x + prev.width);
          const spaceThreshold = Math.max(1.2, current.fontSize * 0.16);
          const needsSpace =
            gap > spaceThreshold &&
            !combined.endsWith(' ') &&
            !current.text.startsWith(' ');
          if (needsSpace) {
            combined += ' ';
          }
        }

        combined += current.text;
        const len = current.text.trim().length;
        if (len > 0) {
          sizeCounts.set(current.fontSize, (sizeCounts.get(current.fontSize) ?? 0) + len);
        }
      }

      let bestCount = -1;
      for (const [size, count] of sizeCounts.entries()) {
        if (count > bestCount) {
          bestCount = count;
          maxWeightedSize = size;
        }
      }

      line.fontSize = maxWeightedSize || line.fontSize;
      line.plainText = combined.replace(/\s+/g, ' ').trim();
      pageCharCount += line.plainText.length;
    }

    const cleanLines = lines.filter((line) => line.plainText.length > 0);
    pages.push({
      pageNumber,
      lines: cleanLines,
      rawTextLength: pageCharCount,
    });
  }

  // Determine the dominant body font size.
  let bodyFontSize = 11;
  let maxWeight = -1;
  for (const [size, weight] of fontSizeWeights.entries()) {
    if (weight > maxWeight) {
      maxWeight = weight;
      bodyFontSize = size;
    }
  }

  return {
    fileName,
    fileSizeBytes,
    pageCount: totalPages,
    metadata,
    pages,
    bodyFontSize,
    isLikelyScanned: totalPages > 0 && totalChars < 20,
  };
}

function formatLineWithInlineStyles(line: ExtractedLine, preserveStyles: boolean): string {
  if (!preserveStyles) {
    return line.plainText;
  }

  interface StyledRun {
    text: string;
    isBold: boolean;
    isItalic: boolean;
  }

  const runs: StyledRun[] = [];

  for (let i = 0; i < line.spans.length; i++) {
    const current = line.spans[i];
    const prev = i > 0 ? line.spans[i - 1] : null;
    let prefixSpace = '';

    if (prev) {
      const gap = current.x - (prev.x + prev.width);
      const spaceThreshold = Math.max(1.2, current.fontSize * 0.16);
      const prevEndsSpace = prev.text.endsWith(' ');
      const currStartsSpace = current.text.startsWith(' ');
      if (gap > spaceThreshold && !prevEndsSpace && !currStartsSpace) {
        prefixSpace = ' ';
      }
    }

    const segmentText = `${prefixSpace}${current.text}`;
    const lastRun = runs[runs.length - 1];

    if (
      lastRun &&
      lastRun.isBold === current.isBold &&
      lastRun.isItalic === current.isItalic
    ) {
      lastRun.text += segmentText;
    } else {
      runs.push({
        text: segmentText,
        isBold: current.isBold,
        isItalic: current.isItalic,
      });
    }
  }

  return runs
    .map((run) => {
      const collapsed = run.text.replace(/\s+/g, ' ');
      const trimmed = collapsed.trim();
      if (!trimmed) return collapsed.length > 0 ? ' ' : '';

      const leadingSpace = collapsed.startsWith(' ') ? ' ' : '';
      const trailingSpace = collapsed.endsWith(' ') ? ' ' : '';

      if (run.isBold && run.isItalic) {
        return `${leadingSpace}***${trimmed}***${trailingSpace}`;
      }
      if (run.isBold) {
        return `${leadingSpace}**${trimmed}**${trailingSpace}`;
      }
      if (run.isItalic) {
        return `${leadingSpace}*${trimmed}*${trailingSpace}`;
      }
      return `${leadingSpace}${trimmed}${trailingSpace}`;
    })
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
}

function getHeadingPrefix(fontSize: number, bodyFontSize: number, plainText: string): string {
  if (plainText.length > 150) return '';
  const ratio = fontSize / (bodyFontSize || 11);
  if (ratio >= 1.55) return '# ';
  if (ratio >= 1.3) return '## ';
  if (ratio >= 1.14) return '### ';
  return '';
}

function detectListPrefix(plainText: string): { isList: boolean; normalized: string } {
  const bulletMatch = plainText.match(/^[•◦▪▫●○■□–—*-]\s+(.+)$/);
  if (bulletMatch) {
    return { isList: true, normalized: `- ${bulletMatch[1].trim()}` };
  }
  const orderedMatch = plainText.match(/^(\d{1,3})[.)]\s+(.+)$/);
  if (orderedMatch) {
    return { isList: true, normalized: `${orderedMatch[1]}. ${orderedMatch[2].trim()}` };
  }
  return { isList: false, normalized: plainText };
}

function stripOuterMarkdownWrap(text: string): string {
  // Headings shouldn't also be wrapped completely in **bold**.
  return text.replace(/^\*\*\*(.+)\*\*\*$/, '$1').replace(/^\*\*(.+)\*\*$/, '$1');
}

export function convertExtractedPdfToMarkdown(
  doc: ExtractedDocument,
  options: ConversionOptions
): { markdown: string; stats: ConversionStats } {
  const blocks: string[] = [];
  let headingCount = 0;

  if (options.includeFrontmatter) {
    const title = doc.metadata.title || doc.fileName.replace(/\.pdf$/i, '');
    const fmLines = ['---', `title: "${title.replace(/"/g, '\\"')}"`];
    if (doc.metadata.author) {
      fmLines.push(`author: "${doc.metadata.author.replace(/"/g, '\\"')}"`);
    }
    fmLines.push(`pages: ${doc.pageCount}`);
    fmLines.push(`source: "${doc.fileName.replace(/"/g, '\\"')}"`);
    fmLines.push('---');
    blocks.push(fmLines.join('\n'));
  }

  const pageMarkdowns: string[] = [];

  for (const page of doc.pages) {
    if (page.lines.length === 0) continue;

    type LineKind = 'heading' | 'list' | 'paragraph';
    interface ProcessedLine {
      kind: LineKind;
      text: string;
      y: number;
      fontSize: number;
    }

    const processed: ProcessedLine[] = [];

    for (const line of page.lines) {
      const headingPrefix = options.detectHeadings
        ? getHeadingPrefix(line.fontSize, doc.bodyFontSize, line.plainText)
        : '';

      if (headingPrefix) {
        headingCount += 1;
        const styled = formatLineWithInlineStyles(line, options.preserveStyles);
        processed.push({
          kind: 'heading',
          text: `${headingPrefix}${stripOuterMarkdownWrap(styled)}`,
          y: line.y,
          fontSize: line.fontSize,
        });
        continue;
      }

      const listInfo = detectListPrefix(line.plainText);
      if (listInfo.isList) {
        const styled = formatLineWithInlineStyles(line, options.preserveStyles);
        const normalizedStyled = detectListPrefix(styled.replace(/^\*+|\*+$/g, '')).isList
          ? listInfo.normalized
          : `- ${styled.replace(/^[•◦▪▫●○■□–—*-]\s+/, '')}`;

        // Preserve ordered numbering if it was ordered.
        const isOrdered = /^(\d{1,3})[.)]\s+/.test(line.plainText);
        processed.push({
          kind: 'list',
          text: isOrdered ? listInfo.normalized : normalizedStyled,
          y: line.y,
          fontSize: line.fontSize,
        });
        continue;
      }

      processed.push({
        kind: 'paragraph',
        text: formatLineWithInlineStyles(line, options.preserveStyles),
        y: line.y,
        fontSize: line.fontSize,
      });
    }

    const pageChunks: string[] = [];
    let currentParagraph = '';
    let prevLine: ProcessedLine | null = null;
    let listBuffer: string[] = [];

    const flushParagraph = () => {
      if (currentParagraph.trim()) {
        pageChunks.push(currentParagraph.trim());
        currentParagraph = '';
      }
    };

    const flushList = () => {
      if (listBuffer.length > 0) {
        pageChunks.push(listBuffer.join('\n'));
        listBuffer = [];
      }
    };

    for (const item of processed) {
      if (item.kind === 'heading') {
        flushList();
        flushParagraph();
        pageChunks.push(item.text);
        prevLine = item;
        continue;
      }

      if (item.kind === 'list') {
        flushParagraph();
        listBuffer.push(item.text);
        prevLine = item;
        continue;
      }

      // Paragraph line
      flushList();

      if (!options.mergeParagraphs) {
        pageChunks.push(item.text);
        prevLine = item;
        continue;
      }

      if (!currentParagraph) {
        currentParagraph = item.text;
      } else if (prevLine && prevLine.kind === 'paragraph') {
        const verticalGap = prevLine.y - item.y;
        const expectedLineStep = Math.max(prevLine.fontSize, item.fontSize) * 1.65;

        if (verticalGap > expectedLineStep) {
          flushParagraph();
          currentParagraph = item.text;
        } else if (currentParagraph.endsWith('-')) {
          currentParagraph = `${currentParagraph.slice(0, -1)}${item.text}`;
        } else {
          currentParagraph = `${currentParagraph} ${item.text}`;
        }
      } else {
        flushParagraph();
        currentParagraph = item.text;
      }

      prevLine = item;
    }

    flushList();
    flushParagraph();

    if (pageChunks.length > 0) {
      pageMarkdowns.push(pageChunks.join('\n\n'));
    }
  }

  if (pageMarkdowns.length > 0) {
    const separator = options.includePageBreaks ? '\n\n---\n\n' : '\n\n';
    blocks.push(pageMarkdowns.join(separator));
  }

  const markdown = blocks.join('\n\n').trim();
  const words = markdown ? markdown.split(/\s+/).filter(Boolean).length : 0;

  return {
    markdown,
    stats: {
      pageCount: doc.pageCount,
      wordCount: words,
      charCount: markdown.length,
      lineCount: markdown ? markdown.split('\n').length : 0,
      headingCount,
    },
  };
}
