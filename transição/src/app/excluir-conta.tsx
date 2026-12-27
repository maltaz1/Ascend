import { LegalPage, type LegalSection } from "@/components/LegalPage";

// Página pública exigida pelo Google Play: explica como apagar a conta e os dados.
const sections: LegalSection[] = [
  {
    title: "Pelo aplicativo",
    bullets: [
      "Abra o Ascend e entre na sua conta.",
      "Vá em Configurações e toque em Excluir minha conta.",
      "Confirme. Quem entra com e-mail digita a senha; quem entra com o Google precisa ter entrado há menos de 10 minutos.",
    ],
    after: ["A exclusão é imediata e não pode ser desfeita."],
  },
  {
    title: "Por e-mail",
    paragraphs: [
      'Se você não consegue entrar no app, escreva para o e-mail de contato abaixo com o assunto "Excluir minha conta Ascend", a partir do e-mail cadastrado. Respondemos e apagamos a conta em até 15 dias.',
    ],
  },
  {
    title: "O que é apagado",
    bullets: [
      "Conta de acesso (e-mail e senha) e perfil, com foto.",
      "Tarefas, hábitos, metas, treinos, refeições, finanças, notas e orações.",
      "Inscrição na lista de espera, se houver.",
    ],
    after: [
      "Podem ficar apenas dados estatísticos anonimizados, que não identificam você, e registros que a lei nos obrigue a guardar (por exemplo, comprovantes de pagamento).",
    ],
  },
];

export default function DeleteAccountPage() {
  return (
    <LegalPage
      title="Excluir conta do Ascend"
      updated="27 de dezembro de 2026"
      intro="Você pode apagar a sua conta e todos os dados dela a qualquer momento, pelo aplicativo ou por e-mail."
      sections={sections}
      contactNote="Pedidos de exclusão e dúvidas sobre privacidade:"
    />
  );
}
