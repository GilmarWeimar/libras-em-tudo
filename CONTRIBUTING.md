# Como contribuir

O Libras em Tudo está em desenvolvimento. Contribuições de pessoas surdas, instrutores, profissionais de acessibilidade, design e desenvolvimento são bem-vindas. A licença do código ainda precisa ser definida pelos titulares antes de estabelecer as condições de incorporação e distribuição de contribuições.

## Relatar um problema

Descreva o que tentou fazer, o resultado esperado e o que aconteceu. Informe navegador, sistema operacional, modo da aplicação e passos para reproduzir. Para problemas de reconhecimento, informe a letra, a mão utilizada e se houve calibração.

Não inclua vídeos de pessoas, pontos de calibração pessoais, textos privados, credenciais ou dados de terceiros em uma issue pública. Prefira exemplos fictícios e capturas sem dados pessoais.

## Preparar o ambiente

Use Node.js 22 e execute na raiz:

```bash
npm ci
npm run dev
```

Abra o endereço exibido no terminal. A webcam depende de permissão do navegador e de localhost ou HTTPS.

## Propor uma alteração

1. Descreva o problema e o escopo da mudança.
2. Mantenha as alterações concentradas nesse escopo.
3. Para conteúdo de Libras, registre a referência e a revisão pedagógica; uma imagem gerada ou regra geométrica não comprova correção linguística.
4. Para reconhecimento, diferencie testes de lógica de resultados medidos com participantes.
5. Execute `npm test` e `npm run build`. Em mudanças visuais, confira computador e tela estreita.
6. Informe o que mudou, como foi verificado e as limitações conhecidas no pull request.

## Princípios do projeto

- Explicar a diferença entre datilologia e tradução de Libras.
- Preservar o processamento local da câmera e tornar explícito qualquer serviço externo opcional.
- Não apresentar pontuação de semelhança como taxa de acerto.
- Não publicar conteúdo educativo como validado sem revisão apropriada.
- Respeitar autoria, consentimento e licenças de código, modelos e mídias.
