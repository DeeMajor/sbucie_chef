import { redirect } from "next/navigation";
import { checkPasscode, isAdmin, setAdminCookie } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ error?: string }> };

export default async function AdminLogin({ searchParams }: Props) {
  if (await isAdmin()) redirect("/admin");
  const { error } = await searchParams;

  async function action(formData: FormData) {
    "use server";
    const passcode = String(formData.get("passcode") ?? "");
    if (!passcode || !checkPasscode(passcode)) {
      redirect("/admin/login?error=1");
    }
    await setAdminCookie();
    redirect("/admin");
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-ink text-white px-6">
      <form action={action} className="w-full max-w-sm space-y-4">
        <div className="text-center mb-2">
          <h1 className="font-display text-3xl">Admin</h1>
          <p className="text-white/60 text-sm">Bloom & Evolve sales</p>
        </div>
        <input
          name="passcode"
          type="password"
          required
          autoFocus
          placeholder="Passcode"
          className="w-full rounded-xl bg-white/10 border border-white/20 px-4 py-3 outline-none focus:border-rose"
        />
        {error ? (
          <p className="text-red-400 text-sm text-center">Wrong passcode.</p>
        ) : null}
        <button
          type="submit"
          className="w-full rounded-full bg-rose-deep py-3 font-medium hover:bg-rose"
        >
          Sign in
        </button>
      </form>
    </main>
  );
}
