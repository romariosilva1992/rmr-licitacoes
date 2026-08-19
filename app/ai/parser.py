import io
import re
from typing import Optional

import pdfplumber
import pytesseract
from pdf2image import convert_from_bytes


def extrair_texto_pdf(pdf_bytes: bytes, max_paginas: int = 15) -> str:
    """Extrai texto de um PDF com fallback para OCR quando houver páginas escaneadas."""
    textos: list[str] = []

    try:
        with pdfplumber.open(io.BytesIO(pdf_bytes)) as pdf:
            total_paginas = min(len(pdf.pages), max_paginas)
            for indice in range(total_paginas):
                pagina = pdf.pages[indice]
                texto_pagina = pagina.extract_text() or ""

                if len(texto_pagina.strip()) < 80:
                    try:
                        imagens = convert_from_bytes(pdf_bytes, first_page=indice + 1, last_page=indice + 1, dpi=200)
                        if imagens:
                            texto_pagina = pytesseract.image_to_string(imagens[0], lang="por")
                    except Exception:
                        texto_pagina = ""

                if texto_pagina:
                    textos.append(texto_pagina)
    except Exception:
        return ""

    texto = "\n".join(textos)
    return re.sub(r"\s+", " ", texto).strip()


def resumir_texto(texto: str) -> str:
    return (texto[:6000] if texto else "").strip()
