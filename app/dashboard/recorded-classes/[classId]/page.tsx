import Link from "next/link";
import { redirect } from "next/navigation";
import { GetObjectCommand, HeadObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { createClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { createR2Client, getR2BucketName } from "@/lib/r2";
import LogoutButton from "../../logout-button";

type Props = { params: Promise<{ classId: string }> };

export const runtime = "nodejs";

export default async function RecordedClassPage({ params }: Props) {
  const { classId } = await params;
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) redirect("/login");

  const { data: liveClass } = await supabase.from("live_classes")
    .select("id,title,course_id,recording_path,recording_status")
    .eq("id", classId).maybeSingle();
  if (!liveClass) redirect("/dashboard/recorded-classes");

  if (liveClass.recording_status !== "ready" || !liveClass.recording_path) {
    redirect("/dashboard/recorded-classes");
  }

  const adminClient = createAdminSupabaseClient();
  const [{ data: course }, { data: profile }, { data: enrollment }] = await Promise.all([
    adminClient.from("courses").select("title,instructor_id").eq("id", liveClass.course_id).maybeSingle(),
    adminClient.from("profiles").select("role,staff_approval_status,staff_roles").eq("id", userId).maybeSingle(),
    adminClient.from("enrollments").select("id,status").eq("course_id", liveClass.course_id).eq("student_id", userId).in("status", ["active", "completed"]).maybeSingle(),
  ]);
  const isCourseInstructor = profile?.role === "instructor" && course?.instructor_id === userId;
  const isApprovedStaff = profile?.role === "staff" && profile.staff_approval_status === "approved";
  const canWatch = !!enrollment || profile?.role === "admin" || isCourseInstructor || isApprovedStaff;
  if (!canWatch) redirect("/dashboard/recorded-classes");

  let signedUrl = "";
  try {
    const signR2Recording = async (key: string) => {
      const client = createR2Client();
      const bucket = getR2BucketName();
      // Check that the object really exists before presenting a signed playback URL.
      await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
      return getSignedUrl(client, new GetObjectCommand({
        Bucket: bucket,
        Key: key,
        ResponseContentType: "video/mp4",
      }), { expiresIn: 12 * 60 * 60 });
    };

    if (liveClass.recording_path.startsWith("r2/")) {
      signedUrl = await signR2Recording(liveClass.recording_path);
    } else {
      // First try the original Supabase location for legacy recordings.
      const { data: legacy, error } = await adminClient.storage.from("class-recordings")
        .createSignedUrl(liveClass.recording_path, 60 * 60);
      if (!error && legacy?.signedUrl) {
        signedUrl = legacy.signedUrl;
      } else {
        // Some recordings created during the R2 migration kept the old database path
        // even though LiveKit uploaded the MP4 to the new R2 key.
        const r2Key = `r2/${liveClass.id}/class-recording.mp4`;
        try {
          signedUrl = await signR2Recording(r2Key);
        } catch (r2Error) {
          console.error("Recording not found in legacy Supabase Storage or R2:", { legacyError: error, r2Error });
          throw new Error("Recording object was not found in either storage location.");
        }
      }
    }
  } catch (error) {
    console.error("Could not sign class recording URL:", error);
    return <main className="dashboard-page"><section className="dashboard-panel"><h1>Recording unavailable</h1><p>Please try again later.</p><Link href="/dashboard/recorded-classes">Back to recordings</Link></section></main>;
  }

  return <main className="dashboard-page">
    <header className="dashboard-topbar">
      <Link className="brand" href="/"><span className="brand-mark">T</span><span className="brand-copy"><strong>TROVIO</strong><small>ACADEMY</small></span></Link>
      <div className="dashboard-top-actions"><Link href="/dashboard">Dashboard</Link><LogoutButton /></div>
    </header>
    <section className="dashboard-panel live-student-panel">
      <p className="eyebrow">TROVIO ACADEMY · CLASS REPLAY</p>
      <h1>{liveClass.title}</h1>
      <p className="dashboard-intro">{course?.title || "Your course"}</p>
      <video controls playsInline preload="metadata" style={{ width: "100%", maxHeight: "72vh", borderRadius: 18, background: "#101815" }}>
        <source src={signedUrl} type="video/mp4" />
        Your browser does not support video playback.
      </video>
      <p style={{ marginTop: 18 }}><Link className="live-back-link" href="/dashboard/recorded-classes">← Back to recorded classes</Link></p>
    </section>
    <footer className="dashboard-footer">© {new Date().getFullYear()} TROVIO E-Commerce Solution</footer>
  </main>;
}
