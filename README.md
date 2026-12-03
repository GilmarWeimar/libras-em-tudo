# Libras em Tudo

Um projeto que nasceu em 2016 com o desejo de democratizar o aprendizado de Libras e que hoje explora novas formas de aprender e escrever por gestos.

**Em desenvolvimento · protótipo educativo experimental · ainda não pronto para produção.**

## Nossa história

O Libras em Tudo surgiu em 2016, durante a formação técnica em informática, com a ideia de tornar o aprendizado de Libras mais acessível. Na primeira versão, a pessoa pesquisava uma palavra em um site e encontrava um GIF demonstrando o sinal.

Desde aquela época existia também outra vontade: fazer um gesto com a mão e permitir que o computador o reconhecesse. Chegamos a adquirir um Leap Motion para explorar essa possibilidade, mas essa parte do projeto não avançou naquele momento.

Ao longo dos anos, a ideia amadureceu. Com a evolução da visão computacional e das ferramentas disponíveis, o projeto foi retomado para explorar o reconhecimento pela webcam comum, diretamente no navegador.

Hoje, estamos desenvolvendo uma aplicação para praticar o alfabeto manual e experimentar a escrita por gestos. Ainda há muito a evoluir: reconhecimento, conteúdo educativo, acessibilidade e validação com a comunidade surda. Esta é uma construção em andamento, não uma solução concluída.

Leia a [história completa e o registro de 2016](docs/HISTORIA.md).

## O que é esta versão

Aplicação web para reconhecer letras isoladas do alfabeto manual de Libras usando a webcam. O rastreamento da mão é executado localmente com MediaPipe; imagens da câmera não são enviadas para um servidor.

**Datilologia não é tradução de Libras.** Esta versão trabalha com letras para soletrar palavras em português. Não interpreta conversas, sinais completos ou a gramática de Libras. A tradução de texto e a leitura em voz alta são recursos separados.

## Conheça e participe

- [História e origem](docs/HISTORIA.md)
- [Próximos passos](docs/ROADMAP.md)
- [Como contribuir](CONTRIBUTING.md)
- [Diagnóstico e plano de piloto](docs/PRODUTO-E-PILOTO.md)

## Situação da licença

A licença do código ainda não foi definida. Não há, neste repositório, uma concessão explícita de licença de código aberto. A escolha deve considerar a autoria da equipe e as licenças das dependências e mídias. Fotos, vídeos e materiais de terceiros precisam ter suas autorizações verificadas antes da publicação.

## O que já funciona

- webcam e desenho dos 21 pontos da mão em tempo real;
- heurísticas experimentais para B, I, L, O, V, W e Y (F exige calibração pessoal);
- calibração personalizada das demais letras, persistida no navegador;
- gravação temporal separada para H, J, K, X e Z, comparada com velocidade e alinhamento dinâmico (DTW);
- reconhecimento suavizado, pontuação experimental de semelhança e composição de texto;
- teclado gestual com sugestões de palavras e permanência ajustável entre 0,7 e 2 segundos: segure uma letra para digitar, leve a mão à esquerda para apagar e à direita para inserir espaço;
- leitura do texto em voz alta por botão ou levando a mão à área inferior, com vozes locais em português, inglês e espanhol quando instaladas no sistema;
- tradução local do português para inglês ou espanhol com a API de tradução integrada ao navegador, exibindo o resultado antes de falar;
- fallback opcional de tradução pelo Google em navegadores sem tradução local; somente o texto é enviado após autorização explícita na interface;
- modo de prática com letra-alvo;
- aba **Aprender** com orientação da palma, forma da mão, movimento, erros comuns e feedback visual ao vivo;
- explicação permanente da diferença entre datilologia (soletração) e Libras como língua completa;
- exportação e importação da base personalizada em JSON;
- layout responsivo para computador e celular.

## Revisão para pré-piloto

