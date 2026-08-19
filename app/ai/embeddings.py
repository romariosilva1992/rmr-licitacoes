from google import genai

client = genai.Client(api_key=None)


def gerar_embedding(texto: str) -> list[float]:
    """Gera vetor semântico a partir do texto do edital ou da busca do usuário."""
    response = client.models.embed_content(
        model="text-embedding-004",
        contents=texto,
    )
    return response.embeddings[0].values
