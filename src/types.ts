export interface Duty {
  id: string;
  category: string;
  jobTitle: string;
  lastName: string;
  rank: string;
  dateStarted: string;
  termLength: string;
  termEndDate: string;
  elementOrGroup: string;
  tierLevel: number | null; // 1, 2, 3, 4, or null for N/A or empty
  specialized: boolean; // true if specialized with no term limit, false otherwise
  dutyType: "EL" | "U" | "N/A"; // Element (EL) or Unit (U) duty
  isCommandAppointed?: boolean; // true if the duty is Command Appointed (blue in spreadsheet)
  isNonTiered?: boolean; // true if the duty is Command Appointed but Non-Tiered
  scopeOfResponsibilities?: string; // Optional description of responsibilities
  seniorRaterAbbreviation?: string; // Optional senior rater abbreviation
  updatedAt?: string; // ISO timestamp of last modification
}

export interface SoldierSummary {
  lastName: string;
  rank: string;
  duties: Duty[];
  tierAggregate: number;
  maxTierAggregate: number | null; // null for ranks with no recommended limit
  isOverloaded: boolean;
}

export interface FilterOptions {
  searchQuery: string;
  shopFilter: string; // "All" or e.g. "element:CT", "category:Auditions", etc.
  overloadFilter: "all" | "overloaded" | "normal";
}

export interface UpdateRequest {
  id: string;
  dutyId: string;
  category: string;
  jobTitle: string;
  currentLastName: string;
  currentRank: string;
  currentDateStarted: string;
  currentScopeOfResponsibilities?: string;
  requestedLastName: string;
  requestedRank: string;
  requestedDateStarted: string;
  requestor: string;
  requestorEmail?: string;
  requestedScopeOfResponsibilities: string;
  isNewHire: boolean;
  isCsmApproved: boolean;
  justification?: string;
  status: "pending" | "approved" | "rejected";
  createdAt: string;
  updatedAt?: string;
  currentJobTitle?: string;
  requestedJobTitle?: string;
  currentTierLevel?: number | null;
  requestedTierLevel?: number | null;
  currentIsCommandAppointed?: boolean;
  requestedIsCommandAppointed?: boolean;
}

export interface ShopRelationship {
  id: string; // parentShop
  parentShop: string;
  subShops: string[];
}

export interface VacancyDraft {
  id?: string;
  dutyId: string;
  positionTitle: string;
  shopName: string;
  bpTitle?: string;
  slots?: number | "multiple";
  tierLevel?: string;
  isSpecialty?: boolean;
  isCommandAppointed?: boolean;
  termDuration?: string;
  paragraph1CustomText?: string;
  paragraph4CustomText?: string;
  paragraph5CustomText?: string;
  additionalParagraphs?: string[];
  memoDate?: string;
  eligibilityRequirements?: string[];
  responsibilities?: string[];
  pocRankName?: string;
  pocEmail?: string;
  closeDeadlineDate?: string;
  signerNameCaps?: string;
  signerRank?: string;
  signerTitle?: string;
  status: "pending" | "reviewed" | "approved" | "rejected" | "filled";
  adminNotes?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface CustomShop {
  id?: string;
  name: string;
  manager?: string;
  managerRank?: string;
  managerEmail?: string;
  createdAt?: string;
}

export interface MemoSubSubParagraph {
  id: string;
  text: string;
}

export interface MemoSubParagraph {
  id: string;
  text: string;
  items: MemoSubSubParagraph[];
}

export interface MemoParagraph {
  id: string;
  text: string;
  subparagraphs: MemoSubParagraph[];
}

export interface GeneralMemoData {
  officeSymbol: string;
  memoDate: string;
  memoThru?: string;
  isMemorandumForRecord: boolean;
  memoFor: string;
  subject: string;
  numberSingleParagraph?: boolean;
  paragraphs: MemoParagraph[];
  signerNameCaps: string;
  signerRank: string;
  signerTitle: string;
}
