# NexB — gestão local de projetos

## Usar
Abra `dist/index.html` no Chrome, Edge ou Firefox (computador). Não precisa de servidor.

## Desenvolver
    npm install
    npm run dev      # ambiente local
    npm run build    # gera dist/index.html
    npm test         # critérios de aceitação (Python + Playwright + Chrome em /usr/bin/google-chrome)

## Estrutura
- src/types.ts, schema.ts  modelo de dados e perguntas das reuniões
- src/db.ts                IndexedDB (Dexie) e histórico
- src/export.ts            Markdown, JSON, PDF, backup e restauração validada (Zod)
- src/pages/               uma tela por arquivo
- src/ui.tsx               componentes reutilizáveis

## Dados
Ficam no IndexedDB do navegador usado. Trocar de navegador, aparelho ou endereço do app começa vazio:
use Backup > Baixar backup e restaure no destino. Limpar os dados do navegador apaga tudo.
Não há senha nem criptografia. Não registre dados reais de pacientes.
No PDF, emojis e símbolos fora do alfabeto latino aparecem como "?".
