import { handleYear, type YearContext } from "@/lib/photos/handler";
import { getShow } from "@/lib/photos/service";

export const GET = (_request: Request, context: YearContext) => handleYear(context, getShow);
