# Brief: find programmes missing from the Jamba (School Match) database for Ghana schools

Context: we found that University for Development Studies was missing 50 programmes that its own official
programmes document lists (e.g. BSc Veterinary Nursing, BSc Economics, engineering degrees, diplomas,
top-ups, distance programmes). Your job is to find the same kind of gap at the schools in your batch.

## Database (READ ONLY)
- Supabase project id: zzuoqdeeegzmgtuvspgz. Use mcp__Supabase__execute_sql (load it with ToolSearch "select:mcp__Supabase__execute_sql").
- NEVER run insert/update/delete/DDL. Select queries only.
- Tables: schools(id, name, country, website, category), programs(id, school_id, name, level, field, duration_years, mode, campus, entry_qualification, entry_note),
  program_requirements(program_id, subject, min_grade, is_core, any_of_group, any_of_need), program_cutoffs(program_id, year, cutoff_aggregate).
- Get what we have: select p.name, p.level, p.mode from programs p join schools s on s.id=p.school_id where s.name = '<school>' order by 1;
- Levels used: Undergraduate, Diploma, Certificate, Masters (plus PhD-type). Modes used: Regular, Weekend, Sandwich, Fee-paying, Evening, Distance.
- Fields used: Agriculture, Arts, Business, Computing, Education, Engineering, Health, Law, Other, Science, Social Sciences.
- Subject names already used: English Language, Core Mathematics, Integrated Science, Elective Mathematics, Physics, Chemistry, Biology,
  General Agriculture, Geography, Economics, Government, Literature in English, History, Technical Drawing, Metalwork, Applied Electricity, French, etc.
  Core subjects are stored as English Language, Core Mathematics, Integrated Science (Social Studies is not stored).

## Sources
- OFFICIAL sources only: the school's own website, its admissions brochure/PDF, or a Ghana government/regulator page
  (GTEC, Ministry of Health, Nursing and Midwifery Council for nursing colleges, the affiliated university for colleges of education).
- Use WebSearch / WebFetch. WebFetch returns a summary; for long PDFs page through with the offset parameter until the end.
  Ask it to list EVERY programme exhaustively.
- Third-party sites (yen.com.gh, ghstudents, o3schools, etc.) may be used ONLY to discover that a programme might exist;
  never record a programme from them unless an official page confirms it. If only third-party evidence exists, put it in "unconfirmed".
- Do not invent requirements. If the page gives no subjects/grades, leave requirements empty and say so in entry_note.

## Scope
- Undergraduate-entry programmes: degrees (BSc/BA/BEd/BTech/LLB/MBChB etc), HND, diplomas, certificates, top-ups, post-diploma,
  mature, sandwich, weekend, evening, distance. Skip Masters/PhD (do not report them).
- A programme counts as already present if the database has it under an equivalent name (e.g. "BSc. Nursing" vs "BSc Nursing"),
  same level and same mode. A different mode (e.g. Sandwich version of a Regular programme) that the official source lists separately IS missing.
- Also note database programmes that the official source clearly no longer lists ("not_in_source"); do not propose deletions.

## Output
Write ONE JSON file to /home/claude/audit/<batch-name>.json with this shape:
{
  "batch": "<batch-name>",
  "schools": [
    {
      "school": "<exact schools.name>",
      "school_id": "<uuid>",
      "sources": ["<official url>", ...],
      "source_status": "ok" | "partial" | "unreachable",
      "notes": "<what you could / could not read>",
      "missing": [
        {
          "name": "BSc Economics",
          "level": "Undergraduate",
          "field": "Social Sciences",
          "duration_years": 4,
          "mode": "Regular",
          "campus": null,
          "entry_qualification": null,          // text if entry needs a prior qualification (top-ups etc)
          "entry_note": "short plain note of what the source says",
          "source_url": "<official url>",
          "requirements": [ {"subject":"English Language","min_grade":"C6","is_core":true,"any_of_group":null,"any_of_need":1}, ... ],
          "cutoff": null | {"year": 2025, "aggregate": 24}   // only a programme-specific cut-off stated by the school; never the general 36 limit
        }
      ],
      "unconfirmed": [ {"name": "...", "level": "...", "evidence_url": "..."} ],
      "not_in_source": ["<db programme name>", ...]
    }
  ]
}
Requirements rules: required elective = is_core false, any_of_group null, any_of_need 1.
"Any N of these" = same any_of_group number (1, 2...) on each option, any_of_need N.
Keep names in the style already used in the DB for that school.

Validate the JSON (python3 -c "import json;json.load(open('...'))") before finishing.
Final reply: one short paragraph per school: how many missing, source status. No other commentary.
