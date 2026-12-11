package domain

import (
	"strings"
	"testing"
)

func TestPostCommentValidate(t *testing.T) {
	valid := &PostComment{PostID: "p1", AuthorID: "u1", Body: "Concordo demais."}
	if err := valid.Validate(); err != nil {
		t.Fatalf("comentário válido = %v", err)
	}

	for name, c := range map[string]*PostComment{
		"vazio":         {PostID: "p1", AuthorID: "u1", Body: "   "},
		"longo demais":  {PostID: "p1", AuthorID: "u1", Body: strings.Repeat("a", MaxCommentBody+1)},
		"sem post":      {PostID: "", AuthorID: "u1", Body: "ok"},
		"sem autor":     {PostID: "p1", AuthorID: "", Body: "ok"},
		"só espaços":    {PostID: "p1", AuthorID: "u1", Body: "\n\t "},
	} {
		if err := c.Validate(); err != ErrValidation {
			t.Fatalf("%s: Validate = %v, queria ErrValidation", name, err)
		}
	}

	// Exatamente no limite passa; mil e um caracteres não.
	edge := &PostComment{PostID: "p1", AuthorID: "u1", Body: strings.Repeat("é", MaxCommentBody)}
	if err := edge.Validate(); err != nil {
		t.Fatalf("no limite (runes, não bytes) = %v", err)
	}
}
