-- step325 TEST. Run as one piece in the SQL editor. It makes the change (twice, to prove a rerun changes nothing), checks it, then throws
-- everything away. It ends with the error "TEST PASSED, rolled back" plus the numbers; an error starting with FAIL means a check failed. Nothing is kept.
begin;
create temp table fx_before as select count(*) n, count(fee_amount) f, count(duration_years) y, count(min_ielts) i, count(admission_info) s from public.programs p join public.schools s on s.id = p.school_id where p.internal_note not like '%nl-rest5-20261222%';
drop table if exists fx; drop table if exists fx_tail; drop table if exists fx_src; drop table if exists fx_school;
create temp table fx_tail as select * from (values
(1,'Fee: what students from outside the EU pay per year in 2027/28 (www.buas.nl, read 22 Dec 2026). Full entry requirements are on the course page (the link on this programme).'),
(2,'Fee: what students from outside the EU pay per year in 2027/28 (www.buas.nl, read 22 Dec 2026). Taught together with Wageningen University; English test rules are on the Wageningen admission page. Full entry requirements are on the course page (the link on this programme).'),
(3,'The school gives the non-EU fee as about €27,500 for the whole 1.5-year programme (www.buas.nl, read 22 Dec 2026). Full entry requirements are on the course page (the link on this programme).'),
(4,'Fee: what students from outside the EU pay per year in 2026/27 (www.nhlstenden.com, read 22 Dec 2026). Full entry requirements are on the course page (the link on this programme).'),
(5,'Fee: what students from outside the EU pay per year in 2026/27 (www.tilburguniversity.edu, read 22 Dec 2026). Full entry requirements are on the course page (the link on this programme).'),
(6,'Fee: what students from outside the EU pay per year in 2026/27 (www.tilburguniversity.edu, read 22 Dec 2026). For this programme Tilburg charges everyone the Dutch statutory fee. Full entry requirements are on the course page (the link on this programme).'),
(7,'Taught together with Breda University of Applied Sciences; this programme is not in Tilburg''s fee list. Full entry requirements are on the course page (the link on this programme).'),
(8,'The fee is not in this record: check it on the course page. Full entry requirements are on the course page (the link on this programme).'),
(9,'Multiple degree with partner universities; this programme is not in Tilburg''s fee list. Full entry requirements are on the course page (the link on this programme).'),
(10,'Fee: what students from outside the EU pay per year in 2027/28 (www.vhluas.com, read 22 Dec 2026). Full entry requirements are on the course page (the link on this programme).'),
(11,'The fee for this joint master is set by partner HZ University of Applied Sciences: check the course page. Full entry requirements are on the course page (the link on this programme).'),
(12,'Fee: what students from outside the EU pay per year in 2026/27 (zuyd-collegegeld.nl, read 22 Dec 2026). Full entry requirements are on the course page (the link on this programme).'),
(13,'Fee: what students from outside the EU pay per year in 2026/27 (zuyd-collegegeld.nl, read 22 Dec 2026). This master is not government funded, so everyone pays the same fee. Full entry requirements are on the course page (the link on this programme).')
) as v(id,txt);
create temp table fx_src as select * from (values
(1,'https://www.buas.nl/en/programmes/built-environment/study-costs'),
(2,'https://www.buas.nl/en/programmes/tourism-management/study-costs'),
(3,'https://www.buas.nl/en/programmes/master-media-innovation/study-costs'),
(4,'https://www.buas.nl/en/programmes/international-facility-management/study-costs'),
(5,'https://www.buas.nl/en/programmes/hotel-management/study-costs'),
(6,'https://www.buas.nl/en/programmes/creative-media-and-game-technologies/study-costs'),
(7,'https://www.buas.nl/en/programmes/bachelor-of-science-tourism/study-costs'),
(8,'https://www.buas.nl/en/programmes/master-tourism-destination-management/study-costs'),
(9,'https://www.buas.nl/en/programmes/bachelor-of-science-leisure-studies/study-costs'),
(10,'https://www.buas.nl/en/programmes/mba-imagineering/study-costs'),
(11,'https://www.buas.nl/en/programmes/master-of-science-leisure-and-tourism-studies/study-costs'),
(12,'https://www.buas.nl/en/programmes/creative-business/study-costs'),
(13,'https://www.buas.nl/en/programmes/master-supply-chain-management/study-costs'),
(14,'https://www.buas.nl/en/programmes/applied-data-science-artificial-intelligence/study-costs'),
(15,'https://www.buas.nl/en/programmes/master-game-technology/study-costs'),
(16,'https://www.buas.nl/en/programmes/master-urban-tourism-and-mobility/study-costs'),
(17,'https://www.nhlstenden.com/en/courses/hospitality-management/fees-and-admissions'),
(18,'https://www.nhlstenden.com/en/courses/tourism-management/fees-and-admissions'),
(19,'https://www.nhlstenden.com/en/courses/master-sustainable-innovation-in-hospitality/fees-and-admissions'),
(20,'https://www.nhlstenden.com/en/courses/leisure-and-events-management/fees-and-admissions'),
(21,'https://www.nhlstenden.com/en/courses/international-leisure-tourism-and-events-ma/fees-and-admissions'),
(22,'https://www.nhlstenden.com/en/courses/business-administration/fees-and-admissions'),
(23,'https://www.nhlstenden.com/en/courses/marketing-management/fees-and-admissions'),
(24,'https://www.nhlstenden.com/en/courses/logistics-management/fees-and-admissions'),
(25,'https://www.nhlstenden.com/en/courses/computer-vision-data-science-ma/fees-and-admissions'),
(26,'https://www.nhlstenden.com/en/courses/international-teacher-education-for-primary-schools-iteps/fees-and-admissions'),
(27,'https://www.nhlstenden.com/en/courses/itess-international-teacher-education-for-secondary-schools/fees-and-admissions'),
(28,'https://www.nhlstenden.com/en/courses/creative-business/fees-and-admissions'),
(29,'https://www.nhlstenden.com/en/courses/information-technology/fees-and-admissions'),
(30,'https://www.nhlstenden.com/en/courses/content-and-media-strategy-ma/fees-and-admissions'),
(31,'https://www.nhlstenden.com/en/courses/international-business/fees-and-admissions'),
(32,'https://www.nhlstenden.com/en/courses/communication-multimedia-design/fees-and-admissions'),
(33,'https://www.nhlstenden.com/en/courses/european-studies/fees-and-admissions'),
(34,'https://www.nhlstenden.com/en/courses/international-human-resource-management/fees-and-admissions'),
(35,'https://www.nhlstenden.com/en/courses/creative-media-professional-ad/fees-and-admissions'),
(36,'https://www.nhlstenden.com/en/courses/entrepreneurship-and-retail-management/fees-and-admissions'),
(37,'https://www.nhlstenden.com/en/courses/computer-science/fees-and-admissions'),
(38,'https://www.nhlstenden.com/en/courses/tourism-management-ad/fees-and-admissions'),
(39,'https://www.tilburguniversity.edu/students/administration/tuition-fees/rates'),
(40,'https://www.vhluas.com/finances/tuition-fees/'),
(41,'https://zuyd-collegegeld.nl/en')
) as v(id,url);
create temp table fx as select v.school,v.name,v.level,v.years::numeric,v.fee::numeric,v.src::int,v.ielts::numeric,v.tail from (values
('Breda University of Applied Sciences','Built Environment','Undergraduate',4,13680,1,6.0,1),
('Breda University of Applied Sciences','Tourism Management','Undergraduate',4,13680,2,6.0,1),
('Breda University of Applied Sciences','Media Innovation','Masters',1,17750,3,6.0,1),
('Breda University of Applied Sciences','International Facility Management','Undergraduate',4,13680,4,6.0,1),
('Breda University of Applied Sciences','Hotel Management','Undergraduate',4,13680,5,6.0,1),
('Breda University of Applied Sciences','Creative Media and Game Technologies','Undergraduate',4,14650,6,6.0,1),
('Breda University of Applied Sciences','Tourism (BSc)','Undergraduate',3,13680,7,null,2),
('Breda University of Applied Sciences','Tourism Destination Management','Masters',1,17750,8,6.0,1),
('Breda University of Applied Sciences','Leisure Studies (BSc)','Undergraduate',3,13680,9,6.0,1),
('Breda University of Applied Sciences','MBA Imagineering','Masters',1,17750,10,6.0,1),
('Breda University of Applied Sciences','Leisure and Tourism Studies (MSc)','Masters',1,18050,11,6.5,1),
('Breda University of Applied Sciences','Creative Business','Undergraduate',4,14650,12,6.0,1),
('Breda University of Applied Sciences','Supply Chain Management','Masters',1,17750,13,6.0,1),
('Breda University of Applied Sciences','Applied Data Science & Artificial Intelligence','Undergraduate',4,14650,14,6.0,1),
('Breda University of Applied Sciences','Tourism and Hospitality Innovations','Masters',1.5,null,null,6.0,3),
('Breda University of Applied Sciences','Game Technology','Masters',1,17750,15,6.0,1),
('Breda University of Applied Sciences','Urban Tourism and Mobility','Masters',1,17750,16,6.0,1),
('NHL Stenden University of Applied Sciences','Hospitality Management','Undergraduate',4,11085,17,6.0,4),
('NHL Stenden University of Applied Sciences','Tourism Management','Undergraduate',4,10335,18,6.0,4),
('NHL Stenden University of Applied Sciences','Sustainable Innovation in Hospitality','Masters',1,11995,19,6.0,4),
('NHL Stenden University of Applied Sciences','Leisure & Events Management','Undergraduate',4,10335,20,6.0,4),
('NHL Stenden University of Applied Sciences','International Leisure, Tourism & Events Management','Masters',1,11995,21,6.0,4),
('NHL Stenden University of Applied Sciences','Business Administration','Undergraduate',4,10335,22,6.0,4),
('NHL Stenden University of Applied Sciences','Marketing Management','Undergraduate',4,10335,23,6.0,4),
('NHL Stenden University of Applied Sciences','Logistics Management','Undergraduate',4,10335,24,6.0,4),
('NHL Stenden University of Applied Sciences','Computer Vision & Data Science','Masters',1,10335,25,6.0,4),
('NHL Stenden University of Applied Sciences','International Teacher Education for Primary Schools (ITEPS)','Undergraduate',4,10335,26,6.0,4),
('NHL Stenden University of Applied Sciences','International Teacher Education for Secondary Schools (ITESS)','Undergraduate',4,10335,27,6.0,4),
('NHL Stenden University of Applied Sciences','Creative Business','Undergraduate',4,10335,28,6.0,4),
('NHL Stenden University of Applied Sciences','Information Technology','Undergraduate',4,10335,29,6.0,4),
('NHL Stenden University of Applied Sciences','Content & Media Strategy','Masters',1,11995,30,6.0,4),
('NHL Stenden University of Applied Sciences','International Business','Undergraduate',4,10335,31,6.0,4),
('NHL Stenden University of Applied Sciences','Communication & Multimedia Design','Undergraduate',4,10335,32,6.0,4),
('NHL Stenden University of Applied Sciences','European Studies','Undergraduate',4,10335,33,6.0,4),
('NHL Stenden University of Applied Sciences','International Human Resource Management','Undergraduate',4,10335,34,6.0,4),
('NHL Stenden University of Applied Sciences','Creative Media Professional (Associate degree)','Diploma',2,10335,35,6.0,4),
('NHL Stenden University of Applied Sciences','Entrepreneurship and Retail Management','Undergraduate',4,10335,36,6.0,4),
('NHL Stenden University of Applied Sciences','Computer Science','Undergraduate',4,10335,37,6.0,4),
('NHL Stenden University of Applied Sciences','Tourism Management (Associate degree)','Diploma',2,10335,38,6.0,4),
('Tilburg University','International Business Administration','Undergraduate',3.0,13400,39,6,5),
('Tilburg University','Economics','Undergraduate',3.0,13400,39,6,5),
('Tilburg University','Econometrics and Operations Research','Undergraduate',3.0,13400,39,6,5),
('Tilburg University','Global Law','Undergraduate',3.0,13400,39,6,5),
('Tilburg University','Theology','Undergraduate',3.0,2694,39,6,6),
('Tilburg University','Data Science','Undergraduate',3.0,18600,39,6.5,5),
('Tilburg University','International Sociology','Undergraduate',3.0,13400,39,6,5),
('Tilburg University','Global Management of Social Issues','Undergraduate',3.0,13400,39,6,5),
('Tilburg University','Digital Culture and Society','Undergraduate',3.0,13400,39,6,5),
('Tilburg University','Human Resource Studies: People Management','Undergraduate',3.0,13400,39,6,5),
('Tilburg University','Liberal Arts and Sciences','Undergraduate',3.0,16100,39,6,5),
('Tilburg University','Psychology','Undergraduate',3.0,13400,39,6,5),
('Tilburg University','Cognitive Science and Artificial Intelligence','Undergraduate',3.0,16100,39,6,5),
('Tilburg University','Entrepreneurship and Business Innovation','Undergraduate',3.0,13400,39,6,5),
('Tilburg University','Leisure Studies (with Breda UAS)','Undergraduate',3.0,null,null,null,7),
('Tilburg University','International Business Administration and Economics (double bachelor)','Undergraduate',4.0,13400,39,6,5),
('Tilburg University','Interdisciplinary Social Sciences','Undergraduate',3.0,16100,39,6,5),
('Tilburg University','Law, Politics, and Culture','Undergraduate',3.0,16100,39,6,5),
('Tilburg University','Cognitive Neuroscience and Behavior','Undergraduate',3.0,16100,39,6,5),
('Tilburg University','Design and Technology','Undergraduate',3.0,16100,39,6,5),
('Tilburg University','Public Governance & Strategy','Masters',1.0,19900,39,6.5,5),
('Tilburg University','International Business Law: Digital Innovation in Commerce and Finance','Masters',1.0,19900,39,6.5,5),
('Tilburg University','International Business Taxation','Masters',1.0,19900,39,6.5,5),
('Tilburg University','Business Analytics and Operations Research','Masters',1.0,19900,39,6.5,5),
('Tilburg University','Supply Chain Management','Masters',1.0,19900,39,6.5,5),
('Tilburg University','Marketing Analytics','Masters',1.0,19900,39,6.5,5),
('Tilburg University','Marketing Management','Masters',1.0,19900,39,6.5,5),
('Tilburg University','Quantitative Finance and Actuarial Science','Masters',1.0,19900,39,6.5,5),
('Tilburg University','Sociology and Social Research (Double degree)','Masters',2.0,19900,39,6.5,5),
('Tilburg University','Christianity and Society','Masters',1.0,6600,39,6.5,5),
('Tilburg University','Business Communication and Digital Media','Masters',1.0,19900,39,6.5,5),
('Tilburg University','Accountancy and Control: Auditing','Masters',1.0,19900,39,6.5,5),
('Tilburg University','International Management','Masters',1.0,19900,39,6.5,5),
('Tilburg University','Information Management: Strategy and Governance','Masters',1.0,23900,39,6.5,5),
('Tilburg University','Research Master in Economics: Academic Economics','Masters',2.0,19900,39,7,5),
('Tilburg University','Econometrics and Mathematical Economics','Masters',1.0,19900,39,6.5,5),
('Tilburg University','Strategic Management: Consultancy','Masters',1.0,19900,39,6.5,5),
('Tilburg University','Strategic Management: Business Development','Masters',1.0,19900,39,6.5,5),
('Tilburg University','Finance','Masters',1.0,19900,39,6.5,5),
('Tilburg University','Economics','Masters',1.0,19900,39,6.5,5),
('Tilburg University','Finance: CFA','Masters',1.0,19900,39,6.5,5),
('Tilburg University','Economics: Behavioral Economics','Masters',1.0,19900,39,6.5,5),
('Tilburg University','Economics: Financial Economics','Masters',1.0,19900,39,6.5,5),
('Tilburg University','Economics: Public Policy','Masters',1.0,19900,39,6.5,5),
('Tilburg University','Economics: Sustainable Development','Masters',1.0,19900,39,6.5,5),
('Tilburg University','Law and Technology','Masters',1.0,19900,39,6.5,5),
('Tilburg University','Labour Law and Employment Relations','Masters',1.0,19900,39,6.5,5),
('Tilburg University','International and European Law','Masters',1.0,19900,39,6.5,5),
('Tilburg University','Ethics, Policy and Global Challenges','Masters',1.0,19900,39,6.5,5),
('Tilburg University','New Media Design','Masters',1.0,19900,39,6.5,5),
('Tilburg University','Communication and Cognition','Masters',1.0,19900,39,6.5,5),
('Tilburg University','Data Science and Society','Masters',1.0,23900,39,6.5,5),
('Tilburg University','Communication and Information Sciences','Masters',1.0,19900,39,6.5,5),
('Tilburg University','Management of Cultural Diversity','Masters',1.0,19900,39,6.5,5),
('Tilburg University','Philosophy of Art and Culture','Masters',1.0,19900,39,6.5,5),
('Tilburg University','Sociology: Politics, Policy and Society in Comparative Perspective','Masters',1.0,19900,39,6.5,5),
('Tilburg University','Research Master in Psychology: Individual Differences and Assessment','Masters',2.0,19900,39,7,5),
('Tilburg University','Organization and Management Studies','Masters',1.0,19900,39,6.5,5),
('Tilburg University','Human Resource Studies','Masters',1.0,19900,39,6.5,5),
('Tilburg University','Economic Psychology','Masters',1.0,19900,39,6.5,5),
('Tilburg University','Research Master in Social and Behavioral Sciences','Masters',2.0,null,null,7,8),
('Tilburg University','Sociology and Population Studies (Double degree)','Masters',1.5,19900,39,6.5,5),
('Tilburg University','Research Master in Communication, Cognition and Digital Culture','Masters',2.0,19900,39,7,5),
('Tilburg University','Work and Organizational Psychology','Masters',1.0,19900,39,6.5,5),
('Tilburg University','Data Science in Business and Entrepreneurship (joint degree)','Masters',2.0,23900,39,6.5,5),
('Tilburg University','Sociology: Bamberg - Tilburg (Double degree)','Masters',2.0,19900,39,6.5,5),
('Tilburg University','Organizing for Global Social Challenges','Masters',1.0,19900,39,6.5,5),
('Tilburg University','Politics, Policy and Societal Development','Masters',1.0,19900,39,6.5,5),
('Tilburg University','Health, Wellbeing and Society','Masters',1.0,19900,39,6.5,5),
('Tilburg University','Economics: Data Science','Masters',1.0,19900,39,6.5,5),
('Tilburg University','Children''s Literature, Media & Cultural Entrepreneurship (Multiple degree)','Masters',2.0,null,null,null,9),
('Tilburg University','Positive Psychology and Well-being','Masters',1.0,19900,39,6.5,5),
('Tilburg University','Culture in the Digital Era','Masters',1.0,19900,39,6.5,5),
('Tilburg University','Clinical Neuropsychology','Masters',1.0,19900,39,6.5,5),
('Tilburg University','Cognitive Science and Artificial Intelligence','Masters',2.0,23900,39,6.5,5),
('Tilburg University','Philosophy of Mind and Psychology','Masters',1.0,19900,39,6.5,5),
('Tilburg University','Finance: Sustainable Finance','Masters',1.0,19900,39,6.5,5),
('Tilburg University','Philosophy of AI and Digital Society','Masters',1.0,19900,39,6.5,5),
('Tilburg University','Finance: AI and Data Science','Masters',1.0,19900,39,6.5,5),
('Tilburg University','Organizing and Managing Digital Transformation','Masters',1.0,19900,39,6.5,5),
('Tilburg University','Management Analytics','Masters',2.0,19900,39,7,5),
('Tilburg University','Accountancy and Control: Business Analysis and Control','Masters',1.0,19900,39,6.5,5),
('Tilburg University','Professional Economics','Masters',2.0,19900,39,7,5),
('Tilburg University','Information Management: Intelligence and Innovation','Masters',1.0,23900,39,6.5,5),
('Tilburg University','Environmental Law and Justice','Masters',1.0,19900,39,6.5,5),
('Tilburg University','Law and World-Ordering','Masters',1.0,19900,39,6.5,5),
('Tilburg University','Human Rights and Human Security','Masters',1.0,19900,39,6.5,5),
('Tilburg University','Artificial Intelligence for Psychological Research','Masters',2.0,23900,39,6.5,5),
('Tilburg University','Strategic Management: Leadership','Masters',1.0,19900,39,6.5,5),
('Tilburg University','Human Behavior and Technology','Masters',1.0,19900,39,6.5,5),
('Tilburg University','Digital Health','Masters',1.0,19900,39,6.5,5),
('Van Hall Larenstein University of Applied Sciences','Animals, Society and Business','Undergraduate',4,10240,40,6.0,10),
('Van Hall Larenstein University of Applied Sciences','Equine, Sports and Business','Undergraduate',4,10240,40,6.0,10),
('Van Hall Larenstein University of Applied Sciences','International Agribusiness and Trade','Undergraduate',4,9090,40,6.0,10),
('Van Hall Larenstein University of Applied Sciences','International Development Management','Undergraduate',4,10240,40,6.0,10),
('Van Hall Larenstein University of Applied Sciences','International Nature Conservation','Undergraduate',4,10240,40,6.0,10),
('Van Hall Larenstein University of Applied Sciences','River Delta Development','Masters',2,null,null,null,11),
('Zuyd University of Applied Sciences','Industrial Engineering and Management: Business Process Analytics and Change','Undergraduate',4,12280,41,6.0,12),
('Zuyd University of Applied Sciences','European Studies','Undergraduate',4,12280,41,6.0,12),
('Zuyd University of Applied Sciences','Applied Data Science & Artificial Intelligence','Undergraduate',4,12280,41,6.0,12),
('Zuyd University of Applied Sciences','International Business','Undergraduate',4,10210,41,6.0,12),
('Zuyd University of Applied Sciences','Built Environment: Circular Cities & Communities','Undergraduate',4,12280,41,6.0,12),
('Zuyd University of Applied Sciences','Hotel Management','Undergraduate',4,13940,41,6.0,12),
('Zuyd University of Applied Sciences','Music','Undergraduate',4,12280,41,6.0,12),
('Zuyd University of Applied Sciences','Interdisciplinary Arts','Undergraduate',4,12280,41,6.0,12),
('Zuyd University of Applied Sciences','Computer Science','Undergraduate',4,12280,41,6.0,12),
('Zuyd University of Applied Sciences','Scientific Illustration','Masters',2,13850,41,6.0,13),
('Zuyd University of Applied Sciences','Interior Architecture','Masters',2,12280,41,6.0,12),
('Zuyd University of Applied Sciences','Music','Masters',2,12280,41,6.0,12),
('Zuyd University of Applied Sciences','Theatre','Masters',2,12280,41,6.0,12)
) as v(school,name,level,years,fee,src,ielts,tail);
create temp table fx_school as select * from (values
('Tilburg University','https://www.tilburguniversity.edu/education/bachelors-programs/application-and-admission','{"ug": "Nuffic, the Dutch diploma recognition body, rates a WASSCE with C6 or better in at least 6 subjects as equal to a Dutch HAVO diploma. Research universities build on the higher VWO diploma, so WASSCE alone is often not enough.", "pg": "Nuffic rates a 4-year Ghanaian bachelor degree like a Dutch HBO bachelor or 2 years of a research-university bachelor. The university decides case by case and may ask for a pre-master.", "english": "Bachelors: IELTS Academic 6.0 with 5.5 for writing and speaking (Data Science asks 6.5). Masters: IELTS Academic 6.5 with 6.0 for writing and speaking; research masters 7.0. IELTS Online is not accepted.", "fees_link": "https://www.tilburguniversity.edu/students/administration/tuition-fees/rates", "sources": ["https://www.tilburguniversity.edu/education/bachelors-programs/application-and-admission", "https://www.tilburguniversity.edu/students/administration/tuition-fees/rates", "https://www.nuffic.nl/en/education-systems/ghana/level-of-diplomas", "https://www.tilburguniversity.edu/education/masters-programs/admission-application"]}'),
('NHL Stenden University of Applied Sciences','https://www.nhlstenden.com/en/practical-information/admission-and-application','{"ug": "Nuffic, the Dutch diploma recognition body, rates a WASSCE with C6 or better in at least 6 subjects as equal to a Dutch HAVO diploma, the usual entry level here. Some programmes also ask for set subjects.", "pg": "Nuffic rates a 4-year Ghanaian bachelor degree like a Dutch HBO bachelor, the usual entry level here. Most masters also ask for a related bachelor.", "english": "IELTS Academic 6.0 overall, with an advised 5.0 for each part. The online version of the test is not accepted.", "sources": ["https://www.nhlstenden.com/en/practical-information/admission-and-application", "https://www.nuffic.nl/en/education-systems/ghana/level-of-diplomas"]}'),
('Breda University of Applied Sciences','https://www.buas.nl/en/international-students/admission-and-application','{"ug": "Nuffic, the Dutch diploma recognition body, rates a WASSCE with C6 or better in at least 6 subjects as equal to a Dutch HAVO diploma, the usual entry level here. Some programmes also ask for set subjects.", "pg": "Nuffic rates a 4-year Ghanaian bachelor degree like a Dutch HBO bachelor, the usual entry level here. Most masters also ask for a related bachelor.", "english": "IELTS Academic 6.0 overall with 6.0 for speaking for most programmes. The MSc Leisure and Tourism Studies asks 6.5.", "sources": ["https://www.buas.nl/en/international-students/admission-and-application", "https://www.nuffic.nl/en/education-systems/ghana/level-of-diplomas"]}'),
('Zuyd University of Applied Sciences','https://www.zuyd.nl/en/programme-choice/admission-and-registration','{"ug": "Nuffic, the Dutch diploma recognition body, rates a WASSCE with C6 or better in at least 6 subjects as equal to a Dutch HAVO diploma, the usual entry level here. Some programmes also ask for set subjects.", "pg": "Nuffic rates a 4-year Ghanaian bachelor degree like a Dutch HBO bachelor, the usual entry level here. Most masters also ask for a related bachelor.", "english": "IELTS Academic 6.0 overall, taken at a test centre.", "fees_link": "https://www.zuyd.nl/en/programme-choice/tuition-fees", "sources": ["https://www.zuyd.nl/en/programme-choice/admission-and-registration", "https://www.zuyd.nl/en/programme-choice/tuition-fees", "https://www.nuffic.nl/en/education-systems/ghana/level-of-diplomas", "https://zuyd-collegegeld.nl/en"]}'),
('Van Hall Larenstein University of Applied Sciences','https://www.vhluas.com/programmes/bachelor/international-development-management/','{"ug": "Nuffic, the Dutch diploma recognition body, rates a WASSCE with C6 or better in at least 6 subjects as equal to a Dutch HAVO diploma, the usual entry level here. Some programmes also ask for set subjects.", "pg": "Nuffic rates a 4-year Ghanaian bachelor degree like a Dutch HBO bachelor, the usual entry level here. Most masters also ask for a related bachelor.", "english": "Bachelors: IELTS Academic 6.0 overall with no part below 5.0, taken at a test centre.", "fees_link": "https://www.vhluas.com/finances/tuition-fees/", "sources": ["https://www.vhluas.com/programmes/bachelor/international-development-management/", "https://www.vhluas.com/finances/tuition-fees/", "https://www.nuffic.nl/en/education-systems/ghana/level-of-diplomas"]}')
) as v(school,link,info);
update public.programs p set
  duration_years = coalesce(p.duration_years, f.years),
  fee_amount = case when p.fees_usd is null and p.fee_amount is null then f.fee else p.fee_amount end,
  fee_currency = case when p.fees_usd is null and p.fee_amount is null and f.fee is not null then 'EUR' else p.fee_currency end,
  min_ielts = coalesce(p.min_ielts, f.ielts),
  entry_note = replace(p.entry_note, 'Tuition fees and full entry requirements are not in this record: read them on the course page (the link on this programme).', t.txt),
  internal_note = p.internal_note || ' Facts read 22 Dec 2026 (nl-rest5-facts-20261222).' || coalesce(' Fee: ' || u.url, '')
