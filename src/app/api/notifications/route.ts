import { problemResponse } from "@/lib/problem";

export async function POST() {
  return problemResponse({
    status: 501,
    title: "Not Implemented",
    detail: "Email alerts are not supported.",
  });
}
