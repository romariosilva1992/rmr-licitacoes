---
name: crie
description: "Use when creating a reusable skill from a multi-step workflow described in conversation. Helps extract the process, decision points, quality checks, scope, and final examples, then saves a proper SKILL.md under .github/skills/<name>/ with valid frontmatter and actionable instructions."
---

# Crie

## Objetivo

Crie um arquivo de habilidade reutilizável (`SKILL.md`) a partir de um fluxo de trabalho real observado na conversa. O objetivo é transformar um processo humano em instruções acionáveis, consistentes e prontas para o agente seguir em outras tarefas.

## Processo

1. Identifique o fluxo de trabalho real
   - Reúna os passos principais que já foram executados.
   - Observe o que foi feito em sequência, não apenas o resultado final.

2. Extraia a lógica de decisão
   - Separe quando um passo é obrigatório, opcional ou depende de uma condição.
   - Identifique ramificações e exceções.
   - Note critérios para escolher entre caminhos alternativos.

3. Defina critérios de qualidade
   - Determine o que marca o trabalho como concluído.
   - Liste verificações práticas, como validação, testes, revisão e checagem final.

4. Escolha o escopo correto
   - Se a tarefa for um processo específico e reutilizável, use `SKILL.md`.
   - Se for uma tarefa pontual com entrada simples, prefira `prompt`.
   - Se for regra global do projeto, use instruções gerais.
   - Se for isolamento de contexto ou restrições diferentes por etapa, considere agente customizado.

5. Crie o arquivo
   - Salve em `.github/skills/<nome>/SKILL.md` quando for workspace-scoped.
   - Use frontmatter válido em YAML.
   - Inclua `name` e `description` com texto claro e acionável.

6. Valide o resultado
   - Verifique se o nome do diretório e do `name` batem.
   - Confirme que a `description` menciona gatilhos e contexto de uso.
   - Revise se o conteúdo tem passos claros, critérios e exemplos.

## Perguntas de decisão

- O usuário descreveu um processo em múltiplas etapas? → provavelmente é um skill.
- O processo é recorrente e reutilizável? → skill é a melhor escolha.
- É uma ação única com parâmetros definidos? → prompt.
- A regra precisa valer para todo o workspace? → instruções gerais.
- Há necessidade de contexto isolado ou ferramentas diferentes por etapa? → agente customizado.

## Critérios de conclusão

O skill está pronto quando:

- o workflow foi claramente extraído do contexto;
- os passos estão organizados de forma lógica;
- há pontos de decisão e ramificação;
- há critérios de qualidade/validação explícitos;
- o arquivo foi salvo no local correto;
- o frontmatter está válido;
- a descrição ajuda o agente a encontrar o skill corretamente.

## Estrutura sugerida do arquivo

```md
---
name: nome-do-skill
description: "Use when ..."
---

# Nome do Skill

## Objetivo

## Processo

## Decisões

## Critérios de conclusão

## Exemplos de uso
```

## Boas práticas

- Escreva instruções claras e acionáveis, não genéricas.
- Coloque detalhes úteis para quem vai reutilizar o skill.
- Descreva regras de decisão em vez de apenas dizer "faça o que for necessário".
- Inclua um ou dois exemplos de prompts que ativam o skill.
- Prefira linguagem objetiva e verificável.

## Exemplos de prompts que ativam este skill

- "Crie um SKILL.md para o fluxo de revisão de código desta tarefa."
- "Transforme esse processo em uma habilidade reutilizável para o workspace."
- "Descreva e salve o workflow de debugging que seguimos aqui como um skill."

## Próximo passo recomendado

Se o usuário quiser evoluir esta habilidade, pode criar variações como:

- um skill de revisão de PR;
- um skill de debugging com validação de evidência;
- um skill de criação de documentação técnica;
- um skill de criação de prompts e instruções reutilizáveis.
