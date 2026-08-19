from pydantic import BaseModel, Field
from google import genai

client = genai.Client(api_key=None)


class ResumoEdital(BaseModel):
    objeto_resumido: str = Field(description="O que exatamente o órgão está comprando")
    valor_estimado: float = Field(description="Valor total estimado ou 0.0 se não informado")
    exigencias_habilitacao: list[str] = Field(description="Principais certidões e atestados exigidos")
    pontos_atencao: list[str] = Field(description="Riscos ou prazos críticos")


def analisar_edital_com_ia(texto_edital: str) -> ResumoEdital:
    prompt = f"""
    Analise o trecho do edital de licitação abaixo e extraia os pontos críticos para o fornecedor.
    {texto_edital[:8000]}
    """
    response = client.models.generate_content(
        model="gemini-2.5-flash",
        contents=prompt,
        config={
            "response_mime_type": "application/json",
            "response_schema": ResumoEdital,
        },
    )
    return response.parsed
