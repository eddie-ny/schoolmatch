-- step312: Netherlands schools (13 research universities). Source: DUO open data (CC BY 4.0), "Overzicht Erkenningen ho"
-- (onderwijsdata.duo.nl, downloaded 21 Dec 2026): the 13 government-funded research universities with the most accredited programmes.
-- Open Universiteit left out (distance learning, Dutch-taught). Small theological and private business schools left out.
-- Names are each university's English name. City is the seat; Leiden and Groningen add the campus towns DUO lists (The Hague, Leeuwarden).
-- type 'Public': all are funded by the Dutch government (DUO "bekostigd"). verified false. No programmes yet (next step).
-- Safe to run twice: skips a school whose name already exists for the Netherlands.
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

-- Check: expect 13
select count(*) as netherlands_schools from schools where country='Netherlands';
