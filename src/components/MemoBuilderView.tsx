import React, { useState, useEffect } from "react";
import {
  FileText,
  Download,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  RotateCcw,
  AlertCircle,
  Check,
  Calendar,
} from "lucide-react";
import { GeneralMemoData, MemoParagraph, MemoSubParagraph } from "../types";
import {
  downloadGeneralMemo,
  ensureTwoSpacesAfterSentence,
  indexToSubparagraphLetter,
} from "../utils/docxExporter";

const STORAGE_KEY = "tusab_general_memo_draft_v1";

const makeId = () =>
  typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

const formatTodayMilitary = (): string => {
  const d = new Date();
  const day = d.getDate();
  const month = d.toLocaleDateString("en-US", { month: "long" });
  const year = d.getFullYear();
  return `${day} ${month} ${year}`;
};

const createEmptyMemo = (): GeneralMemoData => ({
  officeSymbol: "ANAB",
  memoDate: formatTodayMilitary(),
  memoThru: "",
  isMemorandumForRecord: false,
  memoFor: 'Members of the U.S. Army Band "Pershing\'s Own"',
  subject: "",
  numberSingleParagraph: false,
  paragraphs: [
    {
      id: makeId(),
      text: "",
      subparagraphs: [],
    },
  ],
  signerNameCaps: "",
  signerRank: "",
  signerTitle: "",
});

