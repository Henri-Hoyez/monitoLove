import { recordBoundary } from "@/app/api/v1/ha/shared";

export async function POST(request: Request) {
  return recordBoundary(request, "sleepTime");
}
