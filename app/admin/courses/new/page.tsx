import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import CourseForm from "../../course-form";

type Props = { searchParams: Promise<{ error?: string }> };

const messages: Record<string, string> = {
  required: "Please complete all required fields.",
  price: "Enter valid prices. Prices cannot be negative.",
  slug: "That URL slug is already in use. Please choose another.",
  save: "The course could not be saved. Please try again.",
  level: "Choose a valid difficulty level.",
  language: "Choose a valid course language.",
  status: "Choose a valid publish status.",
};

export default async function NewCoursePage({ searchParams }: Props) {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) redirect("/login");
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", userId).maybeSingle();
  if (profile?.role !== "admin") redirect("/admin");

  const params = await searchParams;
  return (
    <main className="admin-shell">
      <header className="admin-topbar">
        <Link className="brand" href="/"><span className="brand-mark">T</span><span className="brand-copy"><strong>TROVIO</strong><small>ACADEMY</small></span></Link>
        <Link className="admin-back" href="/admin">← Back to courses</Link>
      </header>
      <section className="admin-content admin-new-course">
        <div className="admin-heading"><div><span className="admin-kicker">PROGRAMME BUILDER</span><h1>Create a course</h1><p>Add the course information. You can publish it now or save it as a draft.</p></div></div>
        {params.error && <p className="admin-error">{messages[params.error] || "Something went wrong."}</p>}
        <section className="admin-card"><CourseForm /></section>
      </section>
      <footer className="admin-footer">© {new Date().getFullYear()} TROVIO E-Commerce Solution</footer>
    </main>
  );
}
