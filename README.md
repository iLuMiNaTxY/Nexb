# NexB — gestão de projetos

## Usar
Acesse o site publicado e entre com e-mail e senha. Os dados ficam salvos na nuvem (Supabase), na conta de cada usuário, e acompanham em qualquer aparelho.

## Desenvolver
    npm install
    VITE_SUPABASE_URL=... VITE_SUPABASE_ANON_KEY=... npm run dev
    npm run build    # gera dist/index.html

As variáveis são públicas (URL do projeto e chave anon); a proteção dos dados é feita por Row Level Security no Supabase. Nunca coloque a chave service_role no frontend. No GitHub, cadastre as duas como variáveis do repositório (Settings > Secrets and variables > Actions > Variables): VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY.

## Estrutura
- src/types.ts, schema.ts  modelo de dados e perguntas das reuniões
- src/db.ts                camada de dados na nuvem (Supabase) e histórico
- src/auth.tsx             login, cadastro e recuperação de senha
- src/local.ts             leitura dos dados antigos do navegador, para importação
- src/export.ts            Markdown, JSON, PDF, backup e restauração validada (Zod)
- src/pages/               uma tela por arquivo
- src/ui.tsx               componentes reutilizáveis

## Dados
Ficam no PostgreSQL do Supabase, isolados por usuário via RLS. Dados da versão antiga, guardados no navegador, são oferecidos para importação na primeira entrada e não são apagados do aparelho. Não registre dados reais de pacientes.
No PDF, emojis e símbolos fora do alfabeto latino aparecem como "?".
