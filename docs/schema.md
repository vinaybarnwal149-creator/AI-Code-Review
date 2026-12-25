# Database Schema

The PostgreSQL schema is defined in [001_initial_schema.sql](file:///D:/AI%20code%20review%20assistant/supabase/migrations/001_initial_schema.sql).

```mermaid
erDiagram
  profiles ||--o{ projects : owns
  profiles ||--o{ reviews : owns
  projects ||--o{ reviews : contains
  reviews ||--o{ review_files : has
  reviews ||--o{ review_findings : has
```

## Security & RLS
- Row Level Security (RLS) is enabled on all 5 tables (`profiles`, `projects`, `reviews`, `review_files`, `review_findings`).
- Authenticated users can only `SELECT` their own rows, `UPDATE (name)` on `profiles`, and `DELETE` on their own `reviews`.
- Only `service_role` can insert/update reviews, files, and findings, and execute `save_review_result(...)` atomically.
