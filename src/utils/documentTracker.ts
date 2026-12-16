import { TrackedDocumentRecord, DocumentLikeEvent, DocumentUsageLog, UserSession, Complaint } from '../types';
import { INITIAL_COMPLAINTS } from '../data/panchayatData';
import waterPipeLeakImg from '../assets/images/water_pipe_leak_1797269909822.jpg';
import brokenStreetlightImg from '../assets/images/broken_streetlight_1797269910451.jpg';
import dryFarmFieldImg from '../assets/images/dry_farm_field_1797269910422.jpg';
import mobilityAidRampImg from '../assets/images/mobility_aid_ramp_1797269911559.jpg';

const STORAGE_KEY = 'gp_tracked_documents_records';

// Sample image asset registry bundled by Vite so previews & downloads contain valid binary image files
const SAMPLE_IMAGE_BY_ID: Record<string, string> = {
  'doc-01': waterPipeLeakImg,
  'doc-03': brokenStreetlightImg,
  'doc-04': dryFarmFieldImg,
  'doc-05': mobilityAidRampImg,
};

const SAMPLE_IMAGE_BY_NAME: Record<string, string> = {
  'water_pipe_leak_photo.jpg': waterPipeLeakImg,
  'sultanpet_streetlight_dusk.jpg': brokenStreetlightImg,
  'muddenahalli_crop_field.jpg': dryFarmFieldImg,
  'karahalli_ramp_entrance.jpg': mobilityAidRampImg,
};

export function resolveDocumentMediaUrl(
  docId?: string,
  docName?: string,
  existingDataUrl?: string
): string | undefined {
  if (existingDataUrl && existingDataUrl.trim().length > 0) {
    return existingDataUrl;
  }
  if (docId && SAMPLE_IMAGE_BY_ID[docId]) {
    return SAMPLE_IMAGE_BY_ID[docId];
  }
  if (docName && SAMPLE_IMAGE_BY_NAME[docName]) {
    return SAMPLE_IMAGE_BY_NAME[docName];
  }
  return undefined;
}

// Backfill seeded image dataUrls & missing attachments on complaints loaded from localStorage
export function hydrateComplaintsDocuments(complaints: Complaint[]): Complaint[] {
  const seedDocsMap = new Map(INITIAL_COMPLAINTS.map((c) => [c.id, c.documents || []]));

  return complaints.map((complaint) => {
    const existingDocs = complaint.documents || [];
    const seedDocs = seedDocsMap.get(complaint.id) || [];

    // Add any missing seed documents for built-in complaints without duplicating existing ones
    const mergedDocs = [...existingDocs];
    seedDocs.forEach((seedDoc) => {
      if (!mergedDocs.some((d) => d.id === seedDoc.id)) {
        mergedDocs.push({ ...seedDoc });
      }
    });

    const hydratedDocs = mergedDocs.map((doc) => {
      const resolvedUrl = resolveDocumentMediaUrl(doc.id, doc.name, doc.dataUrl);
      return resolvedUrl && resolvedUrl !== doc.dataUrl
        ? { ...doc, dataUrl: resolvedUrl }
        : doc;
    });

    return {
      ...complaint,
      documents: hydratedDocs,
    };
  });
}

// Build a genuine valid single-page PDF blob so downloaded .pdf records open cleanly in PDF viewers
function createValidPdfBlob(lines: string[]): Blob {
  const escapePdfText = (txt: string) =>
    txt.replace(/[^\x20-\x7E]/g, ' ').replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');

  const textOps = lines
    .slice(0, 18)
    .map((line, i) => `BT /F1 ${i === 0 ? 14 : 10} Tf 50 ${740 - i * 24} Td (${escapePdfText(line)}) Tj ET`)
    .join('\n');

  const streamContent = `${textOps}\n`;
  const objs = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${streamContent.length} >>\nstream\n${streamContent}endstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objs) {
    offsets.push(pdf.length);
    pdf += obj;
  }
  const xrefStart = pdf.length;
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objs.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;

  return new Blob([pdf], { type: 'application/pdf' });
}

