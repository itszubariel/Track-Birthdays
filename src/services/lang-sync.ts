import { supabase } from "./supabase";
import { languages, getLang, setLang } from "./i18n";

export async function saveLangToAccount(): Promise<void> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session || session.user.user_metadata?.lang === getLang()) return;
  await supabase.auth.updateUser({ data: { lang: getLang() } });
}

export async function useAccountLang(): Promise<boolean> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const lang = session?.user.user_metadata?.lang;
  if (lang === getLang() || !languages.some((l) => l.code === lang)) {
    return false;
  }
  setLang(lang);
  return true;
}
