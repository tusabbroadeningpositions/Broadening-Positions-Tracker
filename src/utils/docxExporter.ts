import PizZip from "pizzip";
import Docxtemplater from "docxtemplater";
import { ARMY_VACANCY_TEMPLATE_BASE64 } from "../data/announcementTemplate";
import { APPLICATION_MEMO_TEMPLATE_BASE64 } from "../data/applicationMemoTemplate";
import { GeneralMemoData } from "../types";

export interface ApplicationMemoData {
  memoDate: string; // e.g. "14 August 2026"
  shopNcoicRankName: string; // e.g. "SFC JOHN DOE" -> MEMORANDUM FOR [SHOP NCOIC RANK AND NAME]
  positionTitle: string; // e.g. "FLIGHT LINE SUPERVISOR"
  applicantRankName: string; // e.g. "SSG JANE SMITH"
  qualifications: string[]; // Up to 3 qualification items (qual1, qual2, qual3)
  otherRoles?: string; // Roles performed at TUSAB
  interestReason: string; // Why interested in this position
  pertinentInfo?: string; // Any other pertinent info
  soldierNameCaps: string; // e.g. "JANE M. SMITH"
  soldierRankBranch: string; // e.g. "SSG, USA"
  elementLeaderNameCaps: string; // e.g. "ROBERT E. JOHNSON"
  elementLeaderRankBranch: string; // e.g. "SGM, USA"
  elementLeaderTitle?: string; // e.g. "Element Leader"
}

export const extractRankRequirement = (reqs?: string[] | string): string => {
  if (!reqs) return "N/A";
  
  const reqList = Array.isArray(reqs) ? reqs : [reqs];
  if (reqList.length === 0) return "N/A";

  const rankRegex = /\b(PVT|PV2|PFC|CPL|SPC|SGT|SSG|SFC|MSG|1SG|SGM|CSM|SMA|WO1|CW2|CW3|CW4|CW5|2LT|1LT|CPT|MAJ|LTC|COL|BG|MG|LTG|GEN)\b/gi;

  // Find the first line that actually contains a rank
  let targetText = reqList.find((r) => r && rankRegex.test(r)) || reqList[0];
  if (!targetText || targetText.trim() === "") return "N/A";

  let clean = targetText.trim();
  // Strip leading paragraph markers like "a. ", "1. ", "(a) ", "Eligibility:"
  clean = clean.replace(/^\s*(?:[a-z]\.|\d+\.|\([a-z0-9]+\)|eligibility:?)\s*/i, "").trim();

  // 1. Single Rank + "and above" or "or above" (e.g. "SSG and above", "SFC or above")
  const singlePlusMatch = clean.match(
    /\b(PVT|PV2|PFC|CPL|SPC|SGT|SSG|SFC|MSG|1SG|SGM|CSM|WO1|CW2|CW3|CW4|CW5|2LT|1LT|CPT|MAJ|LTC|COL)\s+(?:and|or)\s+above\b/i
  );
  if (singlePlusMatch && singlePlusMatch[0]) {
    return singlePlusMatch[0].trim();
  }

  // 2. Rank Range / Multi-Rank match (e.g. "SSG to SFC", "SSG - SFC", "SSG through MSG", "SSG, SFC, or MSG")
  const multiRankMatch = clean.match(
    /\b(PVT|PV2|PFC|CPL|SPC|SGT|SSG|SFC|MSG|1SG|SGM|CSM|WO1|CW2|CW3|CW4|CW5|2LT|1LT|CPT|MAJ|LTC|COL)\s*(?:-|to|through|or|,|and)\s*(?:and\s+|or\s+)?(PVT|PV2|PFC|CPL|SPC|SGT|SSG|SFC|MSG|1SG|SGM|CSM|WO1|CW2|CW3|CW4|CW5|2LT|1LT|CPT|MAJ|LTC|COL)\b(?:\s*(?:or|and|,)\s*(?:PVT|PV2|PFC|CPL|SPC|SGT|SSG|SFC|MSG|1SG|SGM|CSM|WO1|CW2|CW3|CW4|CW5|2LT|1LT|CPT|MAJ|LTC|COL)\b)?/i
  );
  if (multiRankMatch && multiRankMatch[0]) {
    let result = multiRankMatch[0].trim();
    // Clean any trailing separator/preposition if captured
    result = result.replace(/\s+(?:to|or|and|through|-|,)\s*$/i, "").trim();
    return result;
  }

  // 3. Extract all individual ranks present in text
  const matches = clean.match(rankRegex);
  if (matches && matches.length > 0) {
    const uniqueRanks = Array.from(new Set(matches.map((m) => m.toUpperCase())));
    if (uniqueRanks.length === 1) {
      if (/and\s+above/i.test(clean)) {
        return `${uniqueRanks[0]} and above`;
      }
      return uniqueRanks[0];
    }
    if (uniqueRanks.length === 2) {
      return `${uniqueRanks[0]} to ${uniqueRanks[1]}`;
    }
    return uniqueRanks.join(", ");
  }

  // 4. Fallback if no military rank acronym found: clean common sentence prefixes
  let fallback = clean
    .replace(/^(?:this\s+position\s+is\s+)?(?:open|available)\s+to\s+/i, "")
    .replace(/^candidates\s+must\s+be\s+/i, "")
    .replace(/^must\s+be\s+/i, "")
    .replace(/^must\s+hold\s+/i, "")
    .replace(/^be\s+a\s+/i, "")
    .replace(/\s+to\s+apply.*$/i, "")
    .replace(/\s+for\s+this\s+position.*$/i, "");

  if (fallback.length > 22) {
    fallback = fallback.substring(0, 20) + "...";
  }

  return fallback || "N/A";
};

export const formatNumberToWord = (num: number): string => {
  const words = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
  if (num >= 0 && num <= 9) {
    return words[num];
  }
  return String(num);
};

export const isMultipleSlots = (value: unknown): boolean =>
  typeof value === "string" && value.trim().toLowerCase() === "multiple";

export const normalizeSlots = (value: unknown): number | "multiple" => {
  if (isMultipleSlots(value)) return "multiple";
  const n = Number(value);
  return Number.isFinite(n) && n >= 1 ? Math.floor(n) : 1;
};

export const spellOutTermYears = (term: string): string => {
  if (!term) return "";
  const words: Record<string, string> = {
    "0": "zero",
    "1": "one",
    "2": "two",
    "3": "three",
    "4": "four",
    "5": "five",
    "6": "six",
    "7": "seven",
    "8": "eight",
    "9": "nine"
  };
  return term.replace(/\b([0-9])\b/g, (match, digit) => words[digit] || match);
};

const formatDateToMilitary = (d: Date) => {
  const day = d.getDate();
  const month = d.toLocaleDateString("en-US", { month: "long" });
  const year = d.getFullYear();
  return `${day} ${month} ${year}`;
};

const getThirtyDaysAfter = (dateStr: string) => {
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) {
      const fallback = new Date();
      fallback.setDate(fallback.getDate() + 30);
      return formatDateToMilitary(fallback);
    }
    d.setDate(d.getDate() + 30);
    return formatDateToMilitary(d);
  } catch {
    const fallback = new Date();
    fallback.setDate(fallback.getDate() + 30);
    return formatDateToMilitary(fallback);
  }
};

const escapeXml = (unsafe: string) => {
  if (!unsafe) return "";
  return unsafe.replace(/[<>&'"]/g, (c) => {
    switch (c) {
      case '<': return '&lt;';
      case '>': return '&gt;';
      case '&': return '&amp;';
      case '\'': return '&apos;';
      case '"': return '&quot;';
      default: return c;
    }
  });
};

/**
 * Army Writing Standard (AR 25-50): Ensures two spaces after terminal sentence punctuation (. ? !)
 * while preserving standard military abbreviations and prefixes.
 */
