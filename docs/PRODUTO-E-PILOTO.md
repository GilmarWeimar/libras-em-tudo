# Libras em Tudo — diagnóstico e plano de piloto

Atualizado em 30/09/2026. Este documento separa capacidades implementadas, hipóteses comerciais e evidências ainda ausentes. Não há métricas de clientes, receita ou precisão populacional verificadas no repositório.

## Tese de produto

Ferramenta web para praticar datilologia e experimentar soletração por gestos com webcam comum, com processamento local da câmera e calibração pessoal. Público inicial proposto: cursos de Libras e instituições de ensino, sob supervisão de instrutores. Comprador a entrevistar: coordenação pedagógica; usuário: aluno e instrutor. A disposição a pagar ainda precisa ser investigada.

A proposta é aumentar as oportunidades de prática entre aulas e permitir observar dificuldades de reconhecimento. Aprendizagem, retenção e ganho de produtividade são hipóteses; precisam de avaliação, não podem ser inferidos apenas do funcionamento da câmera.

## Estado do projeto

| Área | Disponível hoje | Limitação relevante |
| --- | --- | --- |
| Câmera | Rastreamento local de 21 pontos, GPU com alternativa CPU | Sem avaliação em uma matriz ampla de aparelhos; inferência no thread principal |
| Reconhecimento | Heurísticas iniciais e calibração por vizinhos; DTW para H/J/K/X/Z | Não existe rede neural treinada para o alfabeto nem benchmark independente |
| Movimento | Nova representação guarda trajetória, escala relativa e direção da palma | Segmentação por janela; velocidade, interrupções e orientação em profundidade ainda precisam de estudo |
| Aprender | Desenhos A–Z, reprodução, pausa, câmera lenta e espelhamento | Configurações ilustrativas e textos não revisados integralmente por especialista; não liberar como curso validado |
| Digitar | Letras, espaço, apagar, falar, sugestões locais, permanência, edição, pausa, desfazer e copiar | Sugestões pequenas e por clique; não há editor completo comandado só por gestos |
| Praticar | Um acerto por desafio e alternância de alvo | Correspondência ao classificador não prova execução linguística correta |
| Piloto | Tentativas manuais, negativos, concordância, rejeições, confusões e JSON | Sem desenho amostral embutido; não equivale a benchmark cego; resultados só na memória da aba |
| Privacidade | Sem gravação de vídeo/telemetria; exportação local e remoção de calibração | Serviços externos opcionais recebem texto; pontos da mão exigem tratamento responsável ao compartilhar |
| Engenharia | TypeScript, testes, build e workflow de CI preparado | Workflow só executará quando o repositório for hospedado; sem SLA, autenticação ou operação multi-instituição |

## Achados corrigidos nesta revisão

- A normalização de poses apagava o deslocamento do punho e a rotação no plano. A sequência `trajectory-v2` inclui esses sinais. Bases antigas são preservadas e avisadas como legadas; não é possível recuperar trajetória apagada, portanto precisam de nova coleta.
- Letras dinâmicas foram removidas da votação estática. Digitação de movimento é confirmada ao concluir reconhecimento temporal, sem exigir segurar uma trajetória por mais um segundo.
- A heurística F por pinça era insuficiente para Libras e foi suspensa; F permanece calibrável. V agora exige abertura entre indicador e médio. Outras heurísticas continuam experimentais.
- Rejeição de classes estáticas quase indistinguíveis; isso não substitui medição real de falsos positivos.
- A prática não acumula acertos indefinidamente ao manter a mesma mão.
- Arquivos importados passam por limites de tamanho/quantidade, validação numérica, formato e ids. Substituir uma base pede confirmação. Dados corrompidos no armazenamento não são sobrescritos silenciosamente.
- Gravação cancelável; perda da mão cancela uma captura incompleta. Falhas de armazenamento são comunicadas para permitir exportação.
- Inicialização de câmera protegida contra duplicação e cancelamento tardio, liberação de tracks e limpeza da imagem ao parar. Câmera para quando a aba fica oculta.
- Percentual de confiança foi substituído por pontuação de semelhança, sem alegar precisão. Privacidade distingue câmera local de texto enviado opcionalmente.
- Sugestões geométricas genéricas para “girar a palma” foram suspensas: a orientação correta depende da letra e tais instruções não estavam validadas.
- Tradução online tem limite de espera, áudio pode ser cancelado, operações concorrentes são limitadas e a tradução pronta pode ser reproduzida sem nova consulta.

## Piloto proposto: 6–8 semanas, sujeito a recrutamento

