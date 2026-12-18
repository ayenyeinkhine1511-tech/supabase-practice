import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { saveNote, signOut } from "@/app/actions";

// このページは開くたびにログイン状態を確かめるので、あらかじめ作っておかない
export const instant = false;

export default async function PrivatePage({
    searchParams,
}: {
    searchParams: Promise<{ message?: string }>;
}) {
    // ここから先は、ページを開いた人ごとに、そのときに処理する
    await connection();

    const supabase = await createClient();
    // サーバー側でログイン状態を確かめる
    const { data } = await supabase.auth.getClaims();

    // ログインしていなければ、ページを渡さずにログイン画面へ移す
    if (!data) {
        redirect("/login?next=/private");
    }

    // 自分のメモを読み込む（まだ保存していなければ null）
    const { data: note } = await supabase
        .from("notes")
        .select("content")
        .eq("user_id", data.claims.sub)
        .maybeSingle();

    const { message } = await searchParams;

    return (
        <main className="p-8">
            <h1 className="text-2xl font-bold">会員ページ</h1>
            <p className="mt-2">ログインした人だけが見られるページです。</p>
            <p className="mt-2">ログイン中：{data.claims.email}</p>

            <form action={saveNote} className="mt-4">
                <textarea
                    key={data.claims.sub}
                    name="content"
                    defaultValue={note?.content ?? ""}
                    className="block h-40 w-full max-w-xl rounded border p-2"
                />
                <button className="mt-2 cursor-pointer rounded border px-4 py-1">保存</button>
                {message && <p className="mt-2">{message}</p>}
            </form>

            <form action={signOut} className="mt-4">
                <button className="cursor-pointer text-blue-500 underline">ログアウト</button>
            </form>
            <Link href="/private/group" className="mt-4 block text-blue-500 underline">
                みんなのページ（共有メモ・メッセージボード）
            </Link>
            <Link href="/" className="mt-4 inline-block text-blue-500 underline">
                トップに戻る
            </Link>
        </main>
    );
}