// Canvas fallback ONLY if an image file has no URL, guaranteeing a valid openable JPEG rather than broken text bytes
async function createFallbackImageBlob(docName: string, complaintId: string, title: string): Promise<Blob> {
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = 960;
    canvas.height = 640;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#064e3b';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(36, 36, canvas.width - 72, canvas.height - 72);
      ctx.fillStyle = '#047857';
      ctx.fillRect(36, 36, canvas.width - 72, 92);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 26px sans-serif';
      ctx.fillText('Karnataka Gram Panchayat Evidence Record', 64, 92);
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 22px sans-serif';
      ctx.fillText(`Document: ${docName}`, 64, 200);
      ctx.font = '18px monospace';
      ctx.fillText(`Grievance ID: ${complaintId}`, 64, 250);
      ctx.font = '18px sans-serif';
      ctx.fillText(title.slice(0, 72), 64, 305);
      ctx.fillStyle = '#475569';
      ctx.font = '15px sans-serif';
      ctx.fillText(`Generated: ${new Date().toLocaleString()}`, 64, 380);

      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92));
      if (blob) return blob;
    }
  }
  return createValidPdfBlob([
    'Karnataka Gram Panchayat Evidence Record',
    `Document: ${docName}`,
    `Complaint: ${complaintId}`,
    title,
  ]);
}

export interface DownloadDocumentParams {
  docId?: string;
  docName: string;
  fileType?: string;
  dataUrl?: string;
  complaintId: string;
  complaintTitle: string;
  category: string;
}

export async function downloadTrackedDocument(params: DownloadDocumentParams): Promise<void> {
  const { docId, docName, fileType, dataUrl, complaintId, complaintTitle, category } = params;
  const resolvedUrl = resolveDocumentMediaUrl(docId, docName, dataUrl);

  let downloadBlob: Blob | null = null;

  if (resolvedUrl) {
    try {
      const response = await fetch(resolvedUrl);
      if (response.ok) {
        downloadBlob = await response.blob();
      }
    } catch (err) {
      console.warn('Could not fetch media URL directly, falling back:', err);
    }
  }

  const lowerName = docName.toLowerCase();
  const isImage = fileType?.startsWith('image/') || /\.(jpg|jpeg|png|webp|gif)$/i.test(lowerName);
  const isPdf = fileType === 'application/pdf' || lowerName.endsWith('.pdf');

  if (!downloadBlob) {
    if (isImage) {
      downloadBlob = await createFallbackImageBlob(docName, complaintId, complaintTitle);
    } else if (isPdf) {
      downloadBlob = createValidPdfBlob([
        'Karnataka Gram Panchayat - Official Grievance Record',
        `Document Name: ${docName}`,
        `Complaint Reference: ${complaintId}`,
        `Category: ${category}`,
        `Subject: ${complaintTitle}`,
        `Generated At: ${new Date().toISOString()}`,
      ]);
    } else {
      downloadBlob = new Blob(
        [
          `Official Karnataka Gram Panchayat Grievance Document\nDocument: ${docName}\nComplaint: ${complaintId}\nTitle: ${complaintTitle}\nCategory: ${category}\nTimestamp: ${new Date().toISOString()}`,
        ],
        { type: 'text/plain;charset=utf-8' }
      );
    }
  }

  const objectUrl = URL.createObjectURL(downloadBlob);
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = docName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}