1. **Revisão pedagógica:** contratar pessoa surda e instrutor para revisar A–Z, variações, lateralidade, exemplos negativos e roteiros; documentar autoria, autorização e licença de cada mídia. Estabelecer quais letras ficam disponíveis publicamente. Incluir Ç em ciclo posterior com referências e testes próprios.
2. **Descoberta:** entrevistar 8–12 instrutores/coordenadores de cursos. Investigar frequência de prática, dificuldade mais comum, aparelhos disponíveis e decisão de compra. Estes números são metas de pesquisa, não clientes existentes.
3. **Coleta consentida:** definir escopo, retenção e exportação; recrutar participantes diversos, mãos direita/esquerda, ângulos, iluminação e câmeras. Evitar nomes e texto livre no relatório de avaliação. Consultar suporte jurídico antes de coleta institucional, especialmente com menores.
4. **Teste:** calibrar separadamente; congelar a base durante cada sessão; registrar todas as tentativas, inclusive falhas. Separar pessoas de treino, validação e teste; não dividir quadros da mesma pessoa aleatoriamente entre conjuntos. Fazer série balanceada por letra e uma série de gestos negativos.
5. **Uso supervisionado:** medir tempo para concluir tarefa, necessidade de ajuda, erros por palavra, desistências, percepção do instrutor e recorrência de uso. Não medir satisfação como se fosse aprendizado.
6. **Decisão:** oferecer piloto pago apenas com escopo, suporte e limitações conhecidos; avaliar renovação e custo de implantação antes de escalar.

## Métricas e critérios de passagem sugeridos

Metas abaixo são critérios propostos de decisão, não resultados alcançados. Devem ser acordadas com parceiros antes de testar.

| Métrica | Como medir | Critério inicial proposto |
| --- | --- | --- |
| Reconhecimento por letra | Matriz de confusão em pessoas fora da calibração; incluir rejeições | Média macro ≥ 90%, nenhuma letra habilitada abaixo de 80%; apresentar amostra e intervalos |
| Negativos | Gestos fora do vocabulário definidos antes do teste | Falsos positivos ≤ 5% |
| Conclusão de tarefa | Soletrar um conjunto fixo sem intervenção | ≥ 80% dos participantes no ambiente-alvo |
| Desempenho | FPS e travamentos nos aparelhos-alvo | Mediana ≥ 15 FPS; nenhum vazamento de câmera no roteiro |
| Usabilidade | Tentativas para iniciar/capturar, erros, abandono, feedback acessível | Nenhum bloqueio crítico de teclado ou leitura; revisão com usuários |
| Negócio | Entrevistas e proposta concreta | Pelo menos 2 instituições dispostas a pilotar e hipótese de preço aceita em conversa |

O painel atual mede concordância por tentativa registrada manualmente. O tempo inclui execução do gesto e reação do operador. Os pontos por quadro não são amostras independentes; um usuário repetido não aumenta o número de participantes independentes. Nenhuma taxa de produção deve ser anunciada a partir dos testes sintéticos unitários.

## Modelo comercial a validar

Hipótese principal: licença por instituição/turma com implantação, biblioteca revisada e relatório para instrutor. Piloto com duração e entregáveis fechados; preço definido após entrevistas e levantamento de custos. Calcular margem com revisão pedagógica, suporte, infraestrutura, processamento externo e aquisição. Evitar valor de mercado, ROI ou preços inventados.

O diferencial defensável poderá vir de dados coletados com autorização, diversidade, validação independente, currículo revisado e integração no trabalho dos instrutores. MediaPipe e animações isolados não constituem barreira de entrada.

## Prioridades que permanecem antes de produção comercial

**P0 — bloqueiam oferta como ferramenta de ensino validada:** revisão linguística de todas as letras/animações, benchmark com pessoas independentes, correção das confusões de orientação e segmentação, pesquisa de utilidade e acessibilidade com pessoas surdas.

**P1 — bloqueiam escala institucional:** backend com isolamento por instituição se exigido pelo piloto; autenticação e papéis, retenção e exclusão auditável, backups/restauração; provedor oficial de tradução/voz com API via servidor (credenciais nunca no frontend), contrato e orçamento. Hoje endpoints Google opcionais são experimentais e sem garantia operacional.

**P2 — após evidência de utilidade:** inferência em Worker, modelo temporal aprendido comparado ao DTW, biblioteca de vídeos licenciados, fluxo por gestos para selecionar sugestões, PWA com política de atualização e testes offline, integração LMS, relatórios por turma. Implementar somente com requisitos derivados do piloto.

Não é necessário acrescentar cobrança, login ou um servidor sem um caso de uso validado para ter uma demonstração; esses recursos têm custo e obrigações. Este ciclo preparou mecanismos de piloto e corrigiu falhas locais, não criou clientes, contratos, uma equipe pedagógica ou um modelo treinado.

## Roteiro de apresentação (5 minutos)

1. Apresentar o problema de prática de datilologia, público e hipótese de valor.
2. Demonstrar a câmera local e explicar quais dados são armazenados/enviados.
3. Calibrar uma letra, reconhecer, soletrar e corrigir o texto.
4. Mostrar uma falha real e registrar no painel Piloto, seguido de exportação.
5. Apresentar a revisão pedagógica e o benchmark como uso principal do investimento inicial, com marcos de aceitação e orçamento a cotar.

## Referências consultadas

- INES, materiais de alfabeto e configuração de mãos: https://www.gov.br/ines/pt-br/central-de-conteudos/publicacoes-1/todas-as-publicacoes/alfabeto-manual-e-configuracao-de-maos
- INES, descrição do curso de Libras: https://www.gov.br/ines/pt-br/assuntos/libras/sobre-o-curso-de-libras
- MDN, acesso seguro à câmera: https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia
- MDN, encerramento das tracks: https://developer.mozilla.org/en-US/docs/Web/API/MediaStreamTrack/stop

As referências orientam revisão e implementação; não endossam nem certificam este aplicativo.
