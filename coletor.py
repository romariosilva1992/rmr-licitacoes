"""Coleta licitacoes, gera resumos estruturados e atualiza dados.json."""
from __future__ import annotations

import json
import os
from pathlib import Path
from typing import Any
from urllib.parse import urljoin

import requests
from bs4 import BeautifulSoup
from google import genai
from google.genai import types
import mysql.connector

ROOT = Path(__file__).resolve().parent
DATA_FILE = ROOT / "dados.json"
USER_AGENT = "RMR-Licitacoes/1.0 (+https://github.com/)"


def source_urls() -> list[str]:
    value = os.getenv("RMR_SOURCE_URLS", "")
    return [item.strip() for item in value.split(",") if item.strip()]


def fetch_page(url: str) -> str:
    response = requests.get(url, headers={"User-Agent": USER_AGENT}, timeout=30)
    response.raise_for_status()
    return response.text


def extract_candidates(html: str, base_url: str) -> list[dict[str, str]]:
    soup = BeautifulSoup(html, "html.parser")
    candidates: list[dict[str, str]] = []
    for element in soup.select("article, li, tr, .licitacao, .tender, .resultado"):
        text = " ".join(element.get_text(" ", strip=True).split())
        if len(text) < 40:
            continue
        link = element.find("a", href=True)
        candidates.append({"url": urljoin(base_url, link["href"]) if link else base_url, "texto": text[:4000]})
    if not candidates:
        text = " ".join(soup.get_text(" ", strip=True).split())
        if text:
            candidates.append({"url": base_url, "texto": text[:12000]})
    return candidates[:100]


def summarize_candidates(candidates: list[dict[str, str]]) -> list[dict[str, Any]]:
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        print("GEMINI_API_KEY ausente; mantendo apenas dados existentes.")
        return []

    client = genai.Client(api_key=api_key)
    prompt = """Extraia licitacoes dos trechos abaixo. Retorne somente um JSON valido no formato pedido.
Nao invente valores: use string vazia quando um campo nao estiver disponivel.
Cada item deve conter url, titulo, orgao, modalidade, localizacao, data_abertura e resumo_ia.
O resumo deve ser curto, factual e em portugues brasileiro.

TRECHOS:
""" + json.dumps(candidates, ensure_ascii=False)
    response = client.models.generate_content(
        model="gemini-2.5-flash",
        contents=prompt,
        config=types.GenerateContentConfig(
            temperature=0.1,
            response_mime_type="application/json",
            response_schema=types.Schema(
                type=types.Type.ARRAY,
                items=types.Schema(
                    type=types.Type.OBJECT,
                    required=["url", "titulo", "orgao", "modalidade", "localizacao", "data_abertura", "resumo_ia"],
                    properties={
                        "url": types.Schema(type=types.Type.STRING),
                        "titulo": types.Schema(type=types.Type.STRING),
                        "orgao": types.Schema(type=types.Type.STRING),
                        "modalidade": types.Schema(type=types.Type.STRING),
                        "localizacao": types.Schema(type=types.Type.STRING),
                        "data_abertura": types.Schema(type=types.Type.STRING),
                        "resumo_ia": types.Schema(type=types.Type.STRING),
                    },
                ),
            ),
        ),
    )
    parsed = json.loads(response.text)
    return parsed if isinstance(parsed, list) else []


def load_existing() -> list[dict[str, Any]]:
    if not DATA_FILE.exists():
        return []
    try:
        value = json.loads(DATA_FILE.read_text(encoding="utf-8"))
        return value if isinstance(value, list) else []
    except json.JSONDecodeError:
        return []


def merge_items(existing: list[dict[str, Any]], fresh: list[dict[str, Any]]) -> list[dict[str, Any]]:
    merged = {item.get("url"): item for item in existing if item.get("url")}
    for item in fresh:
        url = str(item.get("url", "")).strip()
        if url:
            merged[url] = {key: str(item.get(key, "")).strip() for key in ("url", "titulo", "orgao", "modalidade", "localizacao", "data_abertura", "resumo_ia")}
    return list(merged.values())


def save_json(items: list[dict[str, Any]]) -> None:
    DATA_FILE.write_text(json.dumps(items, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def save_mysql(items: list[dict[str, Any]]) -> None:
    required = ["DB_HOST", "DB_USER", "DB_PASSWORD", "DB_NAME"]
    if not all(os.getenv(key) for key in required):
        print("Credenciais DB ausentes; dados.json foi atualizado sem MySQL.")
        return
    connection = mysql.connector.connect(host=os.environ["DB_HOST"], user=os.environ["DB_USER"], password=os.environ["DB_PASSWORD"], database=os.environ["DB_NAME"])
    cursor = connection.cursor()
    cursor.execute("""CREATE TABLE IF NOT EXISTS rmr_licitacoes (url VARCHAR(1024) PRIMARY KEY, titulo VARCHAR(512), orgao VARCHAR(512), modalidade VARCHAR(255), localizacao VARCHAR(512), data_abertura VARCHAR(64), resumo_ia TEXT, atualizado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP)""")
    cursor.executemany("""INSERT INTO rmr_licitacoes (url, titulo, orgao, modalidade, localizacao, data_abertura, resumo_ia) VALUES (%s, %s, %s, %s, %s, %s, %s) ON DUPLICATE KEY UPDATE titulo=VALUES(titulo), orgao=VALUES(orgao), modalidade=VALUES(modalidade), localizacao=VALUES(localizacao), data_abertura=VALUES(data_abertura), resumo_ia=VALUES(resumo_ia)""", [(item.get("url"), item.get("titulo"), item.get("orgao"), item.get("modalidade"), item.get("localizacao"), item.get("data_abertura"), item.get("resumo_ia")) for item in items])
    connection.commit()
    cursor.close()
    connection.close()


def main() -> None:
    candidates: list[dict[str, str]] = []
    for url in source_urls():
        try:
            candidates.extend(extract_candidates(fetch_page(url), url))
        except requests.RequestException as exc:
            print(f"Falha ao coletar {url}: {exc}")
    fresh = summarize_candidates(candidates) if candidates else []
    items = merge_items(load_existing(), fresh)
    save_json(items)
    if fresh:
        save_mysql(items)
    print(f"dados.json atualizado com {len(items)} licitacao(oes).")


if __name__ == "__main__":
    main()
