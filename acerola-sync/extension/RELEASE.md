# Versões da extensão

Cada versão é uma seção `## X.Y.Z · data`, escrita na `release/X.Y.Z` junto com o bump
(`node scripts/release/bump.mjs extension X.Y.Z`). O `extension-release.yml` publica essa seção como
texto da release do GitHub, com a instalação (`.github/release/extension.md`) embaixo; sem ela, a
release não sai.

## Como montar o texto da release

Quem lê é quem vai instalar a extensão. Escreva para essa pessoa, não para quem programa.

1. **Destaques**: uma a três linhas com o que mais importa nesta versão.
2. Depois, só as seções que tiverem algo, nesta ordem:
   - `### Novidades`: o que a pessoa passa a conseguir fazer.
   - `### Correções`: o que estava errado e agora funciona.
   - `### Mudanças e melhorias`: o que ficou diferente ou mais rápido.
   - `### Atenção`: o que quebra ou pede ação (atualizar o server junto, entrar de novo).
   - `### Dependências`: só quando a pessoa sente (segurança, compatibilidade).
3. Cada item numa linha, começando pelo nome da coisa em negrito: `- **Semana:** …`.
4. Fora do texto: CI, refatoração, teste, lint, docs internas e nomes de classe ou arquivo.

## 1.8.11 · 2 jan 2027

Ícone de play novo nos links de onde assistir, e a extensão reorganizada por dentro.

### Mudanças e melhorias

- **Onde assistir:** o botão de play usa o mesmo estilo dos outros ícones da extensão.
- **Extensão mais enxuta:** saiu o que não era usado. Nada muda no que você já faz nela.

## 1.8.10 · 30 dez 2026

As abas rolam com a roda do mouse, e "Revendo" aparece sempre.

### Correções

- **Abas:** rolam para os lados com a roda comum do mouse, sem segurar Shift, e mostram uma seta em cada ponta que tem abas escondidas.
- **Revendo e Relendo:** a aba aparece sempre na lista, mesmo sem nada nela.
- **Anos no filtro:** a lista de anos também rola com a roda do mouse.

## 1.8.9 · 7 dez 2026

Sem erro nas abas que ficaram abertas quando a extensão atualizou.

### Correções

- **Abas abertas na atualização:** o Crunchyroll, o Netflix, o MangaDex e os outros sites deixam de acumular o erro "Extension context invalidated" depois que a extensão atualiza ou recarrega, e o botão da Acerola some da página até ela ser recarregada.

## 1.8.8 · 7 dez 2026

Ícone da extensão maior na barra do navegador.

### Correções

- **Ícone da barra:** a acerola ocupa o ícone inteiro, sem a margem vazia que a deixava menor que os ícones das outras extensões.

## 1.8.7 · 29 nov 2026

Página do projeto com a capa do próprio repositório, sem mudança para quem usa.

## 1.8.6 · 29 nov 2026

Documentação organizada no padrão Acerola, sem mudança para quem usa.

## 1.8.5 · 29 nov 2026

Página do projeto com os prints novos da extensão, sem mudança para quem usa.

## 1.8.4 · 28 nov 2026

Ícone, logo e mascote novos da marca Acerola.

### Mudanças e melhorias

- **Ícone da extensão** com o desenho atual da acerola, na barra do navegador, nos avisos e na
  página cheia.
- **Mascote** atualizada nas telas de boas-vindas e de lista vazia.

## 1.8.3 · 28 nov 2026

Padrão Acerola atualizado, sem mudança para quem usa.

## 1.8.2 · 28 nov 2026

Nova forma de publicar as versões, sem mudança para quem usa.

## 1.8.1 · 28 nov 2026

Projeto no padrão Acerola atualizado, sem mudança para quem usa.

## 1.8.0 · 27 nov 2026

Aviso quando o que está planejado ganha data, adia, lança ou é cancelado.

### Novidades

- **Avisos do planejado:** ganhou data, adiou, lançou ou foi cancelado, a extensão avisa.

### Mudanças e melhorias

- **Semana** com os cards de capa da Lista e o seletor de dia embaixo.
