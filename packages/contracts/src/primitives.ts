import { z } from 'zod';

export const BP_MIN = 0;
export const BP_MAX = 10_000;

export const BasisPointsSchema = z.number().int().min(BP_MIN).max(BP_MAX);

export type BasisPoints = z.infer<typeof BasisPointsSchema>;