Veja [diagnóstico, proposta comercial e plano de validação](docs/PRODUTO-E-PILOTO.md).

- Aba **Piloto**: registro manual de tentativas e negativos, concordância, rejeição, matriz de confusão no JSON. Sem imagens ou nomes no relatório. Os resultados ficam apenas na memória desta aba; exporte antes de recarregar. Uma mudança de base bloqueia novas tentativas até iniciar outra sessão.
- Primeiros passos, informação sobre dados locais, remoção de calibração, limites de importação, alerta de armazenamento cheio e proteção contra sobrescrever dados corrompidos.
- Câmera desligada ao ocultar a aba; tratamento de falhas e fallback GPU → CPU.
- Digitação pausável, texto editável, desfazer uma alteração, copiar e limite de 2.000 caracteres.
- Movimento `trajectory-v2`: 63 valores de pose + 6 valores de trajetória/escala/orientação por quadro. Templates antigos ficam preservados, mas devem ser regravados. Pontuação de semelhança não é acurácia.
- Correções geométricas genéricas de orientação foram suspensas até revisão linguística.
- Workflow de validação em `.github/workflows/validate.yml`, pronto para uso quando houver repositório GitHub. Nenhum deploy foi feito.

### Limites de produção

As animações A–Z ainda são ilustrações não validadas pedagogicamente. Os endpoints Google de tradução/voz são experimentais, opcionais e não têm SLA contratado. A câmera continua local, mas o texto pode sair do dispositivo após autorização. Para operação institucional é necessário contratar/configurar um provedor oficial via backend, além de validar reconhecimento, acessibilidade e conteúdo com usuários e especialistas.

### Verificar localmente

```bash
npm test
npm run build
```

Os testes sintéticos verificam lógica; não medem precisão com pessoas. Para uma publicação, servir `dist/` em HTTPS; configurar headers `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer` e `Permissions-Policy: camera=(self), microphone=()`. Definir e testar CSP no host levando em conta WASM e serviços online explicitamente habilitados. Não incluir segredos no frontend. Não é fornecida certificação de conformidade.

> Este é um protótipo educativo. Um classificador generalizável para pessoas diferentes exige uma base de dados validada por especialistas em Libras e testes com participantes que não apareçam no treinamento.

> A animação de **Aprender** é um guia esquemático. Vídeos humanos devem ser produzidos ou validados por pessoas surdas ou instrutores de Libras antes da publicação.

## Executar

Use Node.js 22, versão utilizada no workflow de validação deste projeto.

```bash
npm ci
npm run dev
```

Abra o endereço mostrado pelo Vite. A câmera funciona em `localhost` ou em uma página publicada com HTTPS.

## Produção

```bash
npm run build
npm run preview
```

O conteúdo de `dist/` pode ser publicado em qualquer hospedagem estática com HTTPS.

## Como calibrar

1. Ative a câmera.
2. Abra **Ensinar**.
3. Escolha uma letra e faça três gravações, alterando levemente ângulo e distância.
4. Para H, J, K, X e Z, execute o movimento completo durante a gravação.
5. Exporte o JSON para guardar ou compartilhar a base.

## Arquitetura

- `src/hooks/useHandTracking.ts`: câmera, MediaPipe e desenho dos landmarks;
- `src/lib/features.ts`: normalização independente de posição, escala e mão dominante, descritores de velocidade e DTW;
- `src/lib/classifier.ts`: k-NN personalizado, heurísticas iniciais e classificador temporal por protótipos;
- `src/lib/learning.ts`: conteúdo do tutorial, feedback de execução e sugestões de palavras;
- `src/lib/storage.ts`: persistência e portabilidade da base;
- `src/App.tsx`: fluxos de reconhecimento, prática e calibração.

O modelo oficial `hand_landmarker.task` e os arquivos WebAssembly ficam em `public/models` e `public/wasm`, permitindo que a aplicação publicada faça inferência sem depender de CDN em tempo de execução.
