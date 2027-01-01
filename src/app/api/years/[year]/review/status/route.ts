import { handleYear, type YearContext } from "@/lib/photos/handler";
import { getStatus } from "@/lib/photos/service";

export const GET = (_request: Request, context: YearContext) => handleYear(context, getStatus);
