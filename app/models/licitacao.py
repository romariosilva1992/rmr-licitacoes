from datetime import datetime

from pgvector.sqlalchemy import Vector
from sqlalchemy import Column, DateTime, Integer, Numeric, String, Text, func
from sqlalchemy.orm import declarative_base

Base = declarative_base()


class LicitacaoModel(Base):
    __tablename__ = "licitacoes"

    id = Column(Integer, primary_key=True, index=True)
    numero_controle_pncp = Column(String(150), unique=True, nullable=False, index=True)
    orgao_nome = Column(String(255), nullable=False)
    uf = Column(String(2), index=True)
    municipio = Column(String(100))
    objeto_original = Column(Text, nullable=False)
    valor_estimado = Column(Numeric(15, 2), nullable=True)
    data_encerramento_proposta = Column(DateTime(timezone=True), index=True)
    link_edital = Column(Text)
    embedding = Column(Vector(768), nullable=True)
    criado_em = Column(DateTime(timezone=True), server_default=func.now())
