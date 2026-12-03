# Próximos passos

Este roteiro registra prioridades, não compromissos de prazo ou funcionalidades já entregues.

## Antes de apresentar como ferramenta educativa validada

- [ ] Revisar configurações, movimentos, textos e animações com pessoas surdas e instrutores de Libras.
- [ ] Produzir demonstrações humanas com autoria, autorização e licença documentadas.
- [ ] Avaliar reconhecimento por letra em participantes diferentes daqueles usados para calibração.
- [ ] Medir falsos positivos, rejeições e confusões, além de acertos.
- [ ] Testar navegação por teclado, leitores de tela, contraste e diferentes tamanhos de tela.

## Evolução da experiência

- [ ] Melhorar segmentação e reconhecimento de movimentos; comparar DTW com modelos temporais apenas após reunir dados adequados.
- [ ] Ampliar sugestões de palavras e avaliar correção de texto por gestos.
- [ ] Testar desempenho em câmeras e computadores variados.
- [ ] Validar tradução e voz nos navegadores suportados, com mensagens claras de indisponibilidade.
- [ ] Para uso institucional, substituir endpoints experimentais por integrações oficiais configuradas e documentadas.

## Preparação do repositório público

- [ ] Confirmar nomes, papéis e créditos da equipe original.
- [ ] Confirmar datas da retomada e revisar a história com os participantes.
- [ ] Escolher a licença do código com os titulares e verificar licenças dos modelos, WASM e mídias distribuídos.
- [ ] Revisar os arquivos que serão publicados; não incluir bases pessoais, segredos ou fotos sem autorização.
- [ ] Executar `npm ci`, `npm test` e `npm run build` em um checkout limpo.
- [ ] Criar o repositório remoto e conferir a execução do workflow de validação.

## Pesquisa futura

Um módulo para sinais completos deve ser planejado separadamente. Exigirá dados e avaliação que contemplem expressões faciais, uso do espaço, contexto e gramática de Libras. Não é uma consequência automática do reconhecimento do alfabeto.

O desenho de avaliação deve ser definido com os participantes e instrutores antes de iniciar um piloto.
