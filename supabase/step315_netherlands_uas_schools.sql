-- step315: Netherlands schools, part 2: 16 universities of applied sciences (hogescholen, HBO). Source: DUO open data (CC BY 4.0),
-- "Overzicht Erkenningen ho" (onderwijsdata.duo.nl, downloaded 21 Dec 2026): government-funded universities of applied sciences that run
-- English-taught programmes, chosen from those with the most accredited programmes. Names are each school's English name; city lists the
-- main campus towns. Website is the school's English or international site where it has a separate one.
-- type 'Public': all are funded by the Dutch government (DUO "bekostigd"). category 'University', as for the Irish technological universities.
-- verified false. Programmes come in step316 (NHL Stenden, Zuyd, Breda and Van Hall Larenstein have none yet: their sites block our requests).
-- Safe to run twice: skips a school whose name already exists for the Netherlands.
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

-- Check: expect 29 (13 research universities from step312 plus these 16)
select count(*) as netherlands_schools from schools where country='Netherlands';
