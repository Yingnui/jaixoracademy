import { z } from "zod";

export const assessmentStartSchema = z.object({
  schoolId: z.uuid(),
  roomChoiceId: z.uuid(),
  grade: z.enum(["ป.5", "ป.6"]),
  phase: z.enum(["before", "after"]).default("before"),
  seriesId: z.uuid().nullable().optional(),
});

export const answerResponseSchema = z.union([
  z.object({ option_id: z.string().min(1).max(40) }).strict(),
  z.object({ value: z.boolean() }).strict(),
  z.object({ text: z.string().max(500) }).strict(),
]);

export const answerSaveSchema = z.object({
  attemptId: z.uuid(),
  itemId: z.uuid(),
  response: answerResponseSchema,
});

export const flagSchema = z.object({
  attemptId: z.uuid(),
  itemId: z.uuid(),
  flagged: z.boolean(),
});

export const prioritiesSchema = z.object({
  attemptId: z.uuid(),
  skillCodes: z.array(z.string().min(2).max(80)).max(3),
});

export const followUpSchema = z.object({ seriesId: z.uuid() });

export const sampleCloneSchema = z.discriminatedUnion("scope", [
  z.object({ setId: z.uuid(), scope: z.literal("central") }).strict(),
  z
    .object({
      setId: z.uuid(),
      scope: z.literal("school_room"),
      schoolId: z.uuid(),
      roomChoiceId: z.uuid(),
    })
    .strict(),
]);

export type ExamRoomChoice = {
  id: string;
  schoolId: string;
  label: string;
  requiresConfirmation: boolean;
};

export type ExamTargets = {
  schools: { id: string; label: string }[];
  roomChoices: ExamRoomChoice[];
};

export const fallbackExamTargets: ExamTargets = {
  schools: [{ id: "d1000000-0000-7000-8000-000000000001", label: "โรงเรียนสระบุรีวิทยาคม" }],
  roomChoices: [
    {
      id: "d2000000-0000-7000-8000-000000000001",
      schoolId: "d1000000-0000-7000-8000-000000000001",
      label: "ห้องเรียนทั่วไป",
      requiresConfirmation: true,
    },
    {
      id: "d2000000-0000-7000-8000-000000000002",
      schoolId: "d1000000-0000-7000-8000-000000000001",
      label: "ห้องเรียนพิเศษ (ยืนยันประเภทกับครู)",
      requiresConfirmation: true,
    },
    {
      id: "d2000000-0000-7000-8000-000000000003",
      schoolId: "d1000000-0000-7000-8000-000000000001",
      label: "ยังไม่แน่ใจ",
      requiresConfirmation: true,
    },
  ],
};

export const subjectLabels: Record<string, string> = {
  math: "คณิตศาสตร์",
  science: "วิทยาศาสตร์",
  thai: "ภาษาไทย",
  english: "ภาษาอังกฤษ",
};

export const phaseLabels = { before: "ก่อนเรียน", after: "หลังเรียน" } as const;
