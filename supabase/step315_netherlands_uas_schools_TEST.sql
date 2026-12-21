-- step315 TEST. Run as one piece in the SQL editor. Adds the 16 schools inside this run (twice, to prove a rerun adds nothing), checks them,
-- then throws everything away. Ends with the error "TEST PASSED, rolled back"; any error starting with FAIL means a check failed. Nothing is kept.
begin;
insert into schools(name,country,type,category,city,website,verified,demo)
select v.name,'Netherlands','Public','University',v.city,v.web,false,false from (values
('Amsterdam University of Applied Sciences','Amsterdam','https://www.amsterdamuas.com'),
('Avans University of Applied Sciences','Breda, ''s-Hertogenbosch, Tilburg','https://www.avans.nl/en/int'),
('Breda University of Applied Sciences','Breda','https://www.buas.nl/en'),
('Fontys University of Applied Sciences','Eindhoven, Tilburg, Venlo','https://www.fontys.nl/en'),
('HAN University of Applied Sciences','Arnhem, Nijmegen','https://www.hanuniversity.com/en'),
('Hanze University of Applied Sciences','Groningen','https://www.hanze.nl/en'),
('HU University of Applied Sciences Utrecht','Utrecht','https://www.internationalhu.com'),
('HZ University of Applied Sciences','Vlissingen, Middelburg','https://hz.nl/en'),
('Inholland University of Applied Sciences','Amsterdam, Haarlem, Delft, The Hague','https://www.inholland.nl/inhollandcom/'),
('NHL Stenden University of Applied Sciences','Leeuwarden, Emmen','https://www.nhlstenden.com/en'),
('Rotterdam University of Applied Sciences','Rotterdam','https://www.rotterdamuas.com'),
('Saxion University of Applied Sciences','Enschede, Deventer, Apeldoorn','https://www.saxion.edu'),
('The Hague University of Applied Sciences','The Hague, Delft','https://www.thuas.com'),
('Van Hall Larenstein University of Applied Sciences','Leeuwarden, Velp','https://www.vhluniversity.com'),
('Windesheim University of Applied Sciences','Zwolle, Almere','https://www.windesheim.com'),
('Zuyd University of Applied Sciences','Heerlen, Maastricht, Sittard','https://www.zuyd.nl/en')
) as v(name,city,web)
where not exists (select 1 from schools s where lower(s.name)=lower(v.name) and s.country='Netherlands');

insert into schools(name,country,type,category,city,website,verified,demo)
select v.name,'Netherlands','Public','University',v.city,v.web,false,false from (values
('Amsterdam University of Applied Sciences','Amsterdam','https://www.amsterdamuas.com'),
('Avans University of Applied Sciences','Breda, ''s-Hertogenbosch, Tilburg','https://www.avans.nl/en/int'),
('Breda University of Applied Sciences','Breda','https://www.buas.nl/en'),
('Fontys University of Applied Sciences','Eindhoven, Tilburg, Venlo','https://www.fontys.nl/en'),
('HAN University of Applied Sciences','Arnhem, Nijmegen','https://www.hanuniversity.com/en'),
('Hanze University of Applied Sciences','Groningen','https://www.hanze.nl/en'),
('HU University of Applied Sciences Utrecht','Utrecht','https://www.internationalhu.com'),
('HZ University of Applied Sciences','Vlissingen, Middelburg','https://hz.nl/en'),
('Inholland University of Applied Sciences','Amsterdam, Haarlem, Delft, The Hague','https://www.inholland.nl/inhollandcom/'),
('NHL Stenden University of Applied Sciences','Leeuwarden, Emmen','https://www.nhlstenden.com/en'),
('Rotterdam University of Applied Sciences','Rotterdam','https://www.rotterdamuas.com'),
('Saxion University of Applied Sciences','Enschede, Deventer, Apeldoorn','https://www.saxion.edu'),
('The Hague University of Applied Sciences','The Hague, Delft','https://www.thuas.com'),
('Van Hall Larenstein University of Applied Sciences','Leeuwarden, Velp','https://www.vhluniversity.com'),
('Windesheim University of Applied Sciences','Zwolle, Almere','https://www.windesheim.com'),
('Zuyd University of Applied Sciences','Heerlen, Maastricht, Sittard','https://www.zuyd.nl/en')
) as v(name,city,web)
where not exists (select 1 from schools s where lower(s.name)=lower(v.name) and s.country='Netherlands');

do $test$
declare n int; d int; bad int;
begin
  select count(*) into n from public.schools where country='Netherlands' and name like '%University of Applied Sciences%';
  select count(*) into d from (select lower(name) from public.schools where country='Netherlands' group by 1 having count(*)>1) x;
  select count(*) into bad from public.schools where country='Netherlands' and name like '%University of Applied Sciences%' and (verified or demo or type<>'Public' or website not like 'https://%' or city is null);
  if n <> 16 then raise exception 'FAIL: expected 16 universities of applied sciences, got %', n; end if;
  if d <> 0 then raise exception 'FAIL: % duplicate Dutch school names', d; end if;
  if bad <> 0 then raise exception 'FAIL: % rows with wrong flags, type, website or city', bad; end if;
  raise exception 'TEST PASSED, rolled back: 16 universities of applied sciences, rerun added nothing, 0 duplicates';
end $test$;
rollback;