export const ensureTwoSpacesAfterSentence = (text: string): string => {
  if (!text) return "";

  const saved: string[] = [];
  const stash = (match: string) => {
    const token = `___ABBR_TOKEN_${saved.length}___`;
    saved.push(match);
    return token;
  };

  let formatted = text;

  // Protect common military and standard abbreviations, multi-dot acronyms, and middle initials (e.g. "John A. Smith")
  const protectedPatterns: RegExp[] = [
    /\b(?:U\.S\.(?:A\.)?|e\.g\.|i\.e\.|Mr\.|Mrs\.|Ms\.|Dr\.|No\.|vs\.|NLT\.|Co\.|Inc\.|Dept\.|Para\.|Ft\.|St\.|Mt\.|Jr\.|Sr\.|Prof\.|Rev\.)/gi,
    /(?:\b[A-Z]\.){2,}/g,
    /(?<=\b[A-Z][a-z]+\s[A-Z])\./g,
  ];

  for (const pattern of protectedPatterns) {
    formatted = formatted.replace(pattern, stash);
  }

  // Normalize 1+ horizontal spaces after terminal punctuation (. ? ! and optional closing quote/paren) before the next sentence to exactly 2 spaces
  formatted = formatted.replace(/([.?!][)"'\]]?)[ \t]+(?=[A-Z0-9"'(])/g, "$1  ");

  // Restore protected abbreviations with original casing
  formatted = formatted.replace(/___ABBR_TOKEN_(\d+)___/g, (_, idx) => saved[Number(idx)] ?? _);

  return formatted;
};

const generateHexId = () => {
  return Math.floor(Math.random() * 0xFFFFFFFF).toString(16).toUpperCase().padStart(8, "0");
};

const generateSpacerXml = () => {
  return `<w:p w14:paraId="${generateHexId()}" w14:textId="77777777" w:rsidR="00A77B3E" w:rsidRDefault="00A77B3E"><w:pPr><w:suppressAutoHyphens/><w:ind w:firstLine="18pt"/><w:rPr><w:rFonts w:ascii="Arial" w:eastAsia="Arial" w:hAnsi="Arial" w:cs="Arial"/></w:rPr></w:pPr></w:p>`;
};

const getSubparagraphDepthLevel = (itemText: string): number => {
  if (!itemText) return 0;
  const trimmed = itemText.trim();
  if (/^\s*(?:[i|v|x]+\.|\([i|v|x]+\)|[i|v|x]+\))\s+/i.test(trimmed)) return 1;
  if (/^\s*(?:\(\d+\)|\d+\)|\([a-z]\))\s+/i.test(trimmed)) return 2;
  return 0;
};

const getEligibilityTextXml = (index: number, text: string, paraId: string) => {
  let cleanText = ensureTwoSpacesAfterSentence((text || "").trim());
  const depth = getSubparagraphDepthLevel(cleanText);

  if (depth > 0 || /^\s*(?:[a-z]\.|\([a-z]\)|[i|v|x]+\.|\([i|v|x]+\)|\(\d+\))\s+/i.test(cleanText)) {
    const escaped = escapeXml(cleanText);
    const indXml = depth === 2 ? `<w:ind w:left="1440" w:firstLine="0"/>` : depth === 1 ? `<w:ind w:left="720" w:firstLine="0"/>` : `<w:ind w:firstLine="18pt"/>`;
    return `<w:p w14:paraId="${paraId}" w14:textId="51CEFD61" w:rsidR="00A77B3E" w:rsidRDefault="00A11293"><w:pPr><w:suppressAutoHyphens/>${indXml}<w:rPr><w:rFonts w:ascii="Arial" w:eastAsia="Arial" w:hAnsi="Arial" w:cs="Arial"/></w:rPr></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Arial" w:eastAsia="Arial" w:hAnsi="Arial" w:cs="Arial"/></w:rPr><w:t xml:space="preserve">${escaped}</w:t></w:r></w:p>`;
  }

  const letter = String.fromCharCode(97 + index); // a, b, c...
  const prefixRegex = new RegExp(`^${letter}\\.\\s*`, 'i');
  cleanText = cleanText.replace(prefixRegex, '');
  cleanText = escapeXml(cleanText);

  if (index === 0) {
    const lower = cleanText.toLowerCase().trim();
    if (lower === "open to all soldiers") {
      return `<w:p w14:paraId="${paraId}" w14:textId="1D502163" w:rsidR="00A77B3E" w:rsidRDefault="00A11293"><w:pPr><w:suppressAutoHyphens/><w:ind w:firstLine="18pt"/><w:rPr><w:rFonts w:ascii="Arial" w:eastAsia="Arial" w:hAnsi="Arial" w:cs="Arial"/></w:rPr></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Arial" w:eastAsia="Arial" w:hAnsi="Arial" w:cs="Arial"/></w:rPr><w:t xml:space="preserve">a.  Candidates must be open to all Soldiers to apply for this position.</w:t></w:r></w:p>`;
    }
    if (["ssg", "sfc", "msg", "sgm", "ssg and above", "sfc and above", "msg and above"].includes(lower)) {
      return `<w:p w14:paraId="${paraId}" w14:textId="1D502163" w:rsidR="00A77B3E" w:rsidRDefault="00A11293"><w:pPr><w:suppressAutoHyphens/><w:ind w:firstLine="18pt"/><w:rPr><w:rFonts w:ascii="Arial" w:eastAsia="Arial" w:hAnsi="Arial" w:cs="Arial"/></w:rPr></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Arial" w:eastAsia="Arial" w:hAnsi="Arial" w:cs="Arial"/></w:rPr><w:t xml:space="preserve">a.  Candidates must be ${cleanText} to apply for this position.</w:t></w:r></w:p>`;
    }
    return `<w:p w14:paraId="${paraId}" w14:textId="1D502163" w:rsidR="00A77B3E" w:rsidRDefault="00A11293"><w:pPr><w:suppressAutoHyphens/><w:ind w:firstLine="18pt"/><w:rPr><w:rFonts w:ascii="Arial" w:eastAsia="Arial" w:hAnsi="Arial" w:cs="Arial"/></w:rPr></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Arial" w:eastAsia="Arial" w:hAnsi="Arial" w:cs="Arial"/></w:rPr><w:t xml:space="preserve">a.  ${cleanText}</w:t></w:r></w:p>`;
  } else {
    return `<w:p w14:paraId="${paraId}" w14:textId="51CEFD61" w:rsidR="00A77B3E" w:rsidRDefault="00A11293"><w:pPr><w:suppressAutoHyphens/><w:ind w:firstLine="18pt"/><w:rPr><w:rFonts w:ascii="Arial" w:eastAsia="Arial" w:hAnsi="Arial" w:cs="Arial"/></w:rPr></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Arial" w:eastAsia="Arial" w:hAnsi="Arial" w:cs="Arial"/></w:rPr><w:t xml:space="preserve">${letter}.  ${cleanText}</w:t></w:r></w:p>`;
  }
};

const getResponsibilityTextXml = (index: number, text: string, paraId: string) => {
  let cleanText = ensureTwoSpacesAfterSentence((text || "").trim());
  const depth = getSubparagraphDepthLevel(cleanText);

  if (depth > 0 || /^\s*(?:[a-z]\.|\([a-z]\)|[i|v|x]+\.|\([i|v|x]+\)|\(\d+\))\s+/i.test(cleanText)) {
    const escaped = escapeXml(cleanText);
    const indXml = depth === 2 ? `<w:ind w:left="1440" w:firstLine="0"/>` : depth === 1 ? `<w:ind w:left="720" w:firstLine="0"/>` : `<w:ind w:firstLine="18pt"/>`;
    return `<w:p w14:paraId="${paraId}" w14:textId="51CEFD61" w:rsidR="00A77B3E" w:rsidRDefault="00A11293"><w:pPr><w:suppressAutoHyphens/>${indXml}<w:rPr><w:rFonts w:ascii="Arial" w:eastAsia="Arial" w:hAnsi="Arial" w:cs="Arial"/></w:rPr></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Arial" w:eastAsia="Arial" w:hAnsi="Arial" w:cs="Arial"/></w:rPr><w:t xml:space="preserve">${escaped}</w:t></w:r></w:p>`;
  }

  const letter = String.fromCharCode(97 + index); // a, b, c...
  const prefixRegex = new RegExp(`^${letter}\\.\\s*`, 'i');
  cleanText = cleanText.replace(prefixRegex, '');
  cleanText = escapeXml(cleanText);
  return `<w:p w14:paraId="${paraId}" w14:textId="51CEFD61" w:rsidR="00A77B3E" w:rsidRDefault="00A11293"><w:pPr><w:suppressAutoHyphens/><w:ind w:firstLine="18pt"/><w:rPr><w:rFonts w:ascii="Arial" w:eastAsia="Arial" w:hAnsi="Arial" w:cs="Arial"/></w:rPr></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Arial" w:eastAsia="Arial" w:hAnsi="Arial" w:cs="Arial"/></w:rPr><w:t xml:space="preserve">${letter}.  ${cleanText}</w:t></w:r></w:p>`;
};

