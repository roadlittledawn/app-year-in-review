import { handleYear, type YearContext } from "@/lib/photos/handler";
import { startShow } from "@/lib/photos/service";

export const POST = (_request: Request, context: YearContext) => handleYear(context, startShow);
