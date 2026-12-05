function escapePdfString(text: string): string {
  // Replace basic Spanish accented characters with WinAnsi octal escapes for built-in PDF Helvetica.
  const winAnsiMap: Record<string, string> = {
    'á': '\\341',
    'é': '\\351',
    'í': '\\355',
    'ó': '\\363',
    'ú': '\\372',
    'ñ': '\\361',
    'Á': '\\301',
    'É': '\\311',
    'Í': '\\315',
    'Ó': '\\323',
    'Ú': '\\332',
    'Ñ': '\\321',
    '¿': '\\277',
    '¡': '\\241',
    '•': '\\225',
  };

  let out = '';
  for (const ch of text) {
    if (ch === '(' || ch === ')' || ch === '\\') {
      out += `\\${ch}`;
    } else if (winAnsiMap[ch]) {
      out += winAnsiMap[ch];
    } else {
      out += ch;
    }
  }
  return out;
}

export function buildSamplePdfBytes(): ArrayBuffer {
  const page1Stream = [
    'BT',
    '/F2 22 Tf',
    '54 748 Td',
    `(${escapePdfString('Informe Técnico: Arquitectura sin Dependencias')}) Tj`,
    '/F1 11 Tf',
    '0 -28 Td',
    `(${escapePdfString('Este documento de ejemplo demuestra la extracción local de texto,')}) Tj`,
    '0 -16 Td',
    `(${escapePdfString('encabezados jerárquicos, estilos tipográficos y listas en Markdown.')}) Tj`,
    '/F2 15 Tf',
    '0 -32 Td',
    `(${escapePdfString('1. Ventajas del procesamiento en navegador')}) Tj`,
    '/F1 11 Tf',
    '0 -22 Td',
    `(${escapePdfString('• Cero instalación requerida en equipos Windows recién configurados.')}) Tj`,
    '0 -17 Td',
    `(${escapePdfString('• Privacidad total: el archivo PDF nunca abandona tu equipo.')}) Tj`,
    '0 -17 Td',
    `(${escapePdfString('• Compatibilidad inmediata con Edge, Chrome y Firefox modernos.')}) Tj`,
    '/F2 13 Tf',
    '0 -30 Td',
    `(${escapePdfString('Notas de formato')}) Tj`,
    '/F1 11 Tf',
    '0 -20 Td',
    `(${escapePdfString('Puedes combinar texto normal con ')}) Tj`,
    '/F2 11 Tf',
    `(${escapePdfString('palabras en negrita')}) Tj`,
    '/F1 11 Tf',
    `(${escapePdfString(' y ')}) Tj`,
    '/F3 11 Tf',
    `(${escapePdfString('énfasis en cursiva')}) Tj`,
    '/F1 11 Tf',
    `(${escapePdfString(' en el mismo párrafo.')}) Tj`,
    'ET',
  ].join('\n');

  const page2Stream = [
    'BT',
    '/F2 16 Tf',
    '54 748 Td',
    `(${escapePdfString('2. Pasos recomendados de exportación')}) Tj`,
    '/F1 11 Tf',
    '0 -24 Td',
    `(${escapePdfString('1. Arrastra o selecciona cualquier archivo PDF desde tu carpeta local.')}) Tj`,
    '0 -18 Td',
    `(${escapePdfString('2. Ajusta la detección de encabezados o saltos de página si lo deseas.')}) Tj`,
    '0 -18 Td',
    `(${escapePdfString('3. Copia el resultado al portapapeles o descarga el archivo .md final.')}) Tj`,
    '0 -30 Td',
    '/F3 11 Tf',
    `(${escapePdfString('Documento generado en memoria para pruebas locales con FolioMD.')}) Tj`,
    'ET',
  ].join('\n');

  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R /F2 6 0 R /F3 7 0 R >> >> /Contents 8 0 R >>\nendobj\n',
    '4 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R /F2 6 0 R /F3 7 0 R >> >> /Contents 9 0 R >>\nendobj\n',
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n',
    '6 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n',
    '7 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Oblique /Encoding /WinAnsiEncoding >>\nendobj\n',
    `8 0 obj\n<< /Length ${page1Stream.length} >>\nstream\n${page1Stream}\nendstream\nendobj\n`,
    `9 0 obj\n<< /Length ${page2Stream.length} >>\nstream\n${page2Stream}\nendstream\nendobj\n`,
    '10 0 obj\n<< /Title (Informe Tecnico de Ejemplo) /Author (FolioMD) >>\nendobj\n',
  ];

  const header = '%PDF-1.4\n';
  const offsets: number[] = [];
  let body = header;

  for (const obj of objects) {
    offsets.push(body.length);
    body += obj;
  }

  const xrefOffset = body.length;
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) {
    xref += `${String(offset).padStart(10, '0')} 00000 n \n`;
  }

  const trailer = `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info 10 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  const fullPdf = body + xref + trailer;

  const bytes = new Uint8Array(fullPdf.length);
  for (let i = 0; i < fullPdf.length; i++) {
    bytes[i] = fullPdf.charCodeAt(i) & 0xff;
  }
  return bytes.buffer;
}