// Initial seed records for realistic demonstration
const INITIAL_TRACKED_DOCUMENTS: TrackedDocumentRecord[] = [
  {
    documentId: 'doc-01',
    documentName: 'water_pipe_leak_photo.jpg',
    complaintId: 'GP-KA-2026-WTR-041',
    complaintTitle: 'Drinking water pipeline burst near Maramma Temple, dirty water mixing',
    category: 'water_requirements',
    fileSize: 245000,
    fileType: 'image/jpeg',
    dataUrl: waterPipeLeakImg,
    uploadedAt: '2026-09-14 11:20 AM',
    likesCount: 5,
    likedBy: [
      {
        userId: 'citizen_nandi_01',
        userName: 'Citizen (Maramma Street)',
        userPhoneMasked: '98450***45',
        role: 'citizen',
        likedAt: '2026-09-14 11:45 AM',
      },
      {
        userId: 'citizen_sultanpet_99',
        userName: 'Citizen (Sultanpet)',
        userPhoneMasked: '98801***65',
        role: 'citizen',
        likedAt: '2026-09-14 01:10 PM',
      },
      {
        userId: 'pdo_nandi_officer',
        userName: 'PDO R. Manjunath',
        userPhoneMasked: '94481***50',
        role: 'official_pdo',
        likedAt: '2026-09-15 02:30 PM',
      },
      {
        userId: 'guest_ward1_elder',
        userName: 'Ward 1 Resident',
        role: 'public_visitor',
        likedAt: '2026-09-15 04:15 PM',
      },
      {
        userId: 'guest_kisan_rep',
        userName: 'Village Water Committee Member',
        role: 'public_visitor',
        likedAt: '2026-09-15 05:00 PM',
      },
    ],
    usageCount: 18,
    usageHistory: [
      {
        id: 'use-101',
        userId: 'pdo_nandi_officer',
        userName: 'PDO R. Manjunath',
        role: 'official_pdo',
        action: 'viewed',
        timestamp: '2026-09-15 02:28 PM',
      },
      {
        id: 'use-102',
        userId: 'water_board_lineman',
        userName: 'Lineman Ramesh (RWSS)',
        role: 'official_pdo',
        action: 'downloaded',
        timestamp: '2026-09-15 02:45 PM',
      },
      {
        id: 'use-103',
        userId: 'citizen_nandi_01',
        userName: 'Citizen Submitter',
        role: 'citizen',
        action: 'printed',
        timestamp: '2026-09-14 12:00 PM',
      },
      {
        id: 'use-104',
        userId: 'guest_visitor_42',
        userName: 'Public Citizen Visitor',
        role: 'public_visitor',
        action: 'viewed',
        timestamp: '2026-09-15 04:10 PM',
      },
    ],
  },
  {
    documentId: 'doc-03',
    documentName: 'sultanpet_streetlight_dusk.jpg',
    complaintId: 'GP-KA-2026-ELC-082',
    complaintTitle: 'Street lights not functioning on Sultanpet approach road for past 2 weeks',
    category: 'electricity_problems',
    fileSize: 198000,
    fileType: 'image/jpeg',
    dataUrl: brokenStreetlightImg,
    uploadedAt: '2026-09-15 09:35 AM',
    likesCount: 4,
    likedBy: [
      {
        userId: 'citizen_sultanpet_99',
        userName: 'Citizen (High School Road)',
        userPhoneMasked: '98801***65',
        role: 'citizen',
        likedAt: '2026-09-15 09:50 AM',
      },
      {
        userId: 'pdo_nandi_officer',
        userName: 'PDO R. Manjunath',
        userPhoneMasked: '94481***50',
        role: 'official_pdo',
        likedAt: '2026-09-15 10:15 AM',
      },
    ],
    usageCount: 9,
    usageHistory: [
      {
        id: 'use-301',
        userId: 'bescom_engineer',
        userName: 'BESCOM Section Officer',
        role: 'official_pdo',
        action: 'viewed',
        timestamp: '2026-09-15 11:05 AM',
      },
    ],
  },
  {
    documentId: 'doc-04',
    documentName: 'muddenahalli_crop_field.jpg',
    complaintId: 'GP-KA-2026-FARM-119',
    complaintTitle: 'Delay in drought compensation and cooperative crop loan disbursement',
    category: 'farmers_loan_delay',
    fileSize: 312000,
    fileType: 'image/jpeg',
    dataUrl: dryFarmFieldImg,
    uploadedAt: '2026-09-13 04:12 PM',
    likesCount: 3,
    likedBy: [
      {
        userId: 'farmer_muddenahalli',
        userName: 'Farmer (Muddenahalli)',
        userPhoneMasked: '94488***41',
        role: 'citizen',
        likedAt: '2026-09-13 04:30 PM',
      },
    ],
    usageCount: 7,
    usageHistory: [],
  },
  {
    documentId: 'doc-05',
    documentName: 'karahalli_ramp_entrance.jpg',
    complaintId: 'GP-KA-2026-DIS-023',
    complaintTitle: 'Application for disability monthly stipend and motorized tricycle aid',
    category: 'scholarship_handicapped',
    fileSize: 274000,
    fileType: 'image/jpeg',
    dataUrl: mobilityAidRampImg,
    uploadedAt: '2026-09-15 01:05 PM',
    likesCount: 2,
    likedBy: [
      {
        userId: 'citizen_karahalli_5',
        userName: 'Citizen (Karahalli Cross)',
        userPhoneMasked: '97400***12',
        role: 'citizen',
        likedAt: '2026-09-15 01:20 PM',
      },
    ],
    usageCount: 5,
    usageHistory: [],
  },
  {
    documentId: 'doc-02',
    documentName: 'rtc_pahani_application_receipt.pdf',
    complaintId: 'GP-KA-2026-FARM-119',
    complaintTitle: 'Delay in drought compensation and cooperative crop loan disbursement',
    category: 'farmers_loan_delay',
    fileSize: 420000,
    fileType: 'application/pdf',
    uploadedAt: '2026-09-13 04:10 PM',
    likesCount: 3,
    likedBy: [
      {
        userId: 'farmer_muddenahalli',
        userName: 'Farmer (Muddenahalli)',
        userPhoneMasked: '94488***41',
        role: 'citizen',
        likedAt: '2026-09-13 04:30 PM',
      },
      {
        userId: 'pdo_nandi_officer',
        userName: 'PDO R. Manjunath',
        userPhoneMasked: '94481***50',
        role: 'official_pdo',
        likedAt: '2026-09-14 10:15 AM',
      },
    ],
    usageCount: 12,
    usageHistory: [
      {
        id: 'use-201',
        userId: 'pdo_nandi_officer',
        userName: 'PDO R. Manjunath',
        role: 'official_pdo',
        action: 'downloaded',
        timestamp: '2026-09-14 11:05 AM',
      },
    ],
  },
];

