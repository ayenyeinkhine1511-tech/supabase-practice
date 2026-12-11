"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";

// ログインの後に移る場所。自分のサイトの中（/ で始まる場所）だけを許す
function safeNext(next: FormDataEntryValue | null) {
    const path = String(next ?? "/");
    return path.startsWith("/") && !path.startsWith("//") ? path : "/";
}

// ログイン画面に戻して、メッセージを表示する
function backToLogin(next: string, message: string): never {
    redirect(`/login?next=${encodeURIComponent(next)}&message=${encodeURIComponent(message)}`);
}

// ログイン：メールは送られない
export async function signIn(formData: FormData) {
    const next = safeNext(formData.get("next"));
    const supabase = await createClient();
    const { error } = await supabase.auth.signInWithPassword({
        email: String(formData.get("email")),
        password: String(formData.get("password")),
    });

    if (error) {
        backToLogin(next, `ログインできませんでした：${error.message}`);
    }

    // ブラウザが覚えている古いページを使わず、ログイン後の状態で作り直す
    revalidatePath("/", "layout");
    redirect(next);
}

// 新規登録：Confirm email が ON なら確認のメールが届く
export async function signUp(formData: FormData) {
    const next = safeNext(formData.get("next"));
    const origin = (await headers()).get("origin");
    const supabase = await createClient();
    const { data, error } = await supabase.auth.signUp({
        email: String(formData.get("email")),
        password: String(formData.get("password")),
        options: {
            // 確認メールのリンクを押したときに戻ってくる場所
            emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(next)}`,
        },
    });

    if (error) {
        backToLogin(next, `登録できませんでした：${error.message}`);
    }
    if (data.user?.identities?.length === 0) {
        backToLogin(next, "このメールアドレスはすでに登録されています。「ログイン」を押してください。");
    }

    // Confirm email が OFF のときは、すぐログイン済みになる
    if (data.session) {
        revalidatePath("/", "layout");
        redirect(next);
    }

    backToLogin(next, "確認のメールを送りました。届いたメールのリンクを、このブラウザで開いてください。");
}

// ログアウト
export async function signOut() {
    const supabase = await createClient();
    await supabase.auth.signOut();
    // ブラウザが覚えている古いページを使わず、ログアウト後の状態で作り直す
    revalidatePath("/", "layout");
    redirect("/");
}

// メモの保存：自分の行がなければ追加、あれば上書きする
export async function saveNote(formData: FormData) {
    const supabase = await createClient();
    const { data } = await supabase.auth.getClaims();
    if (!data) {
        redirect("/login?next=/private");
    }

    const { error } = await supabase.from("notes").upsert({
        user_id: data.claims.sub, // ログイン中の人のID
        content: String(formData.get("content") ?? ""),
        updated_at: new Date().toISOString(),
    });

    const message = error ? `保存できませんでした：${error.message}` : "保存しました";
    revalidatePath("/private");
    redirect(`/private?message=${encodeURIComponent(message)}`);
}
