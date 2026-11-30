import { requireViewer } from "@/lib/auth";
import { Restricted } from "@/components/restricted";
import { TeamUpload } from "@/components/team-upload";

export const metadata = { title: "Share an event | TCL" };

export default async function UploadPage() {
  const { viewer } = await requireViewer("/upload");
  if (!viewer.canShare) return <Restricted what="photo sharing" />;
  return <TeamUpload />;
}
