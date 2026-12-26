---
name: cxc-dev-data
description: "Use for analytics and data pipelines. Triggers: ETL, ELT, data quality, analytical SQL, schema drift, backfill, 데이터 파이프라인, 데이터 품질, 백필. App database and API work uses cxc-dev-backend."
metadata:
  last-verified: "2026-12-26"
  short-description: "Build, check and backfill data pipelines and analytical queries."
---

# Build a data pipeline or analysis

Use this for file and table processing, ETL/ELT, warehouse models, analytical SQL, data quality,
backfills and reports. Application CRUD, transactional schemas and OLTP tuning belong to
[dev-backend](../dev-backend/SKILL.md). The scope, deletion and proof rules in
[dev](../dev/SKILL.md) apply. Read it if it is not loaded yet.

## 1. State the contract

Write down the source, what one row means, the unique key, column types and nullability, the time zone,
the expected freshness and who uses the result. For an analysis, also state the population, date range
and filters. Ask only about a missing answer that changes the result.

## 2. Profile the input

This reads CSV, Parquet and JSON without loading them into a database. Replace the file and the key.

```sh
uv run --no-project --with duckdb python -c "
import duckdb
duckdb.sql(\"SUMMARIZE SELECT * FROM 'input.parquet'\").show()
duckdb.sql(\"SELECT count(*) AS n, count(DISTINCT id) AS ids, count(*) - count(id) AS null_ids FROM 'input.parquet'\").show()"
```

The key holds when `n = ids` and `null_ids = 0`. Otherwise fix the key or define a deduplication rule
before you continue. In a warehouse, run the same counts there with a date filter, and check the scan
cost first.

## 3. Load and transform

- Keep an unchanged copy of the raw input. Transform in separate steps that can run again.
- Stop when a required column is missing or its type changed. Send bad rows to a quarantine table with
  a reason. Never drop them silently.
- Make every load safe to repeat. Merge on the key, or replace a whole partition in one transaction.
- Save the watermark in the same transaction as the data, or after it. Read a small overlap again,
  because rows can arrive late or share the last timestamp.
- Count rows before and after each join. A lookup join must not add rows.
- Store money as decimal. Convert timestamps to UTC and state the time zone used for daily totals.
- Name the columns you select, and filter on the partition column.
- Classify personal data before copying it. Mask it outside production and keep raw values out of logs.

Default to a scheduled batch. Use DuckDB for SQL and Polars for DataFrame code on one machine, and the
warehouse for data that already lives there. Add streaming only for a stated need below one minute.

## 4. Prove the result

| Check | Pass |
|---|---|
| Reconciliation | Source rows = loaded + quarantined + removed duplicates |
| Key | 0 duplicates and 0 nulls |
| Totals | Sums of the main measures match the source |
| Rerun | A second run on the same input leaves the same row count and totals |
| Late or repeated rows | Each key appears once with the newest value |
| Freshness | The newest event time is within the contract |

Keep these checks in the pipeline so that a failure stops publication. Report the numbers, the
excluded rows and every check you did not run.

## 5. Change a schema or backfill

Follow DATA-MIGRATION-01 in [Quality and evolution](references/02-quality-evolution.md#migration--backfill-sequencing).
Add the new shape, dry-run one partition, estimate cost and lock time, backfill in batches that can
resume, reconcile, move consumers, then remove the old shape. Get the user's approval before you
overwrite or delete existing data.

## References

Open a file only when its row matches.

| When | Read |
|---|---|
| File format traps, dbt layers, retries or orchestration | [Ingestion and pipelines](references/01-ingestion-pipelines.md) |
| Data contracts, quality tools or a data-change review | [Quality and evolution](references/02-quality-evolution.md) (DATA-REVIEW-01) |
| Report statistics, or choosing an engine or storage | [Analysis and engines](references/03-analysis-engines.md) |
| Polars, DuckDB or pandas code | [Tools](references/tools.md) |
| Kafka, change data capture or windowing | [Streaming](references/streaming.md) |
| Model training, experiment tracking, feature stores or dataset versions | [ML pipelines](references/ml-pipeline.md) |
| Personal data classes, analytical query plans or exposing data through an API | [Governance and queries](references/04-governance-queries.md) |
| Erasure, masking, row-level security or retention | [Governance patterns](references/governance.md), with `cxc-dev-security` for policy |
