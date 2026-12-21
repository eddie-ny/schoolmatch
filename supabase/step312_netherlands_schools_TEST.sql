-- step312 TEST. Run as one piece in the SQL editor. It adds the Dutch schools inside this run (twice, to prove a rerun adds nothing), checks them, then throws everything away.
-- Ends with the error "TEST PASSED, rolled back" plus the numbers; any error starting with FAIL means a check failed. Nothing is kept.
begin;
insert into schools(name,country,type,category,city,website,verified,demo)
select v.name,'Netherlands','Public','University',v.city,v.web,false,false from (values
('Delft University of Technology','Delft','https://www.tudelft.nl'),
('Eindhoven University of Technology','Eindhoven','https://www.tue.nl'),
('Erasmus University Rotterdam','Rotterdam','https://www.eur.nl'),
('Leiden University','Leiden, The Hague','https://www.universiteitleiden.nl'),
('Maastricht University','Maastricht','https://www.maastrichtuniversity.nl'),
('Radboud University','Nijmegen','https://www.ru.nl'),
('Tilburg University','Tilburg','https://www.tilburguniversity.edu'),
('University of Amsterdam','Amsterdam','https://www.uva.nl'),
('University of Groningen','Groningen, Leeuwarden','https://www.rug.nl'),
('University of Twente','Enschede','https://www.utwente.nl'),
('Utrecht University','Utrecht','https://www.uu.nl'),
('Vrije Universiteit Amsterdam','Amsterdam','https://vu.nl'),
('Wageningen University & Research','Wageningen','https://www.wur.nl')
) as v(name,city,web)
where not exists (select 1 from schools s where lower(s.name)=lower(v.name) and s.country='Netherlands');
insert into schools(name,country,type,category,city,website,verified,demo)
select v.name,'Netherlands','Public','University',v.city,v.web,false,false from (values
('Delft University of Technology','Delft','https://www.tudelft.nl'),
('Eindhoven University of Technology','Eindhoven','https://www.tue.nl'),
('Erasmus University Rotterdam','Rotterdam','https://www.eur.nl'),
('Leiden University','Leiden, The Hague','https://www.universiteitleiden.nl'),
('Maastricht University','Maastricht','https://www.maastrichtuniversity.nl'),
('Radboud University','Nijmegen','https://www.ru.nl'),
('Tilburg University','Tilburg','https://www.tilburguniversity.edu'),
('University of Amsterdam','Amsterdam','https://www.uva.nl'),
('University of Groningen','Groningen, Leeuwarden','https://www.rug.nl'),
('University of Twente','Enschede','https://www.utwente.nl'),
('Utrecht University','Utrecht','https://www.uu.nl'),
('Vrije Universiteit Amsterdam','Amsterdam','https://vu.nl'),
('Wageningen University & Research','Wageningen','https://www.wur.nl')
) as v(name,city,web)
where not exists (select 1 from schools s where lower(s.name)=lower(v.name) and s.country='Netherlands');

do $test$
declare n int; d int; nulls int;
begin
  select count(*) into n from public.schools where country='Netherlands';
  select count(*) into d from (select lower(name) from public.schools where country='Netherlands' group by 1 having count(*)>1) x;
  select count(*) into nulls from public.schools where country='Netherlands' and (city is null or website is null or category is null);
  if n <> 13 then raise exception 'FAIL: expected 13 Dutch schools, got %', n; end if;
  if d <> 0 then raise exception 'FAIL: % duplicate names', d; end if;
  if nulls <> 0 then raise exception 'FAIL: % schools miss city, website or category', nulls; end if;
  raise exception 'TEST PASSED, rolled back: % Dutch schools, 0 duplicates, all have city, website and category', n;
end $test$;
rollback;
