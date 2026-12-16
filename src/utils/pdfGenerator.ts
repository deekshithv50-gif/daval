// Client-side multi-page PDF generator with strict byte-accurate xref table

export type PdfBlock =
  | { type: 'section'; title: string }
  | { type: 'kv'; label: string; value: string }
  | { type: 'paragraph'; text: string; bold?: boolean }
  | { type: 'bullet'; text: string }
  | { type: 'box'; title: string; lines: string[] }
  | { type: 'spacer'; height?: number };

export interface StructuredPdfSpec {
  title: string;
  subtitle: string;
  footerLeft?: string;
  blocks: PdfBlock[];
}

const PAGE_WIDTH = 612;
const PAGE_HEIGHT = 792;
const MARGIN_X = 46;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_X * 2;
const BOTTOM_LIMIT = 56;

// Sanitize text to clean printable WinAnsi/ASCII characters for Helvetica Type1 PDF strings
function toAsciiSafe(input: string): string {
  return String(input || '')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2022/g, '*')
    .replace(/\u20B9/g, 'Rs. ')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapePdfString(text: string): string {
  return toAsciiSafe(text)
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function wrapText(text: string, maxChars: number): string[] {
  const clean = toAsciiSafe(text);
  if (!clean) return [''];
  const words = clean.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    if (!current) {
      if (word.length > maxChars) {
        for (let i = 0; i < word.length; i += maxChars) {
          lines.push(word.slice(i, i + maxChars));
        }
      } else {
        current = word;
      }
    } else if (current.length + 1 + word.length <= maxChars) {
      current += ` ${word}`;
    } else {
      lines.push(current);
      if (word.length > maxChars) {
        for (let i = 0; i < word.length; i += maxChars) {
          const chunk = word.slice(i, i + maxChars);
          if (chunk.length === maxChars) {
            lines.push(chunk);
          } else {
            current = chunk;
          }
        }
      } else {
        current = word;
      }
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [''];
}

export function buildStructuredPdfBlob(spec: StructuredPdfSpec): Blob {
  const pagesOps: string[][] = [];
  let currentOps: string[] = [];
  let cursorY = PAGE_HEIGHT;

  const startFirstPage = () => {
    currentOps = [];
    // Emerald top banner (y from 714 to 792)
    currentOps.push('0.024 0.306 0.231 rg');
    currentOps.push(`0 ${PAGE_HEIGHT - 78} ${PAGE_WIDTH} 78 re f`);
    // Subtle gold accent strip under banner
    currentOps.push('0.851 0.467 0.024 rg');
    currentOps.push(`0 ${PAGE_HEIGHT - 82} ${PAGE_WIDTH} 4 re f`);
    // White bold title
    currentOps.push('1 1 1 rg');
    currentOps.push(`BT /F2 15 Tf ${MARGIN_X} ${PAGE_HEIGHT - 34} Td (${escapePdfString(spec.title)}) Tj ET`);
    // Light emerald subtitle
    currentOps.push('0.820 0.980 0.898 rg');
    currentOps.push(`BT /F1 9.5 Tf ${MARGIN_X} ${PAGE_HEIGHT - 54} Td (${escapePdfString(spec.subtitle)}) Tj ET`);
    cursorY = PAGE_HEIGHT - 104;
  };

  const startContinuationPage = () => {
    pagesOps.push(currentOps);
    currentOps = [];
    // Slim continuation top bar
    currentOps.push('0.024 0.306 0.231 rg');
    currentOps.push(`0 ${PAGE_HEIGHT - 38} ${PAGE_WIDTH} 38 re f`);
    currentOps.push('1 1 1 rg');
    currentOps.push(`BT /F2 10 Tf ${MARGIN_X} ${PAGE_HEIGHT - 24} Td (${escapePdfString(spec.title)} (Continued)) Tj ET`);
    cursorY = PAGE_HEIGHT - 62;
  };

  const ensureSpace = (needed: number) => {
    if (cursorY - needed < BOTTOM_LIMIT) {
      startContinuationPage();
    }
  };

  startFirstPage();

  for (const block of spec.blocks) {
    if (block.type === 'spacer') {
      cursorY -= block.height ?? 10;
      continue;
    }

    if (block.type === 'section') {
      ensureSpace(34);
      cursorY -= 8;
      currentOps.push('0.024 0.373 0.275 rg');
      currentOps.push(`BT /F2 11.5 Tf ${MARGIN_X} ${cursorY} Td (${escapePdfString(block.title)}) Tj ET`);
      cursorY -= 6;
      currentOps.push('0.78 0.84 0.82 RG 0.8 w');
      currentOps.push(`${MARGIN_X} ${cursorY} m ${PAGE_WIDTH - MARGIN_X} ${cursorY} l S`);
      cursorY -= 14;
      continue;
    }

    if (block.type === 'kv') {
      const valueLines = wrapText(block.value || '-', 62);
      const needed = valueLines.length * 14 + 4;
      ensureSpace(needed);
      currentOps.push('0.278 0.333 0.412 rg');
      currentOps.push(`BT /F2 9.5 Tf ${MARGIN_X} ${cursorY} Td (${escapePdfString(block.label + ':')}) Tj ET`);
      currentOps.push('0.059 0.090 0.165 rg');
      valueLines.forEach((line, idx) => {
        const y = cursorY - idx * 14;
        currentOps.push(`BT /F1 9.5 Tf ${MARGIN_X + 145} ${y} Td (${escapePdfString(line)}) Tj ET`);
      });
      cursorY -= valueLines.length * 14 + 3;
      continue;
    }

    if (block.type === 'paragraph') {
      const wrapped = wrapText(block.text, 88);
      for (const line of wrapped) {
        ensureSpace(15);
        currentOps.push('0.118 0.161 0.231 rg');
        const font = block.bold ? '/F2' : '/F1';
        currentOps.push(`BT ${font} 9.5 Tf ${MARGIN_X} ${cursorY} Td (${escapePdfString(line)}) Tj ET`);
        cursorY -= 14;
      }
      cursorY -= 4;
      continue;
    }

    if (block.type === 'bullet') {
      const wrapped = wrapText(block.text, 84);
      wrapped.forEach((line, idx) => {
        ensureSpace(15);
        currentOps.push('0.024 0.373 0.275 rg');
        if (idx === 0) {
          currentOps.push(`BT /F2 9.5 Tf ${MARGIN_X + 4} ${cursorY} Td (*) Tj ET`);
        }
        currentOps.push('0.118 0.161 0.231 rg');
        currentOps.push(`BT /F1 9.5 Tf ${MARGIN_X + 16} ${cursorY} Td (${escapePdfString(line)}) Tj ET`);
        cursorY -= 14;
      });
      cursorY -= 2;
      continue;
    }

    if (block.type === 'box') {
      const wrappedLines = block.lines.flatMap((line) => wrapText(line, 82));
      const boxHeight = 28 + wrappedLines.length * 14;
      ensureSpace(boxHeight + 8);
      const boxTop = cursorY + 8;
      const boxBottom = boxTop - boxHeight;

      // Light slate filled box with emerald left accent border
      currentOps.push('0.961 0.973 0.980 rg');
      currentOps.push(`${MARGIN_X} ${boxBottom} ${CONTENT_WIDTH} ${boxHeight} re f`);
      currentOps.push('0.820 0.855 0.890 RG 0.6 w');
      currentOps.push(`${MARGIN_X} ${boxBottom} ${CONTENT_WIDTH} ${boxHeight} re S`);
      currentOps.push('0.024 0.373 0.275 rg');
      currentOps.push(`${MARGIN_X} ${boxBottom} 3.5 ${boxHeight} re f`);

      let textY = boxTop - 16;
      currentOps.push('0.059 0.090 0.165 rg');
      currentOps.push(`BT /F2 10 Tf ${MARGIN_X + 12} ${textY} Td (${escapePdfString(block.title)}) Tj ET`);
      textY -= 16;

      currentOps.push('0.200 0.255 0.333 rg');
      for (const line of wrappedLines) {
        currentOps.push(`BT /F1 9 Tf ${MARGIN_X + 12} ${textY} Td (${escapePdfString(line)}) Tj ET`);
        textY -= 14;
      }

      cursorY = boxBottom - 12;
    }
  }

  pagesOps.push(currentOps);

  // Stamp footer with page numbers on every page
  const totalPages = pagesOps.length;
  const footerLeft = spec.footerLeft || 'Karnataka Gram Panchayat Janahita Portal | Official Document';
  pagesOps.forEach((ops, pageIdx) => {
    ops.push('0.820 0.855 0.890 RG 0.5 w');
    ops.push(`${MARGIN_X} 40 m ${PAGE_WIDTH - MARGIN_X} 40 l S`);
    ops.push('0.392 0.455 0.545 rg');
    ops.push(`BT /F1 8 Tf ${MARGIN_X} 26 Td (${escapePdfString(footerLeft)}) Tj ET`);
    ops.push(`BT /F2 8 Tf ${PAGE_WIDTH - MARGIN_X - 58} 26 Td (Page ${pageIdx + 1} of ${totalPages}) Tj ET`);
  });

  // Assemble PDF objects with exact UTF-8 byte offsets
  const encoder = new TextEncoder();
  const objects: string[] = [];

  // Object 1: Catalog
  objects.push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  // Reserve Object 2 for Pages (fill after creating Page objects)
  const fontRegularObjNum = 3 + totalPages * 2;
  const fontBoldObjNum = fontRegularObjNum + 1;

  const pageObjNums: number[] = [];
  const pageAndContentObjs: string[] = [];

  for (let i = 0; i < totalPages; i++) {
    const pageObjNum = 3 + i * 2;
    const contentObjNum = pageObjNum + 1;
    pageObjNums.push(pageObjNum);

    const streamStr = pagesOps[i].join('\n') + '\n';
    const streamByteLen = encoder.encode(streamStr).byteLength;

    pageAndContentObjs.push(
      `${pageObjNum} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] /Contents ${contentObjNum} 0 R /Resources << /Font << /F1 ${fontRegularObjNum} 0 R /F2 ${fontBoldObjNum} 0 R >> >> >>\nendobj\n`
    );
    pageAndContentObjs.push(
      `${contentObjNum} 0 obj\n<< /Length ${streamByteLen} >>\nstream\n${streamStr}endstream\nendobj\n`
    );
  }

  objects.push(
    `2 0 obj\n<< /Type /Pages /Kids [${pageObjNums.map((n) => `${n} 0 R`).join(' ')}] /Count ${totalPages} >>\nendobj\n`
  );
  objects.push(...pageAndContentObjs);
  objects.push(
    `${fontRegularObjNum} 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n`
  );
  objects.push(
    `${fontBoldObjNum} 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n`
  );

  const chunks: Uint8Array[] = [];
  let byteOffset = 0;
  const headerBytes = encoder.encode('%PDF-1.4\n');
  chunks.push(headerBytes);
  byteOffset += headerBytes.byteLength;

  const offsets: number[] = [0];
  for (const objStr of objects) {
    offsets.push(byteOffset);
    const bytes = encoder.encode(objStr);
    chunks.push(bytes);
    byteOffset += bytes.byteLength;
  }

  const xrefOffset = byteOffset;
  let xrefStr = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    xrefStr += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  xrefStr += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  chunks.push(encoder.encode(xrefStr));
  return new Blob(chunks, { type: 'application/pdf' });
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
}

export function buildAttachmentDocumentPdfBlob(params: {
  docName: string;
  complaintId: string;
  complaintTitle: string;
  category: string;
  uploadedAt?: string;
}): Blob {
  const { docName, complaintId, complaintTitle, category, uploadedAt } = params;
  const isRtcPahani = docName.toLowerCase().includes('rtc') || docName.toLowerCase().includes('pahani');
  const isStreetlight = docName.toLowerCase().includes('street') || docName.toLowerCase().includes('sensor');

  const detailLines = isRtcPahani
    ? [
        'Bhoomi RTC / Pahani & PACS Crop Loan Receipt Verification',
        'Survey Jurisdiction: Muddenahalli Village, Survey No. 42/1, Chikkaballapura Rural',
        'Crop Type Recorded: Kharif Ragi & Sericulture Mulberry Cultivation (Zero-Interest Crop Loan Batch)',
        'Status: Endorsed by PDO & Forwarded to Primary Agricultural Credit Society (PACS) Secretary',
        'Verification Check: Land Holding Record (Pahani) matched with Aadhaar-seeded Bank Ledger.',
      ]
    : isStreetlight
    ? [
        'Rural Streetlight & Solar LED Luminaire Field Survey Report',
        'Survey Stretch: Sultanpet Bus Stop to Government High School Cross Road (Ward 2)',
        'Total Poles Audited: 6 Solar LED Poles (Battery controller & dusk-to-dawn sensor faults noted)',
        'Action Directive: BESCOM Section Officer & Gram Panchayat Electrician assigned for replacement.',
      ]
    : [
        'Official Gram Panchayat Citizen Grievance Supporting Evidence Document',
        `Category Classification: ${category}`,
        'Authenticity Status: Logged in Janahita Public Transparency Ledger with citizen privacy masking.',
      ];

  return buildStructuredPdfBlob({
    title: 'KARNATAKA GRAM PANCHAYAT - OFFICIAL RECORD',
    subtitle: 'RDPR Department | Janahita Digital Grievance & Document Verification Ledger',
    footerLeft: `Document: ${docName} | Ref: ${complaintId}`,
    blocks: [
      { type: 'section', title: '1. Document & Grievance Identification' },
      { type: 'kv', label: 'Document Name', value: docName },
      { type: 'kv', label: 'Grievance ID', value: complaintId },
      { type: 'kv', label: 'Category', value: category },
      { type: 'kv', label: 'Subject', value: complaintTitle },
      { type: 'kv', label: 'Filed / Logged At', value: uploadedAt || new Date().toLocaleString('en-IN') },
      { type: 'kv', label: 'Generated Copy Time', value: new Date().toLocaleString('en-IN') },
      { type: 'spacer', height: 8 },
      { type: 'section', title: '2. Official Verification & Particulars' },
      {
        type: 'box',
        title: 'Gram Panchayat Desk Summary',
        lines: detailLines,
      },
      { type: 'section', title: '3. Public Audit & Whistleblower Compliance' },
      {
        type: 'bullet',
        text: 'Citizen mobile numbers and personal names are strictly masked in public feeds under Karnataka Panchayat Transparency Guidelines.',
      },
      {
        type: 'bullet',
        text: 'All downloads, inspections, and official directives against this document are logged for Gram Sabha review.',
      },
      {
        type: 'bullet',
        text: 'For assistance or physical verification, contact the Panchayat Development Officer (PDO) during official working hours (Mon-Fri 10 AM - 5 PM, Sat 10 AM - 1 PM).',
      },
    ],
  });
}
