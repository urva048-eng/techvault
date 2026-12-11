import { NextRequest, NextResponse } from "next/server";
import { validateProjectFile } from "@/lib/constants";
import { getCurrentUserContext } from "@/lib/supabase/server";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id: projectId } = await context.params;
  const { supabase, user } = await getCurrentUserContext();

  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase is not configured." },
      { status: 503 }
    );
  }
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Verify user is project owner or team member
  const [{ data: project }, { data: membership }] = await Promise.all([
    supabase.from("projects").select("owner_id").eq("id", projectId).maybeSingle(),
    supabase
      .from("project_members")
      .select("id")
      .eq("project_id", projectId)
      .eq("user_id", user.id)
      .maybeSingle(),
  ]);

  if (!project) {
    return NextResponse.json({ error: "Project not found." }, { status: 404 });
  }
  if (project.owner_id !== user.id && !membership) {
    return NextResponse.json(
      { error: "Only project owners and team members can upload files." },
      { status: 403 }
    );
  }

  const formData = await request.formData();
  const file = formData.get("file");
  const description = String(formData.get("description") ?? "").slice(0, 300);
  const setAsCover = formData.get("setAsCover") === "true";

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "No file provided." }, { status: 400 });
  }

  const validationError = validateProjectFile({
    name: file.name,
    size: file.size,
    type: file.type,
  });
  if (validationError) {
    return NextResponse.json({ error: validationError }, { status: 400 });
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const storagePath = `${user.id}/${projectId}/${Date.now()}_${safeName}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  const { error: uploadError } = await supabase.storage
    .from("project-files")
    .upload(storagePath, buffer, {
      contentType: file.type || "application/octet-stream",
      upsert: false,
    });

  if (uploadError) {
    return NextResponse.json({ error: uploadError.message }, { status: 500 });
  }

  const { data: urlData } = supabase.storage
    .from("project-files")
    .getPublicUrl(storagePath);

  const fileUrl = urlData.publicUrl;

  const { data: fileRecord, error: dbError } = await supabase
    .from("project_files")
    .insert({
      project_id: projectId,
      uploader_id: user.id,
      file_name: file.name,
      file_path: storagePath,
      file_url: fileUrl,
      file_type: file.type || "application/octet-stream",
      file_size: file.size,
      description,
    })
    .select("*")
    .single();

  if (dbError) {
    await supabase.storage.from("project-files").remove([storagePath]);
    return NextResponse.json({ error: dbError.message }, { status: 500 });
  }

  if (setAsCover && file.type.startsWith("image/")) {
    await supabase
      .from("projects")
      .update({ cover_image_url: fileUrl })
      .eq("id", projectId);
  }

  return NextResponse.json({ file: fileRecord }, { status: 201 });
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id: projectId } = await context.params;
  const { supabase, user, profile } = await getCurrentUserContext();

  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase is not configured." },
      { status: 503 }
    );
  }
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const fileId = new URL(request.url).searchParams.get("fileId");
  if (!fileId) {
    return NextResponse.json({ error: "Missing fileId." }, { status: 400 });
  }

  const { data: fileRow } = await supabase
    .from("project_files")
    .select("*, project:projects!project_files_project_id_fkey(owner_id)")
    .eq("id", fileId)
    .eq("project_id", projectId)
    .maybeSingle();

  if (!fileRow) {
    return NextResponse.json({ error: "File not found." }, { status: 404 });
  }

  const ownerId = (fileRow.project as { owner_id?: string } | null)?.owner_id;
  if (
    fileRow.uploader_id !== user.id &&
    ownerId !== user.id &&
    profile?.role !== "admin"
  ) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  if (fileRow.file_path) {
    await supabase.storage.from("project-files").remove([fileRow.file_path]);
  }

  const { error } = await supabase
    .from("project_files")
    .delete()
    .eq("id", fileId);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ deleted: true });
}
