import { listFamilyLinks } from "@/lib/photos/family";
import { handle } from "@/lib/photos/handler";

export const GET = () => handle(listFamilyLinks);
