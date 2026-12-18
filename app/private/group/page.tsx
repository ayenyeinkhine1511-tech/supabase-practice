import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { postMessage, saveSharedMemo } from "@/app/actions";

// このページは開くたびにログイン状態を確かめるので、あらかじめ作っておかない
export const instant = false;

export default async function GroupPage({
    searchParams,
}: {
    searchParams: Promise<{ message?: string }>;
}) {
    await connection();

    const supabase = await createClient();
    const { data } = await supabase.auth.getClaims();
    if (!data) {
        redirect("/login?next=/private/group");
    }

    // みんなの共有メモ（まだだれも保存していなければ null）
    const { data: memo } = await supabase
        .from("shared_memo")
        .select("content, updated_by_email, updated_at")
        .eq("id", 1)
        .maybeSingle();

    // メッセージボード（新しい順に30件）
    const { data: messages } = await supabase
        .from("messages")
        .select("id, email, content, created_at")
        .order("created_at", { ascending: false })
        .limit(30);

    const { message } = await searchParams;

    return (
        <main className="p-8">
            <h1 className="text-2xl font-bold">みんなのページ</h1>
            <p className="mt-2">ログインした人みんなで使うページです。</p>
            <p className="mt-2">ログイン中：{data.claims.email}</p>
            {message && <p className="mt-2 font-bold">{message}</p>}

            <section className="mt-6">
                <h2 className="text-xl font-bold">共有メモ</h2>
                <p className="mt-1 text-sm">
                    {memo?.updated_by_email
                        ? `最後に保存した人：${memo.updated_by_email}`
                        : "まだだれも保存していません"}
                </p>
                <form action={saveSharedMemo} className="mt-2">
                    <textarea
                        key={memo?.updated_at ?? "empty"}
                        name="content"
                        defaultValue={memo?.content ?? ""}
                        className="block h-32 w-full max-w-xl rounded border p-2"
                    />
                    <button className="mt-2 cursor-pointer rounded border px-4 py-1">共有メモを保存</button>
                </form>
            </section>

            <section className="mt-8">
                <h2 className="text-xl font-bold">メッセージボード</h2>
                <form action={postMessage} className="mt-2 flex max-w-xl gap-2">
                    <input
                        name="content"
                        required
                        maxLength={500}
                        className="flex-1 rounded border p-2"
                        placeholder="メッセージを書く"
                    />
                    <button className="cursor-pointer rounded border px-4 py-1">投稿</button>
                </form>
                <ul className="mt-4 max-w-xl space-y-2">
                    {(messages ?? []).map((m) => (
                        <li key={m.id} className="rounded border p-2">
                            <p className="text-sm">
                                {m.email}・{new Date(m.created_at).toLocaleString("ja-JP", { timeZone: "Asia/Tokyo" })}
                            </p>
                            <p className="mt-1 whitespace-pre-wrap">{m.content}</p>
                        </li>
                    ))}
                    {(messages ?? []).length === 0 && <li>まだメッセージはありません</li>}
                </ul>
            </section>

            <Link href="/private" className="mt-8 inline-block text-blue-500 underline">
                自分の会員ページに戻る
            </Link>
        </main>
    );
}