export default function MemoBuilderView() {
  const [memo, setMemo] = useState<GeneralMemoData>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && Array.isArray(parsed.paragraphs) && parsed.paragraphs.length > 0) {
          return parsed;
        }
      }
    } catch {
      // Ignore invalid stored draft
    }
    return createEmptyMemo();
  });

  const [showThruField, setShowThruField] = useState<boolean>(() => Boolean(memo.memoThru?.trim()));
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(memo));
    } catch {
      // Ignore storage quota issues
    }
  }, [memo]);

  const clearFeedback = () => {
    if (errorMsg) setErrorMsg(null);
    if (successMsg) setSuccessMsg(null);
  };

  // --- Main Paragraph Operations ---
  const addParagraph = () => {
    clearFeedback();
    setMemo((prev) => ({
      ...prev,
      paragraphs: [
        ...prev.paragraphs,
        { id: makeId(), text: "", subparagraphs: [] },
      ],
    }));
  };

  const updateParagraphText = (pIdx: number, text: string) => {
    clearFeedback();
    setMemo((prev) => ({
      ...prev,
      paragraphs: prev.paragraphs.map((p, idx) => (idx === pIdx ? { ...p, text } : p)),
    }));
  };

  const moveParagraph = (pIdx: number, direction: -1 | 1) => {
    clearFeedback();
    setMemo((prev) => {
      const targetIdx = pIdx + direction;
      if (targetIdx < 0 || targetIdx >= prev.paragraphs.length) return prev;
      const copy = [...prev.paragraphs];
      const [moved] = copy.splice(pIdx, 1);
      copy.splice(targetIdx, 0, moved);
      return { ...prev, paragraphs: copy };
    });
  };

  const removeParagraph = (pIdx: number) => {
    clearFeedback();
    setMemo((prev) => {
      if (prev.paragraphs.length <= 1) {
        return {
          ...prev,
          paragraphs: [{ id: makeId(), text: "", subparagraphs: [] }],
        };
      }
      return {
        ...prev,
        paragraphs: prev.paragraphs.filter((_, idx) => idx !== pIdx),
      };
    });
  };

  // --- Subparagraph (a., b., c.) Operations ---
  const addSubparagraph = (pIdx: number) => {
    clearFeedback();
    setMemo((prev) => ({
      ...prev,
      paragraphs: prev.paragraphs.map((p, idx) =>
        idx === pIdx
          ? {
              ...p,
              subparagraphs:
                p.subparagraphs.length === 0
                  ? [
                      { id: makeId(), text: "", items: [] },
                      { id: makeId(), text: "", items: [] },
                    ]
                  : [
                      ...p.subparagraphs,
                      { id: makeId(), text: "", items: [] },
                    ],
            }
          : p
      ),
    }));
  };

  const updateSubparagraphText = (pIdx: number, sIdx: number, text: string) => {
    clearFeedback();
    setMemo((prev) => ({
      ...prev,
      paragraphs: prev.paragraphs.map((p, idx) =>
        idx === pIdx
          ? {
              ...p,
              subparagraphs: p.subparagraphs.map((s, j) => (j === sIdx ? { ...s, text } : s)),
            }
          : p
      ),
    }));
  };

  const moveSubparagraph = (pIdx: number, sIdx: number, direction: -1 | 1) => {
    clearFeedback();
    setMemo((prev) => ({
      ...prev,
      paragraphs: prev.paragraphs.map((p, idx) => {
        if (idx !== pIdx) return p;
        const target = sIdx + direction;
        if (target < 0 || target >= p.subparagraphs.length) return p;
        const subs = [...p.subparagraphs];
        const [moved] = subs.splice(sIdx, 1);
        subs.splice(target, 0, moved);
        return { ...p, subparagraphs: subs };
      }),
    }));
  };

  const removeSubparagraph = (pIdx: number, sIdx: number) => {
    clearFeedback();
    setMemo((prev) => ({
      ...prev,
      paragraphs: prev.paragraphs.map((p, idx) => {
        if (idx !== pIdx) return p;
        // AR 25-50 requires at least two subparagraphs (a. and b.); removing one of two removes both.
        if (p.subparagraphs.length <= 2) {
          return { ...p, subparagraphs: [] };
        }
        return {
          ...p,
          subparagraphs: p.subparagraphs.filter((_, j) => j !== sIdx),
        };
      }),
    }));
  };

  // --- Sub-subparagraph ((1), (2), (3)) Operations ---
  const addSubItem = (pIdx: number, sIdx: number) => {
    clearFeedback();
    setMemo((prev) => ({
      ...prev,
      paragraphs: prev.paragraphs.map((p, idx) =>
        idx === pIdx
          ? {
              ...p,
              subparagraphs: p.subparagraphs.map((s, j) =>
                j === sIdx
                  ? { ...s, items: [...s.items, { id: makeId(), text: "" }] }
                  : s
              ),
            }
          : p
      ),
    }));
  };

  const updateSubItemText = (pIdx: number, sIdx: number, iIdx: number, text: string) => {
    clearFeedback();
    setMemo((prev) => ({
      ...prev,
      paragraphs: prev.paragraphs.map((p, idx) =>
        idx === pIdx
          ? {
              ...p,
              subparagraphs: p.subparagraphs.map((s, j) =>
                j === sIdx
                  ? {
                      ...s,
                      items: s.items.map((it, k) => (k === iIdx ? { ...it, text } : it)),
                    }
                  : s
              ),
            }
          : p
      ),
    }));
  };

  const moveSubItem = (pIdx: number, sIdx: number, iIdx: number, direction: -1 | 1) => {
    clearFeedback();
    setMemo((prev) => ({
      ...prev,
      paragraphs: prev.paragraphs.map((p, idx) => {
        if (idx !== pIdx) return p;
        return {
          ...p,
          subparagraphs: p.subparagraphs.map((s, j) => {
            if (j !== sIdx) return s;
            const target = iIdx + direction;
            if (target < 0 || target >= s.items.length) return s;
            const items = [...s.items];
            const [moved] = items.splice(iIdx, 1);
            items.splice(target, 0, moved);
            return { ...s, items };
          }),
        };
      }),
    }));
  };

  const removeSubItem = (pIdx: number, sIdx: number, iIdx: number) => {
    clearFeedback();
    setMemo((prev) => ({
      ...prev,
      paragraphs: prev.paragraphs.map((p, idx) =>
        idx === pIdx
          ? {
              ...p,
              subparagraphs: p.subparagraphs.map((s, j) =>
                j === sIdx
                  ? { ...s, items: s.items.filter((_, k) => k !== iIdx) }
                  : s
              ),
            }
          : p
      ),
    }));
  };

  const handleReset = () => {
    const fresh = createEmptyMemo();
    setMemo(fresh);
    setShowThruField(false);
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  const handleExport = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!memo.isMemorandumForRecord && !memo.memoFor.trim()) {
      setErrorMsg('Please enter who the memorandum is for, or select "MEMORANDUM FOR RECORD".');
      return;
    }

    if (!memo.subject.trim()) {
      setErrorMsg("Please enter a Subject before exporting.");
      return;
    }

    const hasBodyContent = memo.paragraphs.some(
      (p) =>
        p.text.trim() !== "" ||
        p.subparagraphs.some(
          (s) => s.text.trim() !== "" || s.items.some((it) => it.text.trim() !== "")
        )
    );

    if (!hasBodyContent) {
      setErrorMsg("Please write at least one paragraph before exporting.");
      return;
    }

    setIsExporting(true);
    try {
      await downloadGeneralMemo(memo);
      setSuccessMsg("Memorandum exported to Word (.docx) with AR 25-50 formatting.");
    } catch (err) {
      setErrorMsg("Failed to export memorandum: " + (err instanceof Error ? err.message : String(err)));
    } finally {
      setIsExporting(false);
    }
  };

  // Compute live preview active paragraphs & numbering
  const activeParagraphs: MemoParagraph[] = memo.paragraphs
    .map((p) => {
      const activeSubs: MemoSubParagraph[] = p.subparagraphs
        .map((s) => ({
          ...s,
          items: s.items.filter((it) => it.text.trim() !== ""),
        }))
        .filter((s) => s.text.trim() !== "" || s.items.length > 0);
      return { ...p, subparagraphs: activeSubs };
    })
    .filter((p) => p.text.trim() !== "" || p.subparagraphs.length > 0);

  const shouldNumberMain =
    activeParagraphs.length > 1 ||
    (activeParagraphs.length === 1 && activeParagraphs[0].subparagraphs.length > 0) ||
    Boolean(memo.numberSingleParagraph);

  const displayOfficeSymbol = memo.officeSymbol.trim() || "ANAB";
  const displayDate = memo.memoDate.trim() || formatTodayMilitary();
  const displayThru = memo.memoThru?.trim()
    ? /^MEMORANDUM\s+THRU\b/i.test(memo.memoThru.trim())
      ? memo.memoThru.trim()
      : `MEMORANDUM THRU ${memo.memoThru.trim()}`
    : "";
  const displayMemoFor = memo.isMemorandumForRecord
    ? "MEMORANDUM FOR RECORD"
    : /^MEMORANDUM\s+FOR\b/i.test(memo.memoFor.trim())
    ? memo.memoFor.trim()
    : `MEMORANDUM FOR ${memo.memoFor.trim() || "[Recipient]"}`;
  const cleanSubjectText = ensureTwoSpacesAfterSentence(
    (memo.subject || "").trim().replace(/^SUBJECT:\s*/i, "").trim()
  );

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Page Title & Quick Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
            <FileText className="w-5 h-5 text-emerald-500" />
            Army Memorandum Builder
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Build AR 25-50 memorandums using official TUSAB letterhead, numbered paragraphs, subparagraphs (a, b), nested (1) items, and two spaces after sentence periods.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto shrink-0">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-700 font-semibold text-xs rounded transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
          <button
            type="button"
            disabled={isExporting}
            onClick={handleExport}
            className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-500 hover:bg-emerald-600 disabled:opacity-60 text-slate-950 font-bold text-xs rounded shadow-lg shadow-emerald-500/10 active:scale-95 transition-all cursor-pointer"
          >
            <Download className="w-4 h-4" />
            {isExporting ? "Exporting..." : "Export Word Memo (.docx)"}
          </button>
        </div>
      </div>

      {/* Feedback Banners */}
      {errorMsg && (
        <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-lg text-rose-300 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-lg text-emerald-300 text-xs flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0 text-emerald-400" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Main Two-Column Builder & Live Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Form Inputs */}
        <div className="lg:col-span-7 space-y-5">
          {/* 1. Header Metadata */}
          <section className="bg-slate-900 border border-slate-800 rounded-lg p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                1. Memorandum Header
              </h3>
              <button
                type="button"
                onClick={() => {
                  setShowThruField((prev) => {
                    const next = !prev;
                    if (!next) {
                      setMemo((m) => ({ ...m, memoThru: "" }));
                    }
                    return next;
                  });
                }}
                className="text-[11px] font-semibold text-slate-400 hover:text-emerald-400 transition-colors cursor-pointer"
              >
                {showThruField ? "Remove THRU line" : "+ Add THRU line"}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Office Symbol
                </label>
                <input
                  type="text"
                  value={memo.officeSymbol}
                  onChange={(e) => {
                    clearFeedback();
                    setMemo((prev) => ({ ...prev, officeSymbol: e.target.value }));
                  }}
                  placeholder="ANAB"
                  className="w-full bg-slate-950 border border-slate-800 rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 font-mono"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-medium text-slate-300">
                    Date
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      clearFeedback();
                      setMemo((prev) => ({ ...prev, memoDate: formatTodayMilitary() }));
                    }}
                    className="text-[10px] text-emerald-400 hover:text-emerald-300 flex items-center gap-1 font-semibold cursor-pointer"
                  >
                    <Calendar className="w-3 h-3" />
                    Today
                  </button>
                </div>
                <input
                  type="text"
                  value={memo.memoDate}
                  onChange={(e) => {
                    clearFeedback();
                    setMemo((prev) => ({ ...prev, memoDate: e.target.value }));
                  }}
                  placeholder="e.g. 17 December 2026"
                  className="w-full bg-slate-950 border border-slate-800 rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            {showThruField && (
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  MEMORANDUM THRU <span className="text-slate-500">(Optional)</span>
                </label>
                <input
                  type="text"
                  value={memo.memoThru || ""}
                  onChange={(e) => {
                    clearFeedback();
                    setMemo((prev) => ({ ...prev, memoThru: e.target.value }));
                  }}
                  placeholder="e.g. Command Sergeant Major, The U.S. Army Band"
                  className="w-full bg-slate-950 border border-slate-800 rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
            )}

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                <label className="block text-xs font-medium text-slate-300">
                  MEMORANDUM FOR <span className="text-emerald-400">*</span>
                </label>
                <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={memo.isMemorandumForRecord}
                    onChange={(e) => {
                      clearFeedback();
                      setMemo((prev) => ({
                        ...prev,
                        isMemorandumForRecord: e.target.checked,
                      }));
                    }}
                    className="rounded border-slate-700 bg-slate-950 text-emerald-500 focus:ring-emerald-500 cursor-pointer"
                  />
                  <span>MEMORANDUM FOR RECORD</span>
                </label>
              </div>
              <input
                type="text"
                disabled={memo.isMemorandumForRecord}
                value={memo.isMemorandumForRecord ? "RECORD" : memo.memoFor}
                onChange={(e) => {
                  clearFeedback();
                  setMemo((prev) => ({ ...prev, memoFor: e.target.value }));
                }}
                placeholder='e.g. Members of the U.S. Army Band "Pershing&apos;s Own"'
                className="w-full bg-slate-950 border border-slate-800 rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 disabled:opacity-50"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                SUBJECT <span className="text-emerald-400">*</span>
              </label>
              <input
                type="text"
                value={memo.subject}
                onChange={(e) => {
                  clearFeedback();
                  setMemo((prev) => ({ ...prev, subject: e.target.value }));
                }}
                placeholder="e.g. Request for Excusal from Unit Training"
                className="w-full bg-slate-950 border border-slate-800 rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
              />
              <span className="text-[10px] text-slate-500 mt-1 block">
                Exported as <span className="font-mono text-slate-400">SUBJECT:  ...</span> (two spaces after colon) and shown on page 2+ continuation headers.
              </span>
            </div>
          </section>

          {/* 2. Body Paragraphs & Subparagraphs */}
          <section className="bg-slate-900 border border-slate-800 rounded-lg p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                  2. Body Paragraphs &amp; Subparagraphs
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Hierarchy: Main Paragraphs (1., 2.) → Subparagraphs (a., b.) → Numbered Sub-items ((1), (2)).
                </p>
              </div>
              <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-400 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={Boolean(memo.numberSingleParagraph)}
                  onChange={(e) =>
                    setMemo((prev) => ({ ...prev, numberSingleParagraph: e.target.checked }))
                  }
                  className="rounded border-slate-700 bg-slate-950 text-emerald-500 focus:ring-emerald-500 cursor-pointer"
                />
                <span>Number single standalone paragraph</span>
              </label>
            </div>

            <div className="space-y-4">
              {memo.paragraphs.map((para, pIdx) => {
                const paraNumber = pIdx + 1;
                const isSingleStandalone =
                  memo.paragraphs.length === 1 &&
                  para.subparagraphs.length === 0 &&
                  !memo.numberSingleParagraph;

                return (
                  <div
                    key={para.id}
                    className="bg-slate-950/70 border border-slate-800 rounded-lg p-4 space-y-3"
                  >
                    {/* Main Paragraph Controls */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono font-bold text-emerald-400">
                          {isSingleStandalone ? "Paragraph 1 (Unnumbered)" : `Paragraph ${paraNumber}.`}
                        </span>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => moveParagraph(pIdx, -1)}
                          disabled={pIdx === 0}
                          title="Move paragraph up"
                          className="p-1.5 rounded text-slate-400 hover:text-white hover:bg-slate-800 disabled:opacity-30 cursor-pointer transition-colors"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveParagraph(pIdx, 1)}
                          disabled={pIdx === memo.paragraphs.length - 1}
                          title="Move paragraph down"
                          className="p-1.5 rounded text-slate-400 hover:text-white hover:bg-slate-800 disabled:opacity-30 cursor-pointer transition-colors"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => addSubparagraph(pIdx)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 ml-1 text-[11px] font-semibold bg-slate-800 hover:bg-slate-700 text-emerald-400 rounded transition-colors cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                          Add {para.subparagraphs.length === 0 ? "Subparagraphs (a. & b.)" : `Subparagraph (${indexToSubparagraphLetter(para.subparagraphs.length)}.)`}
                        </button>
                        <button
                          type="button"
                          onClick={() => removeParagraph(pIdx)}
                          title="Remove paragraph"
                          className="p-1.5 ml-1 rounded text-slate-500 hover:text-rose-400 hover:bg-slate-800 cursor-pointer transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <textarea
                      rows={3}
                      value={para.text}
                      onChange={(e) => updateParagraphText(pIdx, e.target.value)}
                      placeholder={`Enter Paragraph ${paraNumber} text (two spaces after periods are applied automatically)...`}
                      className="w-full bg-slate-900 border border-slate-700 rounded-md p-2.5 text-xs text-white focus:outline-none focus:border-emerald-500 placeholder:text-slate-500 leading-relaxed"
                    />

                    {/* Level 2: Subparagraphs (a., b., c.) */}
                    {para.subparagraphs.length > 0 && (
                      <div className="pl-4 sm:pl-6 space-y-3 pt-1 border-t border-slate-800/80">
                        {para.subparagraphs.map((sub, sIdx) => {
                          const letter = indexToSubparagraphLetter(sIdx);
                          return (
                            <div
                              key={sub.id}
                              className="bg-slate-900/90 border border-slate-800 rounded-md p-3 space-y-2.5"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-xs font-mono font-bold text-sky-400">
                                  Subparagraph {letter}.
                                </span>

                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => moveSubparagraph(pIdx, sIdx, -1)}
                                    disabled={sIdx === 0}
                                    title="Move subparagraph up"
                                    className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800 disabled:opacity-30 cursor-pointer transition-colors"
                                  >
                                    <ArrowUp className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => moveSubparagraph(pIdx, sIdx, 1)}
                                    disabled={sIdx === para.subparagraphs.length - 1}
                                    title="Move subparagraph down"
                                    className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800 disabled:opacity-30 cursor-pointer transition-colors"
                                  >
                                    <ArrowDown className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => addSubItem(pIdx, sIdx)}
                                    className="inline-flex items-center gap-1 px-2 py-1 ml-1 text-[11px] font-semibold bg-slate-800 hover:bg-slate-700 text-sky-300 rounded transition-colors cursor-pointer"
                                  >
                                    <Plus className="w-3 h-3" />
                                    Add ({sub.items.length + 1})
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => removeSubparagraph(pIdx, sIdx)}
                                    title={
                                      para.subparagraphs.length <= 2
                                        ? "Remove subparagraphs a. and b. (AR 25-50 requires at least two)"
                                        : "Remove subparagraph"
                                    }
                                    className="p-1 ml-1 rounded text-slate-500 hover:text-rose-400 hover:bg-slate-800 cursor-pointer transition-colors"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </div>
                              </div>

                              <textarea
                                rows={2}
                                value={sub.text}
                                onChange={(e) => updateSubparagraphText(pIdx, sIdx, e.target.value)}
                                placeholder={
                                  sIdx === 1
                                    ? 'Enter Subparagraph b. text (AR 25-50 requires at least two subparagraphs — if there is an "a.", there must also be a "b.")...'
                                    : `Enter Subparagraph ${letter}. text...`
                                }
                                className="w-full bg-slate-950 border border-slate-700 rounded-md p-2 text-xs text-white focus:outline-none focus:border-emerald-500 placeholder:text-slate-500 leading-relaxed"
                              />

                              {/* Level 3: Numbered in Parentheses ((1), (2), (3)) */}
                              {sub.items.length > 0 && (
                                <div className="pl-4 sm:pl-6 space-y-2 pt-1 border-t border-slate-800/70">
                                  {sub.items.map((item, iIdx) => (
                                    <div key={item.id} className="space-y-1">
                                      <div className="flex items-center justify-between gap-2">
                                        <span className="text-[11px] font-mono font-semibold text-amber-300">
                                          ({iIdx + 1})
                                        </span>
                                        <div className="flex items-center gap-1">
                                          <button
                                            type="button"
                                            onClick={() => moveSubItem(pIdx, sIdx, iIdx, -1)}
                                            disabled={iIdx === 0}
                                            title="Move item up"
                                            className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
                                          >
                                            <ArrowUp className="w-3 h-3" />
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => moveSubItem(pIdx, sIdx, iIdx, 1)}
                                            disabled={iIdx === sub.items.length - 1}
                                            title="Move item down"
                                            className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
                                          >
                                            <ArrowDown className="w-3 h-3" />
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => removeSubItem(pIdx, sIdx, iIdx)}
                                            title="Remove sub-item"
                                            className="p-1 rounded text-slate-500 hover:text-rose-400 hover:bg-slate-800 cursor-pointer"
                                          >
                                            <Trash2 className="w-3 h-3" />
                                          </button>
                                        </div>
                                      </div>
                                      <textarea
                                        rows={2}
                                        value={item.text}
                                        onChange={(e) =>
                                          updateSubItemText(pIdx, sIdx, iIdx, e.target.value)
                                        }
                                        placeholder={`Enter (${iIdx + 1}) sub-paragraph text...`}
                                        className="w-full bg-slate-950 border border-slate-700 rounded-md p-2 text-xs text-white focus:outline-none focus:border-emerald-500 placeholder:text-slate-500 leading-relaxed"
                                      />
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={addParagraph}
              className="w-full py-2.5 border border-dashed border-slate-700 hover:border-emerald-500/60 hover:bg-slate-800/40 rounded-lg text-xs font-semibold text-emerald-400 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add Paragraph ({memo.paragraphs.length + 1}.)
            </button>
          </section>

          {/* 3. Signature Authority Block */}
          <section className="bg-slate-900 border border-slate-800 rounded-lg p-5 space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-400 border-b border-slate-800 pb-3">
              3. Authority / Signature Block
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Signer Name (ALL CAPS)
                </label>
                <input
                  type="text"
                  value={memo.signerNameCaps}
                  onChange={(e) => {
                    clearFeedback();
                    setMemo((prev) => ({ ...prev, signerNameCaps: e.target.value }));
                  }}
                  placeholder="e.g. JANE D. DOE"
                  className="w-full bg-slate-950 border border-slate-800 rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 uppercase"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Rank &amp; Branch
                </label>
                <input
                  type="text"
                  value={memo.signerRank}
                  onChange={(e) => {
                    clearFeedback();
                    setMemo((prev) => ({ ...prev, signerRank: e.target.value }));
                  }}
                  placeholder="e.g. SFC, USA"
                  className="w-full bg-slate-950 border border-slate-800 rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Title <span className="text-slate-500">(Optional)</span>
                </label>
                <input
                  type="text"
                  value={memo.signerTitle}
                  onChange={(e) => {
                    clearFeedback();
                    setMemo((prev) => ({ ...prev, signerTitle: e.target.value }));
                  }}
                  placeholder="e.g. TUSAB Training NCOIC"
                  className="w-full bg-slate-950 border border-slate-800 rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>
          </section>

          {/* Bottom Export Action Bar */}
          <div className="bg-slate-900 border border-slate-800 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="text-xs">
              {errorMsg ? (
                <span className="text-rose-300 flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
                  <span>{errorMsg}</span>
                </span>
              ) : successMsg ? (
                <span className="text-emerald-300 flex items-center gap-1.5">
                  <Check className="w-4 h-4 shrink-0 text-emerald-400" />
                  <span>{successMsg}</span>
                </span>
              ) : (
                <span className="text-slate-400">
                  Ready to generate your AR 25-50 formatted Word memorandum?
                </span>
              )}
            </div>

            <div className="flex items-center gap-2.5 self-end sm:self-auto shrink-0">
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-950 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-700 font-semibold text-xs rounded transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
              <button
                type="button"
                disabled={isExporting}
                onClick={handleExport}
                className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-500 hover:bg-emerald-600 disabled:opacity-60 text-slate-950 font-bold text-xs rounded shadow-lg shadow-emerald-500/10 active:scale-95 transition-all cursor-pointer"
              >
                <Download className="w-4 h-4" />
                {isExporting ? "Exporting..." : "Export Word Memo (.docx)"}
              </button>
            </div>
          </div>
        </div>

        {/* Right Column: Live AR 25-50 Preview */}
        <div className="lg:col-span-5 lg:sticky lg:top-6 space-y-3">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Live AR 25-50 Preview
            </span>
            <span className="text-[11px] text-slate-500">
              Arial 12pt · Two spaces after periods
            </span>
          </div>

          <div className="bg-white text-slate-900 rounded-lg border border-slate-300 shadow-xl p-6 sm:p-8 text-[12px] leading-[1.35] font-sans select-text max-h-[78vh] overflow-y-auto">
            {/* Unit Letterhead */}
            <div className="text-center mb-5 leading-tight">
              <div className="font-bold text-[12px] tracking-wide">DEPARTMENT OF THE ARMY</div>
              <div className="font-bold text-[9px]">THE UNITED STATES ARMY BAND &quot;PERSHING&apos;S OWN&quot;</div>
              <div className="font-bold text-[9px]">400 McNAIR ROAD</div>
              <div className="font-bold text-[9px]">FORT MYER, VA 22211</div>
            </div>

            {/* Office Symbol & Date */}
            <div className="flex items-baseline justify-between mb-4">
              <span className="whitespace-pre-wrap">{displayOfficeSymbol}</span>
              <span className="whitespace-pre-wrap">{displayDate}</span>
            </div>

            {/* THRU / FOR / SUBJECT */}
            <div className="space-y-3 mb-5">
              {displayThru && <div className="whitespace-pre-wrap">{displayThru}</div>}
              <div className="whitespace-pre-wrap">{displayMemoFor}</div>
              <div className="whitespace-pre-wrap">
                {`SUBJECT:  ${cleanSubjectText || "[Subject Line]"}`}
              </div>
            </div>

            {/* Body Paragraphs */}
            <div className="space-y-3 mb-10">
              {activeParagraphs.length === 0 ? (
                <p className="text-slate-400 italic">
                  Start typing in Paragraph 1 to preview formatted memorandum text...
                </p>
              ) : (
                activeParagraphs.map((para, pIdx) => {
                  const rawMain = para.text.trim().replace(/^\d+\.\s*/, "");
                  const formattedMain = ensureTwoSpacesAfterSentence(rawMain);
                  const mainLine = shouldNumberMain
                    ? `${pIdx + 1}.  ${formattedMain}`
                    : formattedMain;

                  return (
                    <React.Fragment key={para.id}>
                      <p className="whitespace-pre-wrap">{mainLine}</p>

                      {para.subparagraphs.map((sub, sIdx) => {
                        const letter = indexToSubparagraphLetter(sIdx);
                        const rawSub = sub.text.trim().replace(/^[a-z]+\.\s*/i, "");
                        const formattedSub = ensureTwoSpacesAfterSentence(rawSub);
                        const subLine = `${letter}.  ${formattedSub}`;

                        return (
                          <React.Fragment key={sub.id}>
                            <p className="whitespace-pre-wrap indent-[18pt]">
                              {subLine}
                            </p>

                            {sub.items.map((item, iIdx) => {
                              const rawItem = item.text.trim().replace(/^\(\d+\)\s*/, "");
                              const formattedItem = ensureTwoSpacesAfterSentence(rawItem);
                              const itemLine = `(${iIdx + 1})  ${formattedItem}`;

                              return (
                                <p
                                  key={item.id}
                                  className="whitespace-pre-wrap indent-[36pt]"
                                >
                                  {itemLine}
                                </p>
                              );
                            })}
                          </React.Fragment>
                        );
                      })}
                    </React.Fragment>
                  );
                })
              )}
            </div>

            {/* Signature Block */}
            {(memo.signerNameCaps.trim() || memo.signerRank.trim() || memo.signerTitle.trim()) && (
              <div className="ml-[48%] pt-2 leading-snug">
                {memo.signerNameCaps.trim() && (
                  <div className="whitespace-pre-wrap">{memo.signerNameCaps.trim().toUpperCase()}</div>
                )}
                {memo.signerRank.trim() && (
                  <div className="whitespace-pre-wrap">{memo.signerRank.trim()}</div>
                )}
                {memo.signerTitle.trim() && (
                  <div className="whitespace-pre-wrap">{memo.signerTitle.trim()}</div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
