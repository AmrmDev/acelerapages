-- Redundante com books_title_author_lower_key (004), que já barra o
-- título e autor idênticos.
ALTER TABLE books DROP CONSTRAINT books_title_author_key;
