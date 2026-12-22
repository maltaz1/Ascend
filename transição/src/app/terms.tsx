import { LegalPage, type LegalSection } from "@/components/LegalPage";

const sections: LegalSection[] = [
  {
    title: "1. Aceitação dos Termos",
    paragraphs: [
      "Ao se cadastrar ou usar o Ascend, você declara que leu, entendeu e concorda com estes Termos de Uso. Se não concordar com algum ponto, não use o app.",
    ],
  },
  {
    title: "2. Quem pode usar",
    paragraphs: [
      "Você precisa ter pelo menos 16 anos. Entre 16 e 18 anos, é preciso autorização dos responsáveis legais. Dar informações falsas no cadastro viola estes termos.",
    ],
  },
  {
    title: "3. Plano gratuito (Ascend Free)",
    bullets: [
      "Até 1 tarefa por semana.",
      "Até 3 hábitos.",
      "Até 1 meta.",
      "Dashboard, Hoje, Calendário e Configurações.",
      "XP e sequências diárias.",
    ],
    after: [
      "Os demais recursos (dieta, financeiro, academia, notas, oração e tarefas, metas e hábitos ilimitados) são exclusivos do plano PRO.",
    ],
  },
  {
    title: "4. Plano PRO (Ascend PRO)",
    bullets: [
      "Tarefas, metas e hábitos ilimitados.",
      "Módulos de Dieta, Financeiro, Academia, Notas e Oração.",
      "Relatórios de evolução.",
      "Suporte prioritário.",
    ],
    after: [
      "O pagamento é processado pela Cakto (na web) ou pelo Google Play (no app Android). Ao pagar, você concorda com as regras de cobrança recorrente, quando houver.",
    ],
  },
  {
    title: "5. Pagamento e cancelamento",
    paragraphs: [
      "O valor é informado no momento da assinatura. Para cancelar, use Configurações > Cancelamento no app. Depois do pedido:",
    ],
    bullets: [
      "O acesso PRO continua até o fim do período já pago.",
      "Não há novas cobranças.",
      "Ao fim do período, a conta volta ao plano gratuito automaticamente.",
      "Não há reembolso de períodos já pagos, exceto quando a lei exigir.",
    ],
  },
  {
    title: "6. Responsabilidades do usuário",
    bullets: [
      "Usar o Ascend apenas para fins lícitos.",
      "Não compartilhar sua conta com terceiros.",
      "Não guardar dados de outras pessoas sem o consentimento delas.",
      "Não burlar os limites do plano gratuito nem acessar recursos PRO sem pagar.",
      "Não fazer engenharia reversa nem tentar acessar código-fonte não disponibilizado.",
      "Não publicar conteúdo ofensivo, discriminatório, ameaçador ou ilegal.",
    ],
  },
  {
    title: "7. Propriedade intelectual",
    paragraphs: [
      "A marca, o design, a interface, os logotipos e as funcionalidades do Ascend pertencem aos seus desenvolvedores. É proibido reproduzir, distribuir ou usar esses elementos sem autorização.",
      "Os dados que você insere (tarefas, hábitos, metas, notas etc.) continuam sendo seus. O Ascend não reivindica posse sobre o seu conteúdo.",
    ],
  },
  {
    title: "8. Limitação de responsabilidade",
    paragraphs: ['O Ascend é oferecido "como está", sem garantias. Não nos responsabilizamos por:'],
    bullets: [
      "Perda de dados por falhas técnicas, interrupções ou força maior.",
      "Decisões tomadas com base nas informações do app (financeiras, de saúde etc.).",
      "Interrupções temporárias para manutenção ou atualização.",
      "Indisponibilidade causada por fatores externos (Supabase, Cakto, internet do usuário etc.).",
    ],
    after: ["Recomendamos manter cópias dos seus dados importantes."],
  },
  {
    title: "9. Suspensão e encerramento",
    paragraphs: ["Podemos suspender ou encerrar contas em caso de:"],
    bullets: [
      "Violação destes Termos.",
      "Uso abusivo ou fraude no pagamento.",
      "Atividade que comprometa a segurança ou o funcionamento do app.",
      "Conteúdo ilegal ou ofensivo.",
    ],
    after: ["Nesses casos, você será avisado e poderá falar conosco para resolver a situação."],
  },
  {
    title: "10. Privacidade",
    paragraphs: [
      "O tratamento dos seus dados pessoais segue a Política de Privacidade do Ascend, que faz parte destes Termos.",
    ],
  },
  {
    title: "11. Mudanças nos Termos",
    paragraphs: [
      "Podemos atualizar estes Termos. Se a mudança for importante, avisamos por e-mail ou dentro do app. Continuar usando o Ascend depois do aviso significa que você aceita a nova versão.",
    ],
  },
  {
    title: "12. Lei aplicável e foro",
    paragraphs: [
      "Estes Termos seguem a legislação brasileira. Qualquer controvérsia será resolvida no foro do domicílio do usuário, sem prejuízo do direito de escolher outro foro permitido por lei.",
    ],
  },
];

export default function Terms() {
  return (
    <LegalPage
      title="Termos de Uso"
      updated="21 de dezembro de 2026"
      intro="Estas são as regras para usar o Ascend. Leia com atenção antes de criar sua conta."
      // TEXTO NOVO (resumo): revisar com o Vinicius antes de publicar. Cada linha resume as seções 2, 3, 4, 5 e 7.
      summary={[
        "Você precisa ter pelo menos 16 anos; entre 16 e 18, com autorização dos responsáveis.",
        "Há um plano gratuito e um plano PRO; os limites de cada um estão descritos neste documento.",
        "Você cancela em Configurações (ou, no Android, pelo Google Play); o acesso PRO segue até o fim do período já pago, sem reembolso de períodos pagos, exceto quando a lei exigir.",
        "Os dados que você cria continuam sendo seus.",
      ]}
      sections={sections}
      contactNote="Dúvidas sobre estes Termos de Uso:"
    />
  );
}