// In-memory cache synced with localStorage
let cachedRecords: TrackedDocumentRecord[] | null = null;
const listeners = new Set<() => void>();

function notifyListeners() {
  listeners.forEach((listener) => {
    try {
      listener();
    } catch (e) {
      console.error('Error in document tracker listener', e);
    }
  });
}

function hydrateTrackedList(records: TrackedDocumentRecord[]): { list: TrackedDocumentRecord[]; changed: boolean } {
  let changed = false;
  const updated = records.map((rec) => {
    const resolved = resolveDocumentMediaUrl(rec.documentId, rec.documentName, rec.dataUrl);
    if (resolved && resolved !== rec.dataUrl) {
      changed = true;
      return { ...rec, dataUrl: resolved };
    }
    return rec;
  });

  // Ensure built-in image seed records exist
  INITIAL_TRACKED_DOCUMENTS.forEach((seed) => {
    if (!updated.some((r) => r.documentId === seed.documentId)) {
      updated.push(seed);
      changed = true;
    }
  });

  return { list: updated, changed };
}

export function getTrackedDocuments(): TrackedDocumentRecord[] {
  if (cachedRecords) return cachedRecords;
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed: TrackedDocumentRecord[] = JSON.parse(saved);
      const { list, changed } = hydrateTrackedList(parsed);
      cachedRecords = list;
      if (changed) {
        saveTrackedDocuments(cachedRecords);
      }
      return cachedRecords;
    }
  } catch (e) {
    console.error('Failed to load tracked documents', e);
  }
  cachedRecords = [...INITIAL_TRACKED_DOCUMENTS];
  saveTrackedDocuments(cachedRecords);
  return cachedRecords;
}

