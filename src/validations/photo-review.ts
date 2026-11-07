import { z } from "zod";

export const redactionBoxSchema = z.object({
  x: z.number().int().min(0).max(1600),
  y: z.number().int().min(0).max(1600),
  width: z.number().int().min(1).max(1600),
  height: z.number().int().min(1).max(1600),
}).strict();

export const finalizePhotoSchema = z.object({
  receipt: z.string().min(1).max(4096),
  boxes: z.array(redactionBoxSchema).max(100),
});

export type RedactionBox = z.infer<typeof redactionBoxSchema>;
export type RecognizedLine = { text: string; box: RedactionBox; words?: { text: string; box: RedactionBox }[] };

export type AnalyzedPhoto = {
  image: string;
  receipt: string;
  width: number;
  height: number;
  redactionCount: number;
  automaticBoxes?: RedactionBox[];
};
