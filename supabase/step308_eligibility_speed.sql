-- STEP 308 (NOT APPLIED YET, needs the owner's yes): make check_eligibility about 10 times faster.
-- Why: on 19 Dec a student in Ghana got "Could not check eligibility." twice (Sentry SCHOOLMATCH-R,
-- Postgres 57014 statement timeout after 8 s). The function built its result lists with
-- jsonb || item inside the loop, which copies the whole list again for every programme (quadratic).
-- Measured on the live data (1,515 Ghana programmes): 2.4 to 2.5 s before, 0.22 to 0.24 s after.
-- Of that, the table reads take about 0.08 s; the rest was the copying.
-- The fix: collect the items in a jsonb[] (array_append, no copy) and unnest it at the end.
-- Nothing else changes: same inputs, same rules, same output. Tested on live data with three
-- grade sets (named programme, field only, terminal mode): output identical (a = b) in all three.
-- CREATE OR REPLACE keeps the existing grants (authenticated, service_role). Changes no table and no data.
-- Undo: run the previous definition again (pg_get_functiondef md5 before this step: 1e930773f31e4a7a04913fd1dbef9fc2).

CREATE OR REPLACE FUNCTION public.check_eligibility(p_program_name text, p_scope text, p_mode text, p_grades jsonb, p_electives jsonb, p_sat integer DEFAULT NULL::integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  scale constant text[] := array['A1','B2','B3','C4','C5','C6','D7','E8','F9'];
  core constant text[] := array['English Language','Core Mathematics','Integrated Science','Social Studies'];
  core_nums int[]; elec_nums int[]; v_agg int; v_reason text; p_agg int;
  sci_fields constant text[] := array['Computing','Engineering','Health','Science','Agriculture'];
  c3 text; c3o text; ge int; gm int; gt int; k text;
  v_name text := left(coalesce(p_program_name, ''), 200);
  v_total int; v_targets int;
  r record; q record; g record;
  have int; need int; eng int; v_met int; v_i int;
  failures text[]; notes text[]; v_label text; v_diff int; v_ord int; v_reqs int; v_intl boolean;
  rows_t jsonb[] := '{}'; rows_o jsonb[] := '{}'; item jsonb;
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  if p_scope not in ('local','intl','both') then raise exception 'Bad scope'; end if;
  if p_mode not in ('final','terminal') then raise exception 'Bad mode'; end if;
  if jsonb_typeof(p_grades) is distinct from 'object' then raise exception 'Bad grades'; end if;
  if jsonb_typeof(p_electives) is distinct from 'array' or jsonb_array_length(p_electives) > 8 then raise exception 'Bad electives'; end if;

  select count(*), count(*) filter (where coalesce(p.group_name, p.name) = v_name) into v_total, v_targets
    from public.programs p join public.schools s on s.id = p.school_id
   where coalesce(p.level, 'Undergraduate') not in ('Masters', 'Diploma', 'Certificate') and p.entry_qualification is null and (p_scope = 'both' or (p_scope = 'local' and lower(s.country) = 'ghana') or (p_scope = 'intl' and lower(s.country) <> 'ghana'));

  if not (public.has_full_access() or public.is_admin()) then
    return jsonb_build_object('locked', true, 'targetCount', v_targets, 'otherCount', v_total - v_targets);
  end if;

  select array_agg(n order by n) into core_nums from (
    select array_position(scale, p_grades ->> s) n from unnest(core) s) x where n is not null;
  select array_agg(n order by n) into elec_nums from (
    select array_position(scale, p_grades ->> e) n
      from (select distinct e from jsonb_array_elements_text(p_electives) e where e <> all (core)) d) x where n is not null;

  if coalesce(array_length(core_nums, 1), 0) < 3 or coalesce(array_length(elec_nums, 1), 0) < 3 then
    v_agg := null; v_reason := 'Enter at least 3 core and 3 elective grades to get an aggregate.';
  else
    v_agg := (select sum(x) from unnest(core_nums[1:3] || elec_nums[1:3]) x);
  end if;

  for r in
    select p.id, p.name, p.group_name, p.field, p.english_test_waiver, p.foundation_available, p.demo, s.name as school_name, s.country,
           c.cutoff_aggregate, c.year as cutoff_year, c.sat_low, c.sat_high
      from public.programs p
      join public.schools s on s.id = p.school_id
      left join lateral (select * from public.program_cutoffs pc where pc.program_id = p.id order by pc.year desc limit 1) c on true
     where coalesce(p.level, 'Undergraduate') not in ('Masters', 'Diploma', 'Certificate') and p.entry_qualification is null and (p_scope = 'both' or (p_scope = 'local' and lower(s.country) = 'ghana') or (p_scope = 'intl' and lower(s.country) <> 'ghana'))
  loop
    failures := '{}'; notes := '{}'; v_diff := null; v_reqs := 0;
    v_intl := lower(r.country) <> 'ghana';

    -- Subjects that are each required.
    for q in select subject, min_grade from public.program_requirements where program_id = r.id and any_of_group is null loop
      v_reqs := v_reqs + 1;
      have := array_position(scale, p_grades ->> q.subject);
      if have is null then
        failures := array_append(failures, ((q.subject || ': no grade entered'))::text);
      elsif q.min_grade is not null then
        need := array_position(scale, q.min_grade);
        if need is not null and have > need then
          failures := array_append(failures, ((q.subject || ': needs ' || q.min_grade || ' or better, you have ' || (p_grades ->> q.subject)))::text);
        end if;
      end if;
    end loop;

    -- "Any of" groups: at least any_of_need of the listed subjects must reach their minimum grade.
    for g in
      select any_of_group as grp, max(coalesce(any_of_need, 1)) as n_need,
             array_agg(subject order by subject) as subs, array_agg(min_grade order by subject) as mins
        from public.program_requirements where program_id = r.id and any_of_group is not null group by any_of_group
    loop
      v_reqs := v_reqs + 1;
      v_met := 0;
      for v_i in 1 .. array_length(g.subs, 1) loop
        have := array_position(scale, p_grades ->> g.subs[v_i]);
        need := array_position(scale, g.mins[v_i]);
        if have is not null and (need is null or have <= need) then v_met := v_met + 1; end if;
      end loop;
      if v_met < g.n_need then
        failures := array_append(failures, (
          'Needs ' || case when g.n_need = 1 then 'one' else g.n_need::text end || ' of: ' ||
          (select string_agg(g.subs[i] || coalesce(' ' || g.mins[i] || ' or better', ''), ', ') from generate_series(1, array_length(g.subs, 1)) i)
        )::text);
      end if;
    end loop;

    c3 := case when r.field = any (sci_fields) then 'Integrated Science' else 'Social Studies' end;
    c3o := case when c3 = 'Integrated Science' then 'Social Studies' else 'Integrated Science' end;
    ge := array_position(scale, p_grades ->> 'English Language');
    gm := array_position(scale, p_grades ->> 'Core Mathematics');
    gt := array_position(scale, p_grades ->> c3);
    if gt is null and array_position(scale, p_grades ->> c3o) is not null then
      gt := array_position(scale, p_grades ->> c3o);
      notes := array_append(notes, (c3 || ' not entered, so ' || c3o || ' was used.')::text);
      c3 := c3o;
    end if;
    for k in select unnest(array['English Language','Core Mathematics', c3]) loop
      have := case k when 'English Language' then ge when 'Core Mathematics' then gm else gt end;
      if not exists (select 1 from unnest(failures) f where f like k || ':%') then
        if have is null then
          failures := array_append(failures, (k || ': no grade entered')::text);
        elsif have > 6 then
          failures := array_append(failures, (k || ': needs C6 or better, you have ' || (scale)[have])::text);
        end if;
      end if;
    end loop;
    if ge is not null and gm is not null and gt is not null and coalesce(array_length(elec_nums, 1), 0) >= 3 then
      p_agg := ge + gm + gt + (select sum(x) from unnest(elec_nums[1:3]) x);
    else
      p_agg := null;
    end if;

    if array_length(failures, 1) > 0 then
      v_label := 'Not yet eligible'; v_ord := 6;
    else
      if v_intl then
        eng := array_position(scale, p_grades ->> 'English Language');
        if r.english_test_waiver and eng is not null and eng <= 6 then
          notes := array_append(notes, ('English test waiver likely (English C6 or better). Confirm with the school.')::text);
        elsif eng is not null and eng > 6 then
          notes := array_append(notes, ('IELTS or TOEFL will probably be needed.')::text);
        elsif not r.english_test_waiver then
          notes := array_append(notes, ('Check whether an IELTS or TOEFL score is required.')::text);
        end if;
        if r.sat_low is not null and r.sat_high is not null then
          if p_sat is not null then
            if p_sat >= r.sat_low then
              notes := array_append(notes, 'SAT ' || p_sat || ' is inside or above the school range (' || r.sat_low || ' to ' || r.sat_high || ').');
            else
              notes := array_append(notes, 'SAT ' || p_sat || ' is below the school range (' || r.sat_low || ' to ' || r.sat_high || ').');
            end if;
          else
            notes := array_append(notes, (('School SAT range is ' || r.sat_low || ' to ' || r.sat_high || '. Add your SAT score to compare.'))::text);
          end if;
        end if;
      end if;

      if p_agg is null or r.cutoff_aggregate is null then
        if v_reqs = 0 and r.cutoff_aggregate is null then
          notes := array_append(notes, ('No requirements or cut-off added for this program yet.')::text);
          v_label := 'No data yet'; v_ord := 5;
        else
          notes := array_append(notes, case when r.cutoff_aggregate is null
            then 'Requirements met. No cut-off data for this program yet, so no match label.'
            else 'Add your grades to get an aggregate.' end);
          v_label := 'Requirements met'; v_ord := 3;
        end if;
      else
        v_diff := p_agg - r.cutoff_aggregate;
        if v_diff <= -3 then v_label := 'Strong match'; v_ord := 0;
        elsif v_diff <= 0 then v_label := 'Good chance'; v_ord := 1;
        elsif v_diff <= 3 then v_label := 'Worth a try'; v_ord := 2;
        else v_label := 'Long shot'; v_ord := 4; end if;
        if v_intl and r.foundation_available and v_label in ('Worth a try', 'Long shot') then
          notes := array_append(notes, ('A foundation year may be an option if direct entry falls short.')::text);
        end if;
      end if;
    end if;

    item := jsonb_build_object(
      'programId', r.id, 'programName', r.name, 'groupName', coalesce(r.group_name, r.name), 'schoolName', r.school_name, 'country', r.country, 'demo', r.demo,
      'international', v_intl, 'label', v_label, 'diff', v_diff, 'aggregate', p_agg,
      'cutoff', r.cutoff_aggregate, 'cutoffYear', r.cutoff_year,
      'failures', to_jsonb(failures), 'notes', to_jsonb(notes),
      'projection', p_mode = 'terminal', 'ord', v_ord);
    if coalesce(r.group_name, r.name) = v_name then rows_t := array_append(rows_t, item); else rows_o := array_append(rows_o, item); end if;
  end loop;

  return jsonb_build_object(
    'locked', false, 'aggregate', coalesce((select (e ->> 'aggregate')::int from unnest(rows_t) e limit 1), v_agg), 'reason', v_reason, 'mode', p_mode, 'programName', v_name,
    'targets', (select coalesce(jsonb_agg(e order by (e ->> 'ord')::int, coalesce((e ->> 'diff')::int, 99)), '[]') from unnest(rows_t) e),
    'others',  (select coalesce(jsonb_agg(e order by (e ->> 'ord')::int, coalesce((e ->> 'diff')::int, 99)), '[]') from unnest(rows_o) e));
end $function$;
