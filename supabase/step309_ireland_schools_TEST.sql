-- step309 TEST. Run as one piece in the SQL editor. It adds the Irish schools inside this run (twice, to prove a rerun adds nothing), checks them, then throws everything away.
-- Ends with the error "TEST PASSED, rolled back" plus the numbers; any error starting with FAIL means a check failed. Nothing is kept.
begin;
insert into schools(name,country,type,category,city,website,verified,demo)
select v.name,'Ireland','Public',v.category,v.city,v.web,false,false from (values
('Atlantic Technological University','University','Galway, Sligo, Letterkenny, Castlebar, Killybegs, Mountbellew, Connemara','https://www.atu.ie'),
('Dublin City University','University','Dublin','https://www.dcu.ie'),
('Dún Laoghaire Institute of Art, Design and Technology','Institute','Dún Laoghaire','https://www.iadt.ie'),
('Dundalk Institute of Technology','Institute','Dundalk','https://www.dkit.ie'),
('Mary Immaculate College','College of Education','Limerick','https://www.mic.ul.ie'),
('Maynooth University','University','Maynooth','https://www.maynoothuniversity.ie'),
('Munster Technological University','University','Cork, Tralee, Ringaskiddy','https://www.mtu.ie'),
('National College of Art and Design','Institute','Dublin','https://www.ncad.ie'),
('RCSI University of Medicine and Health Sciences','University','Dublin','https://www.rcsi.ie'),
('South East Technological University','University','Waterford, Carlow, Wexford, Wicklow, Kilkenny','https://www.setu.ie'),
('Technological University Dublin','University','Dublin','https://www.tudublin.ie'),
('Technological University of the Shannon','University','Athlone, Limerick, Clonmel, Ennis, Thurles','https://tus.ie'),
('Trinity College Dublin','University','Dublin','https://www.tcd.ie'),
('University College Cork','University','Cork','https://www.ucc.ie'),
('University College Dublin','University','Dublin','https://www.ucd.ie'),
('University of Galway','University','Galway','https://www.universityofgalway.ie'),
('University of Limerick','University','Limerick','https://www.ul.ie')
) as v(name,category,city,web)
where not exists (select 1 from schools s where lower(s.name)=lower(v.name) and s.country='Ireland');
insert into schools(name,country,type,category,city,website,verified,demo)
select v.name,'Ireland','Public',v.category,v.city,v.web,false,false from (values
('Atlantic Technological University','University','Galway, Sligo, Letterkenny, Castlebar, Killybegs, Mountbellew, Connemara','https://www.atu.ie'),
('Dublin City University','University','Dublin','https://www.dcu.ie'),
('Dún Laoghaire Institute of Art, Design and Technology','Institute','Dún Laoghaire','https://www.iadt.ie'),
('Dundalk Institute of Technology','Institute','Dundalk','https://www.dkit.ie'),
('Mary Immaculate College','College of Education','Limerick','https://www.mic.ul.ie'),
('Maynooth University','University','Maynooth','https://www.maynoothuniversity.ie'),
('Munster Technological University','University','Cork, Tralee, Ringaskiddy','https://www.mtu.ie'),
('National College of Art and Design','Institute','Dublin','https://www.ncad.ie'),
('RCSI University of Medicine and Health Sciences','University','Dublin','https://www.rcsi.ie'),
('South East Technological University','University','Waterford, Carlow, Wexford, Wicklow, Kilkenny','https://www.setu.ie'),
('Technological University Dublin','University','Dublin','https://www.tudublin.ie'),
('Technological University of the Shannon','University','Athlone, Limerick, Clonmel, Ennis, Thurles','https://tus.ie'),
('Trinity College Dublin','University','Dublin','https://www.tcd.ie'),
('University College Cork','University','Cork','https://www.ucc.ie'),
('University College Dublin','University','Dublin','https://www.ucd.ie'),
('University of Galway','University','Galway','https://www.universityofgalway.ie'),
('University of Limerick','University','Limerick','https://www.ul.ie')
) as v(name,category,city,web)
where not exists (select 1 from schools s where lower(s.name)=lower(v.name) and s.country='Ireland');
do $test$
declare n int; d int; nulls int; before_total int;
begin
  select count(*) into n from public.schools where country='Ireland';
  select count(*) into d from (select lower(name) from public.schools where country='Ireland' group by 1 having count(*)>1) x;
  select count(*) into nulls from public.schools where country='Ireland' and (city is null or website is null or category is null);
  if n <> 17 then raise exception 'FAIL: expected 17 Irish schools, got %', n; end if;
  if d <> 0 then raise exception 'FAIL: % duplicate names', d; end if;
  if nulls <> 0 then raise exception 'FAIL: % schools miss city, website or category', nulls; end if;
  raise exception 'TEST PASSED, rolled back: % Irish schools, 0 duplicates, all have city, website and category', n;
end $test$;
rollback;
