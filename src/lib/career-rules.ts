// Shared by server and client code: keep this file free of server-only imports.
export const EMPLOYMENT_TYPES = ["Full-time", "Part-time", "Contract", "Internship"] as const;
export const CAREER_TITLE_MAX = 120;
export const CAREER_DESC_MIN = 10;
export const CAREER_DESC_MAX = 5000;

export type Career = {
  id: string;
  title: string;
  department: string | null;
  location: string | null;
  employment_type: string | null;
  description: string;
  is_open: boolean;
  created_at: string;
};

export const CAREER_COLUMNS = "id,title,department,location,employment_type,description,is_open,created_at";
