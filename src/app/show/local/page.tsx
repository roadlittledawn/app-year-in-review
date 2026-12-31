import type { Metadata } from "next";
import { LocalShow } from "./local-show";

export const metadata: Metadata = { title: "Play from this Mac · Year in Review" };

export default function LocalShowPage() {
  return <LocalShow />;
}
