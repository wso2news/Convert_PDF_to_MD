# Convert_PDF_to_MD (FolioMD)

Convert PDF files to Markdown (`.md`) directly in your browser.

**Creator:** Eduardo Sanchez AI App

A client-side web application that reads PDF files directly in the browser and converts them into clean, structured Markdown (`.md`) with automatic heading detection, bold/italic preservation, list normalization, paragraph merging, and live preview. All processing runs locally in memory without uploading files to external servers.

## Features

- **100% Client-Side Parsing:** Powered by `pdfjs-dist` running in browser memory.
- **Smart Formatting Rules:** Detects headings by font size, preserves bold/italic runs, normalizes bullet and numbered lists, joins wrapped lines into paragraphs, and optionally adds page separators (`---`) or YAML frontmatter.
- **Dual-Pane Workspace:** Edit generated Markdown alongside a live rendered preview, copy to clipboard, or download as `.md`.
- **Zero-Install Windows Portable Version:** Includes `public/FolioMD-Windows.html`, a self-contained single-file HTML version that runs offline by double-clicking in Microsoft Edge or Chrome on Windows.

## Prerequisites

- [Node.js](https://nodejs.org/) (v18 or later recommended)
- npm (included with Node.js)

## Getting Started

1. **Clone the repository**

   ```bash
   git clone https://github.com/wso2news/Convert_PDF_to_MD.git
   cd Convert_PDF_to_MD
   ```

2. **Install dependencies**

   ```bash
   npm install
   ```

3. **Run the development server**

   ```bash
   npm run dev
   ```

   Open your browser at `http://localhost:3000`.

## Build & Production Preview

1. **Type-check the codebase**

   ```bash
   npm run lint
   ```

2. **Build for production**

   ```bash
   npm run build
   ```

   This generates the optimized static bundle inside the `dist/` directory.

3. **Preview the production build locally**

   ```bash
   npm run preview
   ```

## Zero-Install Usage on Windows

If you want to run the converter on a Windows laptop with no Node.js or developer tools installed, open `public/FolioMD-Windows.html` directly in Microsoft Edge or Chrome.

## License & Disclaimer

This project is licensed under the **MIT License** — see the [LICENSE](LICENSE) file for details.

**Disclaimer:** This software is provided "as is", without warranty of any kind, express or implied. The creator (**Eduardo Sanchez AI App**) assumes no responsibility or liability for any errors, data loss, formatting inaccuracies, or damages arising from the use of this software. Use it at your own risk.