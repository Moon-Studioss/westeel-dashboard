import { Suspense } from "react";
import { connection } from "next/server";
import { getDocumentsList } from "@/lib/documents/queries";
import { getProjectsList } from "@/lib/projects/queries";
import { DocumentsClient } from "./documents-client";
import { PageSkeleton } from "@/components/skeleton";

async function DocumentsContent() {
  await connection();
  const [documents, projects] = await Promise.all([
    getDocumentsList(),
    getProjectsList(),
  ]);

  const cleanProjects = projects.map((p) => ({
    id: p.id,
    code: p.code,
    name: p.name,
  }));

  return (
    <DocumentsClient
      initialDocuments={documents}
      projects={cleanProjects}
    />
  );
}

export default function AdminDocumentsPage() {
  return (
    <Suspense
      fallback={<PageSkeleton />}
    >
      <DocumentsContent />
    </Suspense>
  );
}
