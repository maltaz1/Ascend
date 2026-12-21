import React from "react";
import { Trash2, Mail } from "lucide-react";

const texto: React.CSSProperties = { color: "#d1d5db", fontSize: 15, lineHeight: 1.7, margin: "0 0 12px" };
const titulo: React.CSSProperties = {
  fontFamily: "'Space Grotesk', sans-serif",
  fontSize: 20,
  fontWeight: 600,
  color: "#fff",
  margin: "32px 0 8px",
};

// Página pública exigida pelo Google Play: explica como apagar a conta e os dados.
export default function DeleteAccount() {
  return (
    <div
      style={{
        minHeight: "100vh",
        background: "var(--bg-primary, #111118)",
        color: "#f5f5f5",
        fontFamily: "'DM Sans', sans-serif",
      }}
    >
      <main style={{ maxWidth: 720, margin: "0 auto", padding: "48px 24px 80px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
          <Trash2 size={22} style={{ color: "var(--primary)" }} />
          <h1 style={{ fontFamily: "'Space Grotesk', sans-serif", fontSize: 28, margin: 0, color: "#fff" }}>
            Excluir conta do Ascend
          </h1>
        </div>
        <p style={texto}>
          Você pode apagar a sua conta e todos os dados dela a qualquer momento, pelo aplicativo ou por e-mail.
        </p>

        <h2 style={titulo}>Pelo aplicativo</h2>
        <ol style={{ ...texto, paddingLeft: 20 }}>
          <li>Abra o Ascend e entre na sua conta.</li>
          <li>Vá em Configurações, depois em Privacidade e Dados.</li>
          <li>Toque em Excluir conta e digite a sua senha para confirmar.</li>
        </ol>
        <p style={texto}>A exclusão é imediata e não pode ser desfeita.</p>

        <h2 style={titulo}>Por e-mail</h2>
        <p style={texto}>
          Se você não consegue entrar no app, escreva para{" "}
          <a href="mailto:ascendprod1@gmail.com?subject=Excluir%20minha%20conta%20Ascend" style={{ color: "var(--primary)" }}>
            ascendprod1@gmail.com
          </a>{" "}
          com o assunto &quot;Excluir minha conta Ascend&quot;, a partir do e-mail cadastrado. Respondemos e apagamos a conta em até 15 dias.
        </p>

        <h2 style={titulo}>O que é apagado</h2>
        <ul style={{ ...texto, paddingLeft: 20 }}>
          <li>Conta de acesso (e-mail e senha) e perfil, com foto.</li>
          <li>Tarefas, hábitos, metas, treinos, refeições, finanças, notas e orações.</li>
          <li>Inscrição na lista de espera, se houver.</li>
        </ul>
        <p style={texto}>
          Podem ficar apenas dados estatísticos anonimizados, que não identificam você, e registros que a lei nos obrigue a guardar (por exemplo, comprovantes de pagamento).
        </p>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            marginTop: 32,
            padding: "16px 20px",
            background: "var(--bg-secondary, #1a1a22)",
            borderRadius: 16,
            border: "1px solid var(--border-subtle, #2a2a32)",
          }}
        >
          <Mail size={20} style={{ color: "var(--primary)" }} />
          <span style={{ color: "#9ca3af", fontSize: 14 }}>
            Dúvidas sobre privacidade? Leia a <a href="/privacy" style={{ color: "var(--primary)" }}>Política de Privacidade</a>.
          </span>
        </div>
      </main>
    </div>
  );
}
