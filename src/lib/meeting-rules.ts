import { z } from "zod";

export const NOTES_MAX = 20_000;
export const SUMMARY_MAX = 5_000;
export const TITLE_MAX = 500;
export const TEXT_MAX = 2_000;
export const ITEMS_MAX = 100;

export const PRIORITIES = ["low", "medium", "high"] as const;
export const REQUIREMENT_TYPES = ["new", "change"] as const;
export type Priority = (typeof PRIORITIES)[number];
export type RequirementType = (typeof REQUIREMENT_TYPES)[number];

function normalize(text: string): string {
  return text.toLowerCase().replace(/\s+/g, " ").trim();
}

/** A quote counts only if it appears in the notes, ignoring letter case and spacing. */
export function quoteFound(quote: string | null, notes: string): boolean {
  const needle = normalize(quote ?? "");
  return needle !== "" && normalize(notes).includes(needle);
}

/** A real calendar date written as YYYY-MM-DD. */
export function isISODate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

function isTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

const notes = z
  .string()
  .max(NOTES_MAX, "Notes can be at most 20,000 characters.")
  .refine((v) => v.trim() !== "", "Paste your meeting notes first.");
const meetingDate = z.string().refine(isISODate, "Choose the meeting date.");
const sourceQuote = z.string().max(TEXT_MAX).nullable();

export const extractInputSchema = z.object({
  notes,
  meetingDate,
  timezone: z.string().max(100).refine(isTimeZone, "Unknown timezone."),
});

export const saveInputSchema = z.object({
  meetingId: z.uuid(),
  client: z.discriminatedUnion("kind", [
    z.object({ kind: z.literal("existing"), id: z.uuid(), projectId: z.uuid().nullable() }),
    z.object({ kind: z.literal("new"), name: z.string().trim().min(1).max(200) }),
  ]),
  meetingDate,
  notes,
  summary: z.string().trim().max(SUMMARY_MAX),
  tasks: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(TITLE_MAX),
        dueDate: z.string().refine(isISODate).nullable(),
        priority: z.enum(PRIORITIES),
        sourceQuote,
      }),
    )
    .max(ITEMS_MAX),
  decisions: z
    .array(z.object({ text: z.string().trim().min(1).max(TEXT_MAX), sourceQuote }))
    .max(ITEMS_MAX),
  requirements: z
    .array(
      z.object({
        text: z.string().trim().min(1).max(TEXT_MAX),
        type: z.enum(REQUIREMENT_TYPES),
        sourceQuote,
      }),
    )
    .max(ITEMS_MAX),
});

export type ExtractInput = z.infer<typeof extractInputSchema>;
export type SaveInput = z.infer<typeof saveInputSchema>;

export type Extraction = {
  clientId: string | null;
  clientName: string | null;
  summary: string;
  tasks: {
    title: string;
    dueDate: string | null;
    priority: Priority;
    sourceQuote: string;
    quoteVerified: boolean;
  }[];
  decisions: { text: string; sourceQuote: string; quoteVerified: boolean }[];
  requirements: {
    text: string;
    type: RequirementType;
    sourceQuote: string;
    quoteVerified: boolean;
  }[];
};
