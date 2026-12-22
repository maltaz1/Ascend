// Traduz os erros mais comuns do Supabase Auth para português e diz em qual campo mostrar.
// Não confirma se um e-mail existe ou não (segurança).
export type AuthFieldError = { field: "email" | "password" | "form"; message: string };

export function translateAuthError(raw: string | undefined, context: "login" | "signup" | "recover"): AuthFieldError {
  const text = (raw ?? "").toLowerCase();
  if (text.includes("invalid login credentials")) {
    return { field: "password", message: "E-mail ou senha não conferem. Tente de novo ou crie uma senha nova." };
  }
  if (text.includes("email not confirmed")) {
    return { field: "form", message: "Confirme seu e-mail antes de entrar. Veja sua caixa de entrada." };
  }
  if (text.includes("rate limit") || text.includes("too many") || text.includes("security purposes")) {
    return { field: "form", message: "Muitas tentativas. Aguarde um pouco e tente de novo." };
  }
  if (text.includes("invalid format") || text.includes("unable to validate email") || text.includes("invalid email")) {
    return { field: "email", message: "Esse e-mail parece inválido. Confira e tente de novo." };
  }
  if (text.includes("password should be") || text.includes("weak password")) {
    return { field: "password", message: "Senha fraca. Use pelo menos 8 caracteres, com maiúscula, minúscula e número." };
  }
  if (text.includes("already registered") || text.includes("already been registered")) {
    return { field: "form", message: "Não foi possível criar a conta com esses dados. Se você já tem conta, entre ou use Esqueci a senha." };
  }
  if (text.includes("fetch") || text.includes("network") || text.includes("failed to")) {
    return { field: "form", message: "Sem conexão com o servidor. Verifique a internet e tente de novo." };
  }
  const fallback =
    context === "signup" ? "Não foi possível criar a conta. Tente de novo em instantes." : context === "recover" ? "Não foi possível enviar o e-mail de recuperação. Tente de novo em instantes." : "Não foi possível entrar. Tente de novo em instantes.";
  return { field: "form", message: fallback };
}
