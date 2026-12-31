import { z } from 'zod';
import { ErrorCodeSchema } from './errors.js';

export const ResponseMetaSchema = z
  .object({
    request_id: z.string().min(1),
    next_cursor: z.string().min(1).nullable(),
  })
  .strict();

export type ResponseMeta = z.infer<typeof ResponseMetaSchema>;

export function createSuccessEnvelopeSchema<TDataSchema extends z.ZodTypeAny>(
  dataSchema: TDataSchema,
) {
  return z
    .object({
      data: dataSchema,
      meta: ResponseMetaSchema,
    })
    .strict();
}

export interface SuccessEnvelope<TData> {
  readonly data: TData;
  readonly meta: ResponseMeta;
}

export const ErrorDetailSchema = z
  .object({
    field: z.string().min(1).optional(),
    reason: z.string().min(1),
  })
  .strict();

export type ErrorDetail = z.infer<typeof ErrorDetailSchema>;

export const ErrorPayloadSchema = z
  .object({
    code: ErrorCodeSchema,
    message: z.string().min(1),
    details: z.array(ErrorDetailSchema),
    request_id: z.string().min(1),
  })
  .strict();

export type ErrorPayload = z.infer<typeof ErrorPayloadSchema>;

export const ErrorEnvelopeSchema = z
  .object({
    error: ErrorPayloadSchema,
  })
  .strict();

export type ErrorEnvelope = z.infer<typeof ErrorEnvelopeSchema>;
