-- Livro único sem diferenciar caixa ("Duna" = "duna").
-- Acento fica de fora: "Dúna" e "Duna" continuam livros diferentes.
CREATE UNIQUE INDEX IF NOT EXISTS books_title_author_lower_key
    ON books (lower(title), lower(author));