const buildMainParagraphXml = (paraNumber: number, rawBody: string, firstParaId: string): string => {
  const lines = (rawBody || "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length === 0) return "";

  const firstLineClean = ensureTwoSpacesAfterSentence(
    lines[0].replace(new RegExp(`^${paraNumber}\\.\\s*`, "i"), "").trim()
  );

  let xml = `<w:p w14:paraId="${firstParaId}" w14:textId="${generateHexId()}" w:rsidR="00A77B3E" w:rsidRDefault="00A11293"><w:pPr><w:suppressAutoHyphens/><w:rPr><w:rFonts w:ascii="Arial" w:eastAsia="Arial" w:hAnsi="Arial" w:cs="Arial"/></w:rPr></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Arial" w:eastAsia="Arial" w:hAnsi="Arial" w:cs="Arial"/></w:rPr><w:t xml:space="preserve">${paraNumber}.  ${escapeXml(firstLineClean)}</w:t></w:r></w:p>`;

  for (let i = 1; i < lines.length; i++) {
    const subClean = ensureTwoSpacesAfterSentence(lines[i]);
    const depth = getSubparagraphDepthLevel(subClean);
    const indXml =
      depth === 2
        ? `<w:ind w:left="1440" w:firstLine="0"/>`
        : depth === 1
        ? `<w:ind w:left="720" w:firstLine="0"/>`
        : `<w:ind w:firstLine="18pt"/>`;

    xml +=
      generateSpacerXml() +
      `<w:p w14:paraId="${generateHexId()}" w14:textId="${generateHexId()}" w:rsidR="00A77B3E" w:rsidRDefault="00A11293"><w:pPr><w:suppressAutoHyphens/>${indXml}<w:rPr><w:rFonts w:ascii="Arial" w:eastAsia="Arial" w:hAnsi="Arial" w:cs="Arial"/></w:rPr></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Arial" w:eastAsia="Arial" w:hAnsi="Arial" w:cs="Arial"/></w:rPr><w:t xml:space="preserve">${escapeXml(subClean)}</w:t></w:r></w:p>`;
  }

  return xml;
};

export const cleanHeaderXml = (xml: string): string => {
  // Never strip/flatten headers that contain tables, drawings, images, VML shapes, or structured tags
  // (e.g., Page 1 Department of the Army letterhead tables & unit crests).
  if (/<w:tbl\b|<w:drawing\b|<w:pict\b|<v:shape\b|<w:sdt\b/i.test(xml)) {
    return xml;
  }

  const pRegex = /<w:p\b(?![^>]*\/>)[^>]*>(?:(?!<\/w:p>)[\s\S])*?<\/w:p>/g;
  const pMatches = Array.from(xml.matchAll(pRegex)).map((m) => m[0]);

  let firstTextIdx = -1;
  let lastTextIdx = -1;
  pMatches.forEach((p, idx) => {
    if (p.includes("<w:t")) {
      if (firstTextIdx === -1) firstTextIdx = idx;
      lastTextIdx = idx;
    }
  });

  if (firstTextIdx === -1) return xml;

  const emptyPara = `<w:p><w:pPr><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/></w:rPr></w:pPr></w:p>`;
  
  const resultParagraphs: string[] = [emptyPara];

  for (let i = firstTextIdx; i <= lastTextIdx; i++) {
    resultParagraphs.push(pMatches[i]);
  }

  resultParagraphs.push(emptyPara);
  resultParagraphs.push(emptyPara);

  const headerOpenMatch = xml.match(/^[\s\S]*?<w:hdr\b[^>]*>/);
  const headerOpen = headerOpenMatch ? headerOpenMatch[0] : "<w:hdr>";
  return headerOpen + resultParagraphs.join("") + "</w:hdr>";
};

export const generateVacancyMemoBlob = (draft: any): Blob => {
  const binaryString = atob(ARMY_VACANCY_TEMPLATE_BASE64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  
  const zip = new PizZip(bytes.buffer);

  // Pre-process XML files to handle dynamic eligibility and responsibilities by replacing XML paragraph nodes directly
  Object.keys(zip.files).forEach((filename) => {
    if (filename.endsWith(".xml")) {
      let xmlText = zip.files[filename].asText();
      
      // Clean second page headers to eliminate excess top margin while preserving Page 1 letterhead tables
      if (filename.startsWith("word/header") && !filename.includes("_rels/")) {
        xmlText = cleanHeaderXml(xmlText);
      }

      if (filename.includes("document.xml")) {
        xmlText = xmlText.replace(/w:top="35pt"/g, 'w:top="72pt"');
      }
      
      // 0. Handle Paragraph 1 (custom text from preview editor or plural slots or command-appointed or default)
      const p1Regex = new RegExp('<w:p [^>]*w14:paraId="2B9AC5DD"[^>]*>[\\s\\S]*?<\\/w:p>');
      if (draft.paragraph1CustomText && draft.paragraph1CustomText.trim() !== "") {
        let p1Clean = draft.paragraph1CustomText.trim();
        p1Clean = p1Clean.replace(/^1\.\s*/i, "");
        const escapedP1 = escapeXml(p1Clean);
        const customP1Xml = `<w:p w14:paraId="2B9AC5DD" w14:textId="2D5CD86A" w:rsidR="00A77B3E" w:rsidRDefault="00A11293"><w:pPr><w:suppressAutoHyphens/><w:rPr><w:rFonts w:ascii="Arial" w:eastAsia="Arial" w:hAnsi="Arial" w:cs="Arial"/></w:rPr></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Arial" w:eastAsia="Arial" w:hAnsi="Arial" w:cs="Arial"/></w:rPr><w:t xml:space="preserve">1.  ${escapedP1}</w:t></w:r></w:p>`;
        xmlText = xmlText.replace(p1Regex, customP1Xml);
      } else {
        const normalizedSlots = normalizeSlots(draft.slots);
        const multiple = normalizedSlots === "multiple";
        const isPlural = multiple || normalizedSlots > 1;
        const slotsWord = multiple ? "multiple" : normalizedSlots > 1 ? formatNumberToWord(normalizedSlots) : "a";
        const posWord = draft.isCommandAppointed ? "command-appointed" : "Unit";
        
        if (isPlural) {
          const pluralP1Xml = `<w:p w14:paraId="2B9AC5DD" w14:textId="2D5CD86A" w:rsidR="00A77B3E" w:rsidRDefault="00A11293"><w:pPr><w:suppressAutoHyphens/><w:rPr><w:rFonts w:ascii="Arial" w:eastAsia="Arial" w:hAnsi="Arial" w:cs="Arial"/></w:rPr></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Arial" w:eastAsia="Arial" w:hAnsi="Arial" w:cs="Arial"/></w:rPr><w:t xml:space="preserve">1.  The [shop name] is seeking ${slotsWord} highly motivated NCOs to fill the positions of [BP title].  These are Tier [x] ${posWord} positions with a term of [x to x years].</w:t></w:r></w:p>`;
          xmlText = xmlText.replace(p1Regex, pluralP1Xml);
        } else if (draft.isCommandAppointed) {
          const commandP1Xml = `<w:p w14:paraId="2B9AC5DD" w14:textId="2D5CD86A" w:rsidR="00A77B3E" w:rsidRDefault="00A11293"><w:pPr><w:suppressAutoHyphens/><w:rPr><w:rFonts w:ascii="Arial" w:eastAsia="Arial" w:hAnsi="Arial" w:cs="Arial"/></w:rPr></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Arial" w:eastAsia="Arial" w:hAnsi="Arial" w:cs="Arial"/></w:rPr><w:t xml:space="preserve">1.  The [shop name] is seeking a highly motivated NCO to fill the position of [BP title].  This is a Tier [x] command-appointed position with a term of [x to x years].</w:t></w:r></w:p>`;
          xmlText = xmlText.replace(p1Regex, commandP1Xml);
        }
      }

      // 1. Replace the date (4 December 2024 -> [memoDate])
      if (xmlText.includes("4 December 2024")) {
        xmlText = xmlText.replace("4 December 2024", "[memoDate]");
      }
      
      // 2. Pre-process Eligibility requirements
      const eligibilityRequirements = (draft.eligibilityRequirements || []) as string[];
      const activeReqs = eligibilityRequirements.filter((r: string) => r.trim() !== "");
      const eligParaIds = ["2B9AC5E1", "2B9AC5E3", "2B9AC5E5", "2B9AC5E7"];
      const eligSpacerIds = ["2B9AC5E2", "2B9AC5E4", "2B9AC5E6", "2B9AC5E8"];
      
      if (activeReqs.length <= 4) {
        eligParaIds.forEach((paraId, i) => {
          const paraRegex = new RegExp(`<w:p [^>]*w14:paraId="${paraId}"[^>]*>[\\s\\S]*?<\\/w:p>`);
          const spacerId = eligSpacerIds[i];
          const spacerRegex = new RegExp(`<w:p [^>]*w14:paraId="${spacerId}"[^>]*>[\\s\\S]*?<\\/w:p>`);
          
          if (i < activeReqs.length) {
            const itemXml = getEligibilityTextXml(i, activeReqs[i], paraId);
            xmlText = xmlText.replace(paraRegex, itemXml);
          } else {
            xmlText = xmlText.replace(paraRegex, "");
            xmlText = xmlText.replace(spacerRegex, "");
          }
        });
      } else {
        // More than 4 items
        eligParaIds.forEach((paraId, i) => {
          const paraRegex = new RegExp(`<w:p [^>]*w14:paraId="${paraId}"[^>]*>[\\s\\S]*?<\\/w:p>`);
          if (i < 3) {
            const itemXml = getEligibilityTextXml(i, activeReqs[i], paraId);
            xmlText = xmlText.replace(paraRegex, itemXml);
          } else if (i === 3) {
            // Construct combined XML starting from index 3
            let combinedXml = getEligibilityTextXml(3, activeReqs[3], paraId);
            for (let j = 4; j < activeReqs.length; j++) {
              combinedXml += generateSpacerXml() + getEligibilityTextXml(j, activeReqs[j], generateHexId());
            }
            xmlText = xmlText.replace(paraRegex, combinedXml);
          }
        });
      }
      
      // 3. Pre-process Responsibilities
      const responsibilities = (draft.responsibilities || []) as string[];
      const activeResps = responsibilities.filter((r: string) => r.trim() !== "");
      const respParaIds = ["2B9AC5EB", "2B9AC5ED", "2B9AC5EF", "2B9AC5F1", "2B9AC5F3", "2B9AC5F5", "2B9AC5F7"];
      const respSpacerIds = ["2B9AC5EC", "2B9AC5EE", "2B9AC5F0", "2B9AC5F2", "2B9AC5F4", "2B9AC5F6", "2B9AC5F8"];
      
      if (activeResps.length <= 7) {
        respParaIds.forEach((paraId, i) => {
          const paraRegex = new RegExp(`<w:p [^>]*w14:paraId="${paraId}"[^>]*>[\\s\\S]*?<\\/w:p>`);
          const spacerId = respSpacerIds[i];
          const spacerRegex = new RegExp(`<w:p [^>]*w14:paraId="${spacerId}"[^>]*>[\\s\\S]*?<\\/w:p>`);
          
          if (i < activeResps.length) {
            const itemXml = getResponsibilityTextXml(i, activeResps[i], paraId);
            xmlText = xmlText.replace(paraRegex, itemXml);
          } else {
            xmlText = xmlText.replace(paraRegex, "");
            xmlText = xmlText.replace(spacerRegex, "");
          }
        });
      } else {
        // More than 7 items
        respParaIds.forEach((paraId, i) => {
          const paraRegex = new RegExp(`<w:p [^>]*w14:paraId="${paraId}"[^>]*>[\\s\\S]*?<\\/w:p>`);
          if (i < 6) {
            const itemXml = getResponsibilityTextXml(i, activeResps[i], paraId);
            xmlText = xmlText.replace(paraRegex, itemXml);
          } else if (i === 6) {
            // Construct combined XML starting from index 6
            let combinedXml = getResponsibilityTextXml(6, activeResps[6], paraId);
            for (let j = 7; j < activeResps.length; j++) {
              combinedXml += generateSpacerXml() + getResponsibilityTextXml(j, activeResps[j], generateHexId());
            }
            xmlText = xmlText.replace(paraRegex, combinedXml);
          }
        });
      }
      
      // 4. Handle Paragraph 4 (custom text or clean standard template text without CD Teams link)
      const p4Regex = new RegExp(`<w:p [^>]*w14:paraId="2B9AC5F9"[^>]*>[\\s\\S]*?<\\/w:p>`);
      if (p4Regex.test(xmlText)) {
        if (draft.paragraph4CustomText && draft.paragraph4CustomText.trim() !== "") {
          const customP4Xml = buildMainParagraphXml(4, draft.paragraph4CustomText, "2B9AC5F9");
          xmlText = xmlText.replace(p4Regex, customP4Xml);
        } else {
          const cleanP4Text = ensureTwoSpacesAfterSentence(
            "4.  To apply for this position, please submit a one-page memorandum (see AR 25-50 for formatting) indicating why you are interested in this broadening position. Include any skills or experience you have that may further qualify you for the position. Your memorandum must include your Element Leader’s Signature."
          );
          const cleanP4Xml = `<w:p w14:paraId="2B9AC5F9" w14:textId="57168C55" w:rsidR="00A77B3E" w:rsidRDefault="00A11293"><w:pPr><w:suppressAutoHyphens/><w:rPr><w:rFonts w:ascii="Arial" w:eastAsia="Arial" w:hAnsi="Arial" w:cs="Arial"/></w:rPr></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Arial" w:eastAsia="Arial" w:hAnsi="Arial" w:cs="Arial"/></w:rPr><w:t xml:space="preserve">${escapeXml(cleanP4Text)}</w:t></w:r></w:p>`;
          xmlText = xmlText.replace(p4Regex, cleanP4Xml);
        }
      }

      // 5. Handle Paragraph 5 & Additional Paragraphs (6, 7, ...)
      const p5Regex = new RegExp('<w:p [^>]*w14:paraId="2B9AC5FB"[^>]*>[\\s\\S]*?<\\/w:p>');
      const additionalParas = Array.isArray(draft.additionalParagraphs)
        ? (draft.additionalParagraphs as string[]).filter((p) => p && p.trim() !== "")
        : [];

      if (p5Regex.test(xmlText)) {
        const p5Match = xmlText.match(p5Regex);
        let p5BlockXml = p5Match ? p5Match[0] : "";

        if (draft.paragraph5CustomText && draft.paragraph5CustomText.trim() !== "") {
          p5BlockXml = buildMainParagraphXml(5, draft.paragraph5CustomText, "2B9AC5FB");
        } else {
          // Ensure template Paragraph 5 also uses 2 spaces after periods
          p5BlockXml = `<w:p w14:paraId="2B9AC5FB" w14:textId="57168C56" w:rsidR="00A77B3E" w:rsidRDefault="00A11293"><w:pPr><w:suppressAutoHyphens/><w:rPr><w:rFonts w:ascii="Arial" w:eastAsia="Arial" w:hAnsi="Arial" w:cs="Arial"/></w:rPr></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Arial" w:eastAsia="Arial" w:hAnsi="Arial" w:cs="Arial"/></w:rPr><w:t xml:space="preserve">5.  Submit any questions and memorandum to [Rank Name] at [email address].  The deadline for applying is 1700 on [enter date].</w:t></w:r></w:p>`;
        }

        // Append Paragraphs 6, 7, ... right after Paragraph 5 (before the signature block spacers)
        if (additionalParas.length > 0) {
          additionalParas.forEach((extraParaText, idx) => {
            p5BlockXml += generateSpacerXml() + buildMainParagraphXml(6 + idx, extraParaText, generateHexId());
          });
        }

        xmlText = xmlText.replace(p5Regex, p5BlockXml);
      }
      
      zip.file(filename, xmlText);
    }
  });

  const doc = new Docxtemplater(zip, {
    delimiters: { start: "[", end: "]" },
    paragraphLoop: true,
    linebreaks: true,
    nullGetter: (part: any) => (part && part.value ? `[${part.value}]` : ""),
  });

  const memoDate = draft.memoDate || formatDateToMilitary(new Date());
  const data = {
    "Position Title": (draft.positionTitle || "").trim(),
    "shop name": (draft.shopName || "").trim(),
    "BP title": (draft.bpTitle || draft.positionTitle || "").trim(),
    "x": (draft.tierLevel || "").trim(),
    "x to x years": spellOutTermYears((draft.termDuration || "").trim()),
    "Rank Name": (draft.pocRankName || "").trim() || "SFC Jane Doe",
    "email address": (draft.pocEmail || "").trim() || "jane.doe.mil@army.mil",
    "enter date": (draft.closeDeadlineDate || "").trim() || getThirtyDaysAfter(memoDate),
    "SHOP NCOIC's NAME - all caps": (draft.signerNameCaps || "").trim() || "JANE D. DOE",
    "RANK, USA": (draft.signerRank || "").trim() || "SFC, USA",
    "Title, i.e., TUSAB Training NCOIC": (draft.signerTitle || "").trim() || "TUSAB NCOIC",
    "memoDate": memoDate
  };

  doc.render(data);

  return doc.getZip().generate({
    type: "blob",
    mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  });
};

export const downloadVacancyMemo = async (draft: any) => {
  try {
    const sanitizedTitle = (draft.positionTitle || "Vacancy_Announcement").replace(/[^a-zA-Z0-9]/g, "_");
    const filename = `Vacancy_Announcement_${sanitizedTitle}.docx`;

    const out = generateVacancyMemoBlob(draft);
    const reader = new FileReader();
    const base64Promise = new Promise<string>((resolve) => {
      reader.onloadend = () => resolve(reader.result as string);
      reader.readAsDataURL(out);
    });
    const base64DataUrl = await base64Promise;
    const base64Content = base64DataUrl.split(',')[1];

    // 2. Open a new tab
    const newTab = window.open("", "_blank");
    if (!newTab) {
      alert("Please allow popups to export the document in a new tab.");
      return;
    }

    // 3. Write the download script into the new tab
    newTab.document.write(`
      <html>
        <head>
          <title>Exporting ${filename}</title>
          <style>
            body { 
              background: #0f172a; 
              color: #94a3b8; 
              font-family: sans-serif; 
              display: flex; 
              align-items: center; 
              justify-content: center; 
              height: 100vh; 
              margin: 0; 
              text-align: center;
            }
            .container { padding: 20px; }
            .spinner { 
              border: 3px solid #1e293b; 
              border-top: 3px solid #10b981; 
              border-radius: 50%; 
              width: 32px; 
              height: 32px; 
              animation: spin 1s linear infinite; 
              margin: 0 auto 20px;
            }
            @keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
            .title { font-size: 18px; font-weight: bold; color: white; margin-bottom: 8px; }
            .status { font-size: 14px; margin-bottom: 4px; }
            .note { font-size: 12px; color: #64748b; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="spinner"></div>
            <div class="title">Generating Word Document</div>
            <div class="status">Your download should start automatically from this tab.</div>
            <div class="note">You can close this tab after the download finishes.</div>
          </div>
          <script>
            try {
              const base64 = "${base64Content}";
              const filename = "${filename}";
              const byteCharacters = atob(base64);
              const byteNumbers = new Array(byteCharacters.length);
              for (let i = 0; i < byteCharacters.length; i++) {
                byteNumbers[i] = byteCharacters.charCodeAt(i);
              }
              const byteArray = new Uint8Array(byteNumbers);
              const blob = new Blob([byteArray], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
              const url = URL.createObjectURL(blob);
              
              const a = document.createElement('a');
              a.href = url;
              a.download = filename;
              document.body.appendChild(a);
              a.click();
              
              // We leave the URL and tab open as requested
            } catch (err) {
              console.error("Export failed in new tab:", err);
              document.querySelector('.status').innerText = "Download failed. Please try again.";
              document.querySelector('.status').style.color = "#fb7185";
            }
          <\/script>
        </body>
      </html>
    `);
    newTab.document.close();

  } catch (error) {
    console.error("Failed to generate memo Word document:", error);
    alert("Failed to export Word document. Please contact system administrator.");
  }
};

function base64ToUint8Array(base64: string): Uint8Array {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

export const generateApplicationMemoBlob = (data: ApplicationMemoData): Blob => {
  const templateBytes = base64ToUint8Array(APPLICATION_MEMO_TEMPLATE_BASE64);
  const zip = new PizZip(templateBytes);

  // Remove customXml and docMetadata to prevent SharePoint/compliance locks
  Object.keys(zip.files).forEach((f) => {
    if (f.startsWith("customXml/") || f.startsWith("docMetadata/")) {
      zip.remove(f);
    }
  });

  if (zip.files["[Content_Types].xml"]) {
    let contentTypes = zip.files["[Content_Types].xml"].asText();
    contentTypes = contentTypes.replace(/<Override PartName="\/customXml\/itemProps\d\.xml"[^>]*\/>/g, "");
    contentTypes = contentTypes.replace(/<Override PartName="\/docMetadata\/LabelInfo\.xml"[^>]*\/>/g, "");
    zip.file("[Content_Types].xml", contentTypes);
  }

  if (zip.files["_rels/.rels"]) {
    let mainRels = zip.files["_rels/.rels"].asText();
    mainRels = mainRels.replace(/<Relationship [^>]*Target="docMetadata\/LabelInfo\.xml"[^>]*\/>/g, "");
    zip.file("_rels/.rels", mainRels);
  }

  const positionTitle = (data.positionTitle || "").trim();

  // Only clean continuation headers (never Page 1 letterhead tables/images or .rels files)
  Object.keys(zip.files).forEach((filename) => {
    if (filename.startsWith("word/header") && filename.endsWith(".xml") && !filename.includes("_rels/")) {
      let headerText = zip.files[filename].asText();
      if (positionTitle && headerText.includes("SUBJECT:  </w:t>")) {
        headerText = headerText.replace(
          "SUBJECT:  </w:t>",
          `SUBJECT:  Application for ${escapeXml(positionTitle)} Vacancy</w:t>`
        );
      }
      headerText = cleanHeaderXml(headerText);
      zip.file(filename, headerText);
    }
  });

  const docXml = zip.files["word/document.xml"].asText();

  const buildRunsFromText = (newText: string): string => {
    const rPr = `<w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/><w:sz w:val="24"/><w:szCs w:val="24"/></w:rPr>`;
    const lines = newText.split(/\r?\n/);
    let runs = "";
    lines.forEach((line, i) => {
      if (i > 0) runs += `<w:r>${rPr}<w:br/></w:r>`;
      runs += `<w:r>${rPr}<w:t xml:space="preserve">${escapeXml(line)}</w:t></w:r>`;
    });
    return runs;
  };

  function replaceParagraphContent(docXmlStr: string, targetSubstr: string, newText: string): string {
    const singlePRegex = /<w:p\b(?![^>]*\/>)[^>]*>(?:(?!<\/w:p>)[\s\S])*?<\/w:p>/g;
    return docXmlStr.replace(singlePRegex, (fullPara) => {
      const plainText = fullPara.replace(/<[^>]+>/g, "");
      if (!plainText.includes(targetSubstr)) {
        return fullPara;
      }

      if (!newText || newText.trim() === "") {
        return ""; // Delete this single paragraph completely if empty
      }

      const openTagMatch = fullPara.match(/^<w:p\b[^>]*>/);
      const openTag = openTagMatch ? openTagMatch[0] : "<w:p>";
      const pPrMatch = fullPara.match(/<w:pPr>[\s\S]*?<\/w:pPr>/);
      const pPr = pPrMatch ? pPrMatch[0] : "";

      return `${openTag}${pPr}${buildRunsFromText(newText)}</w:p>`;
    });
  }

  function replaceParagraphByIdOrText(
    docXmlStr: string,
    paraId: string,
    fallbackSubstr: string,
    newText: string
  ): string {
    const paraIdRegex = new RegExp(
      `<w:p\\b(?![^>]*\\/>)[^>]*w14:paraId="${paraId}"[^>]*>(?:(?!<\\/w:p>)[\\s\\S])*?<\\/w:p>`
    );
    if (paraIdRegex.test(docXmlStr)) {
      return docXmlStr.replace(paraIdRegex, (fullPara) => {
        if (!newText || newText.trim() === "") return "";
        const openTagMatch = fullPara.match(/^<w:p\b[^>]*>/);
        const openTag = openTagMatch ? openTagMatch[0] : "<w:p>";
        const pPrMatch = fullPara.match(/<w:pPr>[\s\S]*?<\/w:pPr>/);
        const pPr = pPrMatch ? pPrMatch[0] : "";
        return `${openTag}${pPr}${buildRunsFromText(newText)}</w:p>`;
      });
    }
    return replaceParagraphContent(docXmlStr, fallbackSubstr, newText);
  }

  // Format inputs
  const memoDate = data.memoDate || new Date().toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' });
  const shopNcoic = data.shopNcoicRankName || "";
  const applicantRankName = data.applicantRankName || "";

  const quals = (data.qualifications || [])
    .filter((q) => q && q.trim() !== "")
    .map((q) => ensureTwoSpacesAfterSentence(q.trim()));

  const otherRoles = data.otherRoles ? ensureTwoSpacesAfterSentence(data.otherRoles.trim()) : "";
  const interestReason = data.interestReason ? ensureTwoSpacesAfterSentence(data.interestReason.trim()) : "";
  const pertinentInfo = data.pertinentInfo ? ensureTwoSpacesAfterSentence(data.pertinentInfo.trim()) : "";

  const soldierName = (data.soldierNameCaps || "").toUpperCase();
  const soldierRankBranch = data.soldierRankBranch || "SSG, USA";
  const elName = (data.elementLeaderNameCaps || "").toUpperCase();
  const elRankBranch = data.elementLeaderRankBranch || "SGM, USA";
  const elTitle = data.elementLeaderTitle || "Element Leader";

  let xml = docXml;

  // 1. Date
  if (memoDate) {
    xml = replaceParagraphContent(xml, "3 March 2022", memoDate);
  }

  // 2. Shop NCOIC
  if (shopNcoic) {
    xml = replaceParagraphContent(xml, "[SHOP NCOIC RANK AND NAME]", `MEMORANDUM FOR ${shopNcoic}`);
  }

  // 3. Subject Position Title
  if (positionTitle) {
    xml = replaceParagraphContent(xml, "[BROADENING POSITION JOB TITLE]", `SUBJECT: Application for ${positionTitle} Vacancy`);
  }

  // 4. Intro Applicant Rank, Name & Position Title
  if (applicantRankName && positionTitle) {
    xml = replaceParagraphContent(xml, "I, [RANK AND NAME]", `I, ${applicantRankName}, request consideration for the ${positionTitle} position.`);
  } else if (applicantRankName) {
    xml = replaceParagraphContent(xml, "I, [RANK AND NAME]", `I, ${applicantRankName}, request consideration for the position.`);
  }

  // 5. Qualifications
  if (quals.length > 0 && quals[0].trim()) {
    xml = replaceParagraphContent(xml, "QUALIFICATION #1", quals[0]);
  } else {
    xml = replaceParagraphContent(xml, "QUALIFICATION #1", "");
  }

  if (quals.length > 1 && quals[1].trim()) {
    xml = replaceParagraphContent(xml, "QUALIFICATION #2", quals[1]);
  } else {
    xml = replaceParagraphContent(xml, "QUALIFICATION #2", "");
  }

  if (quals.length > 2) {
    const rPr = `<w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/><w:sz w:val="24"/><w:szCs w:val="24"/></w:rPr>`;
    const blankSpacer = `<w:p w14:paraId="${generateHexId()}" w14:textId="77777777" w:rsidR="00D1271F" w:rsidRDefault="00D1271F"><w:pPr>${rPr}</w:pPr></w:p>`;
    let additionalParas = "";
    for (let i = 2; i < quals.length; i++) {
      if (!quals[i].trim()) continue;
      if (i > 2) {
        additionalParas += `<w:p w14:paraId="${generateHexId()}" w14:textId="77777777" w:rsidR="00D1271F" w:rsidRDefault="00D1271F"><w:pPr>${rPr}</w:pPr></w:p>`;
      }
      const pPr = `<w:pPr><w:pStyle w:val="ListParagraph"/><w:numPr><w:ilvl w:val="0"/><w:numId w:val="18"/></w:numPr>${rPr}</w:pPr>`;
      additionalParas += `<w:p w14:paraId="${generateHexId()}" w14:textId="77777777" w:rsidR="00013133" w:rsidRDefault="001A4088">${pPr}${buildRunsFromText(quals[i])}</w:p>`;
    }
    const singlePRegex = /<w:p\b(?![^>]*\/>)[^>]*>(?:(?!<\/w:p>)[\s\S])*?<\/w:p>/g;
    xml = xml.replace(singlePRegex, (para) => {
      const plainText = para.replace(/<[^>]+>/g, "");
      if (plainText.includes("QUALIFICATION #3")) {
        return additionalParas || blankSpacer;
      }
      return para;
    });
  } else {
    // Omit QUALIFICATION #3 and its following blank spacer paragraph to avoid extra space
    const qual3AndFollowingSpacerRegex =
      /<w:p\b(?![^>]*\/>)[^>]*>(?:(?!<\/w:p>)[\s\S])*?QUALIFICATION #3(?:(?!<\/w:p>)[\s\S])*?<\/w:p>\s*<w:p\b(?![^>]*\/>)[^>]*>(?:(?!<\/w:p>)[\s\S])*?<\/w:p>/;
    if (qual3AndFollowingSpacerRegex.test(xml)) {
      xml = xml.replace(qual3AndFollowingSpacerRegex, "");
    } else {
      xml = replaceParagraphContent(xml, "QUALIFICATION #3", "");
    }
  }

  // 6. Other roles
  if (otherRoles) {
    xml = replaceParagraphContent(xml, "[IF APPLICABLE, SPEAK ABOUT OTHER ROLES", otherRoles);
  } else {
    // Omit the other roles paragraph AND the following blank spacer paragraph to avoid double spacing
    const otherRolesAndFollowingSpacerRegex =
      /<w:p\b(?![^>]*\/>)[^>]*>(?:(?!<\/w:p>)[\s\S])*?\[IF APPLICABLE, SPEAK ABOUT OTHER ROLES(?:(?!<\/w:p>)[\s\S])*?<\/w:p>\s*<w:p\b(?![^>]*\/>)[^>]*>(?:(?!<\/w:p>)[\s\S])*?<\/w:p>/;
    if (otherRolesAndFollowingSpacerRegex.test(xml)) {
      xml = xml.replace(otherRolesAndFollowingSpacerRegex, "");
    } else {
      xml = replaceParagraphContent(xml, "[IF APPLICABLE, SPEAK ABOUT OTHER ROLES", "");
    }
  }

  // 7. Reason for interest
  if (interestReason) {
    xml = replaceParagraphContent(xml, "[TELL THE PANEL WHY YOU ARE INTERESTED", interestReason);
  }

  // 8. Pertinent info
  xml = replaceParagraphContent(xml, "[INCLUDE ANY OTHER PERTINENT INFO", pertinentInfo);

  // 9-13. Signature blocks (target exact template paraIds to avoid collisions with body text or matching ranks)
  if (soldierName) {
    xml = replaceParagraphByIdOrText(xml, "35BAAD3F", "[SOLDIER’S NAME]", soldierName);
  }
  if (soldierRankBranch) {
    xml = replaceParagraphByIdOrText(xml, "3129444D", "SSG, USA", soldierRankBranch);
  }
  if (elName) {
    xml = replaceParagraphByIdOrText(xml, "53593D16", "[ELEMENT LEADER’S NAME]", elName);
  }
  if (elRankBranch) {
    xml = replaceParagraphByIdOrText(xml, "5595279F", "SGM, USA", elRankBranch);
  }
  if (elTitle && elTitle !== "Element Leader") {
    xml = replaceParagraphByIdOrText(xml, "74BD5271", "Element Leader", elTitle);
  }

  // Re-assemble document XML
  zip.file("word/document.xml", xml);

  return zip.generate({
    type: "blob",
    mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    compression: "DEFLATE",
  });
};

export const downloadApplicationMemo = async (data: ApplicationMemoData) => {
  try {
    const blob = generateApplicationMemoBlob(data);

    // Trigger browser download
    const safeTitle = (data.positionTitle || "Position").replace(/[^a-zA-Z0-9_-]/g, "_");
    const safeName = (data.soldierNameCaps || "Applicant").replace(/[^a-zA-Z0-9_-]/g, "_");
    const filename = `Application_Memo_${safeTitle}_${safeName}.docx`;

    // 1. Convert to base64 to pass to the new tab
    const reader = new FileReader();
    const base64Promise = new Promise<string>((resolve) => {
      reader.onloadend = () => resolve(reader.result as string);
      reader.readAsDataURL(blob);
    });
    const base64DataUrl = await base64Promise;
    const base64Content = base64DataUrl.split(',')[1];

    // 2. Open a new tab
    const newTab = window.open("", "_blank");
    if (!newTab) {
      alert("Please allow popups to export the document in a new tab.");
      return;
    }

    // 3. Write the download script into the new tab
    newTab.document.write(`
      <html>
        <head>
          <title>Exporting ${filename}</title>
          <style>
            body { 
              background: #0f172a; 
              color: #94a3b8; 
              font-family: sans-serif; 
              display: flex; 
              align-items: center; 
              justify-content: center; 
              height: 100vh; 
              margin: 0; 
              text-align: center;
            }
            .container { padding: 20px; }
            .spinner { 
              border: 3px solid #1e293b; 
              border-top: 3px solid #10b981; 
              border-radius: 50%; 
              width: 32px; 
              height: 32px; 
              animation: spin 1s linear infinite; 
              margin: 0 auto 20px;
            }
            @keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
            .title { font-size: 18px; font-weight: bold; color: white; margin-bottom: 8px; }
            .status { font-size: 14px; margin-bottom: 4px; }
            .note { font-size: 12px; color: #64748b; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="spinner"></div>
            <div class="title">Generating Word Document</div>
            <div class="status">Your download should start automatically from this tab.</div>
            <div class="note">You can close this tab after the download finishes.</div>
          </div>
          <script>
            try {
              const base64 = "${base64Content}";
              const filename = "${filename}";
              const byteCharacters = atob(base64);
              const byteNumbers = new Array(byteCharacters.length);
              for (let i = 0; i < byteCharacters.length; i++) {
                byteNumbers[i] = byteCharacters.charCodeAt(i);
              }
              const byteArray = new Uint8Array(byteNumbers);
              const blob = new Blob([byteArray], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
              const url = URL.createObjectURL(blob);
              
              const a = document.createElement('a');
              a.href = url;
              a.download = filename;
              document.body.appendChild(a);
              a.click();
              
              // We leave the URL and tab open as requested
            } catch (err) {
              console.error("Export failed in new tab:", err);
              document.querySelector('.status').innerText = "Download failed. Please try again.";
              document.querySelector('.status').style.color = "#fb7185";
            }
          <\/script>
        </body>
      </html>
    `);
    newTab.document.close();

  } catch (err) {
    console.error("Failed to generate application memo:", err);
    alert("Error generating document: " + (err instanceof Error ? err.message : String(err)));
  }
};

export const indexToSubparagraphLetter = (index: number): string => {
  let n = index;
  let result = "";
  while (n >= 0) {
    result = String.fromCharCode(97 + (n % 26)) + result;
    n = Math.floor(n / 26) - 1;
  }
  return result;
};

export const generateGeneralMemoBlob = (data: GeneralMemoData): Blob => {
  const bytes = base64ToUint8Array(ARMY_VACANCY_TEMPLATE_BASE64);
  const zip = new PizZip(bytes.buffer);

  const officeSymbol = (data.officeSymbol || "").trim() || "ANAB";
  const memoDate = (data.memoDate || "").trim() || formatDateToMilitary(new Date());
  const rawSubject = (data.subject || "").trim().replace(/^SUBJECT:\s*/i, "").trim() || "Memorandum";
  const cleanSubject = ensureTwoSpacesAfterSentence(rawSubject);

  const memoThru = (data.memoThru || "").trim().replace(/^MEMORANDUM\s+THRU\s+/i, "").trim();
  const rawMemoFor = (data.memoFor || "").trim();
  const memoForLine = data.isMemorandumForRecord
    ? "MEMORANDUM FOR RECORD"
    : /^MEMORANDUM\s+FOR\b/i.test(rawMemoFor)
    ? rawMemoFor
    : `MEMORANDUM FOR ${rawMemoFor || "RECORD"}`;

  const signerNameCaps = (data.signerNameCaps || "").trim().toUpperCase();
  const signerRank = (data.signerRank || "").trim();
  const signerTitle = (data.signerTitle || "").trim();

  // Process headers (preserve Page 1 header3.xml letterhead; update & clean continuation headers)
  Object.keys(zip.files).forEach((filename) => {
    if (filename.startsWith("word/header") && filename.endsWith(".xml") && !filename.includes("_rels/")) {
      let xmlText = zip.files[filename].asText();
      if (!/<w:tbl\b|<w:drawing\b/i.test(xmlText)) {
        xmlText = xmlText.replace(/>ANAB<\/w:t>/g, `>${escapeXml(officeSymbol)}</w:t>`);
        xmlText = xmlText.replace(
          /SUBJECT:\s+Vacancy Announcement for \[Position Title\]/g,
          `SUBJECT:  ${escapeXml(cleanSubject)}`
        );
        xmlText = cleanHeaderXml(xmlText);
        zip.file(filename, xmlText);
      }
    }
  });

  let docXml = zip.files["word/document.xml"].asText();
  docXml = docXml.replace(/w:top="35pt"/g, 'w:top="72pt"');

  const arialRPr = `<w:rPr><w:rFonts w:ascii="Arial" w:eastAsia="Arial" w:hAnsi="Arial" w:cs="Arial"/></w:rPr>`;
  const buildArialRuns = (text: string): string => {
    const lines = text.split(/\r?\n/);
    return lines
      .map((line, idx) => {
        const prefix = idx > 0 ? `<w:r>${arialRPr}<w:br/></w:r>` : "";
        return `${prefix}<w:r>${arialRPr}<w:t xml:space="preserve">${escapeXml(line)}</w:t></w:r>`;
      })
      .join("");
  };

  // 1. Office Symbol (2B9AC5D0)
  docXml = docXml.replace(
    /<w:p\b[^>]*w14:paraId="2B9AC5D0"[^>]*>[\s\S]*?<\/w:p>/,
    `<w:p w14:paraId="2B9AC5D0" w14:textId="77777777" w:rsidR="00A77B3E" w:rsidRDefault="00A11293"><w:pPr>${arialRPr}</w:pPr>${buildArialRuns(officeSymbol)}</w:p>`
  );

  // 2. Date (2B9AC5D2)
  docXml = docXml.replace(
    /<w:p\b[^>]*w14:paraId="2B9AC5D2"[^>]*>[\s\S]*?<\/w:p>/,
    `<w:p w14:paraId="2B9AC5D2" w14:textId="77777777" w:rsidR="00A77B3E" w:rsidRDefault="00A11293"><w:pPr><w:jc w:val="end"/>${arialRPr}</w:pPr>${buildArialRuns(memoDate)}</w:p>`
  );

  // 3. Optional MEMORANDUM THRU row before MEMORANDUM FOR row (2B9AC5D7)
  if (memoThru) {
    const thruText = /^MEMORANDUM\s+THRU\b/i.test(memoThru) ? memoThru : `MEMORANDUM THRU ${memoThru}`;
    const thruRowXml = `<w:tr w:rsidR="00A26D17" w14:paraId="${generateHexId()}" w14:textId="77777777"><w:tc><w:tcPr><w:tcW w:w="10.0%" w:type="pct"/><w:tcBorders><w:top w:val="nil"/><w:start w:val="nil"/><w:bottom w:val="nil"/><w:end w:val="nil"/></w:tcBorders><w:tcMar><w:top w:w="0pt" w:type="dxa"/><w:start w:w="0pt" w:type="dxa"/><w:bottom w:w="0pt" w:type="dxa"/><w:end w:w="0pt" w:type="dxa"/></w:tcMar></w:tcPr><w:p w14:paraId="${generateHexId()}" w14:textId="77777777" w:rsidR="00A77B3E" w:rsidRDefault="00A77B3E"><w:pPr>${arialRPr}</w:pPr></w:p><w:p w14:paraId="${generateHexId()}" w14:textId="77777777" w:rsidR="00A77B3E" w:rsidRDefault="00A11293"><w:pPr>${arialRPr}</w:pPr>${buildArialRuns(thruText)}</w:p></w:tc></w:tr>`;
    docXml = docXml.replace(
      /(<w:tr\b[^>]*w14:paraId="2B9AC5D7"[^>]*>)/,
      `${thruRowXml}$1`
    );
  }

  // 4. MEMORANDUM FOR (2B9AC5D6)
  docXml = docXml.replace(
    /<w:p\b[^>]*w14:paraId="2B9AC5D6"[^>]*>[\s\S]*?<\/w:p>/,
    `<w:p w14:paraId="2B9AC5D6" w14:textId="77777777" w:rsidR="00A77B3E" w:rsidRDefault="00A11293"><w:pPr>${arialRPr}</w:pPr>${buildArialRuns(memoForLine)}</w:p>`
  );

  // 5. SUBJECT:  ... (2B9AC5D9 - keep Heading1 style so STYLEREF header picks it up)
  docXml = docXml.replace(
    /<w:p\b[^>]*w14:paraId="2B9AC5D9"[^>]*>[\s\S]*?<\/w:p>/,
    `<w:p w14:paraId="2B9AC5D9" w14:textId="209B2CCE" w:rsidR="00A77B3E" w:rsidRDefault="00A11293"><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Arial" w:eastAsia="Arial" w:hAnsi="Arial" w:cs="Arial"/></w:rPr><w:t xml:space="preserve">SUBJECT:  ${escapeXml(cleanSubject)}</w:t></w:r></w:p>`
  );

  // 6. Body Paragraphs -> Subparagraphs (a, b, c) -> Sub-subparagraphs ((1), (2), (3))
  const activeParagraphs = (data.paragraphs || [])
    .map((p) => {
      const activeSubs = (p.subparagraphs || [])
        .map((s) => {
          const activeItems = (s.items || []).filter((it) => it.text && it.text.trim() !== "");
          return { ...s, items: activeItems };
        })
        .filter((s) => (s.text && s.text.trim() !== "") || s.items.length > 0);
      return { ...p, subparagraphs: activeSubs };
    })
    .filter((p) => (p.text && p.text.trim() !== "") || p.subparagraphs.length > 0);

  const shouldNumberMain =
    activeParagraphs.length > 1 ||
    (activeParagraphs.length === 1 && activeParagraphs[0].subparagraphs.length > 0) ||
    Boolean(data.numberSingleParagraph);

  const bodyNodes: string[] = [];

  const makeBodyPara = (text: string, indentXml = ""): string => {
    return `<w:p w14:paraId="${generateHexId()}" w14:textId="${generateHexId()}" w:rsidR="00A77B3E" w:rsidRDefault="00A11293"><w:pPr><w:suppressAutoHyphens/>${indentXml}${arialRPr}</w:pPr>${buildArialRuns(text)}</w:p>`;
  };

  activeParagraphs.forEach((para, pIdx) => {
    if (pIdx > 0) {
      bodyNodes.push(generateSpacerXml());
    }

    const rawMain = (para.text || "").trim().replace(/^\d+\.\s*/, "");
    const formattedMain = ensureTwoSpacesAfterSentence(rawMain);
    const mainText = shouldNumberMain
      ? `${pIdx + 1}.  ${formattedMain}`.trimEnd()
      : formattedMain;

    bodyNodes.push(makeBodyPara(mainText));

    para.subparagraphs.forEach((sub, sIdx) => {
      bodyNodes.push(generateSpacerXml());
      const letter = indexToSubparagraphLetter(sIdx);
      const rawSub = (sub.text || "").trim().replace(/^[a-z]+\.\s*/i, "");
      const formattedSub = ensureTwoSpacesAfterSentence(rawSub);
      const subText = `${letter}.  ${formattedSub}`.trimEnd();

      bodyNodes.push(makeBodyPara(subText, `<w:ind w:firstLine="18pt"/>`));

      sub.items.forEach((item, iIdx) => {
        bodyNodes.push(generateSpacerXml());
        const rawItem = (item.text || "").trim().replace(/^\(\d+\)\s*/, "");
        const formattedItem = ensureTwoSpacesAfterSentence(rawItem);
        const itemText = `(${iIdx + 1})  ${formattedItem}`.trimEnd();

        bodyNodes.push(makeBodyPara(itemText, `<w:ind w:firstLine="36pt"/>`));
      });
    });
  });

  if (bodyNodes.length === 0) {
    bodyNodes.push(makeBodyPara(""));
  }

  const bodyStartIdx = docXml.indexOf('<w:p w14:paraId="2B9AC5DD"');
  const bodyEndIdx = docXml.indexOf('<w:p w14:paraId="2B9AC5FC"');
  if (bodyStartIdx !== -1 && bodyEndIdx !== -1 && bodyEndIdx > bodyStartIdx) {
    docXml = docXml.slice(0, bodyStartIdx) + bodyNodes.join("") + docXml.slice(bodyEndIdx);
  }

  // 7. Signature Block (2B9AC603, 2B9AC604, 2B9AC605)
  docXml = docXml.replace(
    /<w:p\b[^>]*w14:paraId="2B9AC603"[^>]*>[\s\S]*?<\/w:p>/,
    signerNameCaps
      ? `<w:p w14:paraId="2B9AC603" w14:textId="77777777" w:rsidR="00A77B3E" w:rsidRDefault="00A11293"><w:pPr><w:suppressAutoHyphens/>${arialRPr}</w:pPr>${buildArialRuns(signerNameCaps)}</w:p>`
      : ""
  );

  docXml = docXml.replace(
    /<w:p\b[^>]*w14:paraId="2B9AC604"[^>]*>[\s\S]*?<\/w:p>/,
    signerRank
      ? `<w:p w14:paraId="2B9AC604" w14:textId="77777777" w:rsidR="00A77B3E" w:rsidRDefault="00A11293"><w:pPr><w:suppressAutoHyphens/>${arialRPr}</w:pPr>${buildArialRuns(signerRank)}</w:p>`
      : ""
  );

  docXml = docXml.replace(
    /<w:p\b[^>]*w14:paraId="2B9AC605"[^>]*>[\s\S]*?<\/w:p>/,
    signerTitle
      ? `<w:p w14:paraId="2B9AC605" w14:textId="77777777" w:rsidR="00A77B3E" w:rsidRDefault="00A11293"><w:pPr><w:suppressAutoHyphens/>${arialRPr}</w:pPr>${buildArialRuns(signerTitle)}</w:p>`
      : ""
  );

  zip.file("word/document.xml", docXml);

  return zip.generate({
    type: "blob",
    mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    compression: "DEFLATE",
  });
};

export const downloadGeneralMemo = async (data: GeneralMemoData) => {
  try {
    const blob = generateGeneralMemoBlob(data);
    const safeSubject = (data.subject || "Memorandum")
      .replace(/^SUBJECT:\s*/i, "")
      .trim()
      .replace(/[^a-zA-Z0-9_-]/g, "_")
      .slice(0, 48) || "Memorandum";
    const filename = `Army_Memo_${safeSubject}.docx`;

    const reader = new FileReader();
    const base64Promise = new Promise<string>((resolve) => {
      reader.onloadend = () => resolve(reader.result as string);
      reader.readAsDataURL(blob);
    });
    const base64DataUrl = await base64Promise;
    const base64Content = base64DataUrl.split(",")[1];

    const newTab = window.open("", "_blank");
    if (!newTab) {
      alert("Please allow popups to export the document in a new tab.");
      return;
    }

    newTab.document.write(`
      <html>
        <head>
          <title>Exporting ${filename}</title>
          <style>
            body { 
              background: #0f172a; 
              color: #94a3b8; 
              font-family: sans-serif; 
              display: flex; 
              align-items: center; 
              justify-content: center; 
              height: 100vh; 
              margin: 0; 
              text-align: center;
            }
            .container { padding: 20px; }
            .spinner { 
              border: 3px solid #1e293b; 
              border-top: 3px solid #10b981; 
              border-radius: 50%; 
              width: 32px; 
              height: 32px; 
              animation: spin 1s linear infinite; 
              margin: 0 auto 20px;
            }
            @keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
            .title { font-size: 18px; font-weight: bold; color: white; margin-bottom: 8px; }
            .status { font-size: 14px; margin-bottom: 4px; }
            .note { font-size: 12px; color: #64748b; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="spinner"></div>
            <div class="title">Generating Word Document</div>
            <div class="status">Your download should start automatically from this tab.</div>
            <div class="note">You can close this tab after the download finishes.</div>
          </div>
          <script>
            try {
              const base64 = "${base64Content}";
              const filename = "${filename}";
              const byteCharacters = atob(base64);
              const byteNumbers = new Array(byteCharacters.length);
              for (let i = 0; i < byteCharacters.length; i++) {
                byteNumbers[i] = byteCharacters.charCodeAt(i);
              }
              const byteArray = new Uint8Array(byteNumbers);
              const blob = new Blob([byteArray], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
              const url = URL.createObjectURL(blob);
              
              const a = document.createElement('a');
              a.href = url;
              a.download = filename;
              document.body.appendChild(a);
              a.click();
            } catch (err) {
              console.error("Export failed in new tab:", err);
              document.querySelector('.status').innerText = "Download failed. Please try again.";
              document.querySelector('.status').style.color = "#fb7185";
            }
          <\/script>
        </body>
      </html>
    `);
    newTab.document.close();
  } catch (err) {
    console.error("Failed to generate general memo:", err);
    alert("Error generating document: " + (err instanceof Error ? err.message : String(err)));
  }
};
