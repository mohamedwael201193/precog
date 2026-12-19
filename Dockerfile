FROM python:3.13-slim

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
RUN apt-get update && apt-get install -y --no-install-recommends git ca-certificates \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY scripts/fetch_sqlglot.sh scripts/fetch_sqlglot.sh
RUN bash scripts/fetch_sqlglot.sh /app/data/sqlglot_clone

COPY precog precog
COPY api api
COPY data/benchmark.json data/mutation_sites.json data/
COPY data/oracle data/oracle
COPY data/gate data/gate
COPY data/bench data/bench

RUN python -c "from precog import corpus; corpus.load_corpus(); print('corpus verified')"

EXPOSE 8000
CMD ["sh", "-c", "uvicorn api.server:app --host 0.0.0.0 --port ${PORT:-8000}"]
