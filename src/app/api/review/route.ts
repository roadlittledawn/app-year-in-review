import { handle } from "@/lib/photos/handler";
import { getReview } from "@/lib/photos/service";

export const GET = () => handle(getReview);
