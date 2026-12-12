export type Role = "ADMIN" | "USER";

export interface User {
  id: string;
  email: string;
  name?: string | null;
  role: Role;
  createdAt: Date;
  updatedAt: Date;
}

export type ReportType = "INCOME" | "EXPENSE";
export type ReportStatus = "DRAFT" | "SUBMITTED" | "APPROVED" | "REJECTED";

export type ReportCategory =
  | "GAJI_TUNJANGAN"
  | "OPERASIONAL"
  | "MARKETING"
  | "INFRASTRUKTUR"
  | "PAJAK"
  | "INVESTASI"
  | "LAIN_LAIN";

export const REPORT_CATEGORIES: ReportCategory[] = [
  "GAJI_TUNJANGAN",
  "OPERASIONAL",
  "MARKETING",
  "INFRASTRUKTUR",
  "PAJAK",
  "INVESTASI",
  "LAIN_LAIN",
];

export const REPORT_CATEGORY_LABEL: Record<ReportCategory, string> = {
  GAJI_TUNJANGAN: "Gaji & Tunjangan",
  OPERASIONAL: "Operasional",
  MARKETING: "Marketing",
  INFRASTRUKTUR: "Infrastruktur",
  PAJAK: "Pajak",
  INVESTASI: "Investasi",
  LAIN_LAIN: "Lain-lain",
};

export interface FinancialReport {
  id: string;
  title: string;
  description?: string | null;
  type: ReportType;
  amount: number;
  date: Date;
  status: ReportStatus;
  category?: ReportCategory | null;
  userId: string;
  notes?: string | null;
  createdAt: Date;
  updatedAt: Date;
  user?: User | null;
}
