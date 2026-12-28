# GabGym no Supabase

O frontend hospedado na Vercel usa Supabase Auth e as funções de banco gym_action e gym_catalog. O serviço Java é legado. Para desenvolver com uma base independente, carregue primeiro as quatro tabelas de catálogo do schema gabgym e seus dados, aplique as migrações deste diretório em ordem e publique a função gym-signup. Configure a URL e a chave publicável do projeto em src/services/project.js e no monitor de catálogo.

O cadastro aceita usuário e senha. O identificador interno de Auth usa o domínio reservado users.invalid. Não existe recuperação por e-mail. A função de cadastro aceita chamadas antes do login, restringe papéis e limita cadastros. Somente o servidor usa a chave privilegiada, provisionada automaticamente na função. O papel vem de app_metadata. Não habilite acesso de API às tabelas privadas de gym e gabgym.

A autorização dos registros ocorre no banco pelo identificador da sessão. A leitura pelo personal exige vínculo ativo. Ao desvincular, a conversa daquele vínculo é removida. O monitor consulta apenas os grupos públicos duas vezes ao dia.
