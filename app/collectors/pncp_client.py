from datetime import date

import httpx

from app.core.config import get_settings

settings = get_settings()


async def fetch_licitacoes_pncp(termo: str, data_inicial: date, limite: int = 10):
    """Busca licitações públicas no PNCP com filtro por termo e data."""
    params = {
        "dataInicial": data_inicial.strftime("%Y%m%d"),
        "pagina": 1,
        "tamanhoPagina": limite,
        "objeto": termo,
    }

    async with httpx.AsyncClient(timeout=20.0) as client:
        response = await client.get(f"{settings.pncp_base_url}/contratacoes/proposta", params=params)
        response.raise_for_status()
        payload = response.json()
        return payload.get("data", [])
