import { BadRequestException, type PipeTransform } from "@nestjs/common";
import type { ZodType } from "zod";

export class ZodValidationPipe<T> implements PipeTransform<unknown, T> {
  constructor(private readonly schema: ZodType<T>) {}

  transform(value: unknown): T {
    const parsed = this.schema.safeParse(value);
    if (!parsed.success) {
      const errors: Record<string, string[]> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path.join(".") || "_root";
        errors[key] = [...(errors[key] ?? []), issue.message];
      }
      throw new BadRequestException({
        title: "Datos inválidos",
        detail: "Revisá los campos enviados e intentá nuevamente.",
        errors,
      });
    }
    return parsed.data;
  }
}
