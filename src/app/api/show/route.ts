import { handle } from "@/lib/photos/handler";
import { getShow } from "@/lib/photos/service";

export const GET = () => handle(getShow);
