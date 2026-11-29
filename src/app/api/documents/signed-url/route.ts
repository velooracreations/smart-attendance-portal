import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getApiAuthContext } from "@/lib/security/rbac";

export async function GET(request: Request) {
  const auth = await getApiAuthContext();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { searchParams } = new URL(request.url);
  const path = searchParams.get("path");

  if (!path || path.includes("..")) {
    return NextResponse.json({ error: "Invalid document path" }, { status: 400 });
  }

  const isOwner = path.startsWith(`${auth.userId}/`);
  const isAdmin = auth.profile.role === "ADMIN";

  if (!isOwner && !isAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const supabase = await createClient();
  const { data, error } = await supabase.storage
    .from("portal-documents")
    .createSignedUrl(path, 300);

  if (error || !data?.signedUrl) {
    return NextResponse.json(
      { error: error?.message ?? "Failed to generate signed URL" },
      { status: 500 }
    );
  }

  return NextResponse.json({ url: data.signedUrl });
}
