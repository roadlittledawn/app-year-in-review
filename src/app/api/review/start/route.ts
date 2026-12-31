import { handle } from "@/lib/photos/handler";
import { startShow } from "@/lib/photos/service";

export const POST = () => handle(startShow);
