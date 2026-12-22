import { LegalPage, type LegalSection } from "@/components/LegalPage";

const sections: LegalSection[] = [
  {
    title: "1. Dados que coletamos",
    paragraphs: ["Coletamos apenas o necessário para o app funcionar:"],
    bullets: [
      "Cadastro: e-mail, nome (opcional) e senha, que fica criptografada no Supabase. Se você entrar com o Google, recebemos do Google apenas seu e-mail, nome e foto de perfil. Nunca recebemos sua senha do Google.",
      "Perfil: nome de exibição e foto de perfil.",
      "Lista de espera: nome, e-mail e o código de convite gerado para você.",
      "Uso do app: tarefas, hábitos, metas, treinos, refeições, transações financeiras, notas e conversas de oração que você registra.",
      "Dados técnicos: tipo de dispositivo e navegador, sessão de login guardada no próprio aparelho e registros de erro para diagnóstico.",
    ],
  },
  {
    title: "2. Para que usamos cada dado",
    bullets: [
      "E-mail, senha e login com Google: criar sua conta e autenticar você (execução de contrato).",
      "Nome e foto: personalizar seu perfil (consentimento).",
      "Tarefas, hábitos, metas e dados financeiros: funcionalidade principal do app (execução de contrato).",
      "Dados de dieta, treino, notas e orações, que podem revelar saúde ou convicção religiosa: funcionalidade principal do app, com consentimento específico dado no app (art. 11 da LGPD).",
      "Lista de espera: avisar do lançamento e liberar o benefício de fundador (consentimento).",
      "Dados de uso: análise de tráfego e melhorias (interesse legítimo).",
    ],
  },
  {
    title: "3. Onde os dados ficam e segurança",
    bullets: [
      "Supabase: autenticação, perfil e todos os dados do app, em banco PostgreSQL com criptografia em repouso e em trânsito (TLS).",
      "No seu aparelho ou navegador: cache local e sessão de login, para o app funcionar offline e mais rápido.",
    ],
    after: [
      "Guardamos os dados enquanto sua conta estiver ativa. Depois da exclusão da conta, os dados pessoais são removidos conforme a seção 7.",
    ],
  },
  {
    title: "4. Com quem compartilhamos",
    bullets: [
      "Google: só para fazer o login com o Google, a seu pedido.",
      "Supabase: e-mail, nome e dados do app (banco de dados e autenticação).",
      "Cakto: e-mail e status de pagamento (processamento de pagamentos).",
      "Vercel: página visitada e tipo de dispositivo (hospedagem e análise de uso).",
      "Resend: nome e e-mail de quem entra na lista de espera (envio de avisos).",
      "RevenueCat e Google Play: identificador da conta e status da assinatura (cobrança do plano PRO no Android).",
    ],
    after: ["Não vendemos, alugamos nem comercializamos seus dados pessoais."],
  },
  {
    title: "5. Cookies e tecnologias similares",
    paragraphs: [
      "Não usamos cookies de rastreamento nem de publicidade. Usamos apenas a sessão de login (token do Supabase) e o cache local, ambos guardados no seu aparelho ou navegador.",
    ],
  },
  {
    title: "6. Seus direitos (LGPD)",
    paragraphs: ["Conforme a Lei Geral de Proteção de Dados (Lei nº 13.709/2018), você pode:"],
    bullets: [
      "Acessar uma cópia dos seus dados.",
      "Corrigir dados incompletos, inexatos ou desatualizados.",
      "Pedir a anonimização ou a eliminação de dados desnecessários ou tratados fora da lei.",
      "Pedir a portabilidade dos seus dados para outro serviço.",
      "Saber com quem compartilhamos seus dados.",
      "Retirar o consentimento ou se opor a um tratamento a qualquer momento.",
    ],
    after: [
      "Para exercer seus direitos, use Configurações > Privacidade e Dados no app ou escreva para o e-mail de contato abaixo.",
    ],
  },
  {
    title: "7. Exclusão de conta",
    paragraphs: ["Você pode excluir sua conta quando quiser, em Configurações > Privacidade e Dados > Excluir Conta. Ao excluir:"],
    bullets: [
      "Sua conta de autenticação é removida.",
      "Seus dados pessoais são apagados do banco de dados.",
      "Dados estatísticos anonimizados podem ser mantidos para análise agregada.",
      "Sua sessão é encerrada em todos os dispositivos.",
    ],
    after: [
      "Se não conseguir entrar no app, peça a exclusão pelo e-mail de contato abaixo e apagamos sua conta e seus dados.",
    ],
  },
  {
    title: "8. Crianças e adolescentes",
    paragraphs: [
      "O Ascend não é direcionado a menores de idade. Se um menor de 18 anos usar o app, recomendamos que os responsáveis acompanhem o uso e falem conosco em caso de dúvida.",
    ],
  },
  {
    title: "9. Mudanças nesta política",
    paragraphs: [
      "Podemos atualizar esta política. Se a mudança for importante, avisamos por e-mail ou dentro do app. Continuar usando o Ascend depois do aviso significa que você aceita a nova versão.",
    ],
  },
];

export default function Privacy() {
  return (
    <LegalPage
      title="Política de Privacidade"
      updated="21 de dezembro de 2026"
      intro="O Ascend respeita a sua privacidade. Aqui explicamos, de forma direta, quais dados coletamos, para que servem e quais são os seus direitos."
      // TEXTO NOVO (resumo): revisar com o Vinicius antes de publicar. Cada linha resume as seções 3, 4, 5 e 7.
      summary={[
        "Não vendemos, alugamos nem comercializamos seus dados pessoais.",
        "Guardamos seus dados em armazenamento seguro no Supabase, com criptografia em repouso e em trânsito.",
        "Não usamos cookies de rastreamento nem de publicidade.",
        "Você pode excluir sua conta e seus dados quando quiser, em Configurações.",
      ]}
      sections={sections}
      contactNote="Dúvidas ou pedidos sobre privacidade e dados pessoais:"
    />
  );
}
