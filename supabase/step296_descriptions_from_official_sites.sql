-- step296: descriptions for 5 schools with no Wikipedia page (7 Dec 2026)
-- Written by Claude in its own words from each school's official website (read 7 Dec 2026), using only facts those pages state.
-- Fills EMPTY descriptions only; never overwrites. Data load: run in the Supabase SQL editor.
-- Sources: masonkorea.gmu.edu, www.ghent.ac.kr, asiacampus.utah.edu, www.sunykorea.ac.kr/en/, admissions.eikei.ac.jp/english/
begin;
update public.schools s set
  description = v.description,
  description_credit = v.description_credit
from (values
('9212cdac-a243-4572-aee5-ae1f0dbf6a1c', $q$George Mason University Korea (Mason Korea) is the campus of George Mason University, a public research university from Virginia, in Songdo, Incheon, South Korea. Its bachelor's programmes include Business, Computer Game Design, Computational and Data Sciences, Conflict Analysis and Resolution, Economics and Global Affairs, and it also offers a Master of Laws (LLM).$q$, $q$Description: Jamba, from the school's official website (masonkorea.gmu.edu)$q$),
('b8c4d68c-816b-4c5b-a345-728a6bf0b9c2', $q$Ghent University Global Campus is the South Korean campus of Ghent University (Belgium), in Songdo, Incheon. It offers bachelor's degrees in Environmental Technology, Food Technology and Molecular Biotechnology.$q$, $q$Description: Jamba, from the school's official website (ghent.ac.kr)$q$),
('de82895a-2b40-45ba-92a6-0614658ae9ed', $q$The University of Utah Asia Campus is the University of Utah's campus in the Songdo International Business District, Incheon, South Korea, offering the same US academic programmes as the main campus in Salt Lake City. Undergraduate majors include Accounting, Communication, Electrical and Computer Engineering, Film and Media Arts, Games, Information Systems, Psychology and Urban Ecology, and there is a Master of Communication. Students study at both the Incheon and Salt Lake City campuses.$q$, $q$Description: Jamba, from the school's official website (asiacampus.utah.edu)$q$),
('3a3d8fcc-4149-4e97-8a5c-3e16f3257433', $q$SUNY Korea (The State University of New York, Korea) is a campus in Incheon, South Korea, linked to Stony Brook University and the Fashion Institute of Technology in New York. It reports a student-to-faculty ratio of 12 to 1 and more than 400 graduates so far.$q$, $q$Description: Jamba, from the school's official website (sunykorea.ac.kr)$q$),
('be45c8eb-e50f-492e-a653-49eb274d2e0c', $q$Eikei University of Hiroshima has one department, Social System Design, in a 15-storey building in central Hiroshima, about 10 minutes' walk from JR Hiroshima Station. Teaching is in small classes of about 25 students, with liberal arts, digital literacy, practical English and project-based learning on real problems set by partner companies, local governments, NPOs and international agencies, ending in a degree project.$q$, $q$Description: Jamba, from the school's official website (eikei.ac.jp)$q$)
) v(id, description, description_credit)
where s.id = v.id::uuid and coalesce(s.description, '') = '';
commit;

-- Check (expect 5 rows, each with has_text true)
select name, coalesce(description,'') <> '' as has_text from public.schools
where id in ('9212cdac-a243-4572-aee5-ae1f0dbf6a1c','b8c4d68c-816b-4c5b-a345-728a6bf0b9c2','de82895a-2b40-45ba-92a6-0614658ae9ed','3a3d8fcc-4149-4e97-8a5c-3e16f3257433','be45c8eb-e50f-492e-a653-49eb274d2e0c');