from fx f
join public.schools s on s.name = f.school and s.country = 'Netherlands'
join fx_tail t on t.id = f.tail
left join fx_src u on u.id = f.src
where p.school_id = s.id and p.name = f.name and p.level = f.level and p.mode = 'Regular'
  and p.internal_note like '%nl-rest5-20261222%' and p.internal_note not like '%nl-rest5-facts-20261222%';
update public.schools s set admission_info = f.info::jsonb, admission_link = coalesce(s.admission_link, f.link), admission_checked = date '2026-12-22'
from fx_school f where s.name = f.school and s.country = 'Netherlands' and s.admission_info is null;
update public.programs p set
  duration_years = coalesce(p.duration_years, f.years),
  fee_amount = case when p.fees_usd is null and p.fee_amount is null then f.fee else p.fee_amount end,
  fee_currency = case when p.fees_usd is null and p.fee_amount is null and f.fee is not null then 'EUR' else p.fee_currency end,
  min_ielts = coalesce(p.min_ielts, f.ielts),
  entry_note = replace(p.entry_note, 'Tuition fees and full entry requirements are not in this record: read them on the course page (the link on this programme).', t.txt),
  internal_note = p.internal_note || ' Facts read 22 Dec 2026 (nl-rest5-facts-20261222).' || coalesce(' Fee: ' || u.url, '')
