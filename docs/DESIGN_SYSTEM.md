# Sistema de design

Tokens provisórios em `src/styles.css`: cores de fundo, texto, superfície, borda, foco, sucesso/erro, tipografia de sistema, raio e unidade de espaçamento. A logo Longanimos Equipamentos foi fornecida visualmente: tokens agora usam azul-escuro como cor primária e vermelho/turquesa como acentos, com contraste para texto/foco. O arquivo original da logo ainda precisa ser disponibilizado como arquivo no workspace; não foi redesenhado. O texto LONGANIMOS/EQUIPAMENTOS é identificação textual temporária, não reprodução da marca.

Interface pt-BR, desktop-first, responsiva, BRL e timezone da empresa. Navegação lateral recolhível com `aria-expanded`, link de pulo, foco visível, ícones Lucide decorativos ocultos de leitores de tela. Botão local segue padrão shadcn/ui. Estado de serviço é anunciado por `role=status`; retry faz nova requisição real.

Futuros componentes: tabelas compactas paginadas/filtráveis, formulários com labels e erros associados, confirmações proporcionais ao risco, feedback contextual. Priorizar teclado, contraste WCAG AA, zoom e alvos táteis adequados. Validar acessibilidade manual e automaticamente em cada módulo; os testes atuais não certificam WCAG.

Proibidos: landing page, slogans, textos promocionais, banners de boas-vindas, subtítulos decorativos, emojis, gradientes excessivos, animações sem propósito, ações sem efeito, dados simulados apresentados como reais e cards grandes sem necessidade. Não expor detalhes técnicos na operação futura; a página atual é apenas o estado explícito da fundação, sem fingir um dashboard comercial.

Não exibir menus de módulos indisponíveis. Erros técnicos não devem expor tokens, stack traces ou dados pessoais. Estados vazios devem oferecer ação real somente quando implementada.

## Logo aplicada — 2026-11-28

Arquivo original PNG 1600×1600 recebido em anexo 7z e extraído sem alterações na imagem. Integrado em src/assets/longanimos-logo.png, tela de login e menu lateral (expandido/recolhido), com proporções preservadas e texto alternativo. Esta entrega resolve a pendência anterior do arquivo da marca.
