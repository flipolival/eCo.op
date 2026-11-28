# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: home.spec.ts >> página inicial >> cada secção abre a página certa
- Location: e2e\home.spec.ts:14:3

# Error details

```
Test timeout of 30000ms exceeded.
```

# Page snapshot

```yaml
- generic [active] [ref=f11e1]:
  - generic [ref=f11e2]:
    - banner [ref=f11e3]:
      - link [ref=f11e4] [cursor=pointer]:
        - /url: /
        - img "Logo eCo.op" [ref=f11e5]
      - button "Abrir menu" [ref=f11e6] [cursor=pointer]: ☰
      - link "Entrar" [ref=f11e8] [cursor=pointer]:
        - /url: /login
    - button "Voltar à página anterior" [ref=f11e12] [cursor=pointer]: ←
  - main [ref=f11e13]:
    - generic [ref=f11e14]:
      - generic [ref=f11e15]:
        - generic [ref=f11e16]:
          - heading "Fórum da comunidade" [level=1] [ref=f11e17]
          - paragraph [ref=f11e18]: Espaço dedicado à partilha de experiências e conhecimentos. Também podes ajudar a melhorar a eCo.op deixando comentários e sugestões sobre a aplicação.
        - link "Criar tópico" [ref=f11e19] [cursor=pointer]:
          - /url: /forum/novo
      - generic [ref=f11e20]:
        - generic [ref=f11e21]:
          - text: Pesquisar
          - textbox "Pesquisar" [ref=f11e22]:
            - /placeholder: "Ex: adubo, PDR, receita..."
        - generic [ref=f11e23]:
          - text: Categoria
          - combobox "Categoria" [ref=f11e24]:
            - option "Todas as categorias" [selected]
        - generic [ref=f11e25]:
          - generic [ref=f11e26]:
            - text: De
            - textbox "De" [ref=f11e27]
          - generic [ref=f11e28]:
            - text: Até
            - textbox "Até" [ref=f11e29]
      - generic [ref=f11e30]:
        - paragraph [ref=f11e31]: Ainda não há tópicos. Sê o primeiro a partilhar algo com a comunidade.
        - link "Criar novo tópico" [ref=f11e32] [cursor=pointer]:
          - /url: /forum/novo
      - list
  - contentinfo [ref=f11e33]:
    - generic [ref=f11e34]:
      - generic [ref=f11e35]:
        - strong [ref=f11e36]: Explorar
        - link "Mercado" [ref=f11e37] [cursor=pointer]:
          - /url: /produtos
        - link "Banco de Serviços" [ref=f11e38] [cursor=pointer]:
          - /url: /banco-servicos
        - link "Biblioteca de Coisas" [ref=f11e39] [cursor=pointer]:
          - /url: /biblioteca
        - link "Roteiro de Materiais" [ref=f11e40] [cursor=pointer]:
          - /url: /cadeia-circular
        - link "Ajudadas" [ref=f11e41] [cursor=pointer]:
          - /url: /ajudadas
      - link [ref=f11e42] [cursor=pointer]:
        - /url: /
        - img "Logo eCo.op" [ref=f11e43]
      - generic [ref=f11e44]:
        - strong [ref=f11e45]: Comunidade
        - link "Fórum" [ref=f11e46] [cursor=pointer]:
          - /url: /forum
        - link "Como funciona" [ref=f11e47] [cursor=pointer]:
          - /url: /como-funciona
        - link "T'inspirar" [ref=f11e48] [cursor=pointer]:
          - /url: https://tinspirar.org
        - link "Cooperativas registadas" [ref=f11e49] [cursor=pointer]:
          - /url: /cooperativas
        - link "Contacto" [ref=f11e50] [cursor=pointer]:
          - /url: /contacto
    - generic [ref=f11e51]:
      - paragraph [ref=f11e52]: eCo.op — A economia ao serviço da comunidade
      - generic [ref=f11e53]:
        - button "PT" [ref=f11e54] [cursor=pointer]
        - generic [aria-hidden] [ref=f11e55]: ·
        - button "EN" [ref=f11e56] [cursor=pointer]
        - generic [aria-hidden] [ref=f11e57]: ·
        - button "ES" [ref=f11e58] [cursor=pointer]
  - button "Abrir ajuda" [ref=f11e59] [cursor=pointer]: 💬
```