from fx f
join public.schools s on s.name = f.school and s.country = 'Netherlands'
join fx_tail t on t.id = f.tail
left join fx_src u on u.id = f.src
where p.school_id = s.id and p.name = f.name and p.level = f.level and p.mode = 'Regular'
  and p.internal_note like '%nl-rest5-20261222%' and p.internal_note not like '%nl-rest5-facts-20261222%';
update public.schools s set admission_info = f.info::jsonb, admission_link = coalesce(s.admission_link, f.link), admission_checked = date '2026-12-22'
from fx_school f where s.name = f.school and s.country = 'Netherlands' and s.admission_info is null;
do $check$
declare n int; y int; f int; i int; a int; bad int; left_ int;
begin
  select count(*), count(duration_years), count(fee_amount), count(min_ielts) into n, y, f, i from public.programs where internal_note like '%nl-rest5-facts-20261222%';
  select count(*) into a from public.schools where country = 'Netherlands' and name in ('Tilburg University','NHL Stenden University of Applied Sciences','Breda University of Applied Sciences','Zuyd University of Applied Sciences','Van Hall Larenstein University of Applied Sciences') and admission_checked = date '2026-12-22' and admission_info is not null;
  select count(*) into bad from public.programs where internal_note like '%nl-rest5-facts-20261222%' and ((fee_amount is null) <> (fee_currency is null) or fee_amount not between 2000 and 30000 or duration_years not between 1 and 6 or min_ielts not between 6 and 8);
  select count(*) into left_ from public.programs where internal_note like '%nl-rest5-facts-20261222%' and entry_note like '%are not in this record: read them%';
  if n <> 149 then raise exception 'FAIL: expected 149 programmes, got %. Is step320 applied?', n; end if;
  if y <> 149 or f <> 144 or i <> 145 then raise exception 'FAIL: length %, fee %, IELTS % (expected 149, 144, 145)', y, f, i; end if;
  if a <> 5 then raise exception 'FAIL: admission information at % of 5 schools', a; end if;
  if bad <> 0 then raise exception 'FAIL: % rows with a value out of range', bad; end if;
  if left_ <> 0 then raise exception 'FAIL: % rows still have the old note', left_; end if;
  select count(*) into bad from (select count(*), count(p.fee_amount), count(p.duration_years), count(p.min_ielts), count(s.admission_info) from public.programs p join public.schools s on s.id = p.school_id where p.internal_note not like '%nl-rest5-20261222%' and s.name not in ('Tilburg University','NHL Stenden University of Applied Sciences','Breda University of Applied Sciences','Zuyd University of Applied Sciences','Van Hall Larenstein University of Applied Sciences') except select b.n, b.f, b.y, b.i, b.s from fx_before b) x;
  if bad <> 0 then raise exception 'FAIL: other programmes changed'; end if;
  raise exception 'TEST PASSED, rolled back: % programmes, length for %, fee for %, IELTS for %, admission information at % schools, other programmes untouched', n, y, f, i, a;
end $check$;
rollback;