function saveTrackedDocuments(records: TrackedDocumentRecord[]) {
  cachedRecords = records;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  } catch (e) {
    console.error('Failed to save tracked documents', e);
  }
  notifyListeners();
}

export function subscribeToDocumentUpdates(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function getEffectiveUserIdentifier(user: UserSession | null): {
  userId: string;
  userName: string;
  role: 'citizen' | 'official_pdo' | 'public_visitor';
  userPhoneMasked?: string;
} {
  if (user) {
    const maskedPhone = user.phoneNumber
      ? `${user.phoneNumber.slice(0, 5)}***${user.phoneNumber.slice(-2)}`
      : undefined;
    return {
      userId: user.userId || `user_${user.phoneNumber}`,
      userName: user.displayName || (user.role === 'official_pdo' ? 'PDO Officer' : `Citizen (${user.userId})`),
      role: user.role === 'official_pdo' ? 'official_pdo' : 'citizen',
      userPhoneMasked: maskedPhone,
    };
  }

  // Anonymous public visitor
  let guestId = localStorage.getItem('gp_guest_visitor_id');
  if (!guestId) {
    guestId = `visitor_${Math.floor(1000 + Math.random() * 9000)}`;
    localStorage.setItem('gp_guest_visitor_id', guestId);
  }
  return {
    userId: guestId,
    userName: `Public Citizen (${guestId})`,
    role: 'public_visitor',
  };
}

export function isDocumentLiked(docId: string, user: UserSession | null): boolean {
  const records = getTrackedDocuments();
  const record = records.find((r) => r.documentId === docId);
  if (!record) return false;
  const { userId } = getEffectiveUserIdentifier(user);
  return record.likedBy.some((u) => u.userId === userId);
}

export function toggleLikeDocument(
  docId: string,
  user: UserSession | null,
  fallbackMeta?: Partial<TrackedDocumentRecord>
): TrackedDocumentRecord {
  const records = [...getTrackedDocuments()];
  const index = records.findIndex((r) => r.documentId === docId);
  const userInfo = getEffectiveUserIdentifier(user);
  const now = new Date().toLocaleString();

  if (index === -1) {
    const newRecord: TrackedDocumentRecord = {
      documentId: docId,
      documentName: fallbackMeta?.documentName || 'attached_document.pdf',
      complaintId: fallbackMeta?.complaintId || 'GP-DOC-REF',
      complaintTitle: fallbackMeta?.complaintTitle || 'Gram Panchayat Official Record',
      category: fallbackMeta?.category || 'other_grievance',
      fileSize: fallbackMeta?.fileSize || 102400,
      fileType: fallbackMeta?.fileType || 'application/pdf',
      dataUrl: resolveDocumentMediaUrl(docId, fallbackMeta?.documentName, fallbackMeta?.dataUrl),
      uploadedAt: fallbackMeta?.uploadedAt || now,
      likesCount: 1,
      likedBy: [
        {
          userId: userInfo.userId,
          userName: userInfo.userName,
          userPhoneMasked: userInfo.userPhoneMasked,
          role: userInfo.role,
          likedAt: now,
        },
      ],
      usageCount: 1,
      usageHistory: [
        {
          id: `use-${Date.now()}`,
          userId: userInfo.userId,
          userName: userInfo.userName,
          role: userInfo.role,
          action: 'viewed',
          timestamp: now,
        },
      ],
    };
    records.push(newRecord);
    saveTrackedDocuments(records);
    return newRecord;
  }

  const existing = records[index];
  const hasLiked = existing.likedBy.some((u) => u.userId === userInfo.userId);

  let updatedLikedBy: DocumentLikeEvent[];
  let updatedLikesCount: number;

  if (hasLiked) {
    updatedLikedBy = existing.likedBy.filter((u) => u.userId !== userInfo.userId);
    updatedLikesCount = Math.max(0, existing.likesCount - 1);
  } else {
    updatedLikedBy = [
      {
        userId: userInfo.userId,
        userName: userInfo.userName,
        userPhoneMasked: userInfo.userPhoneMasked,
        role: userInfo.role,
        likedAt: now,
      },
      ...existing.likedBy,
    ];
    updatedLikesCount = existing.likesCount + 1;
  }

  const updatedRecord: TrackedDocumentRecord = {
    ...existing,
    dataUrl: resolveDocumentMediaUrl(docId, existing.documentName, existing.dataUrl),
    likesCount: updatedLikesCount,
    likedBy: updatedLikedBy,
  };

  records[index] = updatedRecord;
  saveTrackedDocuments(records);
  return updatedRecord;
}

export function recordDocumentUsage(
  docId: string,
  action: 'viewed' | 'downloaded' | 'printed' | 'shared',
  user: UserSession | null,
  fallbackMeta?: Partial<TrackedDocumentRecord>
): TrackedDocumentRecord {
  const records = [...getTrackedDocuments()];
  const index = records.findIndex((r) => r.documentId === docId);
  const userInfo = getEffectiveUserIdentifier(user);
  const now = new Date().toLocaleString();

  const newLog: DocumentUsageLog = {
    id: `log-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
    userId: userInfo.userId,
    userName: userInfo.userName,
    role: userInfo.role,
    action,
    timestamp: now,
  };

  if (index === -1) {
    const newRecord: TrackedDocumentRecord = {
      documentId: docId,
      documentName: fallbackMeta?.documentName || 'official_document.pdf',
      complaintId: fallbackMeta?.complaintId || 'GP-DOC-REF',
      complaintTitle: fallbackMeta?.complaintTitle || 'Panchayat Grievance Document',
      category: fallbackMeta?.category || 'other_grievance',
      fileSize: fallbackMeta?.fileSize || 102400,
      fileType: fallbackMeta?.fileType || 'application/pdf',
      dataUrl: resolveDocumentMediaUrl(docId, fallbackMeta?.documentName, fallbackMeta?.dataUrl),
      uploadedAt: fallbackMeta?.uploadedAt || now,
      likesCount: 0,
      likedBy: [],
      usageCount: 1,
      usageHistory: [newLog],
    };
    records.push(newRecord);
    saveTrackedDocuments(records);
    return newRecord;
  }

  const existing = records[index];
  const updatedRecord: TrackedDocumentRecord = {
    ...existing,
    dataUrl: resolveDocumentMediaUrl(docId, existing.documentName, existing.dataUrl),
    usageCount: (existing.usageCount || 0) + 1,
    usageHistory: [newLog, ...(existing.usageHistory || []).slice(0, 49)],
  };

  records[index] = updatedRecord;
  saveTrackedDocuments(records);
  return updatedRecord;
}

export function syncDocumentsWithComplaints(complaints: Complaint[]) {
  const records = [...getTrackedDocuments()];
  let changed = false;

  complaints.forEach((c) => {
    (c.documents || []).forEach((doc) => {
      const resolvedUrl = resolveDocumentMediaUrl(doc.id, doc.name, doc.dataUrl);
      const existingIdx = records.findIndex((r) => r.documentId === doc.id);
      if (existingIdx === -1) {
        records.push({
          documentId: doc.id,
          documentName: doc.name,
          complaintId: c.id,
          complaintTitle: c.title,
          category: c.category,
          fileSize: doc.size,
          fileType: doc.type,
          dataUrl: resolvedUrl,
          uploadedAt: doc.uploadedAt || c.submittedAt,
          likesCount: 0,
          likedBy: [],
          usageCount: 0,
          usageHistory: [],
        });
        changed = true;
      } else if (resolvedUrl && !records[existingIdx].dataUrl) {
        records[existingIdx] = { ...records[existingIdx], dataUrl: resolvedUrl };
        changed = true;
      }
    });
  });

  if (changed) {
    saveTrackedDocuments(records);
  }
}
