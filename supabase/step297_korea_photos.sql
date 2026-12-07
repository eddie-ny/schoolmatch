-- step297: 2 campus photos from Korean Wikipedia (7 Dec 2026), from the owner's "other" run of the Asia script.
-- Free licence (CC BY-SA), Wikimedia Commons. Fills EMPTY photos only. Data load: run in the Supabase SQL editor.
-- Nothing else in that run was usable: SUNY Korea and Eikei pages had no free images; Korea University and UNIST logos already exist.
begin;
update public.schools s set image_url = v.image_url, image_credit = v.image_credit
from (values
('d20d7e96-21c7-47dc-8244-070bcf7b0744', 'https://upload.wikimedia.org/wikipedia/commons/a/a5/Gist_view.jpg', 'Photo: Choyw05090, CC BY-SA 4.0, Wikimedia Commons'),
('28f977b8-aa7c-4162-9851-e06f2b16bb4c', 'https://upload.wikimedia.org/wikipedia/commons/thumb/4/49/Korea_University_Main_Hall.jpg/1280px-Korea_University_Main_Hall.jpg', 'Photo: Ksiom, CC BY-SA 3.0, Wikimedia Commons')
) v(id, image_url, image_credit)
where s.id = v.id::uuid and coalesce(s.image_url, '') = '';
commit;

-- Check (expect 2 rows, has_photo true)
select name, coalesce(image_url,'') <> '' as has_photo from public.schools
where id in ('d20d7e96-21c7-47dc-8244-070bcf7b0744','28f977b8-aa7c-4162-9851-e06f2b16bb4c');
