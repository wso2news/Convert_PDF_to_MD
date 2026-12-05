import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  FileText,
  FolderOpen,
  RotateCcw,
  SlidersHorizontal,
  Upload,
} from 'lucide-react';
import { MarkdownPreview } from './components/MarkdownPreview';
import { WindowsLanguageGuide } from './components/WindowsLanguageGuide';
import {
  ConversionOptions,
  DEFAULT_OPTIONS,
  ExtractedDocument,
  convertExtractedPdfToMarkdown,
  extractPdfDocument,
} from './lib/pdfToMarkdown';
import { buildSamplePdfBytes } from './lib/samplePdf';

type ActiveSection = 'converter' | 'guide';
type ViewMode = 'split' | 'raw' | 'preview';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export default function App() {
  const [activeSection, setActiveSection] = useState<ActiveSection>('converter');
  const [viewMode, setViewMode] = useState<ViewMode>('split');
  const [showOptions, setShowOptions] = useState<boolean>(true);
  const [options, setOptions] = useState<ConversionOptions>(DEFAULT_OPTIONS);

  const [extractedDoc, setExtractedDoc] = useState<ExtractedDocument | null>(null);
  const [editableMarkdown, setEditableMarkdown] = useState<string>('');
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [progress, setProgress] = useState<{ current: number; total: number }>({
    current: 0,
    total: 0,
  });
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const optionsPanelRef = useRef<HTMLDivElement | null>(null);
  const privacySectionRef = useRef<HTMLElement | null>(null);

  const conversionResult = useMemo(() => {
    if (!extractedDoc) return null;
    return convertExtractedPdfToMarkdown(extractedDoc, options);
  }, [extractedDoc, options]);

  useEffect(() => {
    if (conversionResult) {
      setEditableMarkdown(conversionResult.markdown);
    }
  }, [conversionResult]);

  const liveStats = useMemo(() => {
    if (!extractedDoc) return null;
    const text = editableMarkdown;
    const wordCount = text.trim() ? text.trim().split(/\s+/).length : 0;
    return {
      pageCount: extractedDoc.pageCount,
      wordCount,
      charCount: text.length,
      lineCount: text ? text.split('\n').length : 0,
      headingCount: conversionResult?.stats.headingCount ?? 0,
    };
  }, [extractedDoc, editableMarkdown, conversionResult]);

  const processPdfBuffer = useCallback(
    async (buffer: ArrayBuffer, fileName: string, fileSizeBytes: number) => {
      setActiveSection('converter');
      setErrorMessage(null);
      setIsLoading(true);
      setProgress({ current: 0, total: 0 });

      try {
        const doc = await extractPdfDocument(buffer, fileName, fileSizeBytes, (current, total) => {
          setProgress({ current, total });
        });
        setExtractedDoc(doc);
      } catch (err) {
        const detail =
          err instanceof Error && err.message
            ? err.message
            : 'No se pudo leer el archivo PDF seleccionado.';
        setErrorMessage(
          `Error al procesar "${fileName}". Verifica que sea un PDF válido sin contraseña (${detail}).`
        );
        setExtractedDoc(null);
        setEditableMarkdown('');
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  const handleFile = useCallback(
    async (file: File | undefined | null) => {
      if (!file) return;
      const isPdf =
        file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
      if (!isPdf) {
        setErrorMessage('Formato no compatible. Por favor selecciona un archivo con extensión .pdf.');
        return;
      }
      const buffer = await file.arrayBuffer();
      await processPdfBuffer(buffer, file.name, file.size);
    },
    [processPdfBuffer]
  );

  const handleLoadSample = useCallback(async () => {
    const sampleBuffer = buildSamplePdfBytes();
    await processPdfBuffer(sampleBuffer, 'informe-arquitectura-ejemplo.pdf', sampleBuffer.byteLength);
  }, [processPdfBuffer]);

  const handleOpenPicker = () => {
    fileInputRef.current?.click();
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    const droppedFile = event.dataTransfer.files?.[0];
    void handleFile(droppedFile);
  };

  const handleCopyMarkdown = async () => {
    if (!editableMarkdown) return;
    try {
      await navigator.clipboard.writeText(editableMarkdown);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setErrorMessage('No se pudo acceder al portapapeles del navegador.');
    }
  };

  const handleDownloadMarkdown = () => {
    if (!editableMarkdown || !extractedDoc) return;
    const baseName = extractedDoc.fileName.replace(/\.pdf$/i, '') || 'documento';
    const blob = new Blob([editableMarkdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${baseName}.md`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  };

  const handleReset = () => {
    setExtractedDoc(null);
    setEditableMarkdown('');
    setErrorMessage(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const toggleOption = (key: keyof ConversionOptions) => {
    setOptions((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const navigateToOptions = () => {
    setActiveSection('converter');
    setShowOptions(true);
    window.requestAnimationFrame(() => {
      optionsPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  };

  const navigateToPrivacy = () => {
    setActiveSection('converter');
    window.requestAnimationFrame(() => {
      privacySectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={(e) => {
          void handleFile(e.target.files?.[0]);
        }}
      />

      {/* 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-8 px-6 py-3.5">
          {/* Zone 1: Single-element Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveSection('converter')}
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            FolioMD
          </button>

          {/* Zone 2: 4 single-line navigation links */}
          <nav
            aria-label="Navegación principal"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
          >
            <button
              type="button"
              onClick={() => setActiveSection('converter')}
              className={`transition-colors whitespace-nowrap shrink-0 hover:text-slate-900 hover:underline underline-offset-4 ${
                activeSection === 'converter' ? 'text-slate-900 underline' : ''
              }`}
            >
              Conversor
            </button>
            <button
              type="button"
              onClick={navigateToOptions}
              className="transition-colors whitespace-nowrap shrink-0 hover:text-slate-900 hover:underline underline-offset-4"
            >
              Opciones
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('guide')}
              className={`transition-colors whitespace-nowrap shrink-0 hover:text-slate-900 hover:underline underline-offset-4 ${
                activeSection === 'guide' ? 'text-slate-900 underline' : ''
              }`}
            >
              Guía Windows
            </button>
            <button
              type="button"
              onClick={navigateToPrivacy}
              className="transition-colors whitespace-nowrap shrink-0 hover:text-slate-900 hover:underline underline-offset-4"
            >
              Privacidad
            </button>
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleOpenPicker}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
            >
              <FolderOpen className="h-4 w-4" aria-hidden="true" />
              Abrir PDF
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {activeSection === 'guide' ? (
          <WindowsLanguageGuide onBackToConverter={() => setActiveSection('converter')} />
        ) : (
          <div className="mx-auto max-w-[1280px] px-6 py-8">
            {/* Error Banner */}
            {errorMessage && (
              <div
                role="alert"
                className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-rose-200 bg-rose-50 px-5 py-3.5 text-sm text-rose-900"
              >
                <div className="flex items-center gap-3">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-rose-700" aria-hidden="true" />
                  <span>{errorMessage}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setErrorMessage(null)}
                  className="text-xs font-semibold text-rose-800 underline underline-offset-2 hover:text-rose-950 whitespace-nowrap shrink-0"
                >
                  Descartar
                </button>
              </div>
            )}

            {/* Empty / Initial Upload Workspace */}
            {!extractedDoc && !isLoading && (
              <section className="grid items-stretch gap-8 lg:grid-cols-12">
                <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-8 lg:col-span-6">
                  <div>
                    <h1 className="max-w-xl text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl [text-wrap:balance]">
                      Convierte tus PDF a Markdown limpio directo en el navegador
                    </h1>
                    <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-slate-600">
                      Extrae títulos jerárquicos, listas, párrafos unidos y énfasis tipográficos
                      procesando el archivo íntegramente en tu equipo. No requiere instalar
                      dependencias en Windows ni subir documentos a la nube.
                    </p>
                  </div>

                  <div className="mt-8 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={handleOpenPicker}
                      className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                    >
                      <Upload className="h-4 w-4" aria-hidden="true" />
                      Seleccionar archivo PDF
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleLoadSample()}
                      className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap shrink-0"
                    >
                      <FileText className="h-4 w-4" aria-hidden="true" />
                      Probar con PDF de ejemplo
                    </button>
                    <a
                      href="/FolioMD-Windows.html"
                      download="FolioMD-Windows.html"
                      className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap shrink-0"
                    >
                      <Download className="h-4 w-4" aria-hidden="true" />
                      Descargar app portable (.html)
                    </a>
                  </div>
                </div>

                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={handleDrop}
                  onClick={handleOpenPicker}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleOpenPicker();
                    }
                  }}
                  role="button"
                  tabIndex={0}
                  aria-label="Zona para arrastrar o seleccionar un archivo PDF"
                  className={`flex min-h-[280px] cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed p-8 text-center transition-colors lg:col-span-6 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${
                    isDragging
                      ? 'border-blue-600 bg-blue-50/70'
                      : 'border-slate-300 bg-white hover:border-slate-400 hover:bg-slate-50/60'
                  }`}
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700">
                    <Upload className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <p className="mt-4 text-base font-semibold text-slate-900">
                    Arrastra tu archivo PDF aquí
                  </p>
                  <p className="mt-1.5 text-sm text-slate-500">
                    o haz clic para explorarlo en tu carpeta local
                  </p>
                  <div className="mt-5 flex flex-wrap items-center justify-center gap-2 text-xs text-slate-500">
                    <span>Formato .pdf</span>
                    <span aria-hidden="true">·</span>
                    <span>Procesamiento local</span>
                    <span aria-hidden="true">·</span>
                    <span>Exportación .md</span>
                  </div>
                </div>
              </section>
            )}

            {/* Loading State */}
            {isLoading && (
              <section className="rounded-xl border border-slate-200 bg-white p-8">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h2 className="text-lg font-semibold text-slate-900">
                      Analizando estructura del PDF
                    </h2>
                    <p className="mt-1 text-sm text-slate-500 tabular-nums">
                      {progress.total > 0
                        ? `Extrayendo página ${progress.current} de ${progress.total}`
                        : 'Inicializando lector PDF...'}
                    </p>
                  </div>
                  <span className="font-mono text-sm font-medium text-blue-700 tabular-nums">
                    {progress.total > 0
                      ? `${Math.round((progress.current / progress.total) * 100)}%`
                      : '0%'}
                  </span>
                </div>
                <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full bg-blue-700 transition-all duration-150"
                    style={{
                      width:
                        progress.total > 0
                          ? `${Math.round((progress.current / progress.total) * 100)}%`
                          : '12%',
                    }}
                  />
                </div>
                <div className="mt-8 grid gap-6 lg:grid-cols-2">
                  <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-5">
                    <div className="h-4 w-1/3 rounded bg-slate-200" />
                    <div className="h-3 w-full rounded bg-slate-200" />
                    <div className="h-3 w-5/6 rounded bg-slate-200" />
                    <div className="h-3 w-4/6 rounded bg-slate-200" />
                  </div>
                  <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-5">
                    <div className="h-5 w-1/2 rounded bg-slate-200" />
                    <div className="h-3 w-full rounded bg-slate-200" />
                    <div className="h-3 w-11/12 rounded bg-slate-200" />
                    <div className="h-3 w-3/4 rounded bg-slate-200" />
                  </div>
                </div>
              </section>
            )}

            {/* Populated Converter Workspace */}
            {extractedDoc && !isLoading && (
              <section className="space-y-5">
                {/* Document Metadata & Export Toolbar */}
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-5 py-4">
                  <div className="min-w-0">
                    <h1 className="truncate text-lg font-semibold text-slate-900">
                      {extractedDoc.fileName}
                    </h1>
                    {liveStats && (
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 tabular-nums">
                        <span>{liveStats.pageCount} páginas</span>
                        <span aria-hidden="true">·</span>
                        <span>{liveStats.wordCount.toLocaleString('es-ES')} palabras</span>
                        <span aria-hidden="true">·</span>
                        <span>{liveStats.headingCount} encabezados</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatBytes(extractedDoc.fileSizeBytes)}</span>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    {/* Segmented View Switcher */}
                    <div
                      role="group"
                      aria-label="Modo de visualización"
                      className="flex items-center gap-1 rounded-lg bg-slate-100 p-1"
                    >
                      <button
                        type="button"
                        onClick={() => setViewMode('split')}
                        className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                          viewMode === 'split'
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Dividido
                      </button>
                      <button
                        type="button"
                        onClick={() => setViewMode('raw')}
                        className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                          viewMode === 'raw'
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Markdown
                      </button>
                      <button
                        type="button"
                        onClick={() => setViewMode('preview')}
                        className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                          viewMode === 'preview'
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Vista previa
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowOptions((prev) => !prev)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        showOptions
                          ? 'border-slate-300 bg-slate-100 text-slate-900'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                      Reglas
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleCopyMarkdown()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap shrink-0"
                    >
                      {copied ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                          <span className="text-emerald-700">Copiado</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Copiar .md</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={handleDownloadMarkdown}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      Descargar .md
                    </button>

                    <button
                      type="button"
                      onClick={handleReset}
                      title="Cerrar documento actual"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap shrink-0"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      Cerrar
                    </button>
                  </div>
                </div>

                {/* Scanned PDF Warning */}
                {extractedDoc.isLikelyScanned && (
                  <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-5 py-3.5 text-sm text-amber-900">
                    <AlertTriangle
                      className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
                      aria-hidden="true"
                    />
                    <div>
                      <strong className="font-semibold">PDF sin capa de texto seleccionable:</strong>{' '}
                      este archivo parece contener páginas escaneadas como imagen. La conversión sin
                      OCR solo extrae texto incrustado.
                    </div>
                  </div>
                )}

                {/* Conversion Rules Strip */}
                {showOptions && (
                  <div
                    ref={optionsPanelRef}
                    className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-xl border border-slate-200 bg-white px-5 py-3.5"
                  >
                    <span className="text-xs font-semibold text-slate-500">
                      Reglas de formato
                    </span>
                    {(
                      [
                        ['detectHeadings', 'Detectar encabezados'],
                        ['preserveStyles', 'Negritas y cursivas'],
                        ['mergeParagraphs', 'Unir líneas en párrafos'],
                        ['includePageBreaks', 'Separadores de página'],
                        ['includeFrontmatter', 'Cabecera YAML'],
                      ] as const
                    ).map(([key, label]) => (
                      <label
                        key={key}
                        className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-700 select-none"
                      >
                        <input
                          type="checkbox"
                          checked={options[key]}
                          onChange={() => toggleOption(key)}
                          className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                        />
                        <span>{label}</span>
                      </label>
                    ))}
                  </div>
                )}

                {/* Dual-Pane Workspace */}
                <div
                  className={`grid gap-5 ${
                    viewMode === 'split' ? 'lg:grid-cols-2' : 'grid-cols-1'
                  }`}
                >
                  {(viewMode === 'split' || viewMode === 'raw') && (
                    <div className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white">
                      <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/70 px-4 py-2.5">
                        <span className="text-xs font-semibold text-slate-700">
                          Código Markdown
                        </span>
                        <span className="font-mono text-xs text-slate-500 tabular-nums">
                          {liveStats?.lineCount ?? 0} líneas · {liveStats?.charCount ?? 0} car.
                        </span>
                      </div>
                      <textarea
                        aria-label="Editor de Markdown generado"
                        value={editableMarkdown}
                        onChange={(e) => setEditableMarkdown(e.target.value)}
                        spellCheck={false}
                        className="min-h-[540px] w-full flex-1 resize-y bg-white p-5 font-mono text-[13px] leading-relaxed text-slate-800 focus:outline-none"
                      />
                    </div>
                  )}

                  {(viewMode === 'split' || viewMode === 'preview') && (
                    <div className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white">
                      <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/70 px-4 py-2.5">
                        <span className="text-xs font-semibold text-slate-700">
                          Vista previa renderizada
                        </span>
                        <span className="text-xs text-slate-500">Lectura tipográfica</span>
                      </div>
                      <div className="min-h-[540px] max-h-[680px] flex-1 overflow-y-auto p-6">
                        <MarkdownPreview markdown={editableMarkdown} />
                      </div>
                    </div>
                  )}
                </div>
              </section>
            )}

            {/* Options panel anchor when no document is loaded yet */}
            {!extractedDoc && !isLoading && showOptions && (
              <section
                ref={optionsPanelRef}
                className="mt-8 rounded-xl border border-slate-200 bg-white p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-4">
                  <h2 className="text-base font-semibold text-slate-900">
                    Opciones de conversión predeterminadas
                  </h2>
                  <span className="text-xs text-slate-500">
                    Se aplican automáticamente al cargar tu PDF
                  </span>
                </div>
                <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                  {(
                    [
                      [
                        'detectHeadings',
                        'Detectar encabezados',
                        'Convierte fuentes grandes en títulos # y ##.',
                      ],
                      [
                        'preserveStyles',
                        'Negritas y cursivas',
                        'Mantiene énfasis tipográficos de las fuentes.',
                      ],
                      [
                        'mergeParagraphs',
                        'Unir párrafos',
                        'Junta saltos de línea artificiales del PDF.',
                      ],
                      [
                        'includePageBreaks',
                        'Separadores de página',
                        'Inserta líneas --- entre cada página.',
                      ],
                      [
                        'includeFrontmatter',
                        'Cabecera YAML',
                        'Añade título, autor y conteo al inicio.',
                      ],
                    ] as const
                  ).map(([key, title, desc]) => (
                    <label
                      key={key}
                      className="flex cursor-pointer items-start gap-3 rounded-lg border border-slate-200 p-3.5 transition-colors hover:bg-slate-50"
                    >
                      <input
                        type="checkbox"
                        checked={options[key]}
                        onChange={() => toggleOption(key)}
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                      />
                      <div>
                        <div className="text-sm font-medium text-slate-900">{title}</div>
                        <p className="mt-0.5 text-xs leading-relaxed text-slate-500">{desc}</p>
                      </div>
                    </label>
                  ))}
                </div>
              </section>
            )}

            {/* Privacy & Zero-Install Summary Section */}
            <section
              ref={privacySectionRef}
              className="mt-8 grid gap-6 border-t border-slate-200 pt-8 md:grid-cols-3"
            >
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Procesamiento 100 % en memoria local
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  El análisis del documento ocurre íntegramente en tu navegador mediante Web Workers
                  locales. Ningún byte del PDF se envía a servidores externos.
                </p>
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Sin instalaciones en Windows
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  Funciona en cualquier portátil Windows moderno usando Microsoft Edge o Chrome.{' '}
                  <a
                    href="/FolioMD-Windows.html"
                    download="FolioMD-Windows.html"
                    className="font-medium text-blue-700 underline underline-offset-2 hover:text-blue-800"
                  >
                    Descarga FolioMD-Windows.html
                  </a>{' '}
                  y ábrelo con doble clic incluso sin internet.
                </p>
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Comparativa técnica completa
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  ¿Quieres saber cuándo usar HTML/JS frente a Go, Rust o PowerShell?{' '}
                  <button
                    type="button"
                    onClick={() => setActiveSection('guide')}
                    className="font-medium text-blue-700 underline underline-offset-2 hover:text-blue-800"
                  >
                    Ver guía de lenguajes para Windows
                  </button>
                  .
                </p>
              </div>
            </section>
          </div>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-4 px-6 py-4 text-xs text-slate-500">
          <span>FolioMD — Conversor local de PDF a Markdown</span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setActiveSection('converter')}
              className="hover:text-slate-900 hover:underline underline-offset-2"
            >
              Conversor
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('guide')}
              className="hover:text-slate-900 hover:underline underline-offset-2"
            >
              Guía Windows
            </button>
            <a
              href="/Convert_PDF_to_MD-src.zip"
              download="Convert_PDF_to_MD-src.zip"
              className="hover:text-slate-900 hover:underline underline-offset-2"
            >
              Descargar código (.zip)
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
