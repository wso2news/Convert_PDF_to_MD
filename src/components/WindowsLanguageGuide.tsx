import React from 'react';
import { ArrowLeft, Check, AlertTriangle, Download, X } from 'lucide-react';

interface WindowsLanguageGuideProps {
  onBackToConverter: () => void;
}

interface LanguageOption {
  name: string;
  deployment: string;
  requirementsOnTarget: string;
  pdfCapability: string;
  verdict: 'Recomendado' | 'Alternativa' | 'Limitado';
  notes: string;
}

const LANGUAGE_OPTIONS: LanguageOption[] = [
  {
    name: 'HTML + JavaScript (Web / Edge)',
    deployment: 'URL o un único archivo .html local',
    requirementsOnTarget: 'Ninguno (Microsoft Edge viene preinstalado en Windows 10/11)',
    pdfCapability: 'Completa mediante PDF.js (texto, fuentes, coordenadas y tablas)',
    verdict: 'Recomendado',
    notes:
      'Es la única opción con interfaz gráfica moderna que funciona al instante en un Windows limpio sin instalar nada ni pedir permisos de administrador.',
  },
  {
    name: 'Go o Rust (binario compilado)',
    deployment: 'Un único archivo .exe autónomo',
    requirementsOnTarget: 'Ninguno en el portátil destino (requiere compilarse antes en otro equipo)',
    pdfCapability: 'Media-alta (librerías nativas como pdfcpu o lopdf; OCR requiere binarios extra)',
    verdict: 'Alternativa',
    notes:
      'Ideal si necesitas una herramienta de consola ultrarrápida para procesar cientos de PDFs por lotes sin instalar runtimes.',
  },
  {
    name: 'PowerShell (.ps1 nativo)',
    deployment: 'Script de texto .ps1',
    requirementsOnTarget: 'Ninguno (incluido de serie en Windows)',
    pdfCapability: 'Muy baja de forma nativa (no incluye analizador PDF integrado)',
    verdict: 'Limitado',
    notes:
      'Sirve para automatizar carpetas, pero analizar flujos binarios PDF comprimidos con FlateDecode desde PowerShell puro es frágil y complejo.',
  },
  {
    name: 'Python (PyMuPDF / pdfplumber)',
    deployment: 'Script .py o ejecutable empaquetado',
    requirementsOnTarget: 'Requiere instalar Python y pip (salvo empaquetar con PyInstaller ~40-90 MB)',
    pdfCapability: 'Excelente (mejor ecosistema para extracción compleja y tablas)',
    verdict: 'Limitado',
    notes:
      'No cumple la condición de "nada instalado" en el equipo destino a menos que lo empaquetes previamente en un .exe pesado.',
  },
];

export const WindowsLanguageGuide: React.FC<WindowsLanguageGuideProps> = ({
  onBackToConverter,
}) => {
  return (
    <section className="mx-auto max-w-[1200px] px-6 py-10">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            ¿Qué lenguaje elegir en un portátil Windows sin nada instalado?
          </h1>
          <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-slate-600">
            Comparativa práctica para ejecutar un conversor de PDF a Markdown en un equipo Windows
            recién instalado, sin Python, sin Node.js y sin permisos de administrador.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <a
            href="/FolioMD-Windows.html"
            download="FolioMD-Windows.html"
            className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Descargar app portable (.html)
          </a>
          <a
            href="/Convert_PDF_to_MD-src.zip"
            download="Convert_PDF_to_MD-src.zip"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap shrink-0"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Descargar código (.zip)
          </a>
          <button
            type="button"
            onClick={onBackToConverter}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Volver al conversor
          </button>
        </div>
      </div>

      <div className="mb-10 grid gap-8 md:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="text-lg font-semibold text-slate-900">
            01. Ganador directo: JavaScript / TypeScript en el navegador
          </h2>
          <p className="mt-2.5 text-[15px] leading-relaxed text-slate-600">
            Todo portátil con Windows 10 u 11 trae <strong>Microsoft Edge</strong> preinstalado.
            Una aplicación web como FolioMD (escrita en TypeScript/JavaScript con{' '}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-800">
              pdfjs-dist
            </code>
            ) ejecuta el análisis binario del PDF directamente en la memoria del navegador, sin
            instalar intérpretes ni subir archivos a servidores externos.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="text-lg font-semibold text-slate-900">
            02. Alternativa de escritorio: Go o Rust compilado a .exe
          </h2>
          <p className="mt-2.5 text-[15px] leading-relaxed text-slate-600">
            Si prefieres un programa de terminal sin abrir el navegador y puedes compilar en otra
            máquina antes de copiarlo al portátil, <strong>Go</strong> o <strong>Rust</strong>{' '}
            generan un único ejecutable{' '}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-800">
              pdf2md.exe
            </code>{' '}
            estático que no depende de DLLs ni runtimes externos en Windows.
          </p>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="text-base font-semibold text-slate-900">
            Comparativa técnica para Windows sin software previo
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="px-6 py-3">Lenguaje / Entorno</th>
                <th className="px-6 py-3">Formato de entrega</th>
                <th className="px-6 py-3">Requisitos en Windows</th>
                <th className="px-6 py-3">Calidad PDF → MD</th>
                <th className="px-6 py-3">Evaluación</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {LANGUAGE_OPTIONS.map((item) => (
                <tr key={item.name} className="align-top transition-colors hover:bg-slate-50/70">
                  <td className="px-6 py-4 font-medium text-slate-900">
                    <div>{item.name}</div>
                    <p className="mt-1 text-xs font-normal leading-relaxed text-slate-500">
                      {item.notes}
                    </p>
                  </td>
                  <td className="px-6 py-4 text-slate-700">{item.deployment}</td>
                  <td className="px-6 py-4 text-slate-700">{item.requirementsOnTarget}</td>
                  <td className="px-6 py-4 text-slate-700">{item.pdfCapability}</td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    {item.verdict === 'Recomendado' && (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        Recomendado
                      </span>
                    )}
                    {item.verdict === 'Alternativa' && (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
                        <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                        Alternativa
                      </span>
                    )}
                    {item.verdict === 'Limitado' && (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700">
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                        Limitado
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};
