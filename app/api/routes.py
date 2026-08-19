from datetime import date, timedelta

from fastapi import APIRouter, Query

from app.collectors.pncp_client import fetch_licitacoes_pncp

router = APIRouter(prefix="/api/v1/licitacoes", tags=["Licitações"])


@router.get("/busca-inteligente")
async def busca_licitacoes(
    q: str = Query(..., description="Termo ou descrição da busca"),
    dias_retroativos: int = Query(7, ge=1, le=365),
    limite: int = Query(10, ge=1, le=50),
):
    data_inicio = date.today() - timedelta(days=dias_retroativos)
    resultados_brutos = await fetch_licitacoes_pncp(termo=q, data_inicial=data_inicio, limite=limite)

    return {
        "termo_buscado": q,
        "total": len(resultados_brutos),
        "resultados": [
            {
                "numero_controle_pncp": item.get("numeroControlePNCP"),
                "orgao": item.get("orgaoEntidade", {}).get("razaoSocial"),
                "objeto": item.get("objetoCompra"),
                "valor_estimado": item.get("valorTotalEstimado"),
                "link_edital": item.get("linkSistemaOrigem"),
                "data_fim_propostas": item.get("dataEncerramentoProposta"),
                "uf": item.get("uf"),
            }
            for item in resultados_brutos
        ],
    }


@router.get("/status")
async def status_licitacoes():
    return {
        "status": "online",
        "produto": "RMR LICITAÇÕES",
        "modo": "busca inteligente e monitoramento",
    }
