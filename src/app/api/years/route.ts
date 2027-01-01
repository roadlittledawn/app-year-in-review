import { handle, readJson } from "@/lib/photos/handler";
import { listYears, startYear } from "@/lib/photos/years";

export const GET = () => handle((s) => listYears(s));

export const POST = (request: Request) => handle(async (s) => startYear(s, await readJson(request)));
