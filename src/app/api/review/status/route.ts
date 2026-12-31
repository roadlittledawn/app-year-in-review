import { handle } from "@/lib/photos/handler";
import { getStatus } from "@/lib/photos/service";

export const GET = () => handle(getStatus);